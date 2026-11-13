import { STRENGTH_WORDS, type Strength } from "@/lib/boards/strength";

/** Bars lit and colours per label: three yellow bars for Strong, two blue for Playable, one grey for Niche; Not rated yet is an outlined chip with no bars lit. */
const LOOK: Record<Strength, { bars: number; chip: string; bar: string }> = {
  strong: { bars: 3, chip: "bg-accent-tint text-accent", bar: "bg-accent" },
  playable: { bars: 2, chip: "bg-sky-tint text-sky", bar: "bg-sky" },
  niche: { bars: 1, chip: "bg-sunken text-ink-muted", bar: "bg-ink-muted" },
  unrated: { bars: 0, chip: "border border-dashed border-line-strong text-ink-muted", bar: "bg-ink-muted" },
};

/**
 * A board's strength right now (lib/boards/strength: our own label from the
 * saved play facts), as a small chip: a three-step meter and the word.
 * `size="sm"` for small marks, the default for card headers, `"lg"` for the
 * boards page's section headings.
 */
const SIZE = { sm: "gap-1.5 px-2 py-0.5 text-xs", md: "gap-1.5 px-2.5 py-0.5 text-sm", lg: "gap-2 px-3.5 py-1 text-lg" } as const;

/** `solid`: sits on a picture, so the outlined Not rated yet chip gets a ground too. */
export function StrengthChip({ strength, size = "md", solid = false }: { strength: Strength; size?: keyof typeof SIZE; solid?: boolean }) {
  const look = LOOK[strength];
  return (
    <span className={`inline-flex items-center rounded-full font-bold ${look.chip} ${solid && strength === "unrated" ? "bg-surface" : ""} ${SIZE[size]}`}>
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
