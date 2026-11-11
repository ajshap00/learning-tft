import type { ReactNode } from "react";

/**
 * A lit sign: a tile framed by a row of marquee bulbs. Every other bulb is
 * lit; the lit ones chase once around the frame when the sign appears, then
 * hold still (reduced motion: no chase). Decorative frame only; the content
 * inside carries all meaning.
 */
export function Marquee({
  children,
  chase = true,
  className,
}: {
  children: ReactNode;
  /** Run the one-time bulb chase. */
  chase?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative rounded-card bg-surface p-6 shadow-lift sm:p-8 ${className ?? ""}`}>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-[9px] h-[calc(100%-18px)] w-[calc(100%-18px)] overflow-visible"
      >
        <rect
          width="100%"
          height="100%"
          rx="12"
          fill="none"
          stroke="var(--color-bulb-off)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="0 12"
        />
        <rect
          width="100%"
          height="100%"
          rx="12"
          fill="none"
          stroke="var(--color-bulb)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="0 24"
          className={`[filter:drop-shadow(0_0_3px_rgb(255_242_196/0.9))] ${chase ? "animate-chase" : ""}`}
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
