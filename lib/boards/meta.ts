import { BOARD_META } from "@/config/boards";
import type { Strength } from "./strength";

/**
 * The Boards page's Meta row: the current patch's top Strong boards, in
 * order, by the rule in config/boards.ts (`BOARD_META`). Used on the server
 * only (lib/boards/database `boardsPage`): the browser gets the ordered ids,
 * never the score or the numbers behind it (owner, 2026-11-15: board
 * statistics are internal only). Pure.
 */

/** What the rule reads of a board: its id, its label and its games-weighted numbers (lib/boards/strength `playNumbers`). */
export type MetaCandidate = { id: string; strength: Strength; avgPlace: number | null; winRate: number | null };

type Rule = { size: number; winWeight: number };

/** The score: places better than the 4.5 average, plus weighted 1st places above the one-in-eight average; null without an average place. */
export function metaScore(c: Pick<MetaCandidate, "avgPlace" | "winRate">, rule: Rule = BOARD_META): number | null {
  if (c.avgPlace === null) return null;
  return 4.5 - c.avgPlace + rule.winWeight * ((c.winRate ?? 0.125) - 0.125);
}

/** The Meta row's ids, best first: Strong boards with numbers only, at most `rule.size`; ties by average place, then id. */
export function metaBoards(candidates: readonly MetaCandidate[], rule: Rule = BOARD_META): string[] {
  return candidates
    .flatMap((c) => {
      const score = c.strength === "strong" ? metaScore(c, rule) : null;
      return score === null ? [] : [{ c, score }];
    })
    .sort((a, b) => b.score - a.score || (a.c.avgPlace as number) - (b.c.avgPlace as number) || a.c.id.localeCompare(b.c.id))
    .slice(0, rule.size)
    .map(({ c }) => c.id);
}
