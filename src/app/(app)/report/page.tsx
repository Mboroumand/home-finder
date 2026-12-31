"use client";

import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";
import { useFileUrls } from "@/lib/files";
import type { Item } from "@/lib/types";

const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const value = (i: Item) => (i.price === null ? 0 : i.price * i.quantity);
const total = (list: Item[]) => list.reduce((sum, i) => sum + value(i), 0);

export default function Report() {
  const { household, items, tree } = useData();
  const urls = useFileUrls(items.map((i) => i.thumb_path));
  const loading = items.some((i) => i.thumb_path && !urls[i.thumb_path]);
  const sections = [
    ...tree.rooms.map((r) => ({ name: r.name, list: tree.subtree(r.id).flatMap((l) => tree.itemsAt(l)) })),
    { name: "Unsorted", list: tree.itemsAt(null) },
  ].filter((s) => s.list.length);
  const unpriced = items.filter((i) => i.price === null).length;

  return (
    <>
      <PageTitle>Insurance report</PageTitle>
      <p>{household.name} · {new Date().toLocaleDateString()}</p>
      <p className="text-xl font-bold">Total value: {money(total(items))}</p>
      <p className="mb-3 text-sm text-zinc-500">
        {items.length} {items.length === 1 ? "item" : "items"}
        {unpriced > 0 && ` · ${unpriced} without a price, not counted`}
      </p>
      <button className="btn-primary mb-4 w-full print:hidden" disabled={loading} onClick={() => window.print()}>
        {loading ? "Loading photos…" : "Print or save as PDF"}
      </button>

      {sections.map((s) => (
        <section key={s.name} className="mb-5">
          <h2 className="mb-1 flex break-after-avoid justify-between gap-3 border-b-2 border-current text-lg font-bold">
            <span>{s.name}</span>
            <span>{money(total(s.list))}</span>
          </h2>
          <ul>
            {s.list.map((i) => (
              <li key={i.id} className="flex break-inside-avoid items-center gap-3 border-b border-zinc-300 py-2 dark:border-zinc-800">
                {i.thumb_path && urls[i.thumb_path] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[i.thumb_path]} alt="" className="size-16 shrink-0 rounded object-cover" />
                ) : (
                  <span className="flex size-16 shrink-0 items-center justify-center rounded border border-zinc-300 text-xs text-zinc-500 dark:border-zinc-700">No photo</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{i.name}{i.quantity !== 1 && ` × ${i.quantity}`}</span>
                  <span className="block text-sm break-words text-zinc-500">
                    {tree.path(i.location_id)}
                    {i.purchase_date && ` · bought ${new Date(`${i.purchase_date}T00:00:00`).toLocaleDateString()}`}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{i.price === null ? "—" : money(value(i))}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!items.length && <p className="text-zinc-500">Add some items first.</p>}
    </>
  );
}
