"use client";

import Link from "next/link";
import { Search } from "@/components/search";
import { ItemList } from "@/components/ui";
import { useData } from "@/lib/data";

export default function Dashboard() {
  const { household, items, tree } = useData();
  const recent = [...items].sort((a, b) => b.moved_at.localeCompare(a.moved_at)).slice(0, 8);
  return (
    <>
      <h1 className="text-xl font-bold">{household.name}</h1>
      <Search>
        {!items.length && (
          <div className="card mt-3 p-4">
            <p className="mb-3">Nothing here yet. Add your first item, or load sample data from Settings.</p>
            <Link href="/items/new" className="btn-primary w-full">Add an item</Link>
          </div>
        )}
        <h2 className="mt-4 mb-2 text-lg font-bold">Rooms</h2>
        <ul className="grid grid-cols-2 gap-2">
          {tree.rooms.map((room) => (
            <li key={room.id}>
              <Link href={`/l/${room.id}`} className="card flex h-full min-h-20 flex-col justify-center p-3 active:opacity-70">
                <span className="font-semibold break-words">{room.name}</span>
                <span className="text-sm text-zinc-500">{tree.count(room.id)} {tree.count(room.id) === 1 ? "item" : "items"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {recent.length > 0 && (
          <>
            <h2 className="mt-5 mb-2 text-lg font-bold">Recently added or moved</h2>
            <ItemList items={recent} />
          </>
        )}
      </Search>
    </>
  );
}
