import { ITEMS } from "@/config/rating";
import { ordinal } from "@/lib/format";
import type { GradedArea, NotEnoughDataReason } from "./types";

/**
 * Short plain-language lines for the match detail screen: the numbers behind
 * each area's score, and why an area had not enough data.
 */

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "about 57% as strong as" or "about 20% stronger than". Always carries a number. */
export function strengthComparison(boardValue: number, top4Median: number): string {
  const percent = Math.round((boardValue / top4Median) * 100);
  if (percent >= 110) return `about ${percent - 100}% stronger than`;
  return `about ${percent}% as strong as`;
}

/** An expected place, which can fall between two places on a tie: 3 → "3rd", 3.5 → "3rd to 4th". */
export function placeText(place: number): string {
  if (Number.isInteger(place)) return ordinal(place);
  return `${ordinal(Math.floor(place))} to ${ordinal(Math.ceil(place))}`;
}

export function areaFactLine(area: GradedArea): string {
  switch (area.area) {
    case "gold":
      return area.facts.placement === 1
        ? `${area.facts.goldLeft} gold left. You won, so it doesn't count against you.`
        : `${area.facts.goldLeft} gold left unspent when your game ended.`;
    case "levelling":
      return `Level ${area.facts.level} in stage ${area.facts.stage}. The goal by then is level ${area.facts.expectedLevel}.`;
    case "upgrades":
      return `${plural(area.facts.starPoints, "star upgrade", "star upgrades")} on your final team (a 2-star counts 1, a 3-star 2). The top-4 teams had about ${Math.round(area.facts.top4MedianStarPoints)}.`;
    case "items": {
      const f = area.facts;
      const parts = [
        `${plural(f.looseComponents, "item part", "item parts")} left unbuilt`,
        `finished items on ${plural(f.unitsWithFinishedItems, "unit", "units")}`,
      ];
      if (f.carryRuleApplies) {
        parts.push(f.hasFullCarry ? `one unit had ${ITEMS.fullCarryItems} finished items` : `no unit had ${ITEMS.fullCarryItems} finished items`);
      }
      const text = parts.join(", ");
      return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
    }
    case "positioning": {
      const f = area.facts;
      return `Your team's strength put you at about ${placeText(f.expectedPlacement)} of ${f.boardsRanked}. You finished ${ordinal(f.placement)}.`;
    }
    case "scouting":
      return area.facts.contesters === 0
        ? "0 other players were building around your main units."
        : `${plural(area.facts.contesters, "other player was", "other players were")} building around your main units.`;
  }
}

/** Why subjects were left out. `count` is how many subjects share the reason. */
export function notEnoughDataLine(reason: NotEnoughDataReason, count = 1): string {
  const left = count === 1 ? "this subject is left out of the grade" : "these subjects are left out of the grade";
  switch (reason) {
    case "sparse-board":
      return `Your final board had far fewer units than your level allows, so ${left}.`;
    case "no-lobby-data":
      return `There weren't enough complete teams in this game to compare with, so ${left}.`;
    case "too-short":
      return `The game ended too early to judge this, so ${left}.`;
  }
}
