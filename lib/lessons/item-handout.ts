import { damageFit, fitReason, itemDamageLean } from "@/lib/game/item-fit";
import type { ExampleBoard } from "@/lib/boards/example-steps";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { roleName } from "@/lib/sets/roles";

/**
 * The item hand-out picture's logic: a recommended board (lib/boards/examples)
 * on the spaces our positioning rules give it, with its carry, its tank and the others, a bench of
 * the finished items the board's carry and tank really hold (so the right
 * answer is the saved build), and a short verdict for each item given out.
 * The learner can still spread them wrongly. Nothing here reads a live game.
 */

export type HandoutRole = "carry" | "tank" | "other";

export type HandoutUnit = { unit: UnitView; role: HandoutRole; row: number; col: number; stars: number };

/** One item on the bench; `key` tells two copies of the same item apart. */
export type BenchItem = { key: string; item: ItemView };

const ORDER: HandoutRole[] = ["carry", "tank", "other"];

/** The saved final board with roles (carry and tank first), on the spaces our positioning rules give it. Null without a carry and a tank. */
export function handoutTeam(board: ExampleBoard): HandoutUnit[] | null {
  const team = board.final.pieces.map(({ unit, row, col, stars }) => ({
    unit,
    row,
    col,
    stars,
    role: (unit.id === board.carryId ? "carry" : unit.id === board.tankId ? "tank" : "other") as HandoutRole,
  }));
  if (!team.some((m) => m.role === "carry") || !team.some((m) => m.role === "tank")) return null;
  return team.sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || b.unit.cost - a.unit.cost);
}

/** The carry's and the tank's saved items, mixed so the bench does not give the answer away. */
export function handoutItems(board: ExampleBoard): BenchItem[] {
  const held = (id: string | null) => board.final.pieces.find((p) => p.unit.id === id)?.items ?? [];
  const carry = held(board.carryId);
  const tank = held(board.tankId);
  const mixed: ItemView[] = [];
  for (let i = 0; i < Math.max(carry.length, tank.length); i++) {
    if (carry[i]) mixed.push(carry[i]);
    if (tank[i]) mixed.push(tank[i]);
  }
  return mixed.map((item, i) => ({ key: `${item.id}#${i}`, item }));
}

export type Verdict = { tone: "good" | "okay" | "poor" | "full"; text: string };

/** What one hand-out does: a good match, a mismatch, or "works, but spread". */
export function verdictFor(item: ItemView, target: HandoutUnit, held: number, cap: number): Verdict {
  const name = target.unit.name;
  if (held >= cap) return { tone: "full", text: `${name} already holds ${cap} items, the most a unit can hold. Pick another unit.` };
  const kind = item.statKind;
  if (target.role === "carry") {
    if (kind !== "offensive") {
      return { tone: "poor", text: `${item.name} is a defensive item. It helps your main tank more than your carry.` };
    }
    if (damageFit(item, target.unit) === "mismatch") {
      const lean = itemDamageLean(item) === "magic" ? "ability power" : "attack damage";
      return {
        tone: "okay",
        text: `${item.name} adds ${lean}, which does little for ${name}, whose role is ${roleName(target.unit.role!)}. A damage item that matches its role fits better.`,
      };
    }
    return { tone: "good", text: `Good: ${fitReason(item, target.unit) ?? `${item.name} is a damage item on your carry, ${name}.`}` };
  }
  if (target.role === "tank") {
    return kind === "defensive"
      ? { tone: "good", text: `Good: ${fitReason(item, target.unit) ?? `${item.name} keeps your main tank, ${name}, standing longer.`}` }
      : { tone: "poor", text: `${item.name} is a damage item. It helps your carry more than your tank.` };
  }
  return {
    tone: "okay",
    text: `${name} can use ${item.name}, but items do the most on your carry and main tank. Spread items add up less.`,
  };
}

/** Bench item keys held per unit id. */
export type Handout = Record<string, string[]>;

/** Give a bench item to a unit, unless the unit is full or the item is already given. */
export function give(handout: Handout, key: string, unitId: string, cap: number): Handout {
  const held = handout[unitId] ?? [];
  if (held.length >= cap || Object.values(handout).some((keys) => keys.includes(key))) return handout;
  return { ...handout, [unitId]: [...held, key] };
}

export type HandoutSummary = {
  /** Items on the carry and the main tank. */
  stacked: number;
  /** Items on the other units. */
  spread: number;
  /** Items whose kind matches the job of the unit holding them (damage on carry, defence on tank). */
  matched: number;
  given: number;
};

export function summarise(handout: Handout, team: readonly HandoutUnit[], items: readonly BenchItem[]): HandoutSummary {
  let stacked = 0;
  let spread = 0;
  let matched = 0;
  for (const member of team) {
    for (const key of handout[member.unit.id] ?? []) {
      const item = items.find((i) => i.key === key)?.item;
      if (member.role === "other") spread++;
      else stacked++;
      const carryMatch = member.role === "carry" && item?.statKind === "offensive" && damageFit(item, member.unit) !== "mismatch";
      if (carryMatch || (member.role === "tank" && item?.statKind === "defensive")) matched++;
    }
  }
  return { stacked, spread, matched, given: stacked + spread };
}
