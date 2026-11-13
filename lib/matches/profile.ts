import { LOBBY_SIZE } from "@/config/rating";
import type { UnitView } from "@/lib/sets/catalog";
import { letterFor, round1 } from "@/lib/rating/areas";
import { AREA_KEYS, type AreaKey, type AreaResult, type GradeLetter } from "@/lib/rating/types";
import { toSubjectDetail, type SubjectDetail } from "./subject-report";

/**
 * The player's profile over their recent games: the average of each grade
 * area (the profile chart), plus plain stats about their own games. Private to
 * the player; nothing here compares them with anyone else.
 */
export type PlayerProfile = {
  games: number;
  areas: Record<AreaKey, { average: number | null; letter: GradeLetter | null; detail: SubjectDetail | null }>;
  /** Different main units (the most valuable unit) across graded games. */
  variety: { mainUnits: number; games: number };
};

/** One game for the profile. Pass games newest first: the trend compares recent games with earlier ones. */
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
      const detail = toSubjectDetail(key, graded.flatMap((g) => g.areas.filter((a) => a.area === key)));
      if (scores.length === 0) return [key, { average: null, letter: null, detail }];
      const average = round1(scores.reduce((a, b) => a + b, 0) / scores.length);
      return [key, { average, letter: letterFor(average), detail }];
    }),
  ) as PlayerProfile["areas"];

  const mainUnits = new Set<string>();
  let withCore = 0;
  for (const g of graded) {
    const flex = g.areas.find((a) => a.area === "scouting");
    if (flex && flex.status === "graded" && flex.area === "scouting" && flex.facts.coreUnitIds[0]) {
      mainUnits.add(flex.facts.coreUnitIds[0]);
      withCore++;
    }
  }

  return {
    games: graded.length,
    areas,
    variety: { mainUnits: mainUnits.size, games: withCore },
  };
}

/**
 * Plain results over the player's stored games (normal and ranked, as listed):
 * how often they finished top 4 and 1st, their average place and the main
 * unit they ended on most. From this site's own records, not Riot's ranked
 * figures. Null with no games.
 */
export type PlayStats = {
  games: number;
  topFours: number;
  /** Share of games finished in the top 4, 0 to 100, whole number. */
  top4Rate: number;
  /** Games finished 1st. */
  wins: number;
  /** Share of games finished 1st, 0 to 100, whole number. */
  winRate: number;
  averagePlacement: number;
  /** The main unit (most valuable at the end) seen most often, when it led at least 2 games. */
  mostPlayed: { unit: UnitView; games: number } | null;
};

export function toPlayStats(games: { placement: number; mainUnit: UnitView | null }[]): PlayStats | null {
  if (games.length === 0) return null;
  const topFours = games.filter((g) => g.placement <= LOBBY_SIZE / 2).length;
  const wins = games.filter((g) => g.placement === 1).length;
  const counts = new Map<string, { unit: UnitView; games: number }>();
  for (const { mainUnit } of games) {
    if (!mainUnit) continue;
    const seen = counts.get(mainUnit.id);
    counts.set(mainUnit.id, { unit: seen?.unit ?? mainUnit, games: (seen?.games ?? 0) + 1 });
  }
  // Ties keep the unit seen first (games are newest first, so the more recent one).
  let mostPlayed: PlayStats["mostPlayed"] = null;
  for (const entry of counts.values()) if (!mostPlayed || entry.games > mostPlayed.games) mostPlayed = entry;
  return {
    games: games.length,
    topFours,
    top4Rate: Math.round((topFours / games.length) * 100),
    wins,
    winRate: Math.round((wins / games.length) * 100),
    averagePlacement: round1(games.reduce((sum, g) => sum + g.placement, 0) / games.length),
    mostPlayed: mostPlayed && mostPlayed.games >= 2 ? mostPlayed : null,
  };
}
