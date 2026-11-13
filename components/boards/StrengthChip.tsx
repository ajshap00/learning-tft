import { STRENGTH_WORDS, type Strength } from "@/lib/boards/strength";

/** Bars lit and colours per label: three yellow bars for Strong, two blue for Playable, one grey for Niche. */
const LOOK: Record<Strength, { bars: number; chip: string; bar: string }> = {
  strong: { bars: 3, chip: "bg-accent-tint text-accent", bar: "bg-accent" },
  playable: { bars: 2, chip: "bg-sky-tint text-sky", bar: "bg-sky" },
  niche: { bars: 1, chip: "bg-sunken text-ink-muted", bar: "bg-ink-muted" },
};

/**
 * A board's strength right now (lib/boards/strength: our own label from the
 * saved play facts), as a small chip: a three-step meter and the word.
 * `size="sm"` for tiles, the default for card headers.
 */
export function StrengthChip({ strength, size = "md" }: { strength: Strength; size?: "sm" | "md" }) {
  const look = LOOK[strength];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${look.chip} ${size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-0.5 text-sm"}`}
    >
      <span aria-hidden="true" className="flex h-2.5 items-end gap-[2px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`w-[3px] rounded-[1px] ${i < look.bars ? look.bar : "bg-current opacity-25"}`} style={{ height: `${50 + i * 25}%` }} />
        ))}
      </span>
      <span className="sr-only">Strength right now: </span>
      {STRENGTH_WORDS[strength]}
    </span>
  );
}
