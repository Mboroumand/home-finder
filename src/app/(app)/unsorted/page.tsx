"use client";

import Link from "next/link";
import { ItemList, PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

export default function Unsorted() {
  const { tree } = useData();
  return (
    <>
      <PageTitle>Unsorted</PageTitle>
      <p className="mb-3 text-zinc-500">Items without a place. Open one and tap Move.</p>
      <ItemList items={tree.itemsAt(null)} showPath={false} empty="All sorted." />
      <Link href="/items/new?loc=unsorted" className="btn-plain mt-4 w-full">Add an unsorted item</Link>
    </>
  );
}
