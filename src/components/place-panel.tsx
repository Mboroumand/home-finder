"use client";

import Link from "next/link";
import { useData } from "@/lib/data";
import { ItemList } from "./ui";

/** What is inside the place tapped on a map. */
export function PlacePanel({ id, highlight, children }: { id: string; highlight?: string | null; children?: React.ReactNode }) {
  const { tree, items } = useData();
  const location = tree.byId.get(id);
  if (!location) return null;
  const inside = new Set(tree.subtree(id));
  const found = items
    .filter((i) => i.location_id && inside.has(i.location_id))
    .sort((a, b) => Number(b.id === highlight) - Number(a.id === highlight) || a.name.localeCompare(b.name));

  return (
    <section aria-live="polite" className="mt-4">
      <h2 className="text-lg font-bold break-words">{tree.path(id)}</h2>
      <p className="mb-2 text-sm text-zinc-500">{found.length} {found.length === 1 ? "item" : "items"}</p>
      <div className="mb-3 flex gap-2">
        <Link href={`/l/${id}`} className="btn-plain flex-1">Open</Link>
        {location.kind !== "container" && (
          <Link href={`/wall/${tree.chain(id)[0].id}${location.kind === "spot" ? `?loc=${id}` : ""}`} className="btn-plain flex-1">
            Wall view
          </Link>
        )}
        {children}
      </div>
      <ItemList items={found} empty="Nothing here yet." />
    </section>
  );
}
