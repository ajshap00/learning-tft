import type { ReactNode } from "react";
import { ChevronDownIcon, PlusIcon } from "@/components/lesson/icons";

/**
 * A fold the reader opens: native <details>/<summary>, so it opens with Enter or Space, is announced as
 * expanded or collapsed and works without JavaScript; the `motion-details` pattern in globals.css animates it
 * (instant under reduced motion). Two looks (2026-11-16 visual audit, one shared fold in place of hand-built
 * copies):
 * - `card`: a standard card (ui/Card's surface and drop) whose 56px top row holds the summary and a plus that
 *   turns into a cross; the content sits under it with the card's padding (16px on phones, 24px from 640px).
 * - `quiet`: a small muted text link with a chevron, no fill of its own, so it sits on any ground.
 *
 * `summary` is the row's content (a heading may go inside it); `summaryClassName` adds type to the row (the
 * card row is the h3 step unless the caller sets its own). `className` goes on the <details>, `bodyClassName`
 * on the box around the children. `open` opens it at first; the reader can still close it.
 */
export function Disclosure({
  summary,
  children,
  look = "card",
  open,
  className = "",
  summaryClassName = "",
  bodyClassName = "",
}: {
  summary: ReactNode;
  children: ReactNode;
  look?: "card" | "quiet";
  open?: boolean;
  className?: string;
  summaryClassName?: string;
  bodyClassName?: string;
}) {
  if (look === "quiet") {
    return (
      <details open={open} className={`motion-details group/disclosure max-w-prose ${className}`}>
        <summary
          className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control text-small font-bold text-ink-muted underline decoration-line-strong underline-offset-4 transition-colors duration-fast hover:text-ink hover:decoration-ink [&::-webkit-details-marker]:hidden ${summaryClassName}`}
        >
          {summary}
          <ChevronDownIcon
            size={16}
            className="shrink-0 transition-transform duration-fast ease-snap group-open/disclosure:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <div className={bodyClassName}>{children}</div>
      </details>
    );
  }
  return (
    <details open={open} className={`motion-details group/disclosure rounded-card bg-surface shadow-card ${className}`}>
      <summary
        className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-4 py-3 transition-colors duration-fast sm:px-6 [&::-webkit-details-marker]:hidden ${summaryClassName || "text-h3"}`}
      >
        {summary}
        <span
          aria-hidden="true"
          className="shrink-0 text-ink-muted transition-transform duration-base ease-snap group-open/disclosure:rotate-45 motion-reduce:transition-none"
        >
          <PlusIcon size={20} />
        </span>
      </summary>
      <div className={`px-4 pb-6 sm:px-6 ${bodyClassName}`}>{children}</div>
    </details>
  );
}
