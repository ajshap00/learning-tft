import { BOARD_COLS, BOARD_ROWS } from "@/lib/game/sandbox";
import { JOB_PLACE } from "@/lib/lessons/role-chart";
import { STAT_WORDS } from "@/lib/sets/catalog";
import type { RoleJob } from "@/lib/sets/roles";

/**
 * Where a board's units stand, worked out from our own positioning rules
 * (owner, 2026-11-16: no layout is copied from another site). The rows each
 * job stands in come from the role chart lesson (lib/lessons/role-chart
 * `JOB_PLACE`), so the lessons and this generator cannot drift apart.
 *
 * - Front row (row 0, nearest the enemy): tanks, then units built to take
 *   hits (melee units holding more defensive than damage items).
 * - Second row: fighters and melee units that engage but should not take
 *   the first hit. A melee carry stands here on the carry side, touching
 *   the main tank, never in the front row.
 * - Back rows: ranged damage dealers and casters. The carry (the unit
 *   holding the most damage items; ties by cost, then input order) takes
 *   the back corner on the carry side with a sturdy unit beside it (a tank
 *   the front line can spare, a fighter, or a unit holding defensive items);
 *   with none, another back-line unit stands beside it, not called sturdy.
 *   One back-line unit that does not need to stand near anyone (a support
 *   whose ability reaches allies anywhere, else the one holding the fewest
 *   damage items) takes the far back corner, so one dive or blast cannot
 *   reach the whole back line.
 * - Divers have no fixed spot: a leap to the farthest or lowest-health
 *   enemy starts in the second row at the carry side's edge; a rush into a
 *   group starts in the middle of the second row, close to the fight. A
 *   diving carry is placed by the same reading.
 * - Supports whose ability reaches allies nearby stand touching the carry.
 *   A unit whose trait or item rewards adjacent allies stays in its own rows
 *   and stands touching the carry if it can, else touching the most allies.
 * - Every layout has one carry side (left unless asked otherwise), never a
 *   centred block, and the same board always gives the same layout.
 * - The rules, their reasons and their order when they conflict are written
 *   out in docs/rules/positioning.md.
 *
 * Pure: the caller passes plain unit facts (`layoutUnit` builds them from
 * catalogue views). Nothing is named, so a new set needs no change here.
 */

export type Side = "left" | "right";
export type Hex = { row: number; col: number };

/** Why a unit stands where it does. The guided build sorts units into its three steps by code (`STEP_OF`) and words the carry step from it. */
export type ReasonCode =
  | "FRONT_TANK"
  | "FRONT_SOAK"
  | "SECOND_FIGHTER"
  | "SECOND_MELEE_CARRY"
  | "CARRY_BACK_SIDE"
  | "PROTECT_CARRY"
  | "BACK_RANGED"
  | "ASSASSIN_BY_ABILITY"
  | "DIVER_BY_ABILITY"
  | "SUPPORT_NEAR_CARRY"
  | "BACK_FAR_CORNER"
  | "POSITION_EFFECT"
  | "FILL";

/** How an assassin's ability moves it: a leap onto a far or weak target, or a rush into a nearby group. */
export type Dive = "leap" | "rush";

/** The three steps a board is built in, in order: the front line, then the carry and its cover, then the rest. */
export type BuildStepId = "front" | "carry" | "rest";
export const BUILD_STEPS: readonly BuildStepId[] = ["front", "carry", "rest"];

/** Row numbers by name: row 0 is the front (nearest the enemy), row 3 the back. */
export const LAYOUT_ROWS = { front: 0, second: 1, third: 2, back: 3 } as const;

/** An item as the generator reads it: what its stats are for (both kinds: "mixed"), and its text for position words. */
export type LayoutItem = { kind: "offensive" | "defensive" | "mixed" | null; text: string | null };

/** What the generator reads about one unit on the board. */
export type LayoutUnit = {
  unitId: string;
  cost: number;
  /** Attacks from a distance (lib/sets/catalog `RANGED_FROM`). */
  ranged: boolean;
  /** Its game role's job, or null when unknown. */
  job: RoleJob | null;
  /** Its ability text, or null. */
  ability: string | null;
  /** Health at 1 star, or null. */
  health: number | null;
  /** Its star level on this board (1 when unknown). */
  stars: number;
  /** Team spaces it takes (2 for a unit whose trait says "takes up 2 team slots"); it still stands on one hex. */
  slots: number;
  items: LayoutItem[];
  /** Text of the traits it carries (summary and steps), read for position words. */
  traitTexts: string[];
};

export type Placement = {
  /** Index of the unit in the input list. */
  index: number;
  unitId: string;
  /** The hex it stands on (one for every unit, a two-space unit too), as a list. */
  hexes: Hex[];
  /** Its first hex (where a picture draws it). */
  row: number;
  col: number;
  reason: ReasonCode;
  /** The unit it stands next to on purpose (the carry for its cover, the main tank for a melee carry), or null. */
  neighbor: string | null;
  /** The build step it belongs to. */
  step: BuildStepId;
  /** For an assassin: how its ability moves it. */
  dive?: Dive;
  /** For the carry's cover (PROTECT_CARRY): whether it is sturdy (a tank, a fighter or a unit holding defensive items). */
  sturdy?: boolean;
};

export type Layout = {
  /** One per input unit, in input order. */
  placements: Placement[];
  /** The carry's unit id (the unit holding the most damage items), or null when no unit holds one. */
  carryId: string | null;
  /** The main tank's unit id (the front-line unit with the most defensive items), or null. */
  tankId: string | null;
  /** The side the carry stands on (and the front line leans toward). */
  side: Side;
  /** Unit ids in the order a guided build adds them, step by step. */
  steps: { id: BuildStepId; unitIds: string[] }[];
};

export type LayoutOptions = {
  /** The carry side; left by default. A lesson or quiz that needs the other side asks for it. */
  side?: Side;
  /** The carry the board's lineup names: it breaks a tie between units holding as many damage items (never overrides more items). */
  carryId?: string | null;
};

// ---------------------------------------------------------------------------
// Hexes

/**
 * Whether two board spaces touch, on the board as components/game/HexBoard
 * draws it: every odd row sits half a space to the right, so a space in an
 * odd row touches the row above and below at its own column and the next
 * one, and a space in an even row at its own column and the one before.
 */
export function hexesTouch(a: Hex, b: Hex): boolean {
  if (a.row === b.row) return Math.abs(a.col - b.col) === 1;
  if (Math.abs(a.row - b.row) !== 1) return false;
  const shift = a.row % 2 === 1 ? 1 : -1;
  return b.col === a.col || b.col === a.col + shift;
}

const onBoard = (h: Hex) => h.row >= 0 && h.row < BOARD_ROWS && h.col >= 0 && h.col < BOARD_COLS;
const key = (h: Hex) => `${h.row},${h.col}`;

/** The spaces touching a hex, on the board. */
export function neighborsOf(h: Hex): Hex[] {
  const out: Hex[] = [];
  for (let row = h.row - 1; row <= h.row + 1; row++) {
    for (let col = h.col - 1; col <= h.col + 1; col++) {
      const n = { row, col };
      if (onBoard(n) && hexesTouch(h, n)) out.push(n);
    }
  }
  return out;
}

/** How far a column is from the carry side's edge (0 at the edge). */
const fromSide = (col: number, side: Side) => (side === "left" ? col : BOARD_COLS - 1 - col);
/** How far a column is from the middle. */
const fromMiddle = (col: number) => Math.abs(col - (BOARD_COLS - 1) / 2);
/** The side a column is on, or null for the middle column. */
export function sideOf(col: number): Side | null {
  const mid = (BOARD_COLS - 1) / 2;
  return col < mid ? "left" : col > mid ? "right" : null;
}

// ---------------------------------------------------------------------------
// Reading units

/** The rows a job stands in, from the role chart lesson; empty for jobs that vary by unit. */
export function jobRows(job: RoleJob): number[] {
  return [...new Set(JOB_PLACE[job].spaces.map(([row]) => row))];
}

const LEAP = /\b(leap|leaps|jump|jumps|dash|dashes|blink|blinks|teleport|teleports)\b/i;
const FAR_TARGET = /\b(farthest|furthest|lowest[- ]health|lowest percent health|back ?line|back row)\b/i;
const GROUP = /\b(rush|rushes|charge|charges|dive|dives)\b[^.]*\b(group|through)\b|\b(leap|leaps|jump|jumps|dash|dashes)\b[^.]*\b(largest|biggest|most)\b[^.]*\b(group|enemies)\b/i;

/**
 * How an ability moves its unit at the start of a fight, read from its text:
 * "rush" for one that charges into a nearby group, "leap" for one that jumps
 * to the farthest or lowest-health enemy; null when the text says neither.
 */
export function diveOf(ability: string | null): Dive | null {
  if (!ability) return null;
  if (GROUP.test(ability)) return "rush";
  if (LEAP.test(ability) && FAR_TARGET.test(ability)) return "leap";
  return null;
}

const SUPPORT = /\b(shield|shields|heal|heals|healing)\b[^.]*\b(ally|allies)\b|\b(ally|allies)\b[^.]*\b(shield|shields|heal|heals)\b/i;
/** The ability shields or heals allies. */
export const supportsAllies = (ability: string | null) => Boolean(ability && SUPPORT.test(ability));

/** Words that tie the allies an ability helps to where the caster stands: allies nearby, adjacent allies, allies within some hexes. */
const NEAR_ALLY = /\b(ally|allies)\s+(nearby|around|within \d+ hex(es)?)\b|\b(nearby|adjacent|surrounding)\s+(\w+\s+)?(ally|allies)\b/i;
/**
 * How far a support's help reaches, read from the sentence of its ability that shields or heals allies:
 * "near" when that sentence ties the allies to where the unit stands, "anywhere" when it does not, null for no support.
 */
export function supportReach(ability: string | null): "near" | "anywhere" | null {
  if (!ability) return null;
  const sentences = ability.split(/(?<=[.!?])\s+|\n/).filter((t) => SUPPORT.test(t));
  if (sentences.length === 0) return null;
  return sentences.some((t) => NEAR_ALLY.test(t)) ? "near" : "anywhere";
}

const NO_NEIGHBORS = /\bno adjacent allies\b/i;
const WITH_NEIGHBORS = /\badjacent allies\b/i;

/** What a unit's traits or items say about where it stands: next to allies, alone, or nothing. */
export function positionWish(unit: Pick<LayoutUnit, "items" | "traitTexts">): "together" | "alone" | null {
  const texts = [...unit.items.map((i) => i.text ?? ""), ...unit.traitTexts];
  if (texts.some((t) => NO_NEIGHBORS.test(t))) return "alone";
  if (texts.some((t) => WITH_NEIGHBORS.test(t.replace(NO_NEIGHBORS, "")))) return "together";
  return null;
}

/** Damage items held: an item with damage stats counts one, one with damage and defensive stats a half. */
const damageItems = (u: LayoutUnit) => u.items.reduce((n, i) => n + (i.kind === "offensive" ? 1 : i.kind === "mixed" ? 0.5 : 0), 0);
const defensiveItems = (u: LayoutUnit) => u.items.reduce((n, i) => n + (i.kind === "defensive" ? 1 : i.kind === "mixed" ? 0.5 : 0), 0);

/** Holds at least one damage item and no more defensive than damage items: a damage dealer, not a tank holding tank items. */
const dealsDamage = (u: LayoutUnit) => damageItems(u) >= 1 && damageItems(u) >= defensiveItems(u);

/**
 * The carry. The carry the board's lineup names (`named`) when it holds
 * damage items; otherwise the unit holding the most damage items, ties by
 * star level, then cost, then input order. Null when no unit is a damage
 * dealer by its items (a board with no carry).
 */
export function carryIndex(units: readonly LayoutUnit[], named: string | null = null): number | null {
  const own = named === null ? -1 : units.findIndex((u) => u.unitId === named);
  if (own >= 0 && dealsDamage(units[own])) return own;
  const rank = (u: LayoutUnit) => [damageItems(u), u.stars, u.cost];
  let best: number | null = null;
  units.forEach((u, i) => {
    if (!dealsDamage(u)) return;
    if (best === null || compare(rank(units[best]), rank(u)) < 0) best = i;
  });
  return best;
}

/** A unit's place before the carry and its cover are worked out. */
type Plan = { reason: ReasonCode; rows: number[]; dive?: Dive; wish: "together" | "alone" | null };

const BACK_ROWS = (): number[] => [...jobRows("marksman"), LAYOUT_ROWS.third].filter((r, i, a) => a.indexOf(r) === i);
const FRONT_ROWS = (): number[] => [...jobRows("tank"), LAYOUT_ROWS.second].filter((r, i, a) => a.indexOf(r) === i);
/** Fighters stand in the role chart's front rows, the second row first (the first hit is the tanks'). */
const SECOND_ROWS = (): number[] => [...[...jobRows("fighter")].sort((a, b) => b - a), LAYOUT_ROWS.third].filter((r, i, a) => a.indexOf(r) === i);
/** A leaping diver starts in the second row (it fills its mana by attacking, so it stays near the fight), else the third. */
const DIVE_ROWS = (): number[] => [LAYOUT_ROWS.second, LAYOUT_ROWS.third];

function planOf(u: LayoutUnit): Plan {
  const wish = positionWish(u);
  if (u.job === "tank") return { reason: "FRONT_TANK", rows: FRONT_ROWS(), wish };
  if (u.job === "assassin") {
    const dive = diveOf(u.ability);
    // An assassin whose text reads neither way stands by its range (the test over the set fails on it).
    if (dive) return { reason: "ASSASSIN_BY_ABILITY", rows: dive === "leap" ? DIVE_ROWS() : SECOND_ROWS(), dive, wish };
    return u.ranged ? { reason: "FILL", rows: BACK_ROWS(), wish } : { reason: "FILL", rows: SECOND_ROWS(), wish };
  }
  if (!u.ranged && defensiveItems(u) > 0 && defensiveItems(u) > damageItems(u)) return { reason: "FRONT_SOAK", rows: FRONT_ROWS(), wish };
  // Specialists vary by unit (no rows in the role chart): one whose ability rushes or leaps in fights up close; else by range.
  // A melee fighter whose ability leaps onto a far or weak enemy dives like an assassin that leaps.
  if (u.job === "fighter" && !u.ranged && diveOf(u.ability) === "leap") return { reason: "DIVER_BY_ABILITY", rows: DIVE_ROWS(), dive: "leap", wish };
  if (u.job === "specialist" && diveOf(u.ability)) return { reason: "SECOND_FIGHTER", rows: SECOND_ROWS(), wish };
  const rows = u.job ? jobRows(u.job) : [];
  if (rows.length > 0 && Math.max(...rows) <= LAYOUT_ROWS.second) return { reason: "SECOND_FIGHTER", rows: SECOND_ROWS(), wish };
  if (rows.length > 0 || u.ranged) return { reason: backReason(u.ability), rows: BACK_ROWS(), wish };
  return { reason: "SECOND_FIGHTER", rows: SECOND_ROWS(), wish };
}

/** A back-line unit's plan by its ability: a support that helps allies nearby stands by the carry; one whose help reaches anywhere takes the far corner. */
function backReason(ability: string | null): ReasonCode {
  const reach = supportReach(ability);
  return reach === "near" ? "SUPPORT_NEAR_CARRY" : reach === "anywhere" ? "BACK_FAR_CORNER" : "BACK_RANGED";
}

/** The rows a unit's job asks for, without the fallback rows a full board spills into: where a position effect is honored. */
function homeRows(plan: Plan): number[] {
  if (plan.reason === "BACK_RANGED" || plan.reason === "SUPPORT_NEAR_CARRY" || plan.reason === "BACK_FAR_CORNER") return plan.rows;
  return plan.rows.filter((r) => r !== LAYOUT_ROWS.third);
}

/** Sturdy enough to stand beside the carry: a tank, a fighter, or a unit holding defensive items. */
const isSturdy = (u: LayoutUnit) => u.job === "tank" || u.job === "fighter" || defensiveItems(u) >= 1;

const sturdiness = (u: LayoutUnit) => [defensiveItems(u), u.health ?? 0, u.cost];
function sturdier(a: LayoutUnit, b: LayoutUnit): boolean {
  const x = sturdiness(a);
  const y = sturdiness(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

// ---------------------------------------------------------------------------
// The generator

const STEP_OF: Record<ReasonCode, BuildStepId> = {
  FRONT_TANK: "front",
  FRONT_SOAK: "front",
  SECOND_MELEE_CARRY: "carry",
  CARRY_BACK_SIDE: "carry",
  PROTECT_CARRY: "carry",
  SUPPORT_NEAR_CARRY: "carry",
  SECOND_FIGHTER: "rest",
  BACK_RANGED: "rest",
  ASSASSIN_BY_ABILITY: "rest",
  DIVER_BY_ABILITY: "rest",
  BACK_FAR_CORNER: "rest",
  POSITION_EFFECT: "rest",
  FILL: "rest",
};

/** Place a board's units by our rules. Same units in the same order give the same layout. */
export function generateLayout(units: readonly LayoutUnit[], options: LayoutOptions = {}): Layout {
  const side: Side = options.side ?? "left";
  const carry = carryIndex(units, options.carryId ?? null);
  const placements = place(units, side, carry);
  // The main tank: the first unit the front line places (the sturdiest tank).
  const tank = buildOrder(placements).find((p) => p.step === "front") ?? null;
  return {
    placements,
    carryId: carry === null ? null : units[carry].unitId,
    tankId: tank ? tank.unitId : null,
    side,
    steps: BUILD_STEPS.map((id) => ({ id, unitIds: buildOrder(placements).filter((p) => p.step === id).map((p) => p.unitId) })),
  };
}

/** Placements in the order a guided build adds them: front line, then the carry and its cover, then the rest (each in placing order). */
export function buildOrder(placements: readonly Placement[]): Placement[] {
  const order = placingOrder.get(placements as Placement[]) ?? placements.map((p) => p.index);
  const byIndex = new Map(placements.map((p) => [p.index, p]));
  const placed = order.map((i) => byIndex.get(i)!).filter(Boolean);
  return BUILD_STEPS.flatMap((step) => placed.filter((p) => p.step === step));
}

const placingOrder = new WeakMap<Placement[], number[]>();

function place(units: readonly LayoutUnit[], side: Side, carry: number | null): Placement[] {
  const taken = new Set<string>();
  const out: (Placement | null)[] = units.map(() => null);
  const order: number[] = [];
  const plans = units.map(planOf);

  /** The hex `h` as a unit's spot when it is free; null when taken. Every unit stands on one hex (a two-space unit too). */
  const run = (h: Hex): Hex[] | null => (taken.has(key(h)) || !onBoard(h) ? null : [h]);
  /**
   * Put unit `i` on the best free spot by `score` (lowest first); returns its first hex. Rows are tried in
   * the order given (then the others, never the front row for the carry); with `together`, the given rows
   * are weighed as one group, so the score (touching the carry, say) decides between them.
   */
  const put = (i: number, rows: number[], score: (h: Hex) => number[], reason: ReasonCode, extra: Partial<Placement> = {}, together = false): Hex | null => {
    const rest = [3, 2, 1, 0].filter((r) => !rows.includes(r) && !(i === carry && r === LAYOUT_ROWS.front));
    const groups = together ? [rows, ...rest.map((r) => [r])] : [...rows, ...rest].map((r) => [r]);
    for (const group of groups) {
      const spots = group.flatMap((row) => Array.from({ length: BOARD_COLS }, (_, col) => ({ row, col })))
        .map((h) => ({ h, hexes: run(h) }))
        .filter((s): s is { h: Hex; hexes: Hex[] } => s.hexes !== null)
        .sort((a, b) => compare(score(a.h), score(b.h)) || group.indexOf(a.h.row) - group.indexOf(b.h.row) || a.h.col - b.h.col);
      if (spots.length === 0) continue;
      const { h, hexes } = spots[0];
      hexes.forEach((x) => taken.add(key(x)));
      out[i] = { index: i, unitId: units[i].unitId, hexes, row: h.row, col: h.col, reason, neighbor: null, step: STEP_OF[reason], ...extra };
      order.push(i);
      return h;
    }
    return null;
  };
  const touching = (h: Hex, at: Hex | null) => (at && hexesTouch(h, at) ? 0 : 1);
  const placedAt = (i: number | null) => (i === null || !out[i] ? null : { row: out[i]!.row, col: out[i]!.col });

  const isCarry = (i: number) => i === carry;
  const indexes = units.map((_, i) => i);
  // A unit that wants no neighbours waits for its own step, unless it holds the front line.
  const waitsAlone = (i: number, reason: ReasonCode) => plans[i].wish === "alone" && reason !== "FRONT_TANK" && reason !== "FRONT_SOAK";
  let protector: number | null = null;
  const pending = (reason: ReasonCode) => indexes.filter((i) => !isCarry(i) && i !== protector && !out[i] && plans[i].reason === reason && !waitsAlone(i, reason));

  // 1. Front line: tanks, then units built to take hits; the sturdiest first, nearest the carry side.
  const front = [...pending("FRONT_TANK"), ...pending("FRONT_SOAK")];
  let frontOrder = front
    .map((i) => ({ i, tank: plans[i].reason === "FRONT_TANK" ? 0 : 1 }))
    .sort((a, b) => a.tank - b.tank || (sturdier(units[a.i], units[b.i]) ? -1 : sturdier(units[b.i], units[a.i]) ? 1 : a.i - b.i))
    .map((x) => x.i);

  // A ranged carry's cover, chosen before the front line so a spare tank can be it. Sturdy first: a back-line unit
  // holding defensive items, then a fighter, then a tank the front line can spare (never the main tank); the
  // sturdiest of the first group that has one. With none, the sturdiest back-line unit, not called sturdy.
  const ranged = carry !== null && !meleeCarry(units[carry], plans[carry]);
  let sturdyCover = false;
  if (ranged) {
    const free = (i: number) => !isCarry(i) && plans[i].wish !== "alone";
    const back = (i: number) => plans[i].reason === "BACK_RANGED" || plans[i].reason === "SUPPORT_NEAR_CARRY";
    const sturdiest = (list: number[]) => list.reduce<number | null>((best, i) => (best === null || sturdier(units[i], units[best]) ? i : best), null);
    const groups = [
      indexes.filter((i) => free(i) && back(i) && isSturdy(units[i])),
      indexes.filter((i) => free(i) && plans[i].reason === "SECOND_FIGHTER" && units[i].job === "fighter"),
      // A tank is spared only from a front line of three or more, so two units still hold the front.
      frontOrder.length >= 3 ? frontOrder.slice(1).filter((i) => free(i) && plans[i].reason === "FRONT_TANK") : [],
    ];
    for (const g of groups) {
      protector = sturdiest(g);
      if (protector !== null) break;
    }
    sturdyCover = protector !== null;
    if (protector === null) protector = sturdiest(indexes.filter((i) => free(i) && back(i)));
    // Last resort: a support whose help reaches anywhere, so the carry is never left alone in its corner.
    if (protector === null) protector = sturdiest(indexes.filter((i) => free(i) && plans[i].reason === "BACK_FAR_CORNER"));
    frontOrder = frontOrder.filter((i) => i !== protector);
  }
  // The main tank stands one in from the carry side's edge, in front of the carry; the line grows toward the middle, then takes the edge.
  const frontScore = (h: Hex) => {
    const d = fromSide(h.col, side);
    return [d === 0 ? 3.5 : d];
  };
  for (const i of frontOrder) put(i, plans[i].rows, frontScore, plans[i].reason);
  const mainTank = frontOrder.length > 0 ? frontOrder[0] : null;

  // 2. The carry: an assassin by its ability, in the second row on the carry side; any other melee carry in the
  // second row touching the main tank on the carry side; ranged in the back corner on the carry side.
  if (carry !== null) {
    const u = units[carry];
    const tankAt = placedAt(mainTank);
    const tankId = mainTank === null ? null : units[mainTank].unitId;
    const diver = plans[carry].reason === "ASSASSIN_BY_ABILITY" || plans[carry].reason === "DIVER_BY_ABILITY";
    const dive = diver ? plans[carry].dive : undefined;
    if (dive) {
      // A leap reaches the enemy back line from the carry side's flank; a rush starts touching the front line, on the carry side of the middle.
      const nearFront = (h: Hex) => (frontOrder.some((i) => out[i] && hexesTouch(h, out[i]!)) ? 0 : 1);
      const score = dive === "leap" ? (h: Hex) => [fromSide(h.col, side), touching(h, tankAt)] : (h: Hex) => [sideOf(h.col) === side ? 0 : 1, nearFront(h), fromMiddle(h.col)];
      put(carry, [LAYOUT_ROWS.second, LAYOUT_ROWS.third], score, plans[carry].reason, { dive, step: "carry", neighbor: tankId });
    } else if (!ranged) {
      put(carry, [LAYOUT_ROWS.second, LAYOUT_ROWS.third], (h) => [touching(h, tankAt), fromSide(h.col, side)], "SECOND_MELEE_CARRY", { neighbor: tankId });
    } else {
      const carryAt = put(carry, BACK_ROWS(), (h) => [fromSide(h.col, side)], "CARRY_BACK_SIDE");
      if (protector !== null && carryAt) {
        put(protector, [carryAt.row], (h) => [touching(h, carryAt), -fromSide(h.col, side)], "PROTECT_CARRY", { neighbor: u.unitId, sturdy: sturdyCover });
      }
    }
  }
  const carryAt = placedAt(carry);
  const carryId = carry === null ? null : units[carry].unitId;

  // 3. Supports and units that want allies beside them: touching the carry (else the main tank), in their own rows.
  const tankAt = placedAt(mainTank);
  const nearScore = (h: Hex) => [touching(h, carryAt ?? tankAt), carryAt ? Math.abs(h.row - carryAt.row) : 0, fromSide(h.col, side)];
  for (const i of pending("SUPPORT_NEAR_CARRY")) {
    if (carryAt) put(i, plans[i].rows, nearScore, "SUPPORT_NEAR_CARRY", { neighbor: carryId }, true);
    else put(i, plans[i].rows, (h) => [fromSide(h.col, side)], "BACK_RANGED");
  }
  // A unit whose trait or item rewards adjacent allies keeps to its own rows (its job comes first): touching the
  // carry when a free space there does, else where it touches the most allies already placed.
  const allies = (h: Hex) => neighborsOf(h).filter((n) => taken.has(key(n))).length;
  for (const i of indexes.filter((i) => !out[i] && !isCarry(i) && i !== protector && plans[i].wish === "together")) {
    const home = homeRows(plans[i]);
    const byCarry = carryAt ? home.filter((row) => neighborsOf(carryAt).some((n) => n.row === row && run(n) !== null)) : [];
    if (byCarry.length > 0) put(i, byCarry, nearScore, "POSITION_EFFECT", { neighbor: carryId }, true);
    else if (home.some((row) => Array.from({ length: BOARD_COLS }, (_, col) => ({ row, col })).some((h) => run(h) !== null && allies(h) > 0)))
      put(i, home, (h) => [-allies(h), fromMiddle(h.col), fromSide(h.col, side)], "POSITION_EFFECT", {}, true);
  }

  // 4. Fighters: the second row, touching the front line, from the middle toward the carry side.
  const touchesFront = (h: Hex) => (frontOrder.some((i) => out[i] && hexesTouch(h, out[i]!)) ? 0 : 1);
  for (const i of pending("SECOND_FIGHTER")) put(i, plans[i].rows, (h) => [touchesFront(h), fromMiddle(h.col), fromSide(h.col, side)], "SECOND_FIGHTER");

  // 5. Divers by ability: a leap starts in the second row at the carry side's edge (beside the corner enemy divers
  // aim for, away from the middle where the first blows land); a rush in the middle, touching the front line.
  for (const i of [...pending("ASSASSIN_BY_ABILITY"), ...pending("DIVER_BY_ABILITY")]) {
    const dive = plans[i].dive!;
    const score = dive === "leap" ? (h: Hex) => [fromSide(h.col, side)] : (h: Hex) => [touchesFront(h), fromMiddle(h.col)];
    put(i, plans[i].rows, score, plans[i].reason, { dive });
  }

  // 6. Units that want no allies beside them: a spot with no neighbours if one is free.
  const lonely = (h: Hex) => neighborsOf(h).filter((n) => taken.has(key(n))).length;
  for (const i of indexes.filter((i) => !out[i] && plans[i].wish === "alone")) put(i, plans[i].rows, (h) => [lonely(h), fromMiddle(h.col)], "POSITION_EFFECT");

  // 7. The far back corner: a support whose help reaches allies anywhere, else (when two or more back-line units
  // are left, so one still stands by the carry) the one holding the fewest damage items, ties the last listed.
  // One dive or blast then cannot reach the whole back line. Only behind a ranged carry in the back row.
  const farSide = (h: Hex) => [-fromSide(h.col, side)];
  const backRowCarry = ranged && carryAt !== null && carryAt.row === LAYOUT_ROWS.back;
  for (const i of pending("BACK_FAR_CORNER")) {
    if (backRowCarry) put(i, plans[i].rows, farSide, "BACK_FAR_CORNER");
    else put(i, plans[i].rows, (h) => [touching(h, carryAt), fromSide(h.col, side)], "BACK_RANGED");
  }
  const leftBack = pending("BACK_RANGED");
  if (backRowCarry && leftBack.length >= 2 && !out.some((p) => p?.reason === "BACK_FAR_CORNER")) {
    const pick = leftBack.reduce((best, i) => (damageItems(units[i]) <= damageItems(units[best]) ? i : best));
    put(pick, plans[pick].rows, farSide, "BACK_FAR_CORNER");
  }

  // 8. The rest of the back line, from the carry side inward; then anything left by its rows.
  for (const i of pending("BACK_RANGED")) put(i, plans[i].rows, (h) => [touching(h, carryAt), fromSide(h.col, side)], "BACK_RANGED");
  for (const i of indexes.filter((i) => !out[i])) put(i, plans[i].rows, (h) => [fromMiddle(h.col)], plans[i].reason === "FILL" ? "FILL" : plans[i].reason);

  const done = out.filter((p): p is Placement => p !== null);
  placingOrder.set(done, order);
  return done;
}

/** A carry that fights up close: melee, or planned in the front or second rows by its job. */
function meleeCarry(u: LayoutUnit, plan: Plan): boolean {
  return !u.ranged || plan.reason === "SECOND_FIGHTER" || plan.reason === "FRONT_TANK" || plan.reason === "FRONT_SOAK" || plan.reason === "ASSASSIN_BY_ABILITY" || plan.reason === "DIVER_BY_ABILITY";
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// The validator

/**
 * Problems with a layout, judged only by our rules (never by any saved
 * coordinates): every unit placed once on the board, on one hex (a two-space
 * unit too); no hex used twice; the team spaces (a two-space unit counts 2) fit `level`; the
 * carry never in the front row (a melee carry in the second row on the carry
 * side); a tank in front when the board has one besides the carry; a carry side, never a
 * centred carry; a ranged carry with no melee unit behind it (in a row nearer the back
 * edge, within one column of it); every unit whose trait or item rewards adjacent allies
 * touching at least one ally. Empty when the layout is sound.
 */
export function checkLayout(units: readonly LayoutUnit[], layout: Layout, level?: number): string[] {
  const problems: string[] = [];
  const say = (s: string) => problems.push(s);
  if (layout.placements.length !== units.length) say(`${layout.placements.length} of ${units.length} units placed`);
  const used = new Set<string>();
  for (const p of layout.placements) {
    const u = units[p.index];
    if (!u || u.unitId !== p.unitId) say(`placement ${p.index} does not match its unit`);
    if (p.hexes.length !== 1) say(`${p.unitId} stands on ${p.hexes.length} hexes, not one`);
    if (p.row !== p.hexes[0]?.row || p.col !== p.hexes[0]?.col) say(`${p.unitId}'s first hex is not its spot`);
    for (const h of p.hexes) {
      if (!onBoard(h)) say(`${p.unitId} is off the board at ${key(h)}`);
      if (used.has(key(h))) say(`hex ${key(h)} is used twice`);
      used.add(key(h));
    }
    if (!p.reason) say(`${p.unitId} has no reason`);
  }
  const spaces = units.reduce((n, u) => n + u.slots, 0);
  if (level !== undefined && spaces > level) say(`${spaces} team spaces at level ${level}`);
  if (spaces > BOARD_ROWS * BOARD_COLS) say(`${spaces} team spaces, more than the board holds`);
  const carry = layout.placements.find((p) => p.unitId === layout.carryId);
  if (layout.carryId && !carry) say("the carry is not placed");
  if (carry) {
    if (carry.row === LAYOUT_ROWS.front) say(`the carry ${carry.unitId} is in the front row`);
    if (sideOf(carry.col) !== layout.side) say(`the carry ${carry.unitId} is not on the carry side (${layout.side})`);
    if (carry.reason === "SECOND_MELEE_CARRY" && carry.row !== LAYOUT_ROWS.second) say(`the melee carry ${carry.unitId} is not in the second row`);
  }
  // A tank that is the carry itself stands as the carry does; any other tank holds the front.
  const tanks = layout.placements.filter((p) => units[p.index]?.job === "tank" && p.unitId !== layout.carryId);
  if (tanks.length > 0 && !tanks.some((p) => p.row === LAYOUT_ROWS.front)) say("the board has a tank but none stands in front");
  // A ranged carry stands with nothing melee between it and the back edge: no melee unit in a row behind it, within one column.
  if (carry && carry.reason === "CARRY_BACK_SIDE") {
    for (const p of layout.placements) {
      const u = units[p.index];
      if (p !== carry && u && !u.ranged && p.row > carry.row && Math.abs(p.col - carry.col) <= 1) say(`the melee unit ${p.unitId} stands behind the ranged carry ${carry.unitId}`);
    }
  }
  // A unit whose trait or item rewards adjacent allies touches at least one (any ally gains from it).
  for (const p of layout.placements) {
    const u = units[p.index];
    if (!u || positionWish(u) !== "together" || layout.placements.length < 2) continue;
    if (!layout.placements.some((q) => q !== p && hexesTouch(p.hexes[0], q.hexes[0]))) say(`${p.unitId} rewards adjacent allies but touches none`);
  }
  // Without a carry, the front line still leans to the layout's side: never a centred block.
  const main = layout.placements.find((p) => p.unitId === layout.tankId);
  if (!carry && main && sideOf(main.col) !== layout.side) say(`the main tank ${main.unitId} is not on the layout's side (${layout.side})`);
  return problems;
}

// ---------------------------------------------------------------------------
// From catalogue views

/** What `layoutUnit` reads from a catalogue unit view. */
export type LayoutSource = {
  id: string;
  cost: number;
  ranged: boolean;
  role?: { job: RoleJob; estimated?: boolean };
  ability: { text: string } | null;
  stats?: { health: number | null };
  traits: { id: string }[];
};

const KIND_OF_WORD = new Map(Object.values(STAT_WORDS).map((s) => [s.word, s.kind]));

/** What an item's stats are for, from its stat words: damage, defense, both ("mixed"), or neither (null). */
export function itemKind(statWords: readonly string[] | undefined): LayoutItem["kind"] {
  const kinds = new Set((statWords ?? []).map((w) => KIND_OF_WORD.get(w)).filter((k) => k));
  if (kinds.size === 2) return "mixed";
  return kinds.has("offensive") ? "offensive" : kinds.has("defensive") ? "defensive" : null;
}

/** A unit view and its items as the generator reads them. `slots`: team spaces (lib/boards/derive `unitEffects`). */
export function layoutUnit(
  unit: LayoutSource,
  items: readonly { statWords?: string[]; description?: string | null; effect?: string }[],
  traits: readonly { id: string; summary: string; steps: { text: string }[] }[],
  { slots = 1, stars = 1 }: { slots?: number; stars?: number } = {},
): LayoutUnit {
  const own = new Set(unit.traits.map((t) => t.id));
  return {
    unitId: unit.id,
    cost: unit.cost,
    ranged: unit.ranged,
    job: unit.role && !unit.role.estimated ? unit.role.job : null,
    ability: unit.ability?.text ?? null,
    health: unit.stats?.health ?? null,
    stars,
    slots,
    items: items.map((i) => ({ kind: itemKind(i.statWords), text: [i.description, i.effect].filter(Boolean).join(" ") || null })),
    traitTexts: traits.filter((t) => own.has(t.id)).flatMap((t) => [t.summary, ...t.steps.map((s) => s.text)]),
  };
}
