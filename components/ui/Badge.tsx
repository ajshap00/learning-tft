import type { HTMLAttributes, ReactNode } from "react";

/**
 * The one badge (2026-11-16, visual audit): a 24px pill with a 12px bold label, the same height
 * everywhere. Two kinds only: `neutral` (warm grey on the raised tile) for facts such as "Locked",
 * "Lowest grade" or a rank, and a status tone on its tint from the colour roles: `correct`
 * (done, "Top 4", "Answer"), `retry` (try again, "Your pick"), `accent` (the one highlight, such
 * as "Up next" or "You"), `sky` (info) and `meta` (the Boards page's Meta row places). Never colour
 * alone: the label always says it.
 * `dot` puts a small coloured dot before the label (a `bg-…` class), the way a lesson level shows
 * its colour (`bg-level-2`) on a neutral badge.
 */
export type BadgeTone = "neutral" | "correct" | "retry" | "accent" | "sky" | "meta";

const tones: Record<BadgeTone, { text: string; ground: string }> = {
  neutral: { text: "text-ink-muted", ground: "bg-raised" },
  correct: { text: "text-correct", ground: "bg-correct-tint" },
  retry: { text: "text-retry", ground: "bg-retry-tint" },
  accent: { text: "text-accent", ground: "bg-accent-tint" },
  sky: { text: "text-sky", ground: "bg-sky-tint" },
  meta: { text: "text-meta", ground: "bg-meta-tint" },
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  /** A `bg-…` class for a small dot before the label (decoration; the label carries the meaning). */
  dot?: string;
  /** The badge sits on a tile already in its tone's tint (an answered tile): the pill takes the page ground instead. */
  onTint?: boolean;
  className?: string;
  children: ReactNode;
};

export const badgeClass = (tone: BadgeTone = "neutral", onTint = false) =>
  `inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 font-sans text-micro leading-none font-bold whitespace-nowrap ${tones[tone].text} ${onTint ? "bg-paper" : tones[tone].ground}`;

export function Badge({ tone = "neutral", dot, onTint = false, className, children, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={`${badgeClass(tone, onTint)} ${className ?? ""}`}>
      {dot && <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dot}`} />}
      {children}
    </span>
  );
}
