"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { stepTiers, TIER_WORD, type ActiveTier, type TraitTier } from "@/lib/sets/tiers";
import { HoverCard, useHoverScope } from "./HoverCard";
import { TraitCardContent } from "./TraitCard";

/** A six-sided plate, point up, like the game's trait badges. */
const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";

/** Each tier's plate: a lit top fading to a deeper bottom; prismatic is a sheen of three tints. */
const PLATE: Record<TraitTier, string> = {
  inactive: "linear-gradient(to bottom, var(--color-game-tier-off), var(--color-game-tier-off-deep))",
  bronze: "linear-gradient(to bottom, var(--color-game-tier-bronze), var(--color-game-tier-bronze-deep))",
  silver: "linear-gradient(to bottom, var(--color-game-tier-silver), var(--color-game-tier-silver-deep))",
  gold: "linear-gradient(to bottom, var(--color-game-tier-gold), var(--color-game-tier-gold-deep))",
  // One-unit traits show as gold in the game (owner, 2026-11-12); the data keeps them apart as "unique".
  unique: "linear-gradient(to bottom, var(--color-game-tier-gold), var(--color-game-tier-gold-deep))",
  prismatic:
    "linear-gradient(135deg, var(--color-game-tier-prism-a) 0%, var(--color-game-tier-prism-b) 38%, var(--color-game-tier-prism-c) 62%, var(--color-game-tier-prism-deep) 100%)",
};

/** "Riftbeast, 5 units, silver": what a badge says to a screen reader. */
export function traitLabel(name: string, tier: TraitTier, count?: number): string {
  const units = count === undefined ? "" : `, ${count} ${count === 1 ? "unit" : "units"}`;
  return `${name}${units}, ${TIER_WORD[tier]}`;
}

/**
 * The trait's glyph on a hexagonal plate in its tier's colour: dark glyph on
 * a lit plate, a light glyph on the dark plate of an inactive trait. A thin
 * dark rim keeps the plate's edge crisp on any ground. Decorative: the
 * caller says the tier in words.
 */
export function TraitHex({
  tier,
  iconUrl,
  size = 28,
  className = "",
}: {
  tier: TraitTier;
  iconUrl?: string | null;
  size?: number;
  className?: string;
}) {
  const lit = tier !== "inactive";
  const icon = Math.round(size * 0.58);
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: Math.round(size * 1.1547), clipPath: HEX }}
      className={`relative flex shrink-0 items-center justify-center bg-game-deep ${className}`}
    >
      <span style={{ clipPath: HEX, backgroundImage: PLATE[tier] }} className="absolute inset-[7%]" />
      {tier === "prismatic" && (
        <span style={{ clipPath: HEX }} className="absolute inset-[7%] bg-gradient-to-b from-ink/45 via-transparent to-transparent" />
      )}
      {iconUrl && (
        <Image
          src={iconUrl}
          alt=""
          width={icon}
          height={icon}
          style={{ width: icon, height: icon }}
          className={`relative ${lit ? "brightness-0" : "opacity-75"}`}
        />
      )}
    </span>
  );
}

/** A breakpoint number on a small plate in its tier's colour (trait cards and cheat sheet tiles). */
export function StepHex({ units, tier, size = 22, faded = false }: { units: number; tier: ActiveTier; size?: number; faded?: boolean }) {
  const style: CSSProperties = { width: size, height: Math.round(size * 1.1547), clipPath: HEX, backgroundImage: PLATE[tier] };
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`flex shrink-0 items-center justify-center text-xs font-extrabold text-game-deep tabular ${faded ? "opacity-55" : ""}`}
    >
      {units}
    </span>
  );
}

/**
 * One trait as the game shows it, used everywhere a trait appears: the
 * plate in its tier colour, the unit count in a small dark box, the name,
 * and optionally the breakpoints ("3 › 5 › 7", the one reached bright).
 * `layout="stack"` puts the steps under the name (the game screen's trait
 * list); "row" keeps everything on one line (chips). Without `count` it is a
 * plain name badge (a unit's trait list). The whole badge is one phrase to
 * screen readers: "Riftbeast, 5 units, silver". With `id` it opens the
 * trait's card (what it does, each step, its units; the step this count
 * reaches marked) on hover, focus or a tap, unless it sits inside something
 * that already opens a card. An inactive trait with `nextAt` shows "1/2".
 */
export function TraitBadge({
  name,
  iconUrl,
  tier,
  count,
  breakpoints,
  tiers,
  steps = false,
  layout = "row",
  size = 26,
  className = "",
  id,
  nextAt,
  onBoard,
}: {
  /** The trait's id: the badge opens its card (resolved from the page's trait catalogue). */
  id?: string;
  /** Units the next step needs: an inactive badge shows "have/need". */
  nextAt?: number | null;
  /** Units of this trait in the picture, marked in its card. */
  onBoard?: string[];
  name: string;
  iconUrl?: string | null;
  tier: TraitTier;
  count?: number;
  breakpoints?: number[];
  tiers?: ActiveTier[];
  /** Show the breakpoints beside or under the name. */
  steps?: boolean;
  layout?: "row" | "stack";
  size?: number;
  className?: string;
}) {
  const scope = useHoverScope();
  const lit = tier !== "inactive";
  // A one-step trait (unique ones) has no ladder worth showing.
  const ladder = steps && breakpoints && breakpoints.length > 1 ? breakpoints : null;
  const colours = ladder ? stepTiers({ breakpoints: ladder, tiers }) : [];
  let reached = -1;
  ladder?.forEach((n, i) => {
    if (count !== undefined && count >= n) reached = i;
  });
  const stepLine = ladder && (
    <span className="flex items-center text-small whitespace-nowrap tabular text-ink-muted">
      {ladder.map((n, i) => (
        <span key={n} className="flex items-center">
          {/* Full ink-muted, never faded: a dimmed "›" fell below 4.5:1 (2026-11-16). */}
          {i > 0 && <span className="px-0.5">›</span>}
          <span
            className={i === reached ? "font-extrabold text-ink underline decoration-2 underline-offset-2" : ""}
            style={i === reached ? { textDecorationColor: `var(--color-game-tier-${colours[i] === "prismatic" ? "prism-b" : colours[i]})` } : undefined}
          >
            {n}
          </span>
        </span>
      ))}
    </span>
  );
  const label = `${traitLabel(name, tier, count)}${!lit && nextAt ? `, ${nextAt} switch it on` : ""}`;
  const body = (
    <>
      <span className="sr-only">{label}</span>
      <TraitHex tier={tier} iconUrl={iconUrl} size={size} />
      {count !== undefined && (
        <span
          aria-hidden="true"
          data-count
          className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-game-sm bg-game-deep px-1 text-xs font-extrabold tabular ring-1 ring-ink/15 ${
            lit ? "text-ink" : "text-ink-muted"
          }`}
        >
          {count}
          {!lit && nextAt ? <span className="font-bold opacity-70">/{nextAt}</span> : null}
        </span>
      )}
      {layout === "stack" ? (
        // In the game screen picture's one-column layout on a tablet the ladder sits beside the name, so a wide row stays
        // one line; on a phone (under 32rem) it goes back under the name, in two tight columns.
        <span
          aria-hidden="true"
          className="min-w-0 leading-tight @max-5xl/screen:flex @max-5xl/screen:flex-wrap @max-5xl/screen:items-baseline @max-5xl/screen:gap-x-2 @max-lg/screen:block"
        >
          <span className={`block text-[0.8125rem] break-words hyphens-auto font-bold ${lit || count === undefined ? "text-ink" : "text-ink-muted"}`}>{name}</span>
          {stepLine}
        </span>
      ) : (
        <>
          <span aria-hidden="true" className={`min-w-0 truncate font-bold ${lit || count === undefined ? "text-ink" : "text-ink-muted"}`}>
            {name}
          </span>
          {stepLine && <span aria-hidden="true">{stepLine}</span>}
        </>
      )}
    </>
  );
  const box = `inline-flex min-w-0 items-center gap-1.5 @max-lg/screen:gap-1 ${className}`;
  if (!id || scope !== "none") return <span className={box}>{body}</span>;
  return (
    <HoverCard
      as="span"
      focusable="auto"
      label={label}
      className={`${box} rounded-sm`}
      card={() => <TraitCardContent id={id} name={name} iconUrl={iconUrl ?? null} count={count} onBoard={onBoard} />}
    >
      {body}
    </HoverCard>
  );
}
