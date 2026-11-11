import { ITEMS, LOBBY_SIZE } from "@/config/rating";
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

export function areaFactLine(area: GradedArea): string {
  switch (area.area) {
    case "result":
      return `You finished ${ordinal(area.facts.placement)} of ${LOBBY_SIZE}.`;
    case "board":
      return `Your final team was ${strengthComparison(area.facts.boardValue, area.facts.top4Median)} a typical top-4 team in your game.`;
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
    case "traits": {
      const f = area.facts;
      const off =
        f.inactiveTraits > 0
          ? ` ${plural(f.inactiveTraits, "trait had", "traits had")} units on your board but not enough to switch on.`
          : "";
      return `Your switched-on traits added up to ${plural(f.points, "point", "points")} at level ${f.level}; about ${f.expectedPoints} is typical.${off}`;
    }
    case "economy":
      return area.facts.placement === 1
        ? `${area.facts.goldLeft} gold left. You won, so it doesn't count against you.`
        : `${area.facts.goldLeft} gold left unspent when your game ended.`;
    case "levelling":
      return `Level ${area.facts.level} in stage ${area.facts.stage}. The goal by then is level ${area.facts.expectedLevel}.`;
  }
}

/** Why areas were left out. `count` is how many areas share the reason. */
export function notEnoughDataLine(reason: NotEnoughDataReason, count = 1): string {
  const left = count === 1 ? "this area is left out of the grade" : "these areas are left out of the grade";
  switch (reason) {
    case "sparse-board":
      return `Your final board had far fewer units than your level allows, so ${left}.`;
    case "no-lobby-data":
      return `There weren't enough complete top-4 teams in this game to compare with, so ${left}.`;
    case "too-short":
      return `The game ended too early to judge this, so ${left}.`;
  }
}
