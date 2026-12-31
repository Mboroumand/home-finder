"use client";

import { useParams } from "next/navigation";
import { ItemForm } from "@/components/item-form";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

export default function EditItem() {
  const { id } = useParams<{ id: string }>();
  const item = useData().items.find((i) => i.id === id);
  if (!item) return <p>That item no longer exists.</p>;
  return (
    <>
      <PageTitle>Edit item</PageTitle>
      <ItemForm item={item} />
    </>
  );
}
