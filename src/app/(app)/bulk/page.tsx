"use client";

import Link from "next/link";
import { useState } from "react";
import { LocationSelect } from "@/components/location-select";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";
import { similarName } from "@/lib/duplicates";
import { supabase } from "@/lib/supabase";

export default function BulkAdd() {
  const { household, items, tree, refresh } = useData();
  const [location, setLocation] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const names = text.split("\n").map((s) => s.trim()).filter(Boolean);
  const repeats = names.filter((n, i) => items.some((x) => similarName(x.name, n)) || names.slice(0, i).some((x) => similarName(x, n)));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const location_id = location === "unsorted" ? null : location;
    const { error } = await supabase().from("items").insert(names.map((name) => ({ household_id: household.id, name, location_id })));
    if (error) setError(`Not saved: ${error.message}`);
    else {
      setMessage(`Added ${names.length} ${names.length === 1 ? "item" : "items"} to ${tree.path(location_id)}`);
      setText("");
      await refresh();
    }
    setBusy(false);
  }

  return (
    <>
      <PageTitle>Bulk add</PageTitle>
      <form onSubmit={add} className="flex flex-col gap-3">
        <label>
          <span className="label">Where are they?</span>
          <LocationSelect required value={location} onChange={(e) => setLocation(e.target.value)} />
        </label>
        <label>
          <span className="label">One item per line</span>
          <textarea className="field py-2" rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Tape measure\nSpirit level\nWall plugs"} required />
        </label>
        {repeats.length > 0 && (
          <p className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            You may already have: {repeats.join(", ")}. They will still be added unless you delete those lines.
          </p>
        )}
        <p role="alert" className="text-red-600 empty:hidden">{error}</p>
        <button className="btn-primary" disabled={busy || !names.length}>Add {names.length || ""} {names.length === 1 ? "item" : "items"}</button>
      </form>
      <p role="status" className="mt-3 text-green-700 empty:hidden dark:text-green-400">{message}</p>
      {message && <Link href="/" className="btn-plain mt-2 w-full">Back to search</Link>}
    </>
  );
}
