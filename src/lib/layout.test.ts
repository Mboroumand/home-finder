import { describe, expect, it } from "vitest";
import { clamp, firstFree, homeLayout, roomLayout, wallLayout, type Rect } from "./layout";
import type { Location } from "./types";

const loc = (id: string, extra: Partial<Location> = {}) =>
  ({
    id,
    map_x: null, map_y: null, map_w: null, map_h: null,
    wall: null, wall_x: null, wall_y: null, wall_w: null, wall_h: null,
    spot_type: "shelf",
    ...extra,
  }) as Location;

const overlapping = (rects: Rect[]) =>
  rects.some((a, i) => rects.slice(i + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));

describe("layout", () => {
  it("places new rooms without overlapping", () => {
    const rects = [...homeLayout(Array.from({ length: 8 }, (_, i) => loc(`r${i}`)), () => 0).values()];
    expect(overlapping(rects)).toBe(false);
    expect(rects.every((r) => r.x + r.w <= 12)).toBe(true);
  });

  it("keeps saved positions and fills around them", () => {
    const layout = homeLayout([loc("new"), loc("old", { map_x: 0, map_y: 0, map_w: 6, map_h: 5 })], () => 0);
    expect(layout.get("old")).toEqual({ x: 0, y: 0, w: 6, h: 5 });
    expect(layout.get("new")).toEqual({ x: 6, y: 0, w: 6, h: 5 });
  });

  it("fits spots inside a room, below its name", () => {
    const room = { x: 0, y: 0, w: 6, h: 6 };
    const rects = [...roomLayout([loc("a"), loc("b"), loc("c"), loc("d")], room).values()];
    expect(overlapping(rects)).toBe(false);
    expect(rects.every((r) => r.y >= 1 && r.x + r.w <= 6 && r.y + r.h <= 6)).toBe(true);
  });

  it("pulls spots back inside a room that shrank", () => {
    const rect = roomLayout([loc("a", { map_x: 8, map_y: 8, map_w: 3, map_h: 2 })], { x: 0, y: 0, w: 4, h: 4 }).get("a");
    expect(rect).toEqual({ x: 1, y: 2, w: 3, h: 2 });
  });

  it("puts floor areas at the bottom of the wall", () => {
    const layout = wallLayout([loc("shelf"), loc("floor", { spot_type: "floor" })], () => 0);
    expect(layout.get("shelf")!.y).toBe(0);
    expect(layout.get("floor")!.y).toBeGreaterThanOrEqual(9);
  });

  it("clamps and finds free space", () => {
    expect(clamp({ x: -2, y: -1, w: 20, h: 0 }, 12)).toEqual({ x: 0, y: 0, w: 12, h: 1 });
    expect(firstFree([{ x: 0, y: 0, w: 12, h: 2 }], 2, 2, 12)).toEqual({ x: 0, y: 2, w: 2, h: 2 });
  });
});
