import type { ImportRow } from "./csv";
import { supabase } from "./supabase";
import type { Tree } from "./tree";
import type { Item, Kind } from "./types";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** What an import would do: which rows are new, and which places must be created. */
export function planImport(rows: ImportRow[], tree: Tree, items: Item[], skipExisting: boolean) {
  const newPlaces = new Map<string, string>();
  const find = (place: string[]) => {
    let parent: string | null = null;
    for (const [depth, name] of place.entries()) {
      const found: string | undefined = tree.children(parent).find((l) => same(l.name, name))?.id;
      if (!found) {
        for (let d = depth; d < place.length; d++) {
          const path = place.slice(0, d + 1).join(" > ");
          if (!newPlaces.has(path.toLowerCase())) newPlaces.set(path.toLowerCase(), path);
        }
        return undefined;
      }
      parent = found;
    }
    return parent;
  };
  const adding: ImportRow[] = [];
  let skipped = 0;
  for (const row of rows) {
    const id = find(row.place);
    const exists = id !== undefined && items.some((i) => i.location_id === id && same(i.name, row.fields.name));
    if (skipExisting && exists) skipped++;
    else adding.push(row);
  }
  return { adding, skipped, newPlaces: [...newPlaces.values()] };
}

export async function runImport(rows: ImportRow[], tree: Tree, householdId: string) {
  const made = new Map<string, string>();
  async function placeId(place: string[]) {
    let parent: string | null = null;
    for (const [depth, name] of place.entries()) {
      const key = place.slice(0, depth + 1).join(">").toLowerCase();
      let id: string | undefined = made.get(key) ?? tree.children(parent).find((l) => same(l.name, name))?.id;
      if (!id) {
        const kind: Kind = (["room", "spot", "container"] as const)[depth];
        const bin = kind === "container" ? name.match(/^bin\s*(\d{1,6})$/i)?.[1] : undefined;
        const { data, error }: { data: { id: string } | null; error: { message: string } | null } = await supabase()
          .from("locations")
          .insert({
            household_id: householdId,
            parent_id: parent,
            kind,
            name,
            spot_type: kind === "spot" ? "other" : null,
            bin_number: bin ? Number(bin) : null,
            sort_order: 100,
          })
          .select("id")
          .single();
        if (error) throw error;
        id = data!.id;
      }
      made.set(key, id);
      parent = id;
    }
    return parent;
  }

  const records = [];
  for (const row of rows) records.push({ ...row.fields, household_id: householdId, location_id: await placeId(row.place) });
  // One request, so either every item is added or none are.
  const { error } = await supabase().from("items").insert(records);
  if (error) throw error;
}
