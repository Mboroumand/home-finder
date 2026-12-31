"use client";

import Link from "next/link";
import { useState } from "react";
import { Modal, PageTitle } from "@/components/ui";
import { isLow } from "@/lib/alerts";
import { useData } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import type { Item } from "@/lib/types";

export default function Shopping() {
  const { household, items, shopping, refresh } = useData();
  const [buying, setBuying] = useState<Item | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const low = items.filter(isLow).sort((a, b) => a.name.localeCompare(b.name));
  const extra = [...shopping].sort((a, b) => Number(a.done) - Number(b.done) || a.created_at.localeCompare(b.created_at));

  async function save(result: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    const { error } = await result;
    setError(error?.message ?? "");
    await refresh();
    setBusy(false);
    return !error;
  }

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name")).trim();
    if (name && (await save(supabase().from("shopping_items").insert({ household_id: household.id, name })))) form.reset();
  }

  async function bought(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const n = Number(new FormData(e.currentTarget).get("count"));
    if (await save(supabase().from("items").update({ quantity: buying!.quantity + n }).eq("id", buying!.id))) setBuying(null);
  }

  return (
    <>
      <PageTitle>Shopping list</PageTitle>
      <p role="alert" className="mb-2 text-red-600 empty:hidden">{error}</p>

      <h2 className="mb-2 text-lg font-bold">Running low</h2>
      {!low.length && <p className="text-zinc-500">Nothing is low. Set “Low-stock at” on an item to watch it.</p>}
      <ul className="flex flex-col gap-2">
        {low.map((i) => (
          <li key={i.id} className="card flex min-h-16 items-center gap-2 p-2 pl-3">
            <Link href={`/items/${i.id}`} className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{i.name}</span>
              <span className="block text-sm text-zinc-500">{i.quantity} left · low at {i.min_quantity}</span>
            </Link>
            <button className="btn-primary" onClick={() => setBuying(i)}>Bought</button>
          </li>
        ))}
      </ul>

      <h2 className="mt-5 mb-2 text-lg font-bold">Other things to buy</h2>
      <form onSubmit={add} className="mb-2 flex gap-2">
        <input className="field flex-1" name="name" aria-label="Add to the list" placeholder="Add to the list" required autoComplete="off" />
        <button className="btn-primary" disabled={busy}>Add</button>
      </form>
      <ul className="flex flex-col gap-2">
        {extra.map((s) => (
          <li key={s.id}>
            <label className="card flex min-h-14 cursor-pointer items-center gap-3 px-3">
              <input
                type="checkbox"
                className="peer size-6 accent-blue-600"
                // Ticks at once; put back if saving fails.
                defaultChecked={s.done}
                onChange={async (e) => {
                  const box = e.target;
                  if (!(await save(supabase().from("shopping_items").update({ done: box.checked }).eq("id", s.id)))) box.checked = s.done;
                }}
              />
              <span className="peer-checked:text-zinc-500 peer-checked:line-through">{s.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {shopping.some((s) => s.done) && (
        <button className="btn-plain mt-3 w-full" disabled={busy} onClick={() => save(supabase().from("shopping_items").delete().eq("done", true))}>
          Clear ticked
        </button>
      )}

      {buying && (
        <Modal title={`Bought ${buying.name}`} onClose={() => setBuying(null)}>
          <form onSubmit={bought} className="flex flex-col gap-3">
            <label>
              <span className="label">How many did you buy?</span>
              <input
                className="field"
                name="count"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                required
                defaultValue={Math.max(1, Math.floor(buying.min_quantity! - buying.quantity) + 1)}
              />
            </label>
            <button className="btn-primary" disabled={busy}>Add to stock</button>
          </form>
        </Modal>
      )}
    </>
  );
}
