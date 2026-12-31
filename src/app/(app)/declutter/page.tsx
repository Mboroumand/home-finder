"use client";

import { useState } from "react";
import { BulkItems } from "@/components/bulk-items";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";
import { DISPOSITIONS, type Disposition } from "@/lib/types";

export default function Declutter() {
  const { items } = useData();
  const [tab, setTab] = useState<Disposition>("donate");
  const of = (d: Disposition) => items.filter((i) => i.disposition === d).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PageTitle>Declutter</PageTitle>
      <p className="mb-3 text-zinc-500">
        Mark things from an item page, or use “Select several” in any list. Once they have left the house, remove them here.
      </p>
      <div role="tablist" aria-label="Declutter list" className="mb-3 grid grid-cols-4 gap-1">
        {DISPOSITIONS.map((d) => (
          <button key={d} role="tab" aria-selected={tab === d} className={`${tab === d ? "btn-primary" : "btn-plain"} px-1 text-sm capitalize`} onClick={() => setTab(d)}>
            {d} ({of(d).length})
          </button>
        ))}
      </div>
      <BulkItems key={tab} items={of(tab)} allowRemove={tab !== "keep"} empty="Nothing on this list." />
    </>
  );
}
