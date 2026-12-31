"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { HomeMap } from "@/components/home-map";
import { PlacePanel } from "@/components/place-panel";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";
import { homeLayout, roomLayout } from "@/lib/layout";
import { mapPatch, usePositions, type Patch } from "@/lib/positions";

function MapView() {
  const { tree, items } = useData();
  const params = useSearchParams();
  const item = items.find((i) => i.id === params.get("item"));
  const target = item?.location_id ?? params.get("loc");
  // A container is not drawn on the floor plan, so its spot is highlighted.
  const chain = tree.chain(target);
  const [selected, setSelected] = useState<string | null>(chain[1]?.id ?? chain[0]?.id ?? null);
  const [editing, setEditing] = useState(false);
  const { apply, save } = usePositions();

  useEffect(() => {
    if (params.has("item") || params.has("loc")) document.querySelector('[data-testid="home-map"] [aria-pressed="true"]')?.scrollIntoView({ block: "center" });
  }, [params]);

  function arrange() {
    // Fix every automatic position first, so moving one room does not reshuffle the rest.
    const rooms = tree.rooms.map(apply);
    const layout = homeLayout(rooms, (id) => tree.children(id).length);
    const changes: [string, Patch][] = [];
    for (const room of rooms) {
      if (room.map_x === null) changes.push([room.id, mapPatch(layout.get(room.id)!)]);
      const spots = tree.children(room.id).map(apply);
      const inside = roomLayout(spots, layout.get(room.id)!);
      for (const spot of spots) if (spot.map_x === null) changes.push([spot.id, mapPatch(inside.get(spot.id)!)]);
    }
    setEditing(true);
    save(changes);
  }

  const garage = tree.rooms.find((r) => /garage/i.test(r.name));

  return (
    <>
      <PageTitle>Home map</PageTitle>
      <div className="mb-3 flex gap-2">
        <button className={editing ? "btn-primary flex-1" : "btn-plain flex-1"} onClick={editing ? () => setEditing(false) : arrange}>
          {editing ? "Done" : "Arrange"}
        </button>
        {garage && !editing && <Link href={`/wall/${garage.id}`} className="btn-plain flex-1">{garage.name} view</Link>}
      </div>
      {editing && (
        <p className="mb-2 text-sm text-zinc-500">
          Tap a room or spot, then drag it. Drag the blue corner to resize. Changes save by themselves.
        </p>
      )}
      {item && chain.length > 0 && (
        <p className="card mb-3 p-3">
          <Link href={`/items/${item.id}`} className="font-bold underline">{item.name}</Link> is in{" "}
          <span className="font-semibold">{tree.path(item.location_id)}</span>
        </p>
      )}
      <HomeMap selected={selected} onSelect={setSelected} editable={editing} apply={apply} onChange={(id, r) => save([[id, mapPatch(r)]])} />
      {!editing && selected && <PlacePanel id={selected} highlight={item?.id} />}
      {!editing && !selected && <p className="mt-3 text-zinc-500">Tap a room or a storage spot to see what is inside.</p>}
    </>
  );
}

export default function MapPage() {
  return (
    <Suspense>
      <MapView />
    </Suspense>
  );
}
