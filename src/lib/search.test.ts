import { describe, expect, it } from "vitest";
import { prepare, search } from "./search";

const doc = (name: string, extra: string[] = []) => ({
  value: name,
  fields: [{ text: name, weight: 10 }, ...extra.map((text) => ({ text, weight: 4 }))],
});

const index = prepare([
  doc("Drill bits", ["Tools", "Garage Shelf B Bin 04"]),
  doc("Cordless drill", ["driver"]),
  doc("Christmas lights", ["xmas", "fairy lights"]),
  doc("Thermometer"),
  doc("Scissors"),
  doc("Crème brûlée torch"),
]);

describe("search", () => {
  it.each([
    ["driil bits", "Drill bits"],
    ["dril bts", "Drill bits"],
    ["scisors", "Scissors"],
    ["sicssors", "Scissors"],
    ["thermomiter", "Thermometer"],
    ["chrismas", "Christmas lights"],
    ["xmas", "Christmas lights"],
    ["creme", "Crème brûlée torch"],
    ["bin 4", "Drill bits"],
  ])("finds %s", (q, expected) => expect(search(index, q)[0]).toBe(expected));

  it("narrows as more words are typed", () => expect(search(index, "drill bit")).toEqual(["Drill bits"]));
  it("returns nothing for nonsense", () => expect(search(index, "zebra")).toEqual([]));
  it("does not confuse bin numbers", () => expect(search(index, "bin 5")).toEqual([]));
  it("returns nothing for an empty query", () => expect(search(index, "  ")).toEqual([]));
});
