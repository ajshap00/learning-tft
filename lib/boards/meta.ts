import { BOARD_META } from "@/config/boards";
import type { Strength } from "./strength";

/**
 * The Boards page's Meta row: the current patch's top Strong boards, in
 * order, by the rule in config/boards.ts (`BOARD_META`): the best
 * games-weighted average place first. Used on the server only
 * (lib/boards/database `boardsPage`): the browser gets the ordered ids,
 * never the numbers behind them (owner, 2026-11-15: board statistics are
 * internal only). Pure.
 */

/** What the rule reads of a board: its id, its label and its games-weighted average place (lib/boards/strength `playNumbers`). */
export type MetaCandidate = { id: string; strength: Strength; avgPlace: number | null };

type Rule = { size: number };

/** The Meta row's ids, best first: Strong boards with an average place only, at most `rule.size`; ties by id. */
export function metaBoards(candidates: readonly MetaCandidate[], rule: Rule = BOARD_META): string[] {
  return candidates
    .flatMap((c) => (c.strength === "strong" && c.avgPlace !== null ? [{ id: c.id, place: c.avgPlace }] : []))
    .sort((a, b) => a.place - b.place || a.id.localeCompare(b.id))
    .slice(0, rule.size)
    .map((c) => c.id);
}
