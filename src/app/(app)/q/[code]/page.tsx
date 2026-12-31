"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useData } from "@/lib/data";

/** Where a scanned QR label lands. */
export default function Scan() {
  const { code } = useParams<{ code: string }>();
  const id = useData().locations.find((l) => l.qr_code === code)?.id;
  const router = useRouter();
  useEffect(() => {
    if (id) router.replace(`/l/${id}`);
  }, [id, router]);
  if (id) return <p className="text-zinc-500">Opening…</p>;
  return <p>This label does not match any place. It may have been deleted. <Link href="/" className="underline">Search instead</Link></p>;
}
