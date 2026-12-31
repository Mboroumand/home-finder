import { distance, words } from "./search";

const key = (name: string) =>
  words(name)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .sort()
    .join(" ");

const numbers = (s: string) => (s.match(/\d+/g) ?? []).map(Number).sort().join(",");

/** True when two names probably mean the same thing: "Drill bit" and "drill bits". */
export function similarName(a: string, b: string) {
  const x = key(a);
  const y = key(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // "Size 4 nappies" and "Size 5 nappies" are different things.
  if (numbers(x) !== numbers(y)) return false;
  const length = Math.min(x.length, y.length);
  return length >= 5 && distance(x, y) <= (length >= 10 ? 2 : 1);
}
