import { APEX_TIERS } from "@/config/riot";
import { rankLabel, type RankedStanding } from "@/lib/riot/league";
import { Badge } from "@/components/ui/Badge";

/**
 * A player's current ranked standing as a small pill in the site's own look:
 * plain words ("Gold II · 45 LP", "Unranked"), no Riot emblems, on the shared
 * neutral `ui/Badge`. Master and above take its yellow tone; the word always carries the meaning. Nothing when the
 * rank couldn't be looked up.
 */
export function RankBadge({ standing, className = "" }: { standing: RankedStanding | null | undefined; className?: string }) {
  if (!standing) return null;
  const apex = standing.kind === "ranked" && APEX_TIERS.includes(standing.tier);
  return (
    <Badge tone={apex ? "accent" : "neutral"} className={`tabular ${className}`}>
      <span className="sr-only">Rank now: </span>
      {rankLabel(standing)}
    </Badge>
  );
}
