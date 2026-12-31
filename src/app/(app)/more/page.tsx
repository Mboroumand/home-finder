"use client";

import Link from "next/link";
import { PageTitle } from "@/components/ui";

const LINKS = [
  ["/shopping", "🛒", "Shopping list", "Things running low"],
  ["/loans", "🤝", "Checked out", "Who has what"],
  ["/alerts", "⏰", "Alerts", "Expiry, warranty and overdue"],
  ["/declutter", "🧹", "Declutter", "Keep, donate, sell, trash"],
  ["/bulk", "📝", "Bulk add", "Paste a list into one place"],
  ["/labels", "🔳", "QR labels", "Print labels for bins"],
  ["/data", "📄", "Import and export", "Spreadsheet (CSV) files"],
  ["/report", "🛡️", "Insurance report", "Photos and values by room"],
  ["/settings", "⚙️", "Settings", "Family, sample data, sign out"],
];

export default function More() {
  return (
    <>
      <PageTitle>More</PageTitle>
      <ul className="flex flex-col gap-2">
        {LINKS.map(([href, icon, label, hint]) => (
          <li key={href}>
            <Link href={href} className="card flex min-h-16 items-center gap-3 px-3 active:opacity-70">
              <span aria-hidden className="text-2xl">{icon}</span>
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-zinc-500">{hint}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
