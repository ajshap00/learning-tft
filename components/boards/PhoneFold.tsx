"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDownIcon } from "@/components/lesson/icons";

/**
 * A block of the board card that folds into one row on a narrow card (a phone's panel; 2026-11-16 visual audit)
 * and shows in full on a wider one. One copy of the content, laid out by the card's own width (the nearest
 * `@container`, the card): below 36rem a 48px row with the label and a chevron (`aria-expanded`), closed at
 * first, opening the content under it; from 36rem the row is gone and the content always shows.
 */
export function PhoneFold({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-control bg-surface px-4 text-left text-small font-bold text-ink transition-colors duration-fast hover:bg-raised @xl:hidden"
      >
        {label}
        <ChevronDownIcon size={18} className={`shrink-0 text-ink-muted transition-transform duration-fast ease-snap motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={id} className={open ? "mt-2 @xl:mt-0" : "@max-xl:hidden"}>
        {children}
      </div>
    </div>
  );
}
