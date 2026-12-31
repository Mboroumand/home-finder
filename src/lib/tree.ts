import type { Item, Location } from "./types";

export function buildTree(locations: Location[], items: Item[]) {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const kids = new Map<string | null, Location[]>();
  for (const l of [...locations].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, undefined, { numeric: true }),
  )) {
    const list = kids.get(l.parent_id) ?? [];
    list.push(l);
    kids.set(l.parent_id, list);
  }
  const children = (id: string | null) => kids.get(id) ?? [];

  /** Room first, the location itself last. */
  const chain = (id: string | null): Location[] => {
    const out: Location[] = [];
    for (let l = id ? byId.get(id) : undefined; l; l = l.parent_id ? byId.get(l.parent_id) : undefined) {
      out.unshift(l);
    }
    return out;
  };
  const path = (id: string | null) => chain(id).map((l) => l.name).join(" > ") || "Unsorted";
  const subtree = (id: string): string[] => [id, ...children(id).flatMap((c) => subtree(c.id))];

  const direct = new Map<string | null, Item[]>();
  for (const item of items) {
    const list = direct.get(item.location_id) ?? [];
    list.push(item);
    direct.set(item.location_id, list);
  }
  const itemsAt = (id: string | null) =>
    [...(direct.get(id) ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const count = (id: string) => subtree(id).reduce((n, l) => n + (direct.get(l)?.length ?? 0), 0);

  return { byId, children, chain, path, subtree, itemsAt, count, rooms: children(null) };
}

export type Tree = ReturnType<typeof buildTree>;
