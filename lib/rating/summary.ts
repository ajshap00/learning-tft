import { AREA_WEIGHTS, ITEMS, LOBBY_SIZE, SUMMARY } from "@/config/rating";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { ordinal } from "@/lib/format";
import { round1 } from "./areas";
import { strengthComparison } from "./describe";
import {
  AREA_KEYS,
  type AreaKey,
  type AreaResult,
  type GradedArea,
  type GradeSummary,
  type SummaryLine,
} from "./types";

/**
 * Template sentences for one game (docs/rating-spec.md, "Per-game summary"),
 * following the feedback rules in docs/lesson-content.md: start with
 * something that went well, one fix tied to a real number, never "bad" or
 * "wrong", always a lesson link.
 */

type Facts<K extends AreaKey> = Extract<GradedArea, { area: K }>["facts"];

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Whole numbers stay whole; anything else gets one decimal. */
function num(value: number): string {
  return String(round1(value));
}

const PRAISE: { [K in AreaKey]: (facts: Facts<K>, score: number) => string } = {
  result: ({ placement }) =>
    placement === 1
      ? `You won the game: 1st out of ${LOBBY_SIZE} players.`
      : placement <= 4
      ? `You finished ${ordinal(placement)} out of ${LOBBY_SIZE}, a top-4 finish.`
      : `You finished ${ordinal(placement)} out of ${LOBBY_SIZE} and outlasted ${plural(LOBBY_SIZE - placement, "other player", "other players")}.`,

  board: ({ boardValue, top4Median }) =>
    `Your final team was strong: ${strengthComparison(boardValue, top4Median)} a typical top-4 team in your game.`,

  items: ({ looseComponents, hasFullCarry, unitsWithFinishedItems }, score) => {
    if (looseComponents === 0 && hasFullCarry) {
      return `You built your items well: one unit carried ${ITEMS.fullCarryItems} finished items, and no item parts were left unbuilt.`;
    }
    if (looseComponents === 0 && unitsWithFinishedItems > 0) {
      return `You combined every item part into a finished item, and gave them to ${plural(unitsWithFinishedItems, "unit", "units")}.`;
    }
    if (hasFullCarry) return `You gave one unit ${ITEMS.fullCarryItems} finished items, so it could carry your team.`;
    return `Your items scored ${num(score)} out of 100.`;
  },

  traits: ({ points, expectedPoints, level }) =>
    points >= expectedPoints
      ? `Your traits were well built: the ones switched on added up to ${points} points at level ${level}, where about ${expectedPoints} is typical.`
      : `Your switched-on traits added up to ${points} points at level ${level}.`,

  economy: ({ goldLeft, placement }, score) => {
    if (placement === 1) return `You won, so the ${goldLeft} gold you had left doesn't count against you.`;
    if (goldLeft === 0) return "You spent all your gold: 0 was left when your game ended.";
    return score >= 100
      ? `You spent your gold well: only ${goldLeft} gold was left when your game ended.`
      : `You had ${goldLeft} gold left when your game ended, so most of it was put to use.`;
  },

  levelling: ({ level, stage, expectedLevel }, score) =>
    score >= 100
      ? `You levelled on time: level ${level} by stage ${stage}, where level ${expectedLevel} is the goal.`
      : `You reached level ${level} by stage ${stage}.`,
};

const NEXT_TIME: { [K in Exclude<AreaKey, "result">]: (facts: Facts<K>) => string } = {
  board: ({ boardValue, top4Median }) =>
    `Next time, try spending gold on upgrades and stronger units. Your final team was ${strengthComparison(boardValue, top4Median)} a typical top-4 team in your game.`,

  items: ({ looseComponents, unitsWithFinishedItems, penalties }) => {
    const biggest = Math.max(penalties.looseComponents, penalties.noFullCarry, penalties.spread);
    if (penalties.looseComponents === biggest) {
      return `Next time, try combining item parts into finished items. ${plural(looseComponents, "item part was", "item parts were")} still unbuilt when your game ended.`;
    }
    if (penalties.noFullCarry === biggest) {
      return `Next time, try putting ${ITEMS.fullCarryItems} finished items on one strong unit. No unit had ${ITEMS.fullCarryItems} when your game ended.`;
    }
    return `Next time, try keeping finished items on fewer units. They were spread over ${unitsWithFinishedItems} units.`;
  },

  traits: ({ points, expectedPoints, level, inactiveTraits }) =>
    points >= expectedPoints
      ? `Next time, try fitting your units into fewer traits so more of them switch on. ${plural(inactiveTraits, "trait had", "traits had")} units on your board but not enough to switch on.`
      : `Next time, try building toward traits that switch on together. Your switched-on traits added up to ${plural(points, "point", "points")} at level ${level}; about ${expectedPoints} is typical.`,

  economy: ({ goldLeft, placement }) =>
    `Next time, try spending more of your gold before your game ends. You finished ${ordinal(placement)} holding ${goldLeft} gold, which could have bought upgrades.`,

  levelling: ({ level, stage, expectedLevel }) =>
    `Next time, try levelling up sooner. You ended at level ${level} in stage ${stage}; level ${expectedLevel} is the goal by then.`,
};

const FALLBACK_PRAISE =
  "You played your game through to the end. Every finished game is practice that counts.";

/** Higher weight first, then the usual area order. */
function tieOrder(a: GradedArea, b: GradedArea): number {
  return AREA_WEIGHTS[b.area] - AREA_WEIGHTS[a.area] || AREA_KEYS.indexOf(a.area) - AREA_KEYS.indexOf(b.area);
}

function praiseLine(area: GradedArea): SummaryLine {
  const write = PRAISE[area.area] as (facts: GradedArea["facts"], score: number) => string;
  return { area: area.area, text: write(area.facts, area.score) };
}

function nextTimeLine(area: GradedArea): SummaryLine | null {
  if (area.area === "result") return null;
  const write = NEXT_TIME[area.area] as (facts: GradedArea["facts"]) => string;
  return { area: area.area, text: write(area.facts) };
}

/** The player's final board size, for the near-empty-board tip. */
export type BoardSize = { level: number; unitCount: number };

/**
 * A final board with far fewer units than the level allows is the most
 * useful thing to learn from in that game, so it becomes the "next time" line.
 */
function sparseBoardLine({ level, unitCount }: BoardSize): SummaryLine {
  return {
    area: "board",
    text: `Next time, try filling every slot your level allows. You ended with ${plural(unitCount, "unit", "units")} on the board at level ${level}, which has room for ${level}.`,
  };
}

export function summarize(areas: AreaResult[], board?: BoardSize): GradeSummary {
  const graded = areas.filter((a): a is GradedArea => a.status === "graded");
  const sparse = board && areas.some((a) => a.status === "not-enough-data" && a.reason === "sparse-board");

  const weakest = graded
    .filter((a) => a.area !== "result")
    .sort((a, b) => a.score - b.score || tieOrder(a, b))[0];
  const fix = !sparse && weakest && weakest.score < SUMMARY.noNextTimeFrom ? weakest : undefined;

  // A top-4 finish is the first thing worth saying; otherwise the best-scoring area.
  const result = graded.find((a) => a.area === "result");
  const topFour = result && result.area === "result" && result.facts.placement <= 4 ? result : undefined;
  const best =
    topFour ??
    graded
      .filter((a) => a.area !== fix?.area && a.score > 0)
      .sort((a, b) => b.score - a.score || tieOrder(a, b))[0];

  const nextTime = sparse ? sparseBoardLine(board) : fix ? nextTimeLine(fix) : null;
  const lessonId = sparse ? SPARSE_BOARD_LESSON_ID : fix ? AREA_INFO[fix.area].lessonId : null;

  return {
    praise: best ? praiseLine(best) : { area: null, text: FALLBACK_PRAISE },
    nextTime,
    lessonId,
  };
}
