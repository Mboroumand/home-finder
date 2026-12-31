// Typo-tolerant search that runs on the phone, so results appear as you type.

export type SearchDoc<T> = { value: T; fields: { text: string; weight: number }[] };

export const words = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? [];

/** Edit distance where swapping two neighbouring letters counts as one mistake. */
export function distance(a: string, b: string): number {
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      }
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** How well one typed word matches one stored word, from 0 (no) to 1 (exact). */
export function matchWord(query: string, word: string): number {
  if (word === query) return 1;
  if (word.startsWith(query)) return 0.9;
  // Numbers must be right: "Bin 4" may find "04" but "Bin 05" must not.
  if (/^\d+$/.test(query)) return Number(query) === Number(word) ? 1 : 0;
  if (query.length >= 3 && word.includes(query)) return 0.7;
  const allowed = query.length >= 7 ? 2 : query.length >= 3 ? 1 : 0;
  if (!allowed) return 0;
  // Compare with the whole word, and with its start for half-typed words.
  let best = distance(query, word);
  for (const len of [query.length - 1, query.length, query.length + 1]) {
    if (query.length >= 4 && len < word.length) best = Math.min(best, distance(query, word.slice(0, len)));
  }
  return best <= allowed ? 0.6 - best * 0.15 : 0;
}

export function prepare<T>(docs: SearchDoc<T>[]) {
  return docs.map((d) => ({
    value: d.value,
    fields: d.fields.map((f) => ({ words: words(f.text), weight: f.weight })).filter((f) => f.words.length),
  }));
}

export function search<T>(index: ReturnType<typeof prepare<T>>, query: string, limit = 50): T[] {
  const terms = words(query);
  if (!terms.length) return [];
  const hits: { value: T; score: number }[] = [];
  for (const doc of index) {
    let score = 0;
    const all = terms.every((term) => {
      let best = 0;
      for (const field of doc.fields) {
        for (const word of field.words) best = Math.max(best, matchWord(term, word) * field.weight);
      }
      score += best;
      return best > 0;
    });
    if (all) hits.push({ value: doc.value, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit).map((h) => h.value);
}
