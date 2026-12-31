"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setMessage("");

    // Remember an invite link so it survives sign-up and email confirmation.
    const next = new URLSearchParams(location.search).get("next") ?? "/";
    const safeNext = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
    const invite = new URL(safeNext, location.origin).searchParams.get("invite");
    if (invite) localStorage.setItem("hf-invite", invite);

    const { auth } = supabase();
    const { data, error } = creating
      ? await auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
      : await auth.signInWithPassword({ email, password });

    if (error) setMessage(error.message);
    else if (!data.session) setMessage("Check your email to confirm your address, then sign in.");
    else return window.location.assign(safeNext);
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold">Home Finder</h1>
      <p className="text-zinc-500">{creating ? "Create your account" : "Sign in to find your things"}</p>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label>
          <span className="label">Email</span>
          <input className="field" name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          <span className="label">Password</span>
          <input
            className="field"
            name="password"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={8}
            required
          />
        </label>
        <button className="btn-primary" disabled={busy}>
          {creating ? "Create account" : "Sign in"}
        </button>
      </form>
      <p role="status" className="text-sm text-red-600 dark:text-red-400">{message}</p>
      <button className="btn-plain" onClick={() => { setCreating(!creating); setMessage(""); }}>
        {creating ? "I already have an account" : "Create a new account"}
      </button>
    </main>
  );
}
