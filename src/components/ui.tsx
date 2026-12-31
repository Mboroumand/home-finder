"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useData } from "@/lib/data";
import { useFileUrls } from "@/lib/files";
import type { Item } from "@/lib/types";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl bg-white p-5 text-inherit backdrop:bg-black/50 dark:bg-zinc-900"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" className="btn-plain min-w-12" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      {children}
    </dialog>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header className="mb-4">
      {sub && <div className="mb-1 flex flex-wrap items-center gap-x-1 text-sm text-zinc-500">{sub}</div>}
      <h1 className="text-2xl font-bold break-words">{children}</h1>
    </header>
  );
}

export function ItemList({
  items,
  showPath = true,
  empty,
  note,
  selection,
}: {
  items: Item[];
  showPath?: boolean;
  empty?: string;
  note?: (item: Item) => React.ReactNode;
  selection?: { selected: Set<string>; toggle: (id: string) => void };
}) {
  const { tree, loans } = useData();
  const urls = useFileUrls(items.map((i) => i.thumb_path));
  if (!items.length) return empty ? <p className="py-3 text-zinc-500">{empty}</p> : null;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => {
        const loan = loans.find((l) => l.item_id === item.id);
        const body = (
          <>
            {item.thumb_path && urls[item.thumb_path] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urls[item.thumb_path]} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
            ) : (
              <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-2xl dark:bg-zinc-800">
                📦
              </span>
            )}
            <span className="min-w-0">
              <span className="block font-semibold break-words">
                {item.name}
                {item.quantity !== 1 && <span className="font-normal text-zinc-500"> × {item.quantity}</span>}
              </span>
              {showPath && (
                <span className="block text-sm break-words text-blue-700 dark:text-blue-400">{tree.path(item.location_id)}</span>
              )}
              {/* Someone has it, so it is not where the path says. */}
              {loan && <span className="block text-sm font-semibold text-amber-700 dark:text-amber-400">Checked out to {loan.borrower}</span>}
              {note && <span className="block text-sm text-zinc-500">{note(item)}</span>}
            </span>
          </>
        );
        const row = "card flex min-h-18 w-full items-center gap-3 p-2 text-left active:opacity-70";
        return (
          <li key={item.id}>
            {selection ? (
              <label className={`${row} cursor-pointer has-checked:ring-2 has-checked:ring-blue-600`}>
                <input
                  type="checkbox"
                  className="ml-1 size-6 shrink-0 accent-blue-600"
                  checked={selection.selected.has(item.id)}
                  onChange={() => selection.toggle(item.id)}
                />
                {body}
              </label>
            ) : (
              <Link href={`/items/${item.id}`} className={row}>{body}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
