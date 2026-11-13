import type { Difficulty } from "./derive";
import type { StyleFacts } from "./tips";

/**
 * The Recommended boards page groups boards by how they are played, in our
 * own words, from each board's saved guide style and reroll level (never
 * from board names): "Fast 8", "Fast 9", and reroll groups named by the
 * level you roll at and the carry's cost, like "Level 7 reroll (3-cost
 * carry)". The reroll level is the one meta-boards.json saves (a source's
 * tag, else the level guide's level for the carry's cost). Pure.
 */

export type StyleGroup = {
  /** Stable id for the address (`?style=`): "fast-8", "reroll-7-3", "slow-roll", "other". */
  id: string;
  /** What the page calls the group. */
  label: string;
};

/** The group a board belongs to, from its guide style and its saved reroll level. */
export function styleGroup(style: StyleFacts | null | undefined, rollLevel: number | null | undefined): StyleGroup {
  if (style?.kind === "fast-level" && style.level) return { id: `fast-${style.level}`, label: `Fast ${style.level}` };
  if (style?.kind === "reroll") {
    const cost = style.carryCost ? ` (${style.carryCost}-cost carry)` : "";
    if (rollLevel) return { id: `reroll-${rollLevel}${style.carryCost ? `-${style.carryCost}` : ""}`, label: `Level ${rollLevel} reroll${cost}` };
    return { id: `reroll${style.carryCost ? `-${style.carryCost}` : ""}`, label: `Reroll${cost}` };
  }
  if (style?.kind === "slow-roll") {
    return style.level ? { id: `slow-roll-${style.level}`, label: `Slow roll at level ${style.level}` } : { id: "slow-roll", label: "Slow roll" };
  }
  return { id: "other", label: "Other boards" };
}

const DIFFICULTY_SCORE: Record<Difficulty, number> = { EASY: 1, MEDIUM: 2, HARD: 3 };
/** A board with no difficulty counts as medium. */
const UNKNOWN_SCORE = 2;

export type StyleGroupSummary = StyleGroup & {
  /** Board ids in the group, most popular first. */
  boardIds: string[];
  /** Mean difficulty, 1 (easy) to 3 (hard). */
  difficulty: number;
  /** Some board in the group is marked "Good first board". */
  hasGoodFirst: boolean;
};

/**
 * The groups the boards fall into, easiest to start with first: groups with
 * a "Good first board" first (the page tells newcomers to start there), then
 * by mean difficulty, then the bigger group, then the group whose best board
 * is the most popular. "Other boards" always comes last.
 */
export function styleGroups(
  boards: { id: string; style: StyleGroup; difficulty: Difficulty | null; goodFirst: boolean; popularity: number }[],
): StyleGroupSummary[] {
  const groups = new Map<string, { group: StyleGroup; boards: typeof boards }>();
  for (const b of boards) {
    const entry = groups.get(b.style.id) ?? { group: b.style, boards: [] };
    entry.boards.push(b);
    groups.set(b.style.id, entry);
  }
  const summaries = [...groups.values()].map(({ group, boards: list }): StyleGroupSummary => {
    const sorted = list.slice().sort((a, b) => a.popularity - b.popularity);
    return {
      ...group,
      boardIds: sorted.map((b) => b.id),
      difficulty: sorted.reduce((sum, b) => sum + (b.difficulty ? DIFFICULTY_SCORE[b.difficulty] : UNKNOWN_SCORE), 0) / sorted.length,
      hasGoodFirst: sorted.some((b) => b.goodFirst),
    };
  });
  const best = (g: StyleGroupSummary) => boards.find((b) => b.id === g.boardIds[0])?.popularity ?? Infinity;
  return summaries.sort(
    (a, b) =>
      Number(a.id === "other") - Number(b.id === "other") ||
      Number(b.hasGoodFirst) - Number(a.hasGoodFirst) ||
      a.difficulty - b.difficulty ||
      b.boardIds.length - a.boardIds.length ||
      best(a) - best(b),
  );
}
