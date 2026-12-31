"use client";

import Link from "next/link";
import { BulkItems } from "@/components/bulk-items";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

export default function Unsorted() {
  const { tree } = useData();
  return (
    <>
      <PageTitle>Unsorted</PageTitle>
      <p className="mb-3 text-zinc-500">Items without a place. Open one, or select several, to move them.</p>
      <BulkItems items={tree.itemsAt(null)} showPath={false} empty="All sorted." />
      <Link href="/items/new?loc=unsorted" className="btn-plain mt-4 w-full">Add an unsorted item</Link>
    </>
  );
}
