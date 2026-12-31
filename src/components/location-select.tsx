"use client";

import { useData } from "@/lib/data";

/** Every room, spot and container, shown with its full path. */
export function LocationSelect({
  exclude = [],
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { exclude?: string[] }) {
  const { tree } = useData();
  return (
    <select {...props} className="field">
      <option value="" disabled>Choose a place…</option>
      <option value="unsorted">Unsorted (decide later)</option>
      {tree.rooms.map((room) => (
        <optgroup key={room.id} label={room.name}>
          {tree.subtree(room.id).filter((id) => !exclude.includes(id)).map((id) => (
            <option key={id} value={id}>{tree.path(id)}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
