import type { AreaResult, GradeSummary } from "@/lib/rating/types";
import { lastRoundToStage } from "@/lib/riot/stage";
import { toGradeBrief, type GradeBrief } from "./rows";

/** One game with its full coaching grade (the final board is in the lobby view, lib/matches/lobby.ts). Plain values, safe to send to the browser. */
export type GameDetail = {
  matchId: string;
  placement: number;
  level: number;
  /** Stage-round the player's game ended at, like "5-3". */
  lastStage: string;
  goldLeft: number;
  /** ISO date-time. */
  playedAt: string;
  queueLabel: string;
  grade: (GradeBrief & { areas: AreaResult[]; summary: GradeSummary }) | null;
};

export type StoredDetailRow = {
  matchId: string;
  placement: number;
  level: number;
  lastRound: number;
  goldLeft: number;
  match: { playedAt: Date; queueId: number; setNumber: number };
  grade: { letter: string; overall: number; areas: unknown; summary: unknown } | null;
};

/** Builds the detail view. */
export function toGameDetail(row: StoredDetailRow, queueLabel: (queueId: number) => string): GameDetail {
  const brief = toGradeBrief(row.grade);
  return {
    matchId: row.matchId,
    placement: row.placement,
    level: row.level,
    lastStage: lastRoundToStage(row.lastRound).label,
    goldLeft: row.goldLeft,
    playedAt: row.match.playedAt.toISOString(),
    queueLabel: queueLabel(row.match.queueId),
    grade:
      brief && row.grade
        ? {
            ...brief,
            areas: row.grade.areas as AreaResult[],
            summary: row.grade.summary as GradeSummary,
          }
        : null,
  };
}
