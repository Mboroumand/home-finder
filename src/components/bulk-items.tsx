"use client";

import { useState } from "react";
import { useData } from "@/lib/data";
import { removeItems, updateItems } from "@/lib/items";
import { DISPOSITIONS, type Disposition, type Item } from "@/lib/types";
import { LocationSelect } from "./location-select";
import { ItemList, Modal } from "./ui";

/** An item list where several items can be picked and moved or marked together. */
export function BulkItems({
  items,
  showPath,
  empty,
  startSelecting = false,
  onDone,
  allowRemove = false,
}: {
  items: Item[];
  showPath?: boolean;
  empty?: string;
  startSelecting?: boolean;
  onDone?: () => void;
  allowRemove?: boolean;
}) {
  const { refresh } = useData();
  const [selecting, setSelecting] = useState(startSelecting);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<"move" | "remove" | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Only act on what is still on screen.
  const chosen = items.filter((i) => picked.has(i.id));
  const ids = chosen.map((i) => i.id);
  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  function stop() {
    setSelecting(false);
    setPicked(new Set());
    onDone?.();
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      setModal(null);
      stop();
    } catch (err) {
      setError((err as { message?: string }).message ?? "Something went wrong");
    }
    await refresh();
    setBusy(false);
  }

  return (
    <>
      {!selecting && items.length > 1 && (
        <div className="mb-2 flex justify-end">
          <button className="btn-plain" onClick={() => setSelecting(true)}>Select several</button>
        </div>
      )}
      <ItemList items={items} showPath={showPath} empty={empty} selection={selecting ? { selected: picked, toggle } : undefined} />
      {selecting && (
        <div className="sticky bottom-20 z-10 mt-2 flex flex-col gap-2 rounded-2xl border border-zinc-300 bg-white p-3 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold">{ids.length} selected</span>
            <span className="flex gap-2">
              <button className="btn-plain" onClick={() => setPicked(new Set(ids.length === items.length ? [] : items.map((i) => i.id)))}>
                {ids.length === items.length ? "None" : "All"}
              </button>
              <button className="btn-plain" onClick={stop}>Cancel</button>
            </span>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={!ids.length || busy} onClick={() => { setMoveTo(""); setModal("move"); }}>Move</button>
            <select
              aria-label="Mark selected"
              className="field flex-1"
              disabled={!ids.length || busy}
              value=""
              onChange={(e) => {
                const value = e.target.value;
                run(() => updateItems(ids, { disposition: value === "clear" ? null : (value as Disposition) }));
              }}
            >
              <option value="" disabled>Mark as…</option>
              {DISPOSITIONS.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}
              <option value="clear">Clear mark</option>
            </select>
            {allowRemove && <button className="btn-danger" disabled={!ids.length || busy} onClick={() => setModal("remove")}>Remove</button>}
          </div>
          <p role="alert" className="text-red-600 empty:hidden">{error}</p>
        </div>
      )}

      {modal === "move" && (
        <Modal title={`Move ${ids.length} ${ids.length === 1 ? "item" : "items"}`} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-3">
            <LocationSelect aria-label="New place" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} />
            <p role="alert" className="text-red-600 empty:hidden">{error}</p>
            <button
              className="btn-primary"
              disabled={!moveTo || busy}
              onClick={() => run(() => updateItems(ids, { location_id: moveTo === "unsorted" ? null : moveTo }))}
            >
              Move here
            </button>
          </div>
        </Modal>
      )}
      {modal === "remove" && (
        <Modal title={`Remove ${ids.length} ${ids.length === 1 ? "item" : "items"}?`} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-3">
            <p>They leave the inventory for good, with their photos and files.</p>
            <p role="alert" className="text-red-600 empty:hidden">{error}</p>
            <button className="btn-danger" disabled={busy} onClick={() => run(() => removeItems(chosen))}>Remove</button>
            <button className="btn-plain" onClick={() => setModal(null)}>Keep them</button>
          </div>
        </Modal>
      )}
    </>
  );
}
