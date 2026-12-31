// Where things sit on the floor plan and wall views. Saved positions win;
// anything not placed yet is put in the first free space, so maps are never empty.
import { WALLS, type Location, type Wall } from "./types";

export type Rect = { x: number; y: number; w: number; h: number };

export const HOME_WIDTH = 12;
export const WALL_WIDTH = 12;
export const WALL_HEIGHT = 12;
/** The top row of each room holds its name. */
export const ROOM_LABEL = 1;

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function firstFree(taken: Rect[], w: number, h: number, width: number, fromY = 0, step = 0.5): Rect {
  for (let y = fromY; ; y += step) {
    for (let x = 0; x + w <= width; x += step) {
      const rect = { x, y, w, h };
      if (!taken.some((t) => overlaps(t, rect))) return rect;
    }
  }
}

/** Keeps a rectangle inside its parent. */
export function clamp(r: Rect, width: number, height = Infinity, minY = 0, minSize = 1): Rect {
  const w = Math.min(Math.max(r.w, minSize), width);
  const h = Math.min(Math.max(r.h, minSize), height - minY);
  return { x: Math.min(Math.max(r.x, 0), width - w), y: Math.min(Math.max(r.y, minY), height - h), w, h };
}

export const snap = (n: number, step = 0.5) => Math.round(n / step) * step;

const saved = (x: number | null, y: number | null, w: number | null, h: number | null): Rect | null =>
  x === null || y === null || w === null || h === null ? null : { x, y, w, h };

function arrange(
  list: Location[],
  savedRect: (l: Location) => Rect | null,
  place: (l: Location, taken: Rect[]) => Rect,
) {
  const out = new Map<string, Rect>();
  const taken: Rect[] = [];
  for (const l of list) {
    const rect = savedRect(l);
    if (rect) {
      out.set(l.id, rect);
      taken.push(rect);
    }
  }
  for (const l of list) {
    if (out.has(l.id)) continue;
    const rect = place(l, taken);
    out.set(l.id, rect);
    taken.push(rect);
  }
  return out;
}

export function homeLayout(rooms: Location[], spotCount: (roomId: string) => number) {
  return arrange(
    rooms,
    (r) => saved(r.map_x, r.map_y, r.map_w, r.map_h),
    (r, taken) => firstFree(taken, 6, Math.max(5, ROOM_LABEL + Math.ceil(spotCount(r.id) / 2) * 1.5), HOME_WIDTH),
  );
}

/** Spot positions are measured from the top left of their room. */
export function roomLayout(spots: Location[], room: Rect) {
  const out = arrange(
    spots,
    (s) => saved(s.map_x, s.map_y, s.map_w, s.map_h),
    (_, taken) => firstFree(taken, Math.min(3, room.w), 1.5, room.w, ROOM_LABEL),
  );
  for (const [id, rect] of out) out.set(id, clamp(rect, room.w, room.h, ROOM_LABEL));
  return out;
}

export const wallOf = (spot: Location): Wall => (spot.wall && WALLS.includes(spot.wall) ? spot.wall : "back");

/** Spots on one wall. y = 0 is the top of the wall; floor areas start at the bottom. */
export function wallLayout(spots: Location[], containerCount: (spotId: string) => number) {
  return arrange(
    spots,
    (s) => saved(s.wall_x, s.wall_y, s.wall_w, s.wall_h),
    (s, taken) => {
      const rows = Math.ceil(containerCount(s.id) / 4);
      if (s.spot_type === "floor") return firstFree(taken, 6, Math.max(2, 1 + rows * 1.2), WALL_WIDTH, WALL_HEIGHT - 2.5);
      const base = s.spot_type === "cabinet" || s.spot_type === "pegboard" ? 3.5 : 2.5;
      return firstFree(taken, 6, Math.max(base, snap(1 + rows * 1.2)), WALL_WIDTH);
    },
  );
}
