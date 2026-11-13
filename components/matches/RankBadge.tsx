import { APEX_TIERS } from "@/config/riot";
import { rankLabel, type RankedStanding } from "@/lib/riot/league";

/**
 * A player's current ranked standing as a small pill in the site's own look:
 * plain words ("Gold II · 45 LP", "Unranked"), no Riot emblems. Master and
 * above read in yellow; the word always carries the meaning. Nothing when the
 * rank couldn't be looked up.
 */
export function RankBadge({ standing, className = "" }: { standing: RankedStanding | null | undefined; className?: string }) {
  if (!standing) return null;
  const apex = standing.kind === "ranked" && APEX_TIERS.includes(standing.tier);
  const tone =
    standing.kind === "unranked" ? "text-ink-muted" : apex ? "text-accent ring-accent/40" : "text-ink";
  return (
    <span
      className={`inline-flex items-center rounded-full bg-sunken px-2 py-px text-xs leading-5 font-bold whitespace-nowrap tabular ring-1 ring-line ${tone} ${className}`}
    >
      <span className="sr-only">Rank now: </span>
      {rankLabel(standing)}
    </span>
  );
}
