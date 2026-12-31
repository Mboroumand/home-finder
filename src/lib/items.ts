import { removeFiles } from "./files";
import { supabase } from "./supabase";
import type { Item } from "./types";

// Long id lists are sent in pieces so the request address does not get too long.
export function chunks<T>(list: T[], size = 100) {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

export async function updateItems(ids: string[], patch: Partial<Item>) {
  for (const part of chunks(ids)) {
    const { error } = await supabase().from("items").update(patch).in("id", part);
    if (error) throw error;
  }
}

/** Deletes items along with their photos, receipts and manuals. */
export async function removeItems(items: Item[]) {
  for (const part of chunks(items)) {
    const ids = part.map((i) => i.id);
    const files = await supabase().from("attachments").select("file_path").in("item_id", ids);
    if (files.error) throw files.error;
    const { error } = await supabase().from("items").delete().in("id", ids);
    if (error) throw error;
    await removeFiles([...part.flatMap((i) => [i.photo_path, i.thumb_path]), ...files.data.map((f) => f.file_path)]);
  }
}
