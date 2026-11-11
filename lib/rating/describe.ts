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

export function areaFactLine(area: GradedArea): string {
  switch (area.area) {
    case "result":
      return `You finished ${ordinal(area.facts.placement)} of ${LOBBY_SIZE}.`;
    case "board":
      return `Your team's value was ${Math.round(area.facts.boardValue)}. The top-4 teams had about ${Math.round(area.facts.top4Median)}.`;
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
      const off = f.inactiveTraits > 0 ? ` ${plural(f.inactiveTraits, "trait was", "traits were")} started but stayed off.` : "";
      return `${plural(f.points, "trait point", "trait points")} switched on at level ${f.level}, where about ${f.expectedPoints} is typical.${off}`;
    }
    case "economy":
      return area.facts.placement === 1
        ? `${area.facts.goldLeft} gold left. You won, so it doesn't count against you.`
        : `${area.facts.goldLeft} gold left unspent when your game ended.`;
    case "levelling":
      return `Level ${area.facts.level} in stage ${area.facts.stage}. The goal by then is level ${area.facts.expectedLevel}.`;
  }
}

export function notEnoughDataLine(reason: NotEnoughDataReason): string {
  switch (reason) {
    case "sparse-board":
      return "Your final board had fewer units than your level allows, so this area is left out of the grade.";
    case "no-lobby-data":
      return "There weren't enough complete top-4 teams in this game to compare with, so this area is left out.";
    case "too-short":
      return "The game ended too early to judge this, so this area is left out.";
  }
}
