"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ItemForm } from "@/components/item-form";
import { PageTitle } from "@/components/ui";

function NewItem() {
  return <ItemForm initialLocation={useSearchParams().get("loc")} />;
}

export default function Page() {
  return (
    <>
      <PageTitle>Add an item</PageTitle>
      <Suspense>
        <NewItem />
      </Suspense>
    </>
  );
}
