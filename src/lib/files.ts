"use client";

import { useEffect, useState } from "react";
import { BUCKET, supabase } from "./supabase";

export const newId = () =>
  crypto.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
  );

async function shrink(file: File, max: number): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read that photo"))), "image/jpeg", 0.82),
  );
}

export async function uploadPhoto(householdId: string, itemId: string, file: File) {
  const [full, thumb] = await Promise.all([shrink(file, 1600), shrink(file, 320)]);
  const base = `${householdId}/${itemId}/${newId()}`;
  const paths = { photo_path: `${base}.jpg`, thumb_path: `${base}-thumb.jpg` };
  const bucket = supabase().storage.from(BUCKET);
  for (const [path, blob] of [[paths.photo_path, full], [paths.thumb_path, thumb]] as const) {
    const { error } = await bucket.upload(path, blob, { contentType: "image/jpeg", cacheControl: "86400" });
    if (error) throw error;
  }
  return paths;
}

export async function removeFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length) await supabase().storage.from(BUCKET).remove(list);
}

// Private files are shown through links that expire. Links are reused until then
// so the browser can keep the images cached.
const KEY = "hf-urls";
const LIFETIME = 24 * 60 * 60;
type Cache = Record<string, { url: string; until: number }>;

const readCache = (): Cache => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
};

export function useFileUrls(paths: (string | null | undefined)[]) {
  const wanted = paths.filter((p): p is string => Boolean(p)).join("\n");
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!wanted) return;
    let live = true;
    (async () => {
      const cache = readCache();
      const list = wanted.split("\n");
      const missing = list.filter((p) => !(cache[p]?.until > Date.now()));
      if (missing.length) {
        const { data } = await supabase().storage.from(BUCKET).createSignedUrls(missing, LIFETIME);
        for (const entry of data ?? []) {
          if (entry.path && entry.signedUrl) {
            cache[entry.path] = { url: entry.signedUrl, until: Date.now() + (LIFETIME - 3600) * 1000 };
          }
        }
        try {
          localStorage.setItem(KEY, JSON.stringify(cache));
        } catch {
          localStorage.removeItem(KEY);
        }
      }
      if (live) setUrls((old) => ({ ...old, ...Object.fromEntries(list.flatMap((p) => (cache[p] ? [[p, cache[p].url]] : []))) }));
    })();
    return () => {
      live = false;
    };
  }, [wanted]);

  return urls;
}
