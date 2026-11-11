import { formatWait } from "@/lib/riot/errors";
import type { GradeLetter } from "@/lib/rating/types";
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
};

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
  match: { playedAt: Date; queueId: number };
  grade?: { letter: string; overall: number } | null;
};

const LETTERS: readonly string[] = ["S", "A", "B", "C", "D"];

export function toGradeBrief(grade: { letter: string; overall: number } | null | undefined): GradeBrief | null {
  if (!grade || !LETTERS.includes(grade.letter)) return null;
  return { letter: grade.letter as GradeLetter, overall: grade.overall };
}

/** Splits stored games into the standard ones shown (newest first) and a count of the rest. */
export function toPlayerGames(
  stored: StoredGame[],
  standardQueueIds: ReadonlySet<number>,
  queueLabel: (queueId: number) => string,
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
