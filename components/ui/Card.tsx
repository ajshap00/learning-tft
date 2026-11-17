import type { ElementType, HTMLAttributes, ReactNode, Ref } from "react";

/**
 * The one card (2026-11-16, visual audit): a lit `surface` tile with the cream hairline and soft drop
 * (`shadow-card`), 16px padding on phones and 24px from 640px. `highlight` marks the one current or
 * next item in a set with a 2px yellow ring; use it once per group. Sunken black is never a card:
 * it is only for a well inside one (`Well`).
 */
type CardProps = HTMLAttributes<HTMLElement> & {
  ref?: Ref<HTMLElement>;
  as?: ElementType;
  /** "none" when the content brings its own padding (a picture edge to edge, a list of rows). */
  padding?: "md" | "none";
  /** The one highlighted card in a group: a 2px yellow ring. */
  highlight?: boolean;
  className?: string;
  children: ReactNode;
};

export function Card({
  as: Tag = "div",
  padding = "md",
  highlight = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <Tag
      {...rest}
      className={`rounded-card bg-surface shadow-card ${padding === "md" ? "p-4 sm:p-6" : ""} ${highlight ? "ring-2 ring-accent" : ""} ${className ?? ""}`}
    >
      {children}
    </Tag>
  );
}

/** A recessed well inside a card (fact tiles, a hint, an empty slot): `sunken`, never a top-level panel. */
export function Well({
  as: Tag = "div",
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; className?: string; children: ReactNode }) {
  return (
    <Tag {...rest} className={`rounded-control bg-sunken p-4 ${className ?? ""}`}>
      {children}
    </Tag>
  );
}
