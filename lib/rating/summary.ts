import { AREA_WEIGHTS, ITEMS, LOBBY_SIZE, SUMMARY } from "@/config/rating";
import { AREA_INFO, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { ordinal } from "@/lib/format";
import { round1 } from "./areas";
import { placeText, strengthComparison } from "./describe";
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
type EconomyPart = "gold" | "level" | "upgrades";

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Whole numbers stay whole; anything else gets one decimal. */
function num(value: number): string {
  return String(round1(value));
}

/** The economy part that scored best or worst (parts without data are skipped). */
function economyPart(facts: Facts<"economy">, pick: "best" | "worst"): EconomyPart {
  const entries: [EconomyPart, number][] = [];
  for (const key of ["gold", "level", "upgrades"] as const) {
    const value = facts.parts[key];
    if (value !== null) entries.push([key, value]);
  }
  entries.sort((a, b) => (pick === "best" ? b[1] - a[1] : a[1] - b[1]));
  return entries[0][0];
}

const PRAISE: { [K in AreaKey]: (facts: Facts<K>, score: number) => string } = {
  team: ({ boardValue, top4Median }) =>
    `Your final team was strong: ${strengthComparison(boardValue, top4Median)} a typical top-4 team in your game.`,

  economy: (facts) => {
    const part = economyPart(facts, "best");
    if (part === "level" && facts.expectedLevel !== null) {
      return `You levelled on time: level ${facts.level} by stage ${facts.stage}, where level ${facts.expectedLevel} is the goal.`;
    }
    if (part === "upgrades" && facts.starPoints !== null) {
      return `You upgraded your team well: ${plural(facts.starPoints, "star upgrade", "star upgrades")}, against about ${num(facts.top4MedianStarPoints ?? 0)} for the top-4 teams.`;
    }
    if (facts.placement === 1) return `You won, so the ${facts.goldLeft} gold you had left doesn't count against you.`;
    return facts.goldLeft === 0
      ? "You spent all your gold: 0 was left when your game ended."
      : `You spent your gold well: only ${facts.goldLeft} gold was left when your game ended.`;
  },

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

  execution: ({ placement, expectedPlacement, boardsRanked }) =>
    expectedPlacement > placement
      ? `You beat your team's odds: its strength put you at about ${placeText(expectedPlacement)} of ${boardsRanked}, and you finished ${ordinal(placement)}.`
      : `You finished right where your team's strength put you: about ${placeText(expectedPlacement)} of ${boardsRanked}.`,

  flexibility: ({ contesters }) =>
    contesters === 0
      ? "Your main units were all yours: 0 other players were building around them."
      : `Only ${plural(contesters, "other player was", "other players were")} building around your main units.`,
};

const NEXT_TIME: { [K in AreaKey]: (facts: Facts<K>) => string } = {
  team: ({ boardValue, top4Median }) =>
    `Next time, try spending gold on upgrades and stronger units. Your final team was ${strengthComparison(boardValue, top4Median)} a typical top-4 team in your game.`,

  economy: (facts) => {
    const part = economyPart(facts, "worst");
    if (part === "level" && facts.expectedLevel !== null) {
      return `Next time, try levelling up sooner. You ended at level ${facts.level} in stage ${facts.stage}; level ${facts.expectedLevel} is the goal by then.`;
    }
    if (part === "upgrades" && facts.starPoints !== null) {
      return `Next time, try upgrading more units to 2 stars. You had ${plural(facts.starPoints, "star upgrade", "star upgrades")}; the top-4 teams had about ${num(facts.top4MedianStarPoints ?? 0)}.`;
    }
    return `Next time, try spending more of your gold before your game ends. You finished ${ordinal(facts.placement)} holding ${facts.goldLeft} gold, which could have bought upgrades.`;
  },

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

  execution: ({ placement, expectedPlacement, boardsRanked }) =>
    placement > expectedPlacement
      ? `Next time, try looking at other boards between rounds and moving your units to match. Your team's strength put you at about ${placeText(expectedPlacement)} of ${boardsRanked}, and you finished ${ordinal(placement)}.`
      : `Next time, try looking at other boards between rounds and moving your units to match. You finished ${ordinal(placement)}, right where your team's strength put you, so small moves could win you a place or two.`,

  flexibility: ({ contesters }) =>
    `Next time, try checking other boards early for players building the same units. ${plural(contesters, "other player was", "other players were")} after your main units, so copies were scarce.`,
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

function nextTimeLine(area: GradedArea): SummaryLine {
  const write = NEXT_TIME[area.area] as (facts: GradedArea["facts"]) => string;
  return { area: area.area, text: write(area.facts) };
}

/** What the summary needs to know beyond the areas. */
export type GameContext = { level: number; unitCount: number; placement: number };

/**
 * A final board with far fewer units than the level allows is the most
 * useful thing to learn from in that game, so it becomes the "next time" line.
 */
function sparseBoardLine({ level, unitCount }: GameContext): SummaryLine {
  return {
    area: "team",
    text: `Next time, try filling every slot your level allows. You ended with ${plural(unitCount, "unit", "units")} on the board at level ${level}, which has room for ${level}.`,
  };
}

export function summarize(areas: AreaResult[], game?: GameContext): GradeSummary {
  const graded = areas.filter((a): a is GradedArea => a.status === "graded");
  const sparse = Boolean(game) && areas.some((a) => a.status === "not-enough-data" && a.reason === "sparse-board");

  const weakest = [...graded].sort((a, b) => a.score - b.score || tieOrder(a, b))[0];
  const fix = !sparse && weakest && weakest.score < SUMMARY.noNextTimeFrom ? weakest : undefined;

  // A top-4 finish is the first thing worth saying; otherwise the best-scoring area.
  let praise: SummaryLine;
  if (game && game.placement <= 4) {
    praise = {
      area: null,
      text:
        game.placement === 1
          ? `You won the game: 1st out of ${LOBBY_SIZE} players.`
          : `You finished ${ordinal(game.placement)} out of ${LOBBY_SIZE}, a top-4 finish.`,
    };
  } else {
    const best = graded
      .filter((a) => a.area !== fix?.area && a.score > 0)
      .sort((a, b) => b.score - a.score || tieOrder(a, b))[0];
    praise = best ? praiseLine(best) : { area: null, text: FALLBACK_PRAISE };
  }

  const nextTime = sparse && game ? sparseBoardLine(game) : fix ? nextTimeLine(fix) : null;
  const lessonId = sparse ? SPARSE_BOARD_LESSON_ID : fix ? AREA_INFO[fix.area].lessonId : null;

  return { praise, nextTime, lessonId };
}
