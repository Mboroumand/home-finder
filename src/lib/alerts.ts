import type { Item, Loan } from "./types";

export const SOON_DAYS = 30;

/** A date as YYYY-MM-DD in the phone's own time zone. */
export function isoDay(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const isLow = (i: Item) => i.min_quantity !== null && i.quantity <= i.min_quantity;

export function findAlerts(items: Item[], loans: Loan[], now = new Date()) {
  const today = isoDay(now);
  const soon = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + SOON_DAYS));
  const byDate = (key: "expiry_date" | "warranty_date", keep: (d: string) => boolean) =>
    items.filter((i) => i[key] && keep(i[key])).sort((a, b) => a[key]!.localeCompare(b[key]!));
  return {
    low: items.filter(isLow),
    expiring: byDate("expiry_date", (d) => d <= soon), // includes already expired
    warranty: byDate("warranty_date", (d) => d >= today && d <= soon),
    overdue: loans.filter((l) => l.due_date !== null && l.due_date < today),
  };
}
