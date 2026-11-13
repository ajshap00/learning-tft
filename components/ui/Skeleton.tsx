import type { ReactNode } from "react";

/**
 * A loading placeholder shaped like the page it stands in for, so nothing
 * jumps when the real content arrives. The blocks are hidden from screen
 * readers; `label` is said instead. Still, no shimmer: nothing loops.
 */
export function Skeleton({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <div aria-hidden="true">{children}</div>
      <p className="sr-only">{label}</p>
    </div>
  );
}

/** One placeholder block. Size and shape it with `className` (height, width, rounding, margin). */
export function Bone({ className = "" }: { className?: string }) {
  return <div className={`rounded-control bg-surface/60 ${className}`} />;
}
