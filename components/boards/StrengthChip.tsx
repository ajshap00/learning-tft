import type { RatedStrength, Strength } from "@/lib/boards/strength";
import { STRENGTH_WORDS } from "@/lib/boards/tiers";

/** Bars lit and colours per label: three yellow bars for Strong, two blue for Playable, one grey for Niche. */
const LOOK: Record<RatedStrength, { bars: number; chip: string; bar: string }> = {
  strong: { bars: 3, chip: "bg-accent-tint text-accent", bar: "bg-accent" },
  playable: { bars: 2, chip: "bg-sky-tint text-sky", bar: "bg-sky" },
  niche: { bars: 1, chip: "bg-sunken text-ink-muted", bar: "bg-ink-muted" },
};

/**
 * A board's strength tier right now (lib/boards/strength: our own label from
 * the saved play facts; the name only, the numbers stay internal, owner
 * 2026-11-15), as a small chip: a three-step meter and the word.
 * `size="sm"` for small marks, the default for card headers, `"lg"` for the
 * boards page's section headings. Draws nothing for a board with no play
 * numbers ("unrated"): the boards page leaves those boards off.
 */
const SIZE = { sm: "gap-1.5 px-2 py-0.5 text-[0.8125rem]", md: "gap-1.5 px-2.5 py-0.5 text-sm", lg: "gap-2 px-3.5 py-1 text-lg" } as const;

export function StrengthChip({ strength, size = "md" }: { strength: Strength; size?: keyof typeof SIZE }) {
  if (strength === "unrated") return null;
  const look = LOOK[strength];
  return (
    <span className={`inline-flex items-center rounded-full font-bold ${look.chip} ${SIZE[size]}`}>
      <span aria-hidden="true" className={`flex items-end gap-[2px] ${size === "lg" ? "h-3.5" : "h-2.5"}`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={`${size === "lg" ? "w-1" : "w-[3px]"} rounded-[1px] ${i < look.bars ? look.bar : "bg-current opacity-25"}`} style={{ height: `${50 + i * 25}%` }} />
        ))}
      </span>
      <span className="sr-only">Strength right now: </span>
      {STRENGTH_WORDS[strength]}
    </span>
  );
}
