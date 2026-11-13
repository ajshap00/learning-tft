"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import type { SetAugment } from "@/lib/sets/lookup";
import { HoverCard, useHoverScope } from "./HoverCard";
import { AugmentIcon as AugmentGlyph } from "./icons";

/** Thin ring in the tier's colour (the game's silver, gold and prismatic), none when the tier is unknown. */
const TIER_RING: Record<NonNullable<SetAugment["tier"]>, string> = {
  silver: "ring-game-tier-silver",
  gold: "ring-game-tier-gold",
  prismatic: "ring-game-tier-prism-deep",
};
/** The fallback glyph's colour, matching the ring. */
const TIER_TEXT: Record<NonNullable<SetAugment["tier"]>, string> = {
  silver: "text-game-tier-silver",
  gold: "text-game-tier-gold",
  prismatic: "text-game-tier-prism-deep",
};
const TIER_WORD: Record<NonNullable<SetAugment["tier"]>, string> = { silver: "Silver", gold: "Gold", prismatic: "Prismatic" };

/**
 * An augment's round icon, ringed in its tier's colour. With no picture (or the
 * game's stand-in one), `fallback` is drawn inside the ring, else the augment
 * glyph in the tier's colour.
 */
export function AugmentIcon({ augment, size, fallback }: { augment: Pick<SetAugment, "imageUrl" | "tier">; size: number; fallback?: ReactNode }) {
  const ring = augment.tier ? `ring-2 ${TIER_RING[augment.tier]}` : "";
  return augment.imageUrl ? (
    <Image
      src={augment.imageUrl}
      alt=""
      width={size}
      height={size}
      quality={90}
      className={`shrink-0 rounded-full bg-game-deep ${ring}`}
      style={{ width: size, height: size }}
    />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-game-deep ${ring}`} style={{ width: size, height: size }}>
      {fallback ?? <AugmentGlyph size={Math.round(size * 0.6)} className={augment.tier ? TIER_TEXT[augment.tier] : "text-ink-muted"} />}
    </span>
  );
}

/** The augment's card, in the cards' shared structure: icon, name and tier, then what it does. */
export function AugmentInfo({ augment }: { augment: SetAugment }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <AugmentIcon augment={augment} size={40} />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-lg leading-tight font-extrabold text-balance">{augment.name}</p>
          <p className="m-0 mt-0.5 text-xs text-ink-muted">{augment.tier ? `${TIER_WORD[augment.tier]} augment` : "Augment"}</p>
        </div>
      </div>
      <div className="mt-3">
        {(augment.description ?? "What it does is shown in the game.").split("\n").map((line, i) => (
          <p key={i} className={`m-0 text-ink-muted ${i > 0 ? "mt-1" : ""}`}>
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * Wraps whatever pictures or names an augment so it opens the augment's card
 * on hover, keyboard focus or a tap (plain inside an open card). The shared
 * pattern for every augment on the site.
 */
export function AugmentCard({ augment, className = "", children }: { augment: SetAugment; className?: string; children: ReactNode }) {
  const scope = useHoverScope();
  if (scope === "card") return <span className={className}>{children}</span>;
  return (
    <HoverCard
      as="span"
      focusable="auto"
      label={`${augment.name}${augment.tier ? `, ${augment.tier} augment` : ""}`}
      card={() => <AugmentInfo augment={augment} />}
      className={className}
    >
      {children}
    </HoverCard>
  );
}
