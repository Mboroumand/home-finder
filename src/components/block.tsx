"use client";

import { useRef, useState } from "react";
import { clamp, snap, type Rect } from "@/lib/layout";

/**
 * A rectangle on a grid that can be tapped and, when editable, dragged and resized.
 * On touch screens a block is dragged only once selected, so the page can still scroll.
 */
export function Block({
  rect,
  bounds,
  minY = 0,
  editable,
  selected,
  onSelect,
  onChange,
  label,
  className,
  children,
}: {
  rect: Rect;
  bounds: { w: number; h: number };
  minY?: number;
  editable: boolean;
  selected: boolean;
  onSelect: () => void;
  onChange: (rect: Rect) => void;
  label: string;
  className: string;
  children?: React.ReactNode;
}) {
  const [draft, setDraft] = useState<Rect | null>(null);
  const drag = useRef<{ x: number; y: number; unit: number; resize: boolean; next: Rect } | null>(null);
  const shown = draft ?? rect;

  const moved = (dx: number, dy: number, resize: boolean) =>
    resize
      ? clamp({ ...rect, w: Math.min(rect.w + dx, bounds.w - rect.x), h: Math.min(rect.h + dy, bounds.h - rect.y) }, bounds.w, bounds.h, minY)
      : clamp({ ...rect, x: rect.x + dx, y: rect.y + dy }, bounds.w, bounds.h, minY);

  function down(e: React.PointerEvent<HTMLElement>, resize = false) {
    e.stopPropagation();
    if (!editable || (e.pointerType === "touch" && !selected)) return;
    const block = e.currentTarget.closest("[data-block]") as HTMLElement;
    const parent = block.parentElement!.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, unit: parent.width / bounds.w, resize, next: rect };
    onSelect();
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    e.stopPropagation();
    d.next = moved(snap((e.clientX - d.x) / d.unit), snap((e.clientY - d.y) / d.unit), d.resize);
    setDraft(d.next);
  }
  function up(save: boolean) {
    const d = drag.current;
    drag.current = null;
    setDraft(null);
    if (save && d && (d.next.x !== rect.x || d.next.y !== rect.y || d.next.w !== rect.w || d.next.h !== rect.h)) onChange(d.next);
  }

  const pointer = {
    onPointerMove: move,
    onPointerUp: () => up(true),
    onPointerCancel: () => up(false),
  };

  return (
    <div
      data-block
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={selected}
      className={`absolute overflow-hidden select-none ${className} ${selected ? "z-10 ring-4 ring-blue-600" : ""} ${editable && selected ? "cursor-move touch-none" : "cursor-pointer"}`}
      style={{
        left: `${(shown.x / bounds.w) * 100}%`,
        top: `${(shown.y / bounds.h) * 100}%`,
        width: `${(shown.w / bounds.w) * 100}%`,
        height: `${(shown.h / bounds.h) * 100}%`,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        const step = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] }[e.key];
        if (e.key === "Enter" || e.key === " ") onSelect();
        else if (step && editable) onChange(moved(step[0], step[1], e.shiftKey));
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onPointerDown={(e) => down(e)}
      {...pointer}
    >
      {children}
      {editable && selected && (
        <span
          data-testid="resize"
          aria-hidden
          className="absolute right-0 bottom-0 z-20 flex size-8 cursor-nwse-resize touch-none items-end justify-end rounded-tl-xl bg-blue-600 p-1 text-sm leading-none text-white"
          onPointerDown={(e) => down(e, true)}
          {...pointer}
        >
          ⤡
        </span>
      )}
    </div>
  );
}
