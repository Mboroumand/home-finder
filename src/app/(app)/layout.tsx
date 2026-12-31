"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Onboarding } from "@/components/onboarding";
import { DataProvider, useData } from "@/lib/data";
import { resetSearch } from "@/components/search";

function Nav() {
  const pathname = usePathname();
  const { tree, offline } = useData();
  const unsorted = tree.itemsAt(null).length;
  const tabs = [
    { href: "/", icon: "🔍", label: "Find" },
    { href: "/map", icon: "🗺️", label: "Map" },
    { href: "/rooms", icon: "🏠", label: "Rooms" },
    { href: "/items/new", icon: "➕", label: "Add" },
    { href: "/unsorted", icon: "📥", label: "Unsorted", badge: unsorted },
    { href: "/more", icon: "☰", label: "More" },
  ];
  return (
    <>
      {offline && (
        <p className="fixed inset-x-0 top-0 z-20 bg-amber-200 p-1 text-center text-sm text-amber-900">
          Offline: showing the last saved list
        </p>
      )}
      <nav className="print:hidden fixed inset-x-0 bottom-0 z-10 border-t border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-zinc-800 dark:bg-zinc-900">
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((t) => (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                // Tapping Find always starts a fresh search.
                onClick={t.href === "/" ? resetSearch : undefined}
                aria-current={pathname === t.href ? "page" : undefined}
                aria-label={t.badge ? `${t.label}, ${t.badge} items` : t.label}
                className="flex min-h-16 flex-col items-center justify-center text-xs text-zinc-500 aria-[current=page]:font-bold aria-[current=page]:text-blue-600 dark:aria-[current=page]:text-blue-400"
              >
                <span aria-hidden className="relative text-xl">
                  {t.icon}
                  {!!t.badge && (
                    <span className="absolute -top-1 left-5 rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{t.badge}</span>
                  )}
                </span>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider onboarding={Onboarding}>
      <main className="mx-auto max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-32 print:max-w-none print:p-0">{children}</main>
      <Nav />
    </DataProvider>
  );
}
