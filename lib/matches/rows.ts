import { AREA_INFO } from "@/content/grading";
import { formatWait } from "@/lib/riot/errors";
import { unitValue } from "@/lib/rating/areas";
import { AREA_KEYS, type AreaKey, type GradeLetter } from "@/lib/rating/types";
import { lastRoundToStage } from "@/lib/riot/stage";
import type { SyncResult } from "./sync";

/** The short form of a coaching grade, as the list shows it. */
export type GradeBrief = { letter: GradeLetter; overall: number };

/** One game as the match list shows it. Plain values, safe to send to the browser. */
export type GameRow = {
  matchId: string;
  placement: number;
  level: number;
  /** Stage-round the player's game ended at, like "5-3". */
  lastStage: string;
  /** ISO date-time. */
  playedAt: string;
  queueLabel: string;
  /** Null until the game is graded (or when its set data is missing). */
  grade: GradeBrief | null;
  /** The most valuable unit on the final team, to picture the game. Null without set data. */
  mainUnit: GameUnitBrief | null;
  /** Name of the subject the game's "next time, try" line points at, if any. */
  tryNext: string | null;
};

export type GameUnitBrief = { name: string; imageUrl: string | null };

/** What the list needs to know about a unit: its name, cost and picture, from set data. */
export type UnitInfoFor = (
  setNumber: number,
  characterId: string,
) => { name: string; cost: number; imageUrl: string | null } | undefined;

export type PlayerGames = {
  games: GameRow[];
  /** Stored games from modes the list does not show (special modes, unknown queues). */
  otherModeCount: number;
};

export type StoredGame = {
  matchId: string;
  placement: number;
  level: number;
  lastRound: number;
  match: { playedAt: Date; queueId: number; setNumber?: number };
  grade?: { letter: string; overall: number; summary?: unknown } | null;
  /** The final team as stored (a JSON column, so checked before use). */
  units?: unknown;
};

const LETTERS: readonly string[] = ["S", "A", "B", "C", "D"];

export function toGradeBrief(grade: { letter: string; overall: number } | null | undefined): GradeBrief | null {
  if (!grade || !LETTERS.includes(grade.letter)) return null;
  return { letter: grade.letter as GradeLetter, overall: grade.overall };
}

/** The final team's most valuable unit (cost times star weight), as the grade's Scouting subject counts it. */
export function mainUnitOf(units: unknown, setNumber: number | undefined, unitInfo: UnitInfoFor | undefined): GameUnitBrief | null {
  if (!Array.isArray(units) || setNumber === undefined || !unitInfo) return null;
  let best: { value: number; unit: GameUnitBrief } | null = null;
  for (const raw of units) {
    if (typeof raw !== "object" || raw === null) continue;
    const { characterId, stars } = raw as { characterId?: unknown; stars?: unknown };
    if (typeof characterId !== "string" || typeof stars !== "number") continue;
    const info = unitInfo(setNumber, characterId);
    if (!info) continue;
    const value = unitValue({ characterId, cost: info.cost, stars, items: [] });
    if (!best || value > best.value) best = { value, unit: { name: info.name, imageUrl: info.imageUrl } };
  }
  return best?.unit ?? null;
}

/** The subject a stored grade summary says to try next, by name. */
export function tryNextOf(summary: unknown): string | null {
  if (typeof summary !== "object" || summary === null) return null;
  const nextTime = (summary as { nextTime?: unknown }).nextTime;
  if (typeof nextTime !== "object" || nextTime === null) return null;
  const area = (nextTime as { area?: unknown }).area;
  return typeof area === "string" && (AREA_KEYS as readonly string[]).includes(area)
    ? AREA_INFO[area as AreaKey].name
    : null;
}

/** Splits stored games into the standard ones shown (newest first) and a count of the rest. */
export function toPlayerGames(
  stored: StoredGame[],
  standardQueueIds: ReadonlySet<number>,
  queueLabel: (queueId: number) => string,
  unitInfo?: UnitInfoFor,
): PlayerGames {
  const standard = stored
    .filter((game) => standardQueueIds.has(game.match.queueId))
    .sort((a, b) => b.match.playedAt.getTime() - a.match.playedAt.getTime());
  return {
    games: standard.map((game) => ({
      matchId: game.matchId,
      placement: game.placement,
      level: game.level,
      lastStage: lastRoundToStage(game.lastRound).label,
      playedAt: game.match.playedAt.toISOString(),
      queueLabel: queueLabel(game.match.queueId),
      grade: toGradeBrief(game.grade),
      mainUnit: mainUnitOf(game.units, game.match.setNumber, unitInfo),
      tryNext: toGradeBrief(game.grade) ? tryNextOf(game.grade?.summary) : null,
    })),
    otherModeCount: stored.length - standard.length,
  };
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export type SyncMessage = { tone: "success" | "info"; message: string };

/** Plain-language summary of a sync for the player. */
export function describeSyncResult(result: SyncResult): SyncMessage {
  if (result.status === "cooldown") {
    return {
      tone: "info",
      message: `You checked for new games a moment ago. You can check again in about ${formatWait(result.retryAfterSeconds)}.`,
    };
  }

  const parts: string[] = [];
  if (result.newGames === 0 && !result.partial) {
    parts.push("You're up to date. No new games since last time.");
  } else if (result.newStandardGames > 0) {
    parts.push(`Found ${plural(result.newStandardGames, "new game", "new games")}.`);
  } else if (result.newGames > 0) {
    parts.push("No new normal or ranked games.");
  }
  if (result.newOtherModeGames > 0) {
    parts.push(
      `${plural(result.newOtherModeGames, "game", "games")} from other modes ${result.newOtherModeGames === 1 ? "was" : "were"} saved but ${result.newOtherModeGames === 1 ? "isn't" : "aren't"} shown.`,
    );
  }
  if (result.partial) {
    parts.push(
      `Riot asked us to slow down, so some games are still waiting. Check again in about ${formatWait(result.retryAfterSeconds ?? 120)}.`,
    );
  }
  return { tone: result.newGames > 0 ? "success" : "info", message: parts.join(" ") };
}
