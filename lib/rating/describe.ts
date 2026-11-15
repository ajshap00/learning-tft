import { ITEMS } from "@/config/rating";
import { AREA_INFO } from "@/content/grading";
import gameRules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import type { BoardStyle, GradedArea, ItemPenalties, NamedUnit, NotEnoughDataReason } from "./types";

/**
 * Short plain-language lines for the match detail screen: one line per
 * subject from this game's numbers, and why a subject had not enough data.
 */

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "A", "A and B", "A, B and C". */
export function listText(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "a 2-star 4-cost unit" (the owner's convention: units are named by cost). */
export function unitKind(unit: Pick<NamedUnit, "cost" | "stars">): string {
  return `a ${unit.stars}-star ${unit.cost}-cost unit`;
}

/** "about 57% as strong as", "about as strong as" (within 5%) or "about 20% stronger than". */
export function strengthComparison(boardValue: number, top4Median: number): string {
  const percent = Math.round((boardValue / top4Median) * 100);
  if (percent >= 110) return `about ${percent - 100}% stronger than`;
  if (percent >= 95) return "about as strong as";
  return `about ${percent}% as strong as`;
}

/** An expected place, which can fall between two places on a tie: 3 → "3rd", 3.5 → "3rd to 4th". */
export function placeText(place: number): string {
  if (Number.isInteger(place)) return ordinal(place);
  return `${ordinal(Math.floor(place))} to ${ordinal(Math.ceil(place))}`;
}

/** "a high-cost board", "a 2-cost reroll board", "a standard board". */
export function styleText(style: BoardStyle): string {
  if (style.kind === "high-cost") return "a high-cost board";
  if (style.kind === "reroll") return style.rerollCost ? `a ${style.rerollCost}-cost reroll board` : "a reroll board";
  return "a standard board";
}

function goldLine(goldLeft: number, placement: number): string {
  if (placement === 1) return `Won with ${goldLeft} gold left: the winner is never marked down for gold.`;
  if (goldLeft === 0) return "Ended with 0 gold: nothing left over.";
  if (goldLeft <= 9) return `Ended with ${goldLeft} gold: almost nothing left over.`;
  const rerolls = Math.floor(goldLeft / gameRules.rerollCost);
  const buys = Math.floor(goldLeft / gameRules.xpCost);
  return `Ended with ${goldLeft} gold: ${plural(rerolls, "reroll", "rerolls")} or ${plural(buys, "experience buy", "experience buys")} left unspent.`;
}

/**
 * The Items rule the line is about: the one that took the most off, ties to
 * the first listed. The item count against the top 4 speaks only when no other
 * rule took anything off (it partly reflects how long the game lasted). Null
 * when nothing was taken off.
 */
export function biggestItemProblem(p: ItemPenalties): keyof ItemPenalties | null {
  const order: (keyof ItemPenalties)[] = ["wrongRole", "wrongDamage", "looseComponents", "noFullCarry", "noFrontLine", "lowValue"];
  const biggest = Math.max(...order.map((key) => p[key]));
  if (biggest > 0) return order.find((key) => p[key] === biggest) ?? null;
  return p.fewItems > 0 ? "fewItems" : null;
}

const DAMAGE_WORDS = { attack: "attack damage", magic: "ability power" } as const;

function itemsLine(f: Extract<GradedArea, { area: "items" }>["facts"]): string {
  const stray = f.looseComponents === 1 ? " One spare component had nothing to combine with." : "";
  switch (biggestItemProblem(f.penalties)) {
    case "wrongRole": {
      const first = f.wrongRole[0];
      const to = f.tank ? `your front line, like ${f.tank.name}` : "a tank in your front line";
      return `Defensive items on ${first.unit} (${listText(first.items)}), a back-line damage dealer: give them to ${to}.`;
    }
    case "wrongDamage": {
      const w = f.wrongDamage!;
      const other = w.damage === "attack" ? "magic" : "attack";
      return `${w.unit} deals ${w.damage} damage but held ${other} items (${listText(w.items)}): give it ${DAMAGE_WORDS[w.damage]} items instead.`;
    }
    case "looseComponents":
      return `${plural(f.looseComponents, "component", "components")} left unbuilt on ${listText(f.looseOn)}: combine them into finished items before your last fights.`;
    case "noFullCarry":
      return f.carry
        ? `Your main carry ${f.carry.name} held ${plural(f.carryItems, "finished item", "finished items")}: stack ${ITEMS.fullCarryItems} on it so it can win fights.`
        : `No unit held a finished item: build ${ITEMS.fullCarryItems} for one strong damage dealer.`;
    case "fewItems":
      return `Your team held ${plural(f.finishedItems, "finished item", "finished items")} against about ${Math.round(f.top4MedianFinishedItems)} for the top 4. Teams that last longer collect more, and components combined once they make a useful item help you last.`;
    case "noFrontLine":
      return `Your front line held ${plural(f.frontLineDefensive, "defensive item", "defensive items")}: give your tanks ${ITEMS.frontLineItems} or more armor, magic resist or health items so your back line has time to fight.`;
    case "lowValue": {
      const first = f.lowValue[0];
      return `Items on ${first.unit}, a 1-star unit (${listText(first.items)}): put them on units that stay on your final team.`;
    }
    default:
      if (f.carry && f.tank) return `Your carry ${f.carry.name} held ${f.carryItems} items and your tank ${f.tank.name} defensive ones.${stray}`;
      if (f.carry) return `Your carry ${f.carry.name} held ${plural(f.carryItems, "finished item", "finished items")}.${stray}`;
      return `Finished items on ${plural(f.unitsWithFinishedItems, "unit", "units")}, with nothing worth combining left over.${stray}`;
  }
}

/** One line for a subject, from this game's numbers. */
export function areaFactLine(area: GradedArea): string {
  switch (area.area) {
    case "gold":
      return goldLine(area.facts.goldLeft, area.facts.placement);
    case "levelling": {
      const f = area.facts;
      const start = `Level ${f.level} in stage ${f.stage} on ${styleText(f.style)}`;
      return f.level >= f.expectedLevel
        ? `${start}: right for how long you lasted (the goal is ${f.expectedLevel}).`
        : `${start}: the goal for a game that long is ${f.expectedLevel}.`;
    }
    case "upgrades": {
      const f = area.facts;
      const top = Math.round(f.top4MedianUpgradeValue);
      if (!f.best) return `No 2-star or 3-star units on your final team. The top-4 teams' upgrades were worth about ${top}.`;
      return `Upgrades worth ${f.upgradeValue} against about ${top} for the top 4. Best: ${f.best.name}, ${unitKind(f.best)}.`;
    }
    case "items":
      return itemsLine(area.facts);
    case "positioning": {
      const f = area.facts;
      const team =
        f.expectedPlacement === 1
          ? `Your team was the strongest of ${f.boardsRanked}`
          : `Your team was about the ${placeText(f.expectedPlacement)} strongest of ${f.boardsRanked}`;
      const gap = Math.round(f.expectedPlacement - f.placement);
      if (f.placement === 1) return `${team}, and you won.`;
      if (gap >= 1) return `${team} and you finished ${ordinal(f.placement)}, ${plural(gap, "place", "places")} higher than its strength suggested.`;
      if (gap <= -1) return `${team} but you finished ${ordinal(f.placement)}, ${plural(-gap, "place", "places")} lower than its strength suggested.`;
      return `${team} and you finished ${ordinal(f.placement)}, right where its strength put you.`;
    }
    case "scouting": {
      const f = area.facts;
      const names = listText(f.coreNames ?? f.coreUnitIds);
      return f.contesters === 0
        ? `No other final team held 2 or more of ${names}.`
        : `${plural(f.contesters, "other final team", "other final teams")} also held 2 or more of ${names}. Units in more than one team share the same copies.`;
    }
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
    case "not-recorded":
      return "Riot's record of this game doesn't say how much gold you had left, so Gold is left out of the grade.";
  }
}

/**
 * "What this grade can't see": what finished match data leaves out, and
 * questions to ask yourself about this game, because the grade only sees how
 * it ended.
 */
export function selfChecks(areas: { area: string; status: string; facts?: unknown }[]): string[] {
  const items = areas.find((a) => a.area === "items" && a.status === "graded")?.facts as
    | Extract<GradedArea, { area: "items" }>["facts"]
    | undefined;
  const gold = areas.find((a) => a.area === "gold" && a.status === "graded")?.facts as
    | Extract<GradedArea, { area: "gold" }>["facts"]
    | undefined;
  const carry = items?.carry?.name;
  return [
    "Riot's record of a finished game has no unit positions, no timing, no scouting and no shop history. Every subject here is read from how the game ended, so treat it as a guide, not a verdict.",
    carry
      ? `Think back to your last fights: did ${carry} die before it cast its ability? If so, next game, move it to a back corner, away from the enemy's strongest side.`
      : "Think back to your last fights: did your main damage dealer die before it cast its ability? If so, next game, move it to a back corner.",
    gold
      ? `When did you spend? The grade only sees the ${gold.goldLeft} gold you held at the end, not whether you sat on gold while your health dropped.`
      : "When did you spend? The grade only sees the gold you held at the end.",
    "Components on your bench aren't in Riot's record, so only components on your units count here.",
    `Team strength comes from the final boards. Players knocked out early leave earlier, weaker teams, so the ${AREA_INFO.positioning.name.toLowerCase()} grade is a rough guide.`,
    `${AREA_INFO.scouting.name} compares final teams only. It can't see whose boards you looked at, what your shops offered or who changed plans during the game.`,
    "It doesn't yet judge how strong your team plan was this patch. That comes in a later update.",
  ];
}
