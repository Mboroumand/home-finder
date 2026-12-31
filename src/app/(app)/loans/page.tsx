"use client";

import { ItemList, PageTitle } from "@/components/ui";
import { isoDay } from "@/lib/alerts";
import { useData } from "@/lib/data";

export default function Loans() {
  const { items, loans } = useData();
  // Soonest due first; loans with no due date last.
  const list = [...loans]
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .flatMap((l) => items.filter((i) => i.id === l.item_id));
  return (
    <>
      <PageTitle>Checked out</PageTitle>
      <p className="mb-3 text-zinc-500">To lend something, open the item and tap Check out.</p>
      <ItemList
        items={list}
        empty="Nothing is checked out."
        note={(i) => {
          const due = loans.find((l) => l.item_id === i.id)!.due_date;
          if (!due) return "No due date";
          return `Due ${new Date(`${due}T00:00:00`).toLocaleDateString()}${due < isoDay() ? " · overdue" : ""}`;
        }}
      />
    </>
  );
}
