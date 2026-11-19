import gameRules from "@/data/rules.json";
import { TEAM_NOTES } from "@/config/rating";
import { FIND_TWO_STAR_FROM_COST, getLevelling } from "@/lib/levelling";
import { boardValue, isSparseBoard, median, topBoards } from "./areas";
import { findCarry, named } from "./board";
import { strengthComparison, unitKind } from "./describe";
import type { GradeInput, GradeTrait, GradeUnit } from "./types";
import { listWords } from "@/lib/format";

/**
 * Display-only notes for the test results (docs/rating-spec.md, "Test
 * results"): team notes and the lobby line. They never change a grade.
 */

/** Traits a unit counts for: its own and any emblem's. */
function unitTraits(unit: GradeUnit): Set<string> {
  const traits = new Set(unit.traits ?? []);
  for (const item of unit.items) if (item.trait) traits.add(item.trait);
  return traits;
}

/** An active trait one unit short of its next breakpoint, the one with the most units; null when none. */
function oneShortTrait(traits: GradeTrait[]): { label: string; next: number } | null {
  let best: { label: string; next: number; units: number } | null = null;
  for (const trait of traits) {
    const breakpoints = trait.breakpoints ?? [];
    if (breakpoints.length < 2 || trait.tierCurrent < 1) continue;
    const next = breakpoints.find((b) => b > trait.numUnits);
    if (next === undefined || next - trait.numUnits !== 1) continue;
    if (!best || trait.numUnits > best.units) best = { label: trait.label ?? trait.name, next, units: trait.numUnits };
  }
  return best && { label: best.label, next: best.next };
}

/** Units that add to no active trait and are cheap, 1-star and hold nothing. */
export function idleUnits(input: GradeInput): GradeUnit[] {
  const active = new Set(input.player.traits.filter((t) => t.tierCurrent >= 1).map((t) => t.name));
  return input.player.units.filter(
    (unit) =>
      unit.stars === 1 &&
      unit.cost > 0 &&
      unit.cost <= TEAM_NOTES.idleMaxCost &&
      unit.items.length === 0 &&
      (unit.traits?.length ?? 0) > 0 &&
      ![...unitTraits(unit)].some((t) => active.has(t)),
  );
}

/** Up to TEAM_NOTES.maxNotes notes on the final team. Empty for a sparse board. */
export function teamNotes(input: GradeInput): string[] {
  if (isSparseBoard(input.player)) return [];
  const notes: string[] = [];

  const idle = idleUnits(input);
  if (idle.length > 0) {
    const who = listWords(idle.map((u) => `${u.name ?? u.characterId} (${unitKind(named(u))})`));
    const short = oneShortTrait(input.player.traits);
    const verb = idle.length === 1 ? "added" : "each added";
    const slot = idle.length === 1 ? "there" : "in one of those slots";
    notes.push(
      short
        ? `${who} ${verb} to no active trait. Every unit should earn its place: a different ${short.label} unit ${slot} would take ${short.label} to ${short.next}.`
        : `${who} ${verb} to no active trait. Every unit should earn its place: a stronger unit or one that grows a trait would.`,
    );
  }

  const carry = findCarry(input.player.units);
  // The reroll plan fits only a board whose items all sit on cheap units: a 4- or 5-cost unit holding items means
  // the board leveled for it, so the slow-roll note would not fit (spending-check RB6).
  const dearHolder = input.player.units.some((u) => u.cost > TEAM_NOTES.lowCarryMaxCost && u.items.length > 0);
  if (carry && carry.cost <= TEAM_NOTES.lowCarryMaxCost && carry.stars < 3 && !dearHolder) {
    const plan = getLevelling().reroll.find((row) => row.cost === carry.cost);
    const name = carry.name ?? carry.characterId;
    notes.push(
      plan
        ? `Your carry ${name} was ${unitKind(named(carry))}. Low-cost carries usually need 3 stars to keep up late: the leveling guide's plan for ${carry.cost}-cost carries is to stay at level ${plan.stayAt}${carry.cost >= FIND_TWO_STAR_FROM_COST ? `, roll for their 2-star first (even below ${gameRules.maxInterestGold} gold),` : ""} and slow roll until they reach 3 stars, rolling down if your health gets low${carry.cost < FIND_TWO_STAR_FROM_COST ? " or the plan's window ends with the carry still 1-star" : ""}.`
        : `Your carry ${name} was ${unitKind(named(carry))}. Low-cost carries usually need 3 stars to keep up late.`,
    );
  }

  return notes.slice(0, TEAM_NOTES.maxNotes);
}

/**
 * The lobby in one or two sentences: the level half the players reached, and
 * the player's final team against the top 4's median. No names, no ranks.
 */
export function lobbyLine(input: GradeInput): string | null {
  const levels = input.lobby.map((b) => b.level).sort((a, b) => b - a);
  if (levels.length < 2) return null;
  const half = levels[Math.ceil(levels.length / 2) - 1];
  const levelPart = `Half the lobby reached level ${half} or higher (you: ${input.player.level}).`;
  const tops = topBoards(input);
  if (isSparseBoard(input.player) || tops.length === 0) return levelPart;
  const top4 = median(tops.map((b) => boardValue(b.units)));
  if (!(top4 > 0)) return levelPart;
  return `${levelPart} Your final team was ${strengthComparison(boardValue(input.player.units), top4)} a typical top-4 team, counting unit cost and stars.`;
}
