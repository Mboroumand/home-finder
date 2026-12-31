"use client";

import { useEffect, useState } from "react";
import { signOut } from "@/lib/data";
import { supabase } from "@/lib/supabase";

/** Shown to a signed-in person who is not in a household yet. */
export function Onboarding({ refresh }: { refresh: () => Promise<void> }) {
  const [state, setState] = useState<{ invite: string | null; exists: boolean } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const invite = new URLSearchParams(location.search).get("invite") ?? localStorage.getItem("hf-invite");
      const { data } = await supabase().rpc("household_exists");
      setState({ invite, exists: Boolean(data) });
    })();
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const display_name = String(form.get("name")).trim();
    setBusy(true);
    setError("");
    const { error } = state!.invite
      ? await supabase().rpc("accept_invite", { invite_token: state!.invite, display_name })
      : await supabase().rpc("create_household", { household_name: String(form.get("household")).trim(), display_name });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    localStorage.removeItem("hf-invite");
    history.replaceState(null, "", "/");
    await refresh();
  }

  if (!state) return <p className="p-8 text-center text-zinc-500">Loading…</p>;
  const blocked = state.exists && !state.invite;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">{state.invite ? "Join your family" : blocked ? "Invite needed" : "Set up your home"}</h1>
      {blocked ? (
        <p>Ask the person who set up Home Finder to send you an invite link, then open it on this phone.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label>
            <span className="label">Your name</span>
            <input className="field" name="name" required />
          </label>
          {!state.invite && (
            <label>
              <span className="label">Household name</span>
              <input className="field" name="household" defaultValue="Our Home" required />
            </label>
          )}
          <button className="btn-primary" disabled={busy}>{state.invite ? "Join" : "Create home"}</button>
        </form>
      )}
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>
      <button className="btn-plain" onClick={signOut}>Sign out</button>
    </main>
  );
}
