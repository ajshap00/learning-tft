import { LOBBY_SIZE } from "@/config/rating";
import { letterFor, round1 } from "@/lib/rating/areas";
import { AREA_KEYS, type AreaKey, type AreaResult, type GradeLetter } from "@/lib/rating/types";

/**
 * The player's profile over their recent games: the average of each grade
 * area (the profile chart), plus plain stats about their own games. Private to
 * the player; nothing here compares them with anyone else.
 */
export type PlayerProfile = {
  games: number;
  averagePlacement: number;
  /** Share of games finished in the top 4, 0 to 100. */
  top4Rate: number;
  areas: Record<AreaKey, { average: number | null; letter: GradeLetter | null }>;
  /** Different main units (the most valuable unit) across graded games. */
  variety: { mainUnits: number; games: number };
};

export type ProfileGame = { placement: number; areas: AreaResult[] | null };

/** The profile needs at least this many graded games to mean anything. */
export const PROFILE_MIN_GAMES = 3;

export function toProfile(games: ProfileGame[]): PlayerProfile | null {
  const graded = games.filter((g): g is { placement: number; areas: AreaResult[] } => Array.isArray(g.areas));
  if (graded.length < PROFILE_MIN_GAMES) return null;

  const areas = Object.fromEntries(
    AREA_KEYS.map((key) => {
      const scores = graded.flatMap((g) => {
        const area = g.areas.find((a) => a.area === key);
        return area && area.status === "graded" ? [area.score] : [];
      });
      if (scores.length === 0) return [key, { average: null, letter: null }];
      const average = round1(scores.reduce((a, b) => a + b, 0) / scores.length);
      return [key, { average, letter: letterFor(average) }];
    }),
  ) as PlayerProfile["areas"];

  const mainUnits = new Set<string>();
  let withCore = 0;
  for (const g of graded) {
    const flex = g.areas.find((a) => a.area === "flexibility");
    if (flex && flex.status === "graded" && flex.area === "flexibility" && flex.facts.coreUnitIds[0]) {
      mainUnits.add(flex.facts.coreUnitIds[0]);
      withCore++;
    }
  }

  const placements = graded.map((g) => g.placement);
  return {
    games: graded.length,
    averagePlacement: round1(placements.reduce((a, b) => a + b, 0) / placements.length),
    top4Rate: Math.round((placements.filter((p) => p <= LOBBY_SIZE / 2).length / placements.length) * 100),
    areas,
    variety: { mainUnits: mainUnits.size, games: withCore },
  };
}
