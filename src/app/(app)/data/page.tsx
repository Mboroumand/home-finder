"use client";

import { useState } from "react";
import { PageTitle } from "@/components/ui";
import { isoDay } from "@/lib/alerts";
import { COLUMNS, itemsToCsv, readImport } from "@/lib/csv";
import { useData } from "@/lib/data";
import { planImport, runImport } from "@/lib/import";

export default function ImportExport() {
  const { household, items, tree, refresh } = useData();
  const [file, setFile] = useState<ReturnType<typeof readImport> | null>(null);
  const [skip, setSkip] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const plan = file && planImport(file.rows, tree, items, skip);

  function download() {
    // The first character tells Excel the file is UTF-8.
    const blob = new Blob(["\uFEFF", itemsToCsv(items, tree.path)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `home-finder-${isoDay()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function importNow() {
    setBusy(true);
    setError("");
    try {
      await runImport(plan!.adding, tree, household.id);
      setMessage(`Imported ${plan!.adding.length} ${plan!.adding.length === 1 ? "item" : "items"}`);
      setFile(null);
    } catch (err) {
      setError(`Import stopped: ${(err as { message?: string }).message}. No items were added.`);
    }
    await refresh();
    setBusy(false);
  }

  return (
    <>
      <PageTitle>Import and export</PageTitle>
      <h2 className="mb-2 text-lg font-bold">Export</h2>
      <button className="btn-plain mb-6 w-full" onClick={download} disabled={!items.length}>
        Download {items.length} {items.length === 1 ? "item" : "items"} as CSV
      </button>

      <h2 className="mb-2 text-lg font-bold">Import</h2>
      <p className="mb-2 text-sm text-zinc-500">
        A CSV file with a <b>name</b> column. Other columns are optional: {COLUMNS.slice(1).join(", ")}. Write places as
        Garage &gt; Shelf B &gt; Bin 04, several tags as a; b, and dates as 2027-03-31. Photos are not included.
      </p>
      <label className="btn-plain w-full cursor-pointer">
        Choose CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={async (e) => {
            const chosen = e.target.files?.[0];
            e.target.value = "";
            if (!chosen) return;
            setMessage("");
            setError("");
            setFile(readImport(await chosen.text()));
          }}
        />
      </label>

      {file && plan && (
        <div className="card mt-3 flex flex-col gap-3 p-3">
          {file.errors.length > 0 && (
            <div className="text-red-600">
              <p className="font-semibold">These lines will be left out:</p>
              <ul className="max-h-40 overflow-auto text-sm">{file.errors.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
          <label className="flex min-h-12 items-center gap-3">
            <input type="checkbox" className="size-6 accent-blue-600" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
            Skip items already in that place{plan.skipped > 0 && ` (${plan.skipped})`}
          </label>
          {plan.newPlaces.length > 0 && (
            <p className="text-sm">New places to be created: {plan.newPlaces.slice(0, 15).join("; ")}{plan.newPlaces.length > 15 && "…"}</p>
          )}
          <button className="btn-primary" disabled={busy || !plan.adding.length} onClick={importNow}>
            Import {plan.adding.length} {plan.adding.length === 1 ? "item" : "items"}
          </button>
          <button className="btn-plain" onClick={() => setFile(null)}>Cancel</button>
        </div>
      )}
      <p role="status" className="mt-3 text-green-700 empty:hidden dark:text-green-400">{message}</p>
      <p role="alert" className="mt-3 text-red-600 empty:hidden">{error}</p>
    </>
  );
}
