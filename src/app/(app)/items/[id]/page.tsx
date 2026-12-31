"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { HomeMap } from "@/components/home-map";
import { LocationSelect } from "@/components/location-select";
import { Modal, PageTitle } from "@/components/ui";
import { isoDay } from "@/lib/alerts";
import { useData } from "@/lib/data";
import { newId, removeFiles, useFileUrls } from "@/lib/files";
import { BUCKET, supabase } from "@/lib/supabase";
import { DISPOSITIONS, type Attachment, type Item, type Move } from "@/lib/types";

const date = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString();

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const item = useData().items.find((i) => i.id === id);
  if (!item) return <p>That item no longer exists. <Link href="/" className="underline">Back to search</Link></p>;
  return <Detail key={item.id} item={item} />;
}

function Detail({ item }: { item: Item }) {
  const { tree, members, household, loans, refresh } = useData();
  const loan = loans.find((l) => l.item_id === item.id);
  const router = useRouter();
  const [modal, setModal] = useState<"move" | "delete" | "loan" | null>(null);
  const [moveTo, setMoveTo] = useState(item.location_id ?? "unsorted");
  const [moves, setMoves] = useState<Move[]>([]);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const urls = useFileUrls([item.photo_path, ...files.map((f) => f.file_path)]);

  const loadExtra = useCallback(async () => {
    const db = supabase();
    const [m, a] = await Promise.all([
      db.from("item_moves").select("*").eq("item_id", item.id).order("moved_at", { ascending: false }),
      db.from("attachments").select("*").eq("item_id", item.id).order("created_at"),
    ]);
    if (m.data) setMoves(m.data);
    if (a.data) setFiles(a.data);
  }, [item.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the requests finish
    loadExtra();
  }, [loadExtra, item.moved_at]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError((err as { message?: string }).message ?? "Something went wrong");
    }
    setBusy(false);
  }

  const move = () =>
    run(async () => {
      const { error } = await supabase().from("items").update({ location_id: moveTo === "unsorted" ? null : moveTo }).eq("id", item.id);
      if (error) throw error;
      await refresh();
      setModal(null);
    });

  const destroy = () =>
    run(async () => {
      const { error } = await supabase().from("items").delete().eq("id", item.id);
      if (error) throw error;
      await removeFiles([item.photo_path, item.thumb_path, ...files.map((f) => f.file_path)]);
      router.replace("/");
      await refresh();
    });

  const attach = (kind: Attachment["kind"], file: File) =>
    run(async () => {
      const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "bin";
      const path = `${household.id}/${item.id}/${newId()}.${ext}`;
      const upload = await supabase().storage.from(BUCKET).upload(path, file);
      if (upload.error) throw upload.error;
      const { error } = await supabase()
        .from("attachments")
        .insert({ household_id: household.id, item_id: item.id, kind, file_path: path, file_name: file.name });
      if (error) {
        await removeFiles([path]);
        throw error;
      }
      await loadExtra();
    });

  const detach = (f: Attachment) =>
    run(async () => {
      if (!confirm(`Remove ${f.file_name}?`)) return;
      const { error } = await supabase().from("attachments").delete().eq("id", f.id);
      if (error) throw error;
      await removeFiles([f.file_path]);
      await loadExtra();
    });

  const update = (result: PromiseLike<{ error: { message: string } | null }>) =>
    run(async () => {
      const { error } = await result;
      if (error) throw error;
      await refresh();
      setModal(null);
    });

  function checkOut(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    update(
      supabase().from("loans").insert({
        household_id: household.id,
        item_id: item.id,
        borrower: String(data.get("borrower")).trim(),
        due_date: String(data.get("due_date")) || null,
      }),
    );
  }

  const details = [
    ["Category", item.category],
    ["Quantity", String(item.quantity)],
    ["Low-stock at", item.min_quantity?.toString()],
    ["Owner", item.owner],
    ["Other names", item.other_names.join(", ")],
    ["Tags", item.tags.join(", ")],
    ["Price (each)", item.price?.toFixed(2)],
    ["Purchased", item.purchase_date && date(item.purchase_date)],
    ["Warranty until", item.warranty_date && date(item.warranty_date)],
    ["Expires", item.expiry_date && date(item.expiry_date)],
    ["Notes", item.notes],
  ].filter(([, v]) => v);

  return (
    <>
      <PageTitle>{item.name}</PageTitle>

      <div className="card mb-4 border-2 border-blue-600 p-4">
        <p className="text-sm text-zinc-500">It is here</p>
        <p data-testid="path" className="flex flex-wrap items-center gap-x-1 text-xl font-bold">
          {item.location_id
            ? tree.chain(item.location_id).map((l, i) => (
                <span key={l.id} className="flex items-center gap-x-1">
                  {i > 0 && <span className="text-zinc-400">&gt;</span>}
                  <Link href={`/l/${l.id}`} className="py-1 text-blue-700 underline dark:text-blue-400">{l.name}</Link>
                </span>
              ))
            : "Unsorted"}
        </p>
      </div>

      {item.location_id && (
        <div className="mb-4">
          {/* The room with the spot lit up. Tapping it opens the full floor plan. */}
          <Link href={`/map?item=${item.id}`} aria-label="Show on map" className="mx-auto block max-w-64">
            <div inert className="pointer-events-none">
              <HomeMap only={tree.chain(item.location_id)[0]?.id} selected={tree.chain(item.location_id)[1]?.id ?? tree.chain(item.location_id)[0]?.id ?? null} />
            </div>
          </Link>
          <div className="mt-2 flex gap-2">
            <Link href={`/map?item=${item.id}`} className="btn-plain flex-1">Show on map</Link>
            {tree.chain(item.location_id).length > 1 && (
              <Link href={`/wall/${tree.chain(item.location_id)[0].id}?loc=${item.location_id}`} className="btn-plain flex-1">
                Show on wall
              </Link>
            )}
          </div>
        </div>
      )}

      {item.photo_path && urls[item.photo_path] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={urls[item.photo_path]} alt={item.name} className="mb-4 max-h-96 w-full rounded-2xl object-contain" />
      )}

      {loan && (
        <div className="mb-4 rounded-2xl bg-amber-100 p-4 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p className="font-bold">Checked out to {loan.borrower}</p>
          <p className="mb-2 text-sm">
            Since {date(loan.out_at)}
            {loan.due_date && ` · due ${date(loan.due_date)}`}
            {loan.due_date && loan.due_date < isoDay() && " · overdue"}
          </p>
          <button
            className="btn-primary w-full"
            disabled={busy}
            onClick={() => update(supabase().from("loans").update({ returned_at: new Date().toISOString() }).eq("id", loan.id))}
          >
            It is back
          </button>
        </div>
      )}

      <div className="mb-4 flex gap-2">
        <button className="btn-primary flex-1" onClick={() => { setMoveTo(item.location_id ?? "unsorted"); setModal("move"); }}>Move</button>
        <Link href={`/items/${item.id}/edit`} className="btn-plain flex-1">Edit</Link>
        <button className="btn-danger" onClick={() => setModal("delete")}>Delete</button>
      </div>
      <div className="mb-4 flex gap-2">
        {!loan && <button className="btn-plain flex-1" onClick={() => setModal("loan")}>Check out</button>}
        <select
          aria-label="Declutter"
          className="field flex-1"
          disabled={busy}
          key={item.disposition ?? "none"}
          defaultValue={item.disposition ?? ""}
          onChange={(e) => update(supabase().from("items").update({ disposition: e.target.value || null }).eq("id", item.id))}
        >
          <option value="">Declutter: not set</option>
          {DISPOSITIONS.map((d) => <option key={d} value={d}>Declutter: {d}</option>)}
        </select>
      </div>
      <p role="alert" className="mb-2 text-red-600 empty:hidden">{error}</p>

      <dl className="card mb-4 divide-y divide-zinc-100 px-4 dark:divide-zinc-800">
        {details.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2">
            <dt className="text-zinc-500">{label}</dt>
            <dd className="text-right break-words whitespace-pre-line">{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-2 text-lg font-bold">Receipts and manuals</h2>
      <ul className="mb-2 flex flex-col gap-2">
        {files.map((f) => (
          <li key={f.id} className="flex gap-1">
            <a href={urls[f.file_path]} target="_blank" rel="noreferrer" className="card flex min-h-12 min-w-0 flex-1 items-center px-3 break-all underline">
              {f.kind === "receipt" ? "🧾" : "📘"} {f.file_name}
            </a>
            <button className="btn-plain min-w-12" aria-label={`Remove ${f.file_name}`} onClick={() => detach(f)}>✕</button>
          </li>
        ))}
      </ul>
      <div className="mb-5 flex gap-2">
        {(["receipt", "manual"] as const).map((kind) => (
          <label key={kind} className="btn-plain flex-1 cursor-pointer">
            Add {kind}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) attach(kind, file);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>

      <h2 className="mb-2 text-lg font-bold">Move history</h2>
      <ul className="card divide-y divide-zinc-100 px-4 dark:divide-zinc-800">
        {moves.map((m) => (
          <li key={m.id} className="py-2">
            <p>{m.from_path ? `${m.from_path} → ${m.to_path}` : `Added to ${m.to_path}`}</p>
            <p className="text-sm text-zinc-500">
              {date(m.moved_at)}
              {members.find((x) => x.user_id === m.moved_by) && ` · ${members.find((x) => x.user_id === m.moved_by)!.display_name}`}
            </p>
          </li>
        ))}
      </ul>

      {modal === "move" && (
        <Modal title={`Move ${item.name}`} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-3">
            <LocationSelect aria-label="New place" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} />
            <button className="btn-primary" disabled={busy || moveTo === (item.location_id ?? "unsorted")} onClick={move}>Move here</button>
          </div>
        </Modal>
      )}
      {modal === "loan" && (
        <Modal title={`Check out ${item.name}`} onClose={() => setModal(null)}>
          <form onSubmit={checkOut} className="flex flex-col gap-3">
            <label>
              <span className="label">Who has it?</span>
              <input className="field" name="borrower" list="people" required autoFocus autoComplete="off" />
            </label>
            <datalist id="people">{members.map((m) => <option key={m.user_id} value={m.display_name} />)}</datalist>
            <label>
              <span className="label">Due back (optional)</span>
              <input className="field" name="due_date" type="date" min={isoDay()} />
            </label>
            <p role="alert" className="text-red-600 empty:hidden">{error}</p>
            <button className="btn-primary" disabled={busy}>Check out</button>
          </form>
        </Modal>
      )}
      {modal === "delete" && (
        <Modal title={`Delete ${item.name}?`} onClose={() => setModal(null)}>
          <div className="flex flex-col gap-3">
            <p>Its photo, files and history are deleted too.</p>
            <button className="btn-danger" disabled={busy} onClick={destroy}>Delete</button>
            <button className="btn-plain" onClick={() => setModal(null)}>Keep it</button>
          </div>
        </Modal>
      )}
    </>
  );
}
