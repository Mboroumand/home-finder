"use client";

import { useState } from "react";
import { LocationList, LocationModal } from "@/components/locations";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

export default function Rooms() {
  const { tree } = useData();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageTitle>Rooms</PageTitle>
      <LocationList locations={tree.rooms} />
      <button className="btn-primary mt-4 w-full" onClick={() => setAdding(true)}>Add a room</button>
      {adding && <LocationModal kind="room" parentId={null} onClose={() => setAdding(false)} />}
    </>
  );
}
