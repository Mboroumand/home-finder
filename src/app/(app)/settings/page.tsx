"use client";

import { useState } from "react";
import { PageTitle } from "@/components/ui";
import { signOut, useData } from "@/lib/data";
import { removeFiles } from "@/lib/files";
import { supabase } from "@/lib/supabase";

export default function Settings() {
  const { household, members, items, userId, refresh } = useData();
  const owner = members.find((m) => m.user_id === userId)?.role === "owner";
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const hasSample = items.some((i) => i.is_sample);

  async function run(action: () => Promise<{ error: { message: string } | null }>, done: string) {
    setBusy(true);
    setMessage("");
    const { error } = await action();
    await refresh();
    setMessage(error ? error.message : done);
    setBusy(false);
  }

  async function invite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    const { data, error } = await supabase().rpc("create_invite", { invite_email: email });
    setLink(error ? "" : `${location.origin}/?invite=${data}`);
    setMessage(error ? error.message : "");
    setBusy(false);
  }

  async function share() {
    if (navigator.share) await navigator.share({ title: "Join Home Finder", url: link }).catch(() => {});
    else {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied");
    }
  }

  async function removeSample() {
    const sample = items.filter((i) => i.is_sample);
    await run(async () => {
      // Photos and files you attached to sample items are removed too.
      const files = await supabase().from("attachments").select("file_path").in("item_id", sample.map((i) => i.id));
      const result = await supabase().rpc("delete_sample_data");
      if (!result.error) {
        await removeFiles([...sample.flatMap((i) => [i.photo_path, i.thumb_path]), ...(files.data ?? []).map((f) => f.file_path)]);
      }
      return result;
    }, "Sample data deleted");
  }

  return (
    <>
      <PageTitle>Settings</PageTitle>
      <p role="status" className="mb-3 font-semibold empty:hidden">{message}</p>

      <h2 className="mb-2 text-lg font-bold">{household.name}</h2>
      <ul className="card mb-4 divide-y divide-zinc-100 px-4 dark:divide-zinc-800">
        {members.map((m) => (
          <li key={m.user_id} className="flex min-h-14 items-center justify-between gap-2">
            <span>{m.display_name} <span className="text-sm text-zinc-500">{m.role}</span></span>
            {owner && m.role !== "owner" && (
              <button
                className="btn-danger"
                disabled={busy}
                onClick={() =>
                  confirm(`Remove ${m.display_name}?`) &&
                  run(async () => supabase().from("household_members").delete().eq("user_id", m.user_id), "Removed")
                }
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {owner && (
        <section className="mb-6">
          <h2 className="mb-2 text-lg font-bold">Invite family</h2>
          <form onSubmit={invite} className="flex flex-col gap-2">
            <label>
              <span className="label">Their email</span>
              <input className="field" name="email" type="email" required />
            </label>
            <button className="btn-primary" disabled={busy}>Create invite link</button>
          </form>
          {link && (
            <div className="card mt-2 p-3">
              <p data-testid="invite-link" className="text-sm break-all">{link}</p>
              <p className="my-2 text-sm text-zinc-500">Send this to them. It works once, for that email, for 7 days.</p>
              <button className="btn-plain w-full" onClick={share}>Share link</button>
            </div>
          )}
        </section>
      )}

      <h2 className="mb-2 text-lg font-bold">Sample data</h2>
      {hasSample ? (
        <button className="btn-danger w-full" disabled={busy} onClick={removeSample}>Delete sample data</button>
      ) : (
        <button
          className="btn-plain w-full"
          disabled={busy}
          onClick={() => run(async () => supabase().rpc("load_sample_data"), "Sample data added")}
        >
          Add sample data
        </button>
      )}

      <button className="btn-plain mt-6 w-full" onClick={signOut}>Sign out</button>
    </>
  );
}
