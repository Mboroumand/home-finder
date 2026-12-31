"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useData } from "@/lib/data";
import { similarName } from "@/lib/duplicates";
import { newId, removeFiles, uploadPhoto, useFileUrls } from "@/lib/files";
import { supabase } from "@/lib/supabase";
import type { Item } from "@/lib/types";
import { LocationSelect } from "./location-select";

const list = (v: FormDataEntryValue | null) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const text = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;
const num = (v: FormDataEntryValue | null) => (text(v) === null ? null : Number(v));

export function ItemForm({ item, initialLocation }: { item?: Item; initialLocation?: string | null }) {
  const { household, items, tree, refresh } = useData();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [location, setLocation] = useState(() => {
    if (item) return item.location_id ?? "unsorted";
    const last = initialLocation ?? sessionStorage.getItem("hf-last-location") ?? "";
    return last === "unsorted" || tree.byId.has(last) ? last : "";
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(item?.name ?? "");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const urls = useFileUrls([item?.thumb_path]);
  const shown = preview ?? (item?.thumb_path ? urls[item.thumb_path] : null);

  // Only warn about a new or changed name, never block saving.
  const similar = name.trim() && name !== item?.name ? items.filter((i) => i.id !== item?.id && similarName(i.name, name)).slice(0, 3) : [];

  const known = (pick: (i: Item) => string | null) => [...new Set(items.map(pick).filter(Boolean) as string[])].sort();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const another = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setSaved("");
    const id = item?.id ?? newId();
    let paths: { photo_path: string; thumb_path: string } | null = null;
    try {
      if (photo) paths = await uploadPhoto(household.id, id, photo);
      const row = {
        name: String(data.get("name")).trim(),
        location_id: location === "unsorted" ? null : location,
        category: text(data.get("category")),
        quantity: num(data.get("quantity")) ?? 1,
        min_quantity: num(data.get("min_quantity")),
        tags: list(data.get("tags")),
        other_names: list(data.get("other_names")),
        notes: text(data.get("notes")),
        owner: text(data.get("owner")),
        purchase_date: text(data.get("purchase_date")),
        price: num(data.get("price")),
        warranty_date: text(data.get("warranty_date")),
        expiry_date: text(data.get("expiry_date")),
        ...paths,
      };
      const table = supabase().from("items");
      const { error } = item
        ? await table.update(row).eq("id", item.id)
        : await table.insert({ ...row, id, household_id: household.id });
      if (error) throw error;
      if (paths && item) await removeFiles([item.photo_path, item.thumb_path]);
      sessionStorage.setItem("hf-last-location", location);
      await refresh();
      if (another) {
        form.current?.reset();
        setName("");
        setPhoto(null);
        setSaved(`Saved “${row.name}” in ${tree.path(row.location_id)}`);
        form.current?.querySelector<HTMLInputElement>("[name=name]")?.focus();
      } else {
        router.replace(`/items/${id}`);
        return;
      }
    } catch (err) {
      if (paths) await removeFiles(Object.values(paths));
      setError(`Not saved: ${(err as { message?: string }).message ?? "please try again"}`);
    }
    setBusy(false);
  }

  const input = (name: keyof Item, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => {
    const value = item?.[name];
    return (
      <label>
        <span className="label">{label}</span>
        <input className="field" name={name} defaultValue={Array.isArray(value) ? value.join(", ") : String(value ?? "")} {...props} />
      </label>
    );
  };

  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-4">
      <label className="card flex min-h-32 cursor-pointer items-center justify-center overflow-hidden">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Item photo" className="max-h-60 w-full object-contain" />
        ) : (
          <span className="text-lg font-semibold">📷 Add photo</span>
        )}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { setPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      </label>
      {input("name", "Name", { required: true, autoComplete: "off", onChange: (e) => setName(e.target.value) })}
      {similar.length > 0 && (
        <div role="status" className="-mt-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p className="font-semibold">You may already have this:</p>
          <ul>
            {similar.map((i) => (
              <li key={i.id}>
                <Link href={`/items/${i.id}`} className="inline-block py-1 underline">{i.name}</Link> in {tree.path(i.location_id)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <label>
        <span className="label">Where is it?</span>
        <LocationSelect required value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>

      <details className="card p-3" open={Boolean(item)}>
        <summary className="flex min-h-10 cursor-pointer items-center font-semibold">More details (optional)</summary>
        <div className="mt-3 flex flex-col gap-3">
          {input("category", "Category", { list: "categories" })}
          <datalist id="categories">{known((i) => i.category).map((c) => <option key={c} value={c} />)}</datalist>
          <div className="grid grid-cols-2 gap-3">
            {input("quantity", "Quantity", { type: "number", inputMode: "decimal", min: 0, step: "any", defaultValue: item?.quantity ?? 1 })}
            {input("min_quantity", "Low-stock at", { type: "number", inputMode: "decimal", min: 0, step: "any" })}
          </div>
          {input("tags", "Tags (comma separated)")}
          {input("other_names", "Other names (comma separated)")}
          {input("owner", "Owner", { list: "owners" })}
          <datalist id="owners">{known((i) => i.owner).map((c) => <option key={c} value={c} />)}</datalist>
          <label>
            <span className="label">Notes</span>
            <textarea className="field py-2" name="notes" rows={3} defaultValue={item?.notes ?? ""} />
          </label>
          {input("price", "Price (each)", { type: "number", inputMode: "decimal", min: 0, step: "0.01" })}
          {input("purchase_date", "Purchase date", { type: "date" })}
          {input("warranty_date", "Warranty until", { type: "date" })}
          {input("expiry_date", "Expires on", { type: "date" })}
          <p className="text-sm text-zinc-500">Receipts and manuals are added from the item page after saving.</p>
        </div>
      </details>

      <p role="status" className="text-green-700 empty:hidden dark:text-green-400">{saved}</p>
      <p role="alert" className="text-red-600 empty:hidden dark:text-red-400">{error}</p>
      <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      {!item && <button className="btn-plain" value="another" disabled={busy}>Save and add another</button>}
    </form>
  );
}
