"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase";
import { buildTree, type Tree } from "./tree";
import type { Household, Item, Loan, Location, Member, ShoppingItem } from "./types";

type Snapshot = {
  userId: string;
  household: Household | null;
  members: Member[];
  locations: Location[];
  items: Item[];
  loans: Loan[]; // only the ones not yet returned
  shopping: ShoppingItem[];
};

type Data = Snapshot & {
  household: Household;
  tree: Tree;
  refresh: () => Promise<void>;
  offline: boolean;
};

const CACHE = "hf-data-v2";
const Context = createContext<Data | null>(null);

export const useData = () => {
  const data = useContext(Context);
  if (!data) throw new Error("useData must be used inside DataProvider");
  return data;
};

export async function signOut() {
  await supabase().auth.signOut();
  for (const key of Object.keys(localStorage)) if (key.startsWith("hf-")) localStorage.removeItem(key);
  sessionStorage.clear();
  // A full page load on purpose, so nothing from this account stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}

async function all<T>(table: "locations" | "items" | "loans" | "shopping_items"): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase().from(table).select("*");
    if (table === "loans") query = query.is("returned_at", null);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) throw error;
    out.push(...(data as T[]));
    if (data.length < 1000) return out;
  }
}

async function load(userId: string): Promise<Snapshot> {
  const db = supabase();
  const [household, members, locations, items, loans, shopping] = await Promise.all([
    db.from("households").select("id,name").maybeSingle(),
    db.from("household_members").select("user_id,display_name,role").order("created_at"),
    all<Location>("locations"),
    all<Item>("items"),
    all<Loan>("loans"),
    all<ShoppingItem>("shopping_items"),
  ]);
  if (household.error) throw household.error;
  if (members.error) throw members.error;
  return { userId, household: household.data, members: members.data as Member[], locations, items, loans, shopping };
}

export function DataProvider({
  children,
  onboarding: Onboarding,
}: {
  children: React.ReactNode;
  onboarding: React.ComponentType<{ refresh: () => Promise<void> }>;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [offline, setOffline] = useState(false);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const run = ++latest.current;
    const { data } = await supabase().auth.getSession();
    const userId = data.session?.user.id;
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (!userId) return window.location.assign("/login");
    try {
      const fresh = await load(userId);
      if (run !== latest.current) return;
      setSnapshot(fresh);
      setOffline(false);
      try {
        // Someone removed from the household keeps no copy on their phone.
        if (!fresh.household) {
          localStorage.removeItem(CACHE);
          localStorage.removeItem("hf-urls");
        } else localStorage.setItem(CACHE, JSON.stringify(fresh));
      } catch {
        localStorage.removeItem(CACHE);
      }
    } catch {
      if (run === latest.current) setOffline(true);
    }
  }, []);

  useEffect(() => {
    (async () => {
      // Show the last saved copy straight away, then update it.
      const { data } = await supabase().auth.getSession();
      try {
        const cached: Snapshot | null = JSON.parse(localStorage.getItem(CACHE) ?? "null");
        if (cached && cached.userId === data.session?.user.id) setSnapshot(cached);
      } catch {}
      await refresh();
    })();
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const tree = useMemo(() => snapshot && buildTree(snapshot.locations, snapshot.items), [snapshot]);

  if (!snapshot || !tree) {
    return (
      <p className="p-8 text-center text-zinc-500">
        {offline ? "Could not reach the server. Check your connection and reload." : "Loading…"}
      </p>
    );
  }
  if (!snapshot.household) return <Onboarding refresh={refresh} />;

  return (
    <Context.Provider value={{ ...snapshot, household: snapshot.household, tree, refresh, offline }}>
      {children}
    </Context.Provider>
  );
}
