import { AREA_WEIGHTS, ITEMS, LOBBY_SIZE, SUMMARY } from "@/config/rating";
import { AREA_INFO, LEVEL_ADVICE, SPARSE_BOARD_LESSON_ID } from "@/content/grading";
import { getLevelling } from "@/lib/levelling";
import { ordinal } from "@/lib/format";
import { round1 } from "./areas";
import { biggestItemProblem, listText, placeText, styleText } from "./describe";
import {
  AREA_KEYS,
  type AreaKey,
  type BoardStyle,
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
  gold: ({ goldLeft, placement }) => {
    if (placement === 1) return `You won, so the ${goldLeft} gold you had left doesn't count against you.`;
    return goldLeft === 0
      ? "You ended with 0 gold left over: every coin went into your team."
      : `You ended with little gold left over: only ${goldLeft} when your game ended.`;
  },

  levelling: ({ level, stage, expectedLevel, style }) =>
    `You reached a level that matches how long you lasted: level ${level} by stage ${stage} on ${styleText(style)}, where level ${expectedLevel} is the goal.`,

  upgrades: ({ upgradeValue, top4MedianUpgradeValue }) =>
    `You upgraded your team well: upgrades worth ${num(upgradeValue)}, against about ${num(top4MedianUpgradeValue)} for the top-4 teams.`,

  items: ({ looseComponents, hasFullCarry, unitsWithFinishedItems }, score) => {
    if (looseComponents === 0 && hasFullCarry) {
      return `You ended with your items built: your main carry held ${ITEMS.fullCarryItems} finished items, and no components were left unbuilt.`;
    }
    if (looseComponents === 0 && unitsWithFinishedItems > 0) {
      return `You combined every component into a finished item, and gave them to ${plural(unitsWithFinishedItems, "unit", "units")}.`;
    }
    if (hasFullCarry) return `You gave your main carry ${ITEMS.fullCarryItems} finished items, so it could carry your team.`;
    return `Your items scored ${num(score)} out of 100.`;
  },

  positioning: ({ placement, expectedPlacement, boardsRanked }) =>
    expectedPlacement > placement
      ? `You finished higher than your team's strength suggested: it put you at about ${placeText(expectedPlacement)} of ${boardsRanked}, and you finished ${ordinal(placement)}.`
      : `You finished right where your team's strength put you: about ${placeText(expectedPlacement)} of ${boardsRanked}.`,

  scouting: ({ contesters }) =>
    contesters === 0
      ? "No other final team shared your main units: 0 other players ended with 2 or more of them."
      : `Only ${plural(contesters, "other player", "other players")} ended with 2 or more of your main units.`,
};

/**
 * The leveling advice for a level short of the goal, by board style (owner, 2026-11-15: the tip depends on the
 * board): a reroll board short of the level it rolls at (data/levelling.json `stayAt`) reaches it on time, and
 * one past it levels again once its 3-stars are done, it settles for 2-stars or its plan's round comes; a board
 * of 4-cost and 5-cost units short of level 9 pushes on to 9; any other board keeps its levels on pace.
 */
function levelAdvice(style: BoardStyle, expectedLevel: number): string {
  if (style.kind === "reroll") {
    const stayAt = getLevelling().reroll.find((r) => r.cost === style.rerollCost)?.stayAt;
    return stayAt !== undefined && expectedLevel <= stayAt ? LEVEL_ADVICE.rerollLevel : LEVEL_ADVICE.afterReroll;
  }
  if (style.kind === "high-cost" && expectedLevel >= 9) return LEVEL_ADVICE.toNine;
  return LEVEL_ADVICE.onPace;
}

const NEXT_TIME: { [K in AreaKey]: (facts: Facts<K>) => string } = {
  gold: ({ goldLeft, placement }) =>
    `Next time, try spending more of your gold before your game ends. You finished ${ordinal(placement)} holding ${goldLeft} gold, which could have bought upgrades.`,

  levelling: ({ level, stage, expectedLevel, style }) =>
    `Next time, ${levelAdvice(style, expectedLevel)}. You ended at level ${level} in stage ${stage} on ${styleText(style)}; level ${expectedLevel} is the goal for a game that long.`,

  upgrades: ({ upgradeValue, top4MedianUpgradeValue }) =>
    `Next time, try upgrading more of your stronger units to 2 stars. Your upgrades were worth ${num(upgradeValue)}; the top-4 teams' were worth about ${num(top4MedianUpgradeValue)}.`,

  items: (f) => {
    switch (biggestItemProblem(f.penalties)) {
      case "wrongRole":
        return `Next time, try giving defensive items to your front line. ${listText(f.wrongRole.map((w) => w.unit))} held defensive items and nothing for damage.`;
      case "wrongDamage":
        return `Next time, try giving your main carry items for its damage type. ${f.wrongDamage!.unit} deals ${f.wrongDamage!.damage} damage and held ${listText(f.wrongDamage!.items)}.`;
      case "looseComponents":
        return `Next time, try combining components into finished items. ${plural(f.looseComponents, "component was", "components were")} still unbuilt when your game ended.`;
      case "noFullCarry":
        return `Next time, try putting ${ITEMS.fullCarryItems} finished items on one strong unit. Your main carry had ${f.carryItems} when your game ended.`;
      case "fewItems":
        return `Next time, try combining components as soon as they make an item your team can use. Your team held ${f.finishedItems} finished items; the top-4 teams held about ${num(f.top4MedianFinishedItems)}.`;
      case "lowValue":
        return `Next time, try keeping finished items on units that stay on your final team. ${listText(f.lowValue.map((w) => w.unit))} held items as 1-star units.`;
      default:
        return `Next time, try giving your tanks ${ITEMS.frontLineItems} or more defensive items. Your front line held ${f.frontLineDefensive} when your game ended.`;
    }
  },

  // Only shown when you finished below your team's strength (hasShortfall).
  positioning: ({ placement, expectedPlacement, boardsRanked }) =>
    `Next time, try watching how you lose fights and strengthening the side that gives way first. Your team's strength put you at about ${placeText(expectedPlacement)} of ${boardsRanked}, and you finished ${ordinal(placement)}.`,

  scouting: ({ contesters }) =>
    `Next time, try checking other boards early for players going for the same units. ${plural(contesters, "other player", "other players")} ended with 2 or more of your main units, and they share the same copies.`,
};

/**
 * True when a subject's own facts show something to improve: gold left that
 * cost points, a level below the goal, upgrades or items below the top 4 or
 * an item rule that fired, a finish below the team's strength, or other final
 * boards sharing the core.
 */
export function hasShortfall(area: GradedArea): boolean {
  switch (area.area) {
    case "gold":
      return area.score < 100;
    case "levelling":
      return area.facts.level < area.facts.expectedLevel;
    case "upgrades":
      return area.facts.upgradeValue < area.facts.top4MedianUpgradeValue;
    case "items":
      return Object.values(area.facts.penalties).some((points) => points > 0);
    case "positioning":
      return area.facts.placement > area.facts.expectedPlacement;
    case "scouting":
      return area.facts.contesters > 0;
  }
}

const FALLBACK_PRAISE =
  "You played your game through to the end. Every finished game is practice that counts.";

/** Higher weight first, then the usual subject order. */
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

/** What the summary needs to know beyond the subjects. */
export type GameContext = { level: number; unitCount: number; placement: number };

/**
 * A final board with far fewer units than the level allows is the most
 * useful thing to learn from in that game, so it becomes the "next time" line.
 */
function sparseBoardLine({ level, unitCount }: GameContext): SummaryLine {
  return {
    area: "levelling",
    text: `Next time, try filling every slot your level allows. You ended with ${plural(unitCount, "unit", "units")} on the board at level ${level}, which has room for ${level}.`,
  };
}

export function summarize(areas: AreaResult[], game?: GameContext): GradeSummary {
  const graded = areas.filter((a): a is GradedArea => a.status === "graded");
  const sparse = Boolean(game) && areas.some((a) => a.status === "not-enough-data" && a.reason === "sparse-board");

  // Only a subject whose own numbers fell short can be the fix: never "upgrade more" after beating the top 4.
  const weakest = graded
    .filter((a) => a.score < SUMMARY.noNextTimeFrom && hasShortfall(a))
    .sort((a, b) => a.score - b.score || tieOrder(a, b))[0];
  const fix = !sparse ? weakest : undefined;

  // A top-4 finish is the first thing worth saying; otherwise the best-scoring subject.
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
