"use client";

import { useState } from "react";
import { useData } from "./data";
import type { Rect } from "./layout";
import { supabase } from "./supabase";
import type { Location } from "./types";

export type Patch = Partial<Pick<Location, "map_x" | "map_y" | "map_w" | "map_h" | "wall" | "wall_x" | "wall_y" | "wall_w" | "wall_h">>;

export const mapPatch = (r: Rect): Patch => ({ map_x: r.x, map_y: r.y, map_w: r.w, map_h: r.h });
export const wallPatch = (r: Rect): Patch => ({ wall_x: r.x, wall_y: r.y, wall_w: r.w, wall_h: r.h });

/** Saves positions, showing them at once instead of waiting for the server. */
export function usePositions() {
  const { tree, refresh } = useData();
  const [patches, setPatches] = useState<Record<string, Patch>>({});

  const apply = (l: Location): Location => ({ ...l, ...patches[l.id] });

  async function save(changes: [id: string, patch: Patch][]) {
    if (!changes.length) return;
    setPatches((old) => {
      const next = { ...old };
      for (const [id, patch] of changes) next[id] = { ...next[id], ...patch };
      return next;
    });
    const results = await Promise.all(
      changes.filter(([id]) => tree.byId.has(id)).map(([id, patch]) => supabase().from("locations").update(patch).eq("id", id)),
    );
    const failed = results.find((r) => r.error);
    if (failed) {
      setPatches({});
      alert(`Could not save the layout: ${failed.error!.message}`);
    }
    await refresh();
  }

  return { apply, save };
}
