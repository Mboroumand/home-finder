"use client";

import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { Suspense, useEffect, useState } from "react";
import { PageTitle } from "@/components/ui";
import { useData } from "@/lib/data";

function Labels() {
  const { tree } = useData();
  const only = useSearchParams().get("loc");
  const all = tree.rooms.flatMap((r) => tree.subtree(r.id).slice(1)).map((id) => tree.byId.get(id)!);
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(only ? [only] : all.filter((l) => l.kind === "container").map((l) => l.id)),
  );
  const [codes, setCodes] = useState<Record<string, string>>({});
  const chosen = all.filter((l) => picked.has(l.id));
  const wanted = chosen.map((l) => l.qr_code).join(" ");

  useEffect(() => {
    (async () => {
      const made = await Promise.all(
        wanted.split(" ").filter(Boolean).map(async (code) => [code, await QRCode.toDataURL(`${location.origin}/q/${code}`, { margin: 1, width: 320 })]),
      );
      setCodes(Object.fromEntries(made));
    })();
  }, [wanted]);

  const toggle = (id: string) =>
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
      <div className="print:hidden">
        <PageTitle>QR labels</PageTitle>
        <p className="mb-3 text-zinc-500">Print, cut out and stick on your bins. Scanning one with the phone camera opens its contents.</p>
        <button className="btn-primary mb-3 w-full" disabled={!chosen.length || chosen.some((l) => !codes[l.qr_code])} onClick={() => window.print()}>
          Print {chosen.length} {chosen.length === 1 ? "label" : "labels"}
        </button>
        <details className="card mb-4 p-3" open={!only}>
          <summary className="flex min-h-10 cursor-pointer items-center font-semibold">Choose labels</summary>
          <div className="my-2 flex gap-2">
            <button className="btn-plain flex-1" onClick={() => setPicked(new Set(all.map((l) => l.id)))}>All</button>
            <button className="btn-plain flex-1" onClick={() => setPicked(new Set())}>None</button>
          </div>
          {all.map((l) => (
            <label key={l.id} className="flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-6 shrink-0 accent-blue-600" checked={picked.has(l.id)} onChange={() => toggle(l.id)} />
              <span className="break-words">{tree.path(l.id)}</span>
            </label>
          ))}
          {!all.length && <p className="text-zinc-500">Add a storage spot or bin first.</p>}
        </details>
      </div>

      <ul className="grid grid-cols-2 gap-3 print:grid-cols-3">
        {chosen.map((l) => (
          <li key={l.id} className="break-inside-avoid rounded-xl border-2 border-black bg-white p-2 text-center text-black">
            {codes[l.qr_code] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={codes[l.qr_code]} alt={`QR code for ${l.name}`} className="mx-auto w-full max-w-40" />
            )}
            <p className="text-lg font-bold break-words">{l.name}</p>
            <p className="text-xs break-words">{tree.path(l.id)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Labels />
    </Suspense>
  );
}
