"use client";

import { useData } from "@/lib/data";
import { HOME_WIDTH, homeLayout, ROOM_LABEL, roomLayout } from "@/lib/layout";
import type { Location } from "@/lib/types";
import { Block } from "./block";

/** The floor plan. `apply` lets an editor show positions that are still being saved. */
export function HomeMap({
  selected,
  onSelect = () => {},
  editable = false,
  onChange = () => {},
  apply = (l) => l,
  only,
}: {
  selected: string | null;
  onSelect?: (id: string | null) => void;
  editable?: boolean;
  onChange?: (id: string, rect: { x: number; y: number; w: number; h: number }) => void;
  apply?: (l: Location) => Location;
  /** Draw just this room, filling the width. */
  only?: string;
}) {
  const { tree } = useData();
  const rooms = tree.rooms.map(apply);
  const layout = homeLayout(rooms, (id) => tree.children(id).length);
  const one = only ? layout.get(only) : undefined;
  const width = one ? one.w : HOME_WIDTH;
  // Spare rows at the bottom give room to drag into while arranging.
  const height = one ? one.h : Math.max(4, ...[...layout.values()].map((r) => r.y + r.h)) + (editable ? 6 : 0);

  return (
    <div
      data-testid="home-map"
      className="relative w-full rounded-2xl bg-white shadow-sm dark:bg-zinc-900"
      style={{
        aspectRatio: `${width} / ${height}`,
        backgroundImage: editable
          ? "linear-gradient(to right, rgb(128 128 128 / .18) 1px, transparent 1px), linear-gradient(to bottom, rgb(128 128 128 / .18) 1px, transparent 1px)"
          : undefined,
        backgroundSize: `${100 / width}% ${100 / height}%`,
      }}
      onClick={() => onSelect(null)}
    >
      {rooms.filter((room) => !one || room.id === only).map((room) => {
        const saved = layout.get(room.id)!;
        const rect = one ? { ...saved, x: 0, y: 0 } : saved;
        const spots = tree.children(room.id).map(apply);
        const inside = roomLayout(spots, rect);
        return (
          <Block
            key={room.id}
            label={`Room ${room.name}`}
            rect={rect}
            bounds={{ w: width, h: height }}
            editable={editable}
            selected={selected === room.id}
            onSelect={() => onSelect(room.id)}
            onChange={(r) => onChange(room.id, r)}
            className="rounded-lg border-2 border-zinc-400 bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800"
          >
            <span className="block truncate px-1.5 text-sm leading-6 font-bold">{room.name}</span>
            {spots.map((spot) => (
              <Block
                key={spot.id}
                label={`Spot ${spot.name} in ${room.name}`}
                rect={inside.get(spot.id)!}
                bounds={{ w: rect.w, h: rect.h }}
                minY={ROOM_LABEL}
                editable={editable}
                selected={selected === spot.id}
                onSelect={() => onSelect(spot.id)}
                onChange={(r) => onChange(spot.id, r)}
                className={`flex items-center justify-center rounded-md border text-center text-xs leading-tight ${
                  selected === spot.id
                    ? "border-blue-700 bg-blue-600 font-bold text-white motion-safe:animate-pulse"
                    : "border-blue-300 bg-blue-100 dark:border-blue-800 dark:bg-blue-950"
                }`}
              >
                <span className="line-clamp-2 px-0.5 break-words">{spot.name}</span>
              </Block>
            ))}
          </Block>
        );
      })}
    </div>
  );
}
