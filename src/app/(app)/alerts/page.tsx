"use client";

import Link from "next/link";
import { ItemList, PageTitle } from "@/components/ui";
import { findAlerts, SOON_DAYS } from "@/lib/alerts";
import { useData } from "@/lib/data";

const day = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString();

export default function Alerts() {
  const { items, loans } = useData();
  const found = findAlerts(items, loans);
  const overdue = found.overdue.flatMap((l) => items.filter((i) => i.id === l.item_id));
  const sections = [
    { id: "overdue", title: "Overdue loans", list: overdue, note: (id: string) => `Due ${day(found.overdue.find((l) => l.item_id === id)!.due_date!)}` },
    { id: "expiring", title: `Expired or expiring in ${SOON_DAYS} days`, list: found.expiring, note: (id: string) => `Expires ${day(items.find((i) => i.id === id)!.expiry_date!)}` },
    { id: "warranty", title: `Warranty ending in ${SOON_DAYS} days`, list: found.warranty, note: (id: string) => `Warranty until ${day(items.find((i) => i.id === id)!.warranty_date!)}` },
  ];
  return (
    <>
      <PageTitle>Alerts</PageTitle>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="mb-5 scroll-mt-4">
          <h2 className="mb-2 text-lg font-bold">{s.title}</h2>
          <ItemList items={s.list} note={(i) => s.note(i.id)} empty="Nothing here." />
        </section>
      ))}
      <Link href="/shopping" className="btn-plain w-full">Low stock is on the shopping list ({found.low.length})</Link>
    </>
  );
}
