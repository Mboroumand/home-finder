import { describe, expect, it } from "vitest";
import { findAlerts } from "./alerts";
import { itemsToCsv, parseCsv, readImport, toCsv } from "./csv";
import { similarName } from "./duplicates";
import type { Item, Loan } from "./types";

const item = (extra: Partial<Item>) =>
  ({
    name: "x", location_id: null, category: null, quantity: 1, min_quantity: null, tags: [], other_names: [],
    owner: null, notes: null, price: null, purchase_date: null, warranty_date: null, expiry_date: null,
    disposition: null, ...extra,
  }) as Item;

describe("csv", () => {
  it("reads quotes, commas, line breaks and semicolon files", () => {
    expect(parseCsv('name,notes\r\n"Nuts, bolts","say ""hi""\nagain"\n\n')).toEqual([["name", "notes"], ["Nuts, bolts", 'say "hi"\nagain']]);
    expect(parseCsv("name;quantity\nTape;2")).toEqual([["name", "quantity"], ["Tape", "2"]]);
  });

  it("stops cells being run as formulas", () => {
    expect(toCsv([["=1+1", "-x", -2]])).toBe("'=1+1,'-x,-2");
  });

  it("round-trips an export", () => {
    const csv = itemsToCsv(
      [item({ name: "=Odd, name", tags: ["a", "b"], quantity: 3, price: 2.5, expiry_date: "2027-01-31" })],
      () => "Garage > Shelf B > Bin 04",
    );
    const { rows, errors } = readImport(csv);
    expect(errors).toEqual([]);
    expect(rows[0].place).toEqual(["Garage", "Shelf B", "Bin 04"]);
    expect(rows[0].fields).toMatchObject({ name: "=Odd, name", tags: ["a", "b"], quantity: 3, price: 2.5, expiry_date: "2027-01-31" });
  });

  it("reports bad rows with their line number", () => {
    const { rows, errors } = readImport("name,location,quantity,expiry_date\nOk,Unsorted,,\n,Garage,,\nBad,A > B > C > D,lots,31/12/2027\nBad date,,,2027-02-30");
    expect(rows.map((r) => r.fields.name)).toEqual(["Ok"]);
    expect(errors).toHaveLength(3);
    expect(errors[1]).toContain("Line 4");
  });

  it("needs a name column", () => expect(readImport("thing\nx").errors).toHaveLength(1));
});

describe("duplicates", () => {
  it.each([["Drill bit", "drill bits"], ["Bits, drill", "Drill bits"], ["Thermometer", "Thermomter"]])("%s ~ %s", (a, b) =>
    expect(similarName(a, b)).toBe(true));
  it.each([["Drill", "Drill bits"], ["Size 4 nappies", "Size 5 nappies"], ["Cat", "Car"], ["", ""]])("%s differs from %s", (a, b) =>
    expect(similarName(a, b)).toBe(false));
});

describe("alerts", () => {
  it("finds low stock, expiry, warranty and overdue loans", () => {
    const found = findAlerts(
      [
        item({ name: "low", quantity: 2, min_quantity: 2 }),
        item({ name: "fine", quantity: 3, min_quantity: 2 }),
        item({ name: "expired", expiry_date: "2026-12-01" }),
        item({ name: "soon", expiry_date: "2027-01-30" }),
        item({ name: "later", expiry_date: "2027-02-15" }),
        item({ name: "warranty", warranty_date: "2027-01-05" }),
        item({ name: "lapsed", warranty_date: "2026-11-01" }),
      ],
      [{ id: "1", due_date: "2026-12-30" } as Loan, { id: "2", due_date: "2026-12-31" } as Loan, { id: "3", due_date: null } as Loan],
      new Date(2026, 11, 31, 23),
    );
    expect(found.low.map((i) => i.name)).toEqual(["low"]);
    expect(found.expiring.map((i) => i.name)).toEqual(["expired", "soon"]);
    expect(found.warranty.map((i) => i.name)).toEqual(["warranty"]);
    expect(found.overdue.map((l) => l.id)).toEqual(["1"]);
  });
});
