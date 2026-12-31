"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useData } from "@/lib/data";
import { prepare, search } from "@/lib/search";
import type { Item } from "@/lib/types";
import { BulkItems } from "./bulk-items";

type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
};
const recognizer = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

type Filters = { q: string; room: string; category: string; owner: string };
const EMPTY: Filters = { q: "", room: "", category: "", owner: "" };
const RESET = "hf-new-search";

export function resetSearch() {
  sessionStorage.removeItem("hf-search");
  window.dispatchEvent(new Event(RESET));
}

export function Search({ children }: { children: React.ReactNode }) {
  const { items, tree } = useData();
  // Kept so that going back from a result shows the same list.
  const [f, setF] = useState<Filters>(() => {
    try {
      return { ...EMPTY, ...JSON.parse(sessionStorage.getItem("hf-search") ?? "{}") };
    } catch {
      return EMPTY;
    }
  });
  const set = (patch: Partial<Filters>) => setF((old) => ({ ...old, ...patch }));
  useEffect(() => sessionStorage.setItem("hf-search", JSON.stringify(f)), [f]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const clear = () => {
      setF(EMPTY);
      input.current?.focus();
    };
    window.addEventListener(RESET, clear);
    return () => window.removeEventListener(RESET, clear);
  }, []);

  const [listening, setListening] = useState(false);
  const voice = useSyncExternalStore(() => () => {}, () => Boolean(recognizer()), () => false);

  const index = useMemo(
    () =>
      prepare(
        items.map((i) => ({
          value: i,
          fields: [
            { text: i.name, weight: 10 },
            { text: i.other_names.join(" "), weight: 8 },
            { text: i.tags.join(" "), weight: 6 },
            { text: i.category ?? "", weight: 5 },
            { text: tree.chain(i.location_id).map((l) => l.name).join(" "), weight: 4 },
            { text: i.notes ?? "", weight: 3 },
          ],
        })),
      ),
    [items, tree],
  );

  const keep = (i: Item) =>
    (!f.room || tree.chain(i.location_id)[0]?.id === f.room) &&
    (!f.category || i.category === f.category) &&
    (!f.owner || i.owner === f.owner);
  const active = Boolean(f.q.trim() || f.room || f.category || f.owner);
  const results = !active
    ? []
    : (f.q.trim() ? search(index, f.q, 500) : [...items].sort((a, b) => a.name.localeCompare(b.name))).filter(keep).slice(0, 50);

  function listen() {
    const Recognizer = recognizer();
    if (!Recognizer) return;
    const r = new Recognizer();
    r.lang = navigator.language;
    r.interimResults = true;
    r.onresult = (e) => set({ q: Array.from(e.results, (x) => x[0].transcript).join(" ").replace(/[.?!]$/, "") });
    r.onend = r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  }

  const filter = (key: "room" | "category" | "owner", label: string, options: { value: string; label: string }[]) =>
    options.length > 0 && (
      <select aria-label={label} className="field min-w-0 flex-1" value={f[key]} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">{label}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  const unique = (pick: (i: Item) => string | null) =>
    [...new Set(items.map(pick).filter(Boolean) as string[])].sort().map((v) => ({ value: v, label: v }));

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 bg-zinc-100 px-4 py-2 dark:bg-zinc-950">
        <div className="flex gap-2">
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            aria-label="Search for an item"
            placeholder="What are you looking for?"
            className="field min-h-14 flex-1 text-lg shadow-sm"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            autoFocus
            autoComplete="off"
          />
          {voice && (
            <button className="btn-plain min-h-14 min-w-14 text-xl" onClick={listen} aria-label="Search by voice" aria-pressed={listening}>
              {listening ? "👂" : "🎤"}
            </button>
          )}
        </div>
        <div className="mt-2 flex gap-2">
          {filter("room", "All rooms", tree.rooms.map((r) => ({ value: r.id, label: r.name })))}
          {filter("category", "Category", unique((i) => i.category))}
          {filter("owner", "Owner", unique((i) => i.owner))}
        </div>
      </div>
      {active ? (
        <section aria-live="polite" className="mt-2">
          <BulkItems items={results} empty="Nothing found. Try another word, or clear the filters." />
          <button className="btn-plain mt-3 w-full" onClick={() => setF(EMPTY)}>Clear search</button>
        </section>
      ) : (
        children
      )}
    </>
  );
}
