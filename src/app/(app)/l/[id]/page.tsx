"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { BulkItems } from "@/components/bulk-items";
import { DeleteLocationModal, LocationList, LocationModal, NOUN } from "@/components/locations";
import { ItemList, PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

export default function LocationPage() {
  const { id } = useParams<{ id: string }>();
  const { tree } = useData();
  const router = useRouter();
  const [modal, setModal] = useState<"add" | "edit" | "delete" | null>(null);
  const [selecting, setSelecting] = useState(false);
  const location = tree.byId.get(id);

  if (!location) return <p>That place no longer exists. <Link className="underline" href="/rooms">See all rooms</Link></p>;

  const childKind = location.kind === "room" ? "spot" : location.kind === "spot" ? "container" : null;
  const children = tree.children(id);
  const direct = tree.itemsAt(id);
  // Everything below this place, grouped by where it sits.
  const groups = tree.subtree(id).slice(1).filter((child) => tree.itemsAt(child).length > 0);

  return (
    <>
      <PageTitle
        sub={
          <>
            <Link href="/rooms" className="py-2 underline">Rooms</Link>
            {tree.chain(id).slice(0, -1).map((l) => (
              <Fragment key={l.id}>
                <span>›</span>
                <Link href={`/l/${l.id}`} className="py-2 underline">{l.name}</Link>
              </Fragment>
            ))}
          </>
        }
      >
        {location.name}
      </PageTitle>

      <div className="mb-4 flex gap-2">
        <Link href={`/items/new?loc=${id}`} className="btn-primary flex-1">Add item here</Link>
        <button className="btn-plain" onClick={() => setModal("edit")}>Edit</button>
        <button className="btn-danger" onClick={() => setModal("delete")}>Delete</button>
      </div>

      <div className="mb-4 flex gap-2">
        <Link href={`/map?loc=${id}`} className="btn-plain flex-1">Show on map</Link>
        <Link href={`/wall/${tree.chain(id)[0].id}${location.kind === "room" ? "" : `?loc=${id}`}`} className="btn-plain flex-1">
          Wall view
        </Link>
        {location.kind !== "room" && <Link href={`/labels?loc=${id}`} className="btn-plain flex-1">QR label</Link>}
      </div>

      {childKind && (
        <section className="mb-5">
          <h2 className="mb-2 text-lg font-bold">{childKind === "spot" ? "Storage spots" : "Containers"}</h2>
          <LocationList locations={children} />
          <button className="btn-plain mt-2 w-full" onClick={() => setModal("add")}>Add a {NOUN[childKind]}</button>
        </section>
      )}

      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Items ({tree.count(id)})</h2>
        {tree.count(id) > 1 && (
          <button className="btn-plain" onClick={() => setSelecting(!selecting)}>{selecting ? "Done" : "Select several"}</button>
        )}
      </div>
      {selecting ? (
        <BulkItems items={tree.subtree(id).flatMap((l) => tree.itemsAt(l))} startSelecting onDone={() => setSelecting(false)} />
      ) : (
        <ItemList items={direct} showPath={false} />
      )}
      {!selecting && groups.map((child) => (
        <section key={child} className="mt-3">
          <h3 className="mb-1 text-sm font-semibold text-zinc-500">
            {tree.chain(child).slice(tree.chain(id).length).map((l) => l.name).join(" > ")}
          </h3>
          <ItemList items={tree.itemsAt(child)} showPath={false} />
        </section>
      ))}
      {!tree.count(id) && <p className="text-zinc-500">No items here yet.</p>}

      {modal === "add" && childKind && <LocationModal kind={childKind} parentId={id} onClose={() => setModal(null)} />}
      {modal === "edit" && <LocationModal existing={location} kind={location.kind} parentId={location.parent_id} onClose={() => setModal(null)} />}
      {modal === "delete" && (
        <DeleteLocationModal
          location={location}
          onClose={() => setModal(null)}
          onDeleted={() => router.replace(location.parent_id ? `/l/${location.parent_id}` : "/rooms")}
        />
      )}
    </>
  );
}
