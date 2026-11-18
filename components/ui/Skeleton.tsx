import type { ReactNode } from "react";

/**
 * A loading placeholder shaped like the page it stands in for, so nothing
 * jumps when the real content arrives. The blocks are hidden from screen
 * readers; the wrapper is a status named by `label` instead (an accessible
 * name, not a text node, so a text-only reader of the page does not see a
 * "Loading…" line). Each block carries the soft shimmer (globals.css
 * `skeleton-shimmer`, the one loop allowed; static under reduced motion).
 */
export function Skeleton({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={className}>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

/** One placeholder block (globals.css `skeleton`: the raised tone at 60%, visible on the ground and inside a surface card). Size and shape it with `className` (height, width, rounding, margin). */
export function Bone({ className = "" }: { className?: string }) {
  return <div className={`skeleton skeleton-shimmer rounded-control ${className}`} />;
}
