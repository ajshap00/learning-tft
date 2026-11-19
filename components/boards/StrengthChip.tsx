import type { RatedStrength, Strength } from "@/lib/boards/strength";
import { STRENGTH_WORDS } from "@/lib/boards/tiers";
import { Badge, type BadgeTone } from "@/components/ui/Badge";

/**
 * Each tier's colour (owner 2026-11-18: board tiers green/yellow/orange): Strong `correct` green,
 * Playable yellow, Niche orange. Orange here is a tier colour, not "try again"; the word always
 * says the tier. Its text class (the section heading's meter) and its badge tone.
 */
export const TIER_TEXT: Record<RatedStrength, string> = { strong: "text-correct", playable: "text-accent", niche: "text-retry" };
const TIER_TONE: Record<RatedStrength, BadgeTone> = { strong: "correct", playable: "accent", niche: "retry" };

/** Bars lit per label: three for Strong, two for Playable, one for Niche. */
const BARS: Record<RatedStrength, number> = { strong: 3, playable: 2, niche: 1 };

/**
 * The three-step meter alone, drawn in the current text colour (lit bars solid, the rest faint). Decoration:
 * the word always sits beside it.
 */
export function StrengthMeter({ strength, className = "" }: { strength: RatedStrength; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex h-2.5 items-end gap-0.5 ${className}`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`w-[3px] rounded-[1px] bg-current ${i < BARS[strength] ? "" : "opacity-25"}`} style={{ height: `${50 + i * 25}%` }} />
      ))}
    </span>
  );
}

/**
 * A board's strength tier right now (lib/boards/strength: our own label from
 * the saved play facts; the name only, the numbers stay internal, owner
 * 2026-11-15), as the one badge (ui/Badge, 2026-11-16 visual audit): the
 * meter and the word, in the tier's colour (TIER_TONE).
 * Draws nothing for a board with no play numbers ("unrated") or one too weak
 * for Niche ("weak"): the boards page leaves those boards off.
 */
export function StrengthChip({ strength }: { strength: Strength }) {
  // Compared here, not through ./strength isRated: client code never loads the rule (config/boards.ts).
  if (strength === "unrated" || strength === "weak") return null;
  return (
    <Badge tone={TIER_TONE[strength]} className="gap-1.5">
      <StrengthMeter strength={strength} />
      <span className="sr-only">Strength right now: </span>
      {STRENGTH_WORDS[strength]}
    </Badge>
  );
}
