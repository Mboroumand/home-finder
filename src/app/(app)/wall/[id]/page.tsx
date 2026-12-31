"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Block } from "@/components/block";
import { LocationModal } from "@/components/locations";
import { PlacePanel } from "@/components/place-panel";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";
import { WALL_HEIGHT, WALL_WIDTH, wallLayout, wallOf } from "@/lib/layout";
import { usePositions, wallPatch, type Patch } from "@/lib/positions";
import { WALLS, type Location, type Wall } from "@/lib/types";

const LOOK: Record<string, string> = {
  shelf: "rounded-sm border-x-2 border-b-8 border-amber-700 bg-amber-50 dark:bg-amber-950",
  cabinet: "rounded-md border-4 border-stone-500 bg-stone-100 dark:bg-stone-800",
  drawer: "rounded-md border-2 border-t-8 border-stone-500 bg-stone-100 dark:bg-stone-800",
  pegboard:
    "rounded-md border-2 border-orange-700 bg-orange-100 bg-[radial-gradient(rgb(0_0_0/.3)_2px,transparent_2px)] bg-[size:14px_14px] dark:bg-orange-950",
  floor: "rounded-md border-2 border-dashed border-zinc-500 bg-zinc-200 dark:bg-zinc-800",
  other: "rounded-md border-2 border-blue-400 bg-blue-50 dark:bg-blue-950",
};

const title = (w: string) => w[0].toUpperCase() + w.slice(1);

function WallView({ room }: { room: Location }) {
  const { tree } = useData();
  const target = useSearchParams().get("loc");
  const targetChain = tree.chain(target);
  const { apply, save } = usePositions();
  const spots = tree.children(room.id).map(apply);
  const targetSpot = spots.find((s) => s.id === targetChain[1]?.id);

  const [wall, setWall] = useState<Wall>(targetSpot ? wallOf(targetSpot) : "back");
  const [selected, setSelected] = useState<string | null>(targetChain[2]?.id ?? targetChain[1]?.id ?? null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<{ kind: "spot" | "container"; parent: string } | null>(null);

  const here = spots.filter((s) => wallOf(s) === wall);
  const layoutOf = (list: Location[]) => wallLayout(list, (id) => tree.children(id).length);
  const layout = layoutOf(here);
  const height = Math.max(WALL_HEIGHT, ...[...layout.values()].map((r) => r.y + r.h));
  const active = selected ? tree.byId.get(selected) : undefined;
  const activeSpot = active && spots.find((s) => s.id === (active.kind === "container" ? active.parent_id : active.id));

  /** Positions for spots on a wall that were placed automatically. */
  const pinned = (list: Location[]): [string, Patch][] => {
    const auto = layoutOf(list);
    return list.filter((s) => s.wall_x === null).map((s) => [s.id, wallPatch(auto.get(s.id)!)]);
  };

  function arrange() {
    setEditing(true);
    save(WALLS.flatMap((w) => pinned(spots.filter((s) => wallOf(s) === w))));
  }

  function moveToWall(spot: Location, to: Wall) {
    // Find a free place on the new wall.
    const there = spots.filter((s) => wallOf(s) === to && s.id !== spot.id);
    const fresh = { ...spot, wall_x: null };
    const rect = layoutOf([...there, fresh]).get(spot.id)!;
    save([...pinned(there), [spot.id, { wall: to, ...wallPatch(rect) }]]);
    setWall(to);
  }

  return (
    <>
      <PageTitle sub={<Link href={`/map?loc=${room.id}`} className="py-2 underline">Home map</Link>}>{room.name} view</PageTitle>

      <div role="tablist" aria-label="Wall" className="mb-3 grid grid-cols-4 gap-1">
        {WALLS.map((w) => (
          <button
            key={w}
            role="tab"
            aria-selected={wall === w}
            className={`${wall === w ? "btn-primary" : "btn-plain"} px-1 text-sm`}
            onClick={() => { setWall(w); setSelected(null); }}
          >
            {title(w)} ({spots.filter((s) => wallOf(s) === w).length})
          </button>
        ))}
      </div>

      <div className="mb-3 flex gap-2">
        <button className={editing ? "btn-primary flex-1" : "btn-plain flex-1"} onClick={editing ? () => setEditing(false) : arrange}>
          {editing ? "Done" : "Arrange"}
        </button>
        <button className="btn-plain flex-1" onClick={() => setAdding({ kind: "spot", parent: room.id })}>Add spot</button>
      </div>
      {editing && <p className="mb-2 text-sm text-zinc-500">Tap a shelf or cabinet, then drag it. Drag the blue corner to resize.</p>}

      <div
        data-testid="wall"
        className="relative w-full rounded-t-2xl border-b-8 border-zinc-500 bg-white shadow-sm dark:bg-zinc-900"
        style={{ aspectRatio: `${WALL_WIDTH} / ${height}` }}
        onClick={() => setSelected(null)}
      >
        {!here.length && <p className="p-4 text-zinc-500">Nothing on the {wall} wall yet.</p>}
        {here.map((spot) => (
          <Block
            key={spot.id}
            label={`${title(spot.spot_type ?? "spot")} ${spot.name}`}
            rect={layout.get(spot.id)!}
            bounds={{ w: WALL_WIDTH, h: height }}
            editable={editing}
            selected={selected === spot.id}
            onSelect={() => setSelected(spot.id)}
            onChange={(r) => save([[spot.id, wallPatch(r)]])}
            className={LOOK[spot.spot_type ?? "other"]}
          >
            <span className="block truncate px-1 text-xs leading-5 font-bold">
              {spot.name}
              {tree.itemsAt(spot.id).length > 0 && <span className="font-normal"> · {tree.itemsAt(spot.id).length}</span>}
            </span>
            <span className="flex flex-wrap gap-1 px-1">
              {tree.children(spot.id).map((bin) => (
                <button
                  key={bin.id}
                  aria-label={`Bin ${bin.name}`}
                  aria-pressed={selected === bin.id}
                  disabled={editing}
                  onClick={(e) => { e.stopPropagation(); setSelected(bin.id); }}
                  className="flex h-8 min-w-8 items-center justify-center truncate rounded border border-zinc-500 bg-white px-1 text-xs font-bold disabled:pointer-events-none aria-pressed:bg-blue-600 aria-pressed:text-white aria-pressed:ring-4 aria-pressed:ring-blue-300 motion-safe:aria-pressed:animate-pulse dark:bg-zinc-700"
                >
                  {bin.bin_number ?? bin.name.slice(0, 6)}
                </button>
              ))}
            </span>
          </Block>
        ))}
      </div>
      <p className="mt-1 text-center text-xs text-zinc-500">Floor · {title(wall)} wall</p>

      {activeSpot && (
        <div className="mt-3 flex gap-2">
          <button className="btn-plain flex-1" onClick={() => setAdding({ kind: "container", parent: activeSpot.id })}>
            Add bin to {activeSpot.name}
          </button>
          {editing && (
            <select aria-label="Move to wall" className="field w-auto" value={wallOf(activeSpot)} onChange={(e) => moveToWall(activeSpot, e.target.value as Wall)}>
              {WALLS.map((w) => <option key={w} value={w}>{title(w)} wall</option>)}
            </select>
          )}
        </div>
      )}
      {!editing && selected && <PlacePanel id={selected} />}

      {adding && <LocationModal kind={adding.kind} parentId={adding.parent} onClose={() => setAdding(null)} />}
    </>
  );
}

export default function WallPage() {
  const { id } = useParams<{ id: string }>();
  const room = useData().tree.byId.get(id);
  if (room?.kind !== "room") return <p>That room no longer exists. <Link href="/map" className="underline">Home map</Link></p>;
  return (
    <Suspense>
      <WallView key={id} room={room} />
    </Suspense>
  );
}
