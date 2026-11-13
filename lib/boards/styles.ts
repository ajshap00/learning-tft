import type { Difficulty } from "./derive";
import { STRENGTH_ORDER, type Strength } from "./strength";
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
  /** The label in two parts, for a tight bar: "Level 7 reroll" and "3-cost carry" (no note for "Fast 8"). */
  name: string;
  note?: string;
};

/** The group a board belongs to, from its guide style and its saved reroll level. */
export function styleGroup(style: StyleFacts | null | undefined, rollLevel: number | null | undefined): StyleGroup {
  const plain = (id: string, name: string): StyleGroup => ({ id, label: name, name });
  if (style?.kind === "fast-level" && style.level) return plain(`fast-${style.level}`, `Fast ${style.level}`);
  if (style?.kind === "reroll") {
    const name = rollLevel ? `Level ${rollLevel} reroll` : "Reroll";
    const id = ["reroll", rollLevel, style.carryCost].filter(Boolean).join("-");
    if (!style.carryCost) return plain(id, name);
    const note = `${style.carryCost}-cost carry`;
    return { id, label: `${name} (${note})`, name, note };
  }
  if (style?.kind === "slow-roll") return style.level ? plain(`slow-roll-${style.level}`, `Slow roll at level ${style.level}`) : plain("slow-roll", "Slow roll");
  return plain("other", "Other boards");
}

const DIFFICULTY_SCORE: Record<Difficulty, number> = { EASY: 1, MEDIUM: 2, HARD: 3 };
/** A board with no difficulty counts as medium. */
const UNKNOWN_SCORE = 2;

export type StyleGroupSummary = StyleGroup & {
  /** The group's boards (variations left out: they show as tabs on their main board), Strong first, then Playable, then Niche, most popular first within each. */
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
 * is the most popular. "Other boards" always comes last. Variations
 * (`variantOf`) are left out of every count and list.
 */
export function styleGroups(
  all: { id: string; style: StyleGroup; difficulty: Difficulty | null; goodFirst: boolean; popularity: number; strength: Strength; variantOf: string | null }[],
): StyleGroupSummary[] {
  const boards = all.filter((b) => !b.variantOf);
  const groups = new Map<string, { group: StyleGroup; boards: typeof boards }>();
  for (const b of boards) {
    const entry = groups.get(b.style.id) ?? { group: b.style, boards: [] };
    entry.boards.push(b);
    groups.set(b.style.id, entry);
  }
  const summaries = [...groups.values()].map(({ group, boards: list }): StyleGroupSummary => {
    const sorted = list
      .slice()
      .sort((a, b) => STRENGTH_ORDER.indexOf(a.strength) - STRENGTH_ORDER.indexOf(b.strength) || a.popularity - b.popularity);
    return {
      ...group,
      boardIds: sorted.map((b) => b.id),
      difficulty: sorted.reduce((sum, b) => sum + (b.difficulty ? DIFFICULTY_SCORE[b.difficulty] : UNKNOWN_SCORE), 0) / sorted.length,
      hasGoodFirst: sorted.some((b) => b.goodFirst),
    };
  });
  const best = (g: StyleGroupSummary) => Math.min(...g.boardIds.map((id) => boards.find((b) => b.id === id)?.popularity ?? Infinity));
  return summaries.sort(
    (a, b) =>
      Number(a.id === "other") - Number(b.id === "other") ||
      Number(b.hasGoodFirst) - Number(a.hasGoodFirst) ||
      a.difficulty - b.difficulty ||
      b.boardIds.length - a.boardIds.length ||
      best(a) - best(b),
  );
}
