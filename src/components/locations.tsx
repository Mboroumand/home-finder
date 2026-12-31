"use client";

import Link from "next/link";
import { useState } from "react";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { SPOT_TYPES, type Kind, type Location } from "@/lib/types";
import { LocationSelect } from "./location-select";
import { Modal } from "./ui";

export const NOUN: Record<Kind, string> = { room: "room", spot: "storage spot", container: "container" };

/** Add a room, spot or container, or edit an existing one. */
export function LocationModal({
  existing,
  kind,
  parentId,
  onClose,
}: {
  existing?: Location;
  kind: Kind;
  parentId: string | null;
  onClose: () => void;
}) {
  const { household, tree, refresh } = useData();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    const row = {
      name: String(data.get("name")).trim(),
      spot_type: kind === "spot" ? String(data.get("spot_type")) : null,
      bin_number: kind === "container" && data.get("bin_number") ? Number(data.get("bin_number")) : null,
    };
    const table = supabase().from("locations");
    const { error } = existing
      ? await table.update(row).eq("id", existing.id)
      : await table.insert({
          ...row,
          kind,
          parent_id: parentId,
          household_id: household.id,
          sort_order: Math.max(0, ...tree.children(parentId).map((c) => c.sort_order + 1)),
        });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    await refresh();
    onClose();
  }

  return (
    <Modal title={`${existing ? "Edit" : "New"} ${NOUN[kind]}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label>
          <span className="label">Name</span>
          <input className="field" name="name" defaultValue={existing?.name} required autoFocus autoComplete="off" />
        </label>
        {kind === "spot" && (
          <label>
            <span className="label">Type</span>
            <select className="field" name="spot_type" defaultValue={existing?.spot_type ?? "shelf"}>
              {SPOT_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
          </label>
        )}
        {kind === "container" && (
          <label>
            <span className="label">Bin number (optional)</span>
            <input className="field" name="bin_number" type="number" min={0} inputMode="numeric" defaultValue={existing?.bin_number ?? ""} />
          </label>
        )}
        <p role="alert" className="text-red-600 empty:hidden">{error}</p>
        <button className="btn-primary" disabled={busy}>Save</button>
      </form>
    </Modal>
  );
}

export function DeleteLocationModal({ location, onClose, onDeleted }: { location: Location; onClose: () => void; onDeleted: () => void }) {
  const { tree, refresh } = useData();
  const [moveTo, setMoveTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inside = tree.count(location.id);
  const nested = tree.subtree(location.id).length - 1;

  async function remove() {
    setBusy(true);
    const { error } = await supabase().rpc("delete_location", {
      target: location.id,
      move_to: moveTo && moveTo !== "unsorted" ? moveTo : null,
    });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    onDeleted();
    await refresh();
  }

  return (
    <Modal title={`Delete ${location.name}?`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {nested > 0 && <p>This also deletes {nested} {nested === 1 ? "place" : "places"} inside it.</p>}
        {inside > 0 && (
          <label>
            <span className="label">Where should its {inside} {inside === 1 ? "item" : "items"} go?</span>
            <LocationSelect value={moveTo} onChange={(e) => setMoveTo(e.target.value)} exclude={tree.subtree(location.id)} />
          </label>
        )}
        <p role="alert" className="text-red-600 empty:hidden">{error}</p>
        <button className="btn-danger" disabled={busy || (inside > 0 && !moveTo)} onClick={remove}>Delete</button>
        <button className="btn-plain" onClick={onClose}>Keep it</button>
      </div>
    </Modal>
  );
}

/** A list of rooms, spots or containers with buttons to change their order. */
export function LocationList({ locations }: { locations: Location[] }) {
  const { tree, refresh } = useData();
  const [busy, setBusy] = useState(false);

  async function move(index: number, by: number) {
    const ids = locations.map((l) => l.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    setBusy(true);
    const { error } = await supabase().rpc("reorder_locations", { ids });
    if (error) alert(error.message);
    await refresh();
    setBusy(false);
  }

  return (
    <ul className="flex flex-col gap-2">
      {locations.map((l, i) => (
        <li key={l.id} className="flex gap-1">
          <Link href={`/l/${l.id}`} className="card flex min-h-14 min-w-0 flex-1 flex-col justify-center px-3 py-2 active:opacity-70">
            <span className="font-semibold break-words">{l.kind === "container" ? "📦" : l.kind === "spot" ? "🗄️" : "🚪"} {l.name}</span>
            <span className="text-sm text-zinc-500">{tree.count(l.id)} {tree.count(l.id) === 1 ? "item" : "items"}</span>
          </Link>
          {locations.length > 1 && (
            <>
              <button className="btn-plain min-w-12 px-0" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${l.name} up`}>↑</button>
              <button className="btn-plain min-w-12 px-0" disabled={busy || i === locations.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${l.name} down`}>↓</button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
