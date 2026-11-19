import type { HTMLAttributes, ReactNode, Ref } from "react";

/**
 * The one card (2026-11-16, visual audit): a lit `surface` tile with the cream hairline and soft drop
 * (`shadow-card`), 16px padding on phones and 24px from 640px. Sunken black is never a card:
 * it is only for a well inside one (`Well`).
 */
type CardProps = HTMLAttributes<HTMLDivElement> & {
  ref?: Ref<HTMLDivElement>;
  className?: string;
  children: ReactNode;
};

export function Card({ className, children, ...rest }: CardProps) {
  return (
    <div {...rest} className={`rounded-card bg-surface shadow-card p-4 sm:p-6 ${className ?? ""}`}>
      {children}
    </div>
  );
}

/** A recessed well inside a card (fact tiles, a hint, an empty slot): `sunken`, never a top-level panel. */
export function Well({ className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { className?: string; children: ReactNode }) {
  return (
    <div {...rest} className={`rounded-control bg-sunken p-4 ${className ?? ""}`}>
      {children}
    </div>
  );
}
