import { isoDay } from "./alerts";
import { DISPOSITIONS, type Disposition, type Item } from "./types";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  // Some spreadsheets use semicolons; go by the header line.
  const header = src.slice(0, src.search(/\r|\n|$/));
  const sep = !header.includes(",") && header.includes(";") ? ";" : ",";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') cell += src[++i];
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

// Spreadsheets run cells that start like this as formulas, so they are prefixed with '.
const RISKY = /^[=+\-@\t\r]/;

export function toCsv(rows: (string | number | null)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          let s = v === null ? "" : String(v);
          if (typeof v === "string" && RISKY.test(s)) s = `'${s}`;
          return /[",;\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");
}

export const COLUMNS = [
  "name", "location", "category", "quantity", "min_quantity", "tags", "other_names",
  "owner", "notes", "price", "purchase_date", "warranty_date", "expiry_date", "disposition",
] as const;

export function itemsToCsv(items: Item[], path: (id: string | null) => string) {
  return toCsv([
    [...COLUMNS],
    ...items.map((i) =>
      COLUMNS.map((c) => {
        if (c === "location") return path(i.location_id);
        const v = i[c];
        return Array.isArray(v) ? v.join("; ") : v;
      }),
    ),
  ]);
}

export type ImportRow = {
  line: number;
  /** Room, spot, container. Empty means Unsorted. */
  place: string[];
  fields: {
    name: string;
    category: string | null;
    quantity: number;
    min_quantity: number | null;
    tags: string[];
    other_names: string[];
    owner: string | null;
    notes: string | null;
    price: number | null;
    purchase_date: string | null;
    warranty_date: string | null;
    expiry_date: string | null;
    disposition: Disposition | null;
  };
};

export function readImport(text: string): { rows: ImportRow[]; errors: string[] } {
  const [header, ...body] = parseCsv(text);
  const columns = (header ?? []).map((h) => h.trim().toLowerCase().replaceAll(" ", "_"));
  if (!columns.includes("name")) return { rows: [], errors: ["The first line must have a column called name."] };

  const rows: ImportRow[] = [];
  const errors: string[] = [];
  body.forEach((cells, index) => {
    const line = index + 2;
    const problems: string[] = [];
    const get = (c: (typeof COLUMNS)[number]) => {
      const v = (cells[columns.indexOf(c)] ?? "").trim();
      return v.startsWith("'") && RISKY.test(v.slice(1)) ? v.slice(1) : v;
    };
    const text = (c: (typeof COLUMNS)[number]) => get(c) || null;
    const list = (c: (typeof COLUMNS)[number]) => get(c).split(";").map((s) => s.trim()).filter(Boolean);
    const num = (c: (typeof COLUMNS)[number]) => {
      if (!get(c)) return null;
      const n = Number(get(c));
      if (!Number.isFinite(n) || n < 0) problems.push(`${c} "${get(c)}" is not a number`);
      return n;
    };
    const date = (c: (typeof COLUMNS)[number]) => {
      const v = get(c);
      if (!v) return null;
      const real = /^\d{4}-\d{2}-\d{2}$/.test(v) && isoDay(new Date(`${v}T12:00:00`)) === v;
      if (!real) problems.push(`${c} "${v}" must look like 2027-03-31`);
      return v;
    };

    const location = get("location");
    const place = !location || /^unsorted$/i.test(location) ? [] : location.split(">").map((s) => s.trim());
    if (place.length > 3 || place.some((p) => !p)) problems.push(`location "${location}" must be Room > Spot > Container`);
    const disposition = get("disposition").toLowerCase() as Disposition;
    if (disposition && !DISPOSITIONS.includes(disposition)) problems.push(`disposition must be ${DISPOSITIONS.join(", ")}`);
    if (!get("name")) problems.push("name is empty");

    const fields = {
      name: get("name"),
      category: text("category"),
      quantity: num("quantity") ?? 1,
      min_quantity: num("min_quantity"),
      tags: list("tags"),
      other_names: list("other_names"),
      owner: text("owner"),
      notes: text("notes"),
      price: num("price"),
      purchase_date: date("purchase_date"),
      warranty_date: date("warranty_date"),
      expiry_date: date("expiry_date"),
      disposition: disposition || null,
    };
    if (problems.length) errors.push(`Line ${line}: ${problems.join("; ")}`);
    else rows.push({ line, place, fields });
  });
  return { rows, errors };
}
