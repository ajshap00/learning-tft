import { BOARD_COLS, BOARD_ROWS } from "@/lib/game/sandbox";
import { JOB_PLACE } from "@/lib/lessons/role-chart";
import { STAT_WORDS } from "@/lib/sets/catalog";
import type { RoleJob } from "@/lib/sets/roles";
import { abilityForBuild, buildFromItems, type BuildKind } from "@/lib/sets/builds";

/**
 * Where a board's units stand, worked out from our own positioning rules
 * (owner, 2026-11-16: no layout is copied from another site). The rules,
 * the scoring and why each part matters are written out in
 * docs/rules/positioning.md; this file follows that page.
 *
 * How it works:
 * 1. Read every unit: its job, its attack range in hexes, how sturdy it is
 *    (health, armor, magic resist, star level, defensive items), the damage
 *    items it holds, its ability text (leaps, rushes, help for allies) and
 *    the position words in its traits and items. From that, each unit gets
 *    a part to play: front line, fighter, leaper, rusher or back line, and
 *    the carry and any secondary carries are picked.
 * 2. Read the board's formation intent (`formationOf`): one wall, one tank
 *    alone in the middle of the front with the rest behind it ("lone"), or
 *    one tank on the carry's flank and the rest on the far side ("split"); the
 *    carry's spot; the back line. A board's data may name any part of it
 *    (data/sets/<set>/formation-intents.json, words only).
 *    Then build a small, fixed set of candidate formations: the front line as one
 *    wall leaning to the carry side or centred, fighters in the front row or
 *    just behind it, the carry in the corner or a hex or two in, a choice of
 *    who stands beside the carry (a secondary carry, a sturdy back-line unit,
 *    a support, or nobody), and whether one back-line unit takes the far
 *    corner. Every other unit is placed the same way in every candidate.
 * 3. Score each candidate on the factors that decide fights (a strong front
 *    line, a safe carry, melee units close to the fight, units able to attack
 *    from their starting hex, supports in reach, trait and item bonuses that
 *    really reach someone, a spread back line, abilities that need a spot)
 *    and keep the best. Candidates that break a hard rule (`checkLayout`) are
 *    dropped. Ties keep the earlier candidate, so the same board always gives
 *    the same layout.
 *
 * Pure: the caller passes plain unit facts (`layoutUnit` builds them from
 * catalogue views). Nothing is named, so a new set needs no change here.
 */

export type Side = "left" | "right";
export type Hex = { row: number; col: number };

/** Why a unit stands where it does. The guided build sorts units into its three steps by code (`STEP_OF`). */
export type ReasonCode =
  | "FRONT_TANK"
  | "FRONT_SOAK"
  | "FRONT_FIGHTER"
  | "FRONT_ANCHOR"
  | "FRONT_CARRY"
  | "SECOND_LINE"
  | "SECOND_FIGHTER"
  | "SECOND_MELEE_CARRY"
  | "CARRY_BACK_SIDE"
  | "SECOND_CARRY"
  | "BACK_RANGED"
  | "ASSASSIN_BY_ABILITY"
  | "DIVER_BY_ABILITY"
  | "SUPPORT_NEAR_CARRY"
  | "BACK_FAR_CORNER"
  | "POSITION_EFFECT"
  | "FILL";

/** How an ability moves its unit: a leap onto a far or weak target, or a rush into a nearby group. */
export type Dive = "leap" | "rush";

/** The three steps a board is built in, in order: the front line, then the carries and their cover, then the rest. */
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
  /** Attack range in hexes; when unknown, 1 for melee and 4 for ranged. */
  range?: number | null;
  /** Its game role's job, or null when unknown. */
  job: RoleJob | null;
  /** Its ability text, or null. */
  ability: string | null;
  /** Health at 1 star, or null. */
  health: number | null;
  /** Armor and magic resist at 1 star, or null. */
  armor?: number | null;
  magicResist?: number | null;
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
  /** For a diver: how its ability moves it. */
  dive?: Dive;
};

export type Layout = {
  /** One per input unit, in input order. */
  placements: Placement[];
  /** The carry's unit id (the unit holding the most damage items), or null when no unit holds one. */
  carryId: string | null;
  /** The main tank's unit id (the sturdiest front-line unit), or null. */
  tankId: string | null;
  /** The side the carry stands on (and the front line leans toward). */
  side: Side;
  /** Unit ids in the order a guided build adds them, step by step. */
  steps: { id: BuildStepId; unitIds: string[] }[];
  /** The formation this layout was built to (docs/rules/positioning.md, "Formation intents"). */
  formation: Formation;
};

/**
 * The shape of the front line:
 * - "wall": the front line stands side by side in the front row;
 * - "lone": one unit (the anchor) stands alone in the middle of the front row, nobody touching it, and the rest
 *   of the front line waits two rows back, behind it, where the anchor stays the nearest target for the enemy;
 * - "split": one tank stands in front of the carry's flank and the rest of the front line holds the far side.
 */
export type FrontShape = "wall" | "lone" | "split";
/**
 * Where the carry starts. A ranged carry: "corner" (the back corner) or "inner" (a step in from it). A melee carry stands
 * in the second row behind its front line unless the board's intent holds it back: "held-back" (the third row on the
 * carry side) or "back-corner" (the back corner on the carry side). Only a board's intent gives the last two.
 */
export type CarrySpot = "corner" | "inner" | "held-back" | "back-corner";
/** The carry spots that hold a melee carry back from the second row (a board's intent only). */
const MELEE_HELD_ROW: Partial<Record<CarrySpot, number>> = { "held-back": LAYOUT_ROWS.third, "back-corner": LAYOUT_ROWS.back };
/** The row a melee carry starts in: the board's intent when it holds the carry back, the third row behind a lone front, else the second row. */
export function meleeCarryRow(formation: Pick<Formation, "front" | "carrySpot"> | undefined): number {
  return (formation && MELEE_HELD_ROW[formation.carrySpot]) ?? (formation?.front === "lone" ? LAYOUT_ROWS.third : LAYOUT_ROWS.second);
}
/** How the back line is shared out: the carry with a partner beside it, or everyone spread with gaps. Null: the score decides. */
export type BacklineShape = "corner-pair" | "spread";
/**
 * Why the front line has its shape, as a code the step lines word:
 * "tank-carry" (the carry is a tank and leads from the front), "rewards-hits" (the item tank's ability pays off
 * when it is hit: a taunt, damage blocked stored as power, a shield that bursts when broken, mana when hurt),
 * "board" (the board's own formation intent, data/sets/<set>/formation-intents.json), "melee-flank" (a range-1
 * carry works one flank), "default" (a wall).
 */
export type FormationWhy = "tank-carry" | "rewards-hits" | "board" | "melee-flank" | "default";
/** A board's formation intent: words, never hexes. The engine turns it into hexes by its own rules. */
export type FormationIntent = { front: FrontShape; carrySpot: CarrySpot; backline: BacklineShape | null };
export type Formation = FormationIntent & { why: FormationWhy; anchorId: string | null };

export type LayoutOptions = {
  /** The carry side; left by default. A lesson or quiz that needs the other side asks for it. */
  side?: Side;
  /** The carry the board's lineup names: it is the carry when it holds damage items. */
  carryId?: string | null;
  /** The board's formation intent, where its data gives one (data/sets/<set>/formation-intents.json); every part left out is read from the units. */
  intent?: Partial<FormationIntent> | null;
  /** Units the owner placed by hand on this board (formation-intents.json `ownerMoves`), applied to the engine's best layout (`applyOwnerMoves`). */
  ownerMoves?: readonly OwnerMove[] | null;
};

/** A direction on the board picture as drawn (row 0, the front, at the top; odd rows half a hex to the right). */
export type ScreenDirection = "left" | "right" | "up-left" | "up-right" | "down-left" | "down-right";
export const SCREEN_DIRECTIONS: readonly ScreenDirection[] = ["left", "right", "up-left", "up-right", "down-left", "down-right"];
/**
 * A unit the owner placed by hand (owner, 2026-11-16: the owner is the authority on how a board looks): it moves
 * one hex `to` a direction on the picture from its own spot, or from the spot of the unit named in `of`.
 */
export type OwnerMove = { unit: string; of?: string; to: ScreenDirection };

// ---------------------------------------------------------------------------
// Hexes

/**
 * Whether two board spaces touch, on the board as components/game/HexBoard
 * draws it: every odd row sits half a space to the right, so a space in an
 * odd row touches the row above and below at its own column and the next
 * one, and a space in an even row at its own column and the one before.
 */
export function hexesTouch(a: Hex, b: Hex): boolean {
  return hexDistance(a, b) === 1;
}

/** Steps between two spaces on the hex grid (1 for spaces that touch), with odd rows shifted half a space right. */
export function hexDistance(a: Hex, b: Hex): number {
  const cube = (h: Hex) => {
    const x = h.col - (h.row - (h.row & 1)) / 2;
    return { x, z: h.row, y: -x - h.row };
  };
  const p = cube(a);
  const q = cube(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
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

/** The hex one step from `h` in a direction on the picture (it may be off the board). */
export function stepOnScreen(h: Hex, to: ScreenDirection): Hex {
  if (to === "left" || to === "right") return { row: h.row, col: h.col + (to === "left" ? -1 : 1) };
  const row = h.row + (to.startsWith("down") ? 1 : -1);
  // An odd row sits half a hex to the right: its right-hand neighbors above and below share the next column, an even row's left-hand ones the column before.
  const odd = h.row % 2 === 1;
  const col = to.endsWith("right") ? h.col + (odd ? 1 : 0) : h.col - (odd ? 0 : 1);
  return { row, col };
}

/** How far a column is from the carry side's edge (0 at the edge). */
const fromSide = (col: number, side: Side) => (side === "left" ? col : BOARD_COLS - 1 - col);
/** A column from its distance to the carry side's edge. */
const colFrom = (d: number, side: Side) => (side === "left" ? d : BOARD_COLS - 1 - d);
/** How far a column is from the middle. */
const fromMiddle = (col: number) => Math.abs(col - (BOARD_COLS - 1) / 2);
/** The side a column is on, or null for the middle column. */
export function sideOf(col: number): Side | null {
  const mid = (BOARD_COLS - 1) / 2;
  return col < mid ? "left" : col > mid ? "right" : null;
}
/**
 * Hexes from a unit's spot to the enemy front line. The two halves of the
 * board meet in front of row 0, so the nearest enemy front-line hex is one
 * step ahead of row 0.
 */
export const toEnemyFront = (h: Hex) => h.row + 1;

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
/** Help that only comes when a unit dies is not a support's job: it does not decide where the unit stands. */
const ON_DEATH = /\bon death\b|\bwhen (it|he|she|they) dies\b/i;
const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n/);
const helpSentences = (ability: string | null) => (ability ? sentences(ability).filter((t) => SUPPORT.test(t) && !ON_DEATH.test(t)) : []);
/** The ability shields or heals allies (not only on death). */
export const supportsAllies = (ability: string | null) => helpSentences(ability).length > 0;

/** Words that tie the allies an ability helps to where the caster stands: allies nearby, adjacent allies, allies within some hexes. */
const NEAR_ALLY = /\b(ally|allies)\s+(nearby|around|within \d+ hex(es)?)\b|\b(nearby|adjacent|surrounding)\s+(\w+\s+)?(ally|allies)\b/i;
/**
 * How far a support's help reaches, read from the sentence of its ability that shields or heals allies:
 * "near" when that sentence ties the allies to where the unit stands, "anywhere" when it does not, null for no support.
 */
export function supportReach(ability: string | null): "near" | "anywhere" | null {
  const help = helpSentences(ability);
  if (help.length === 0) return null;
  return help.some((t) => NEAR_ALLY.test(t)) ? "near" : "anywhere";
}
/** How many hexes a "near" support's help reaches: the number the text gives, 1 for adjacent allies, else 2 ("nearby"). */
function supportHexes(ability: string | null): number {
  const help = helpSentences(ability).find((t) => NEAR_ALLY.test(t)) ?? "";
  const n = /within (\d+) hex/i.exec(help);
  if (n) return Number(n[1]);
  return /\badjacent\b/i.test(help) ? 1 : 2;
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
/** The trait or item texts that reward adjacent allies (an ally that carries the same text gains nothing more from standing beside it). */
const togetherTexts = (u: LayoutUnit) => [...u.items.map((i) => i.text ?? ""), ...u.traitTexts].filter((t) => WITH_NEIGHBORS.test(t.replace(NO_NEIGHBORS, "")));

/** Item text that only works close to enemies or while being hit: it pays off in the front row. */
const NEAR_ENEMY = /\b(enemies within \d+ hex(es)?|adjacent enemies|enemy within \d+ hex(es)?|when struck|taking damage)\b/i;

/**
 * Ability text that pays off when the unit is hit, so it wants the enemy's attention to itself: a taunt (now or on
 * death), damage blocked stored as power, a shield that bursts when it breaks, mana gained when it falls low.
 */
const REWARDS_HITS = /\btaunts?\b|\bstores? damage blocked\b|\bwhen the shield breaks\b|\bupon falling below\b[^.]*\bgain\b[^.]*\bmana\b/i;
/** The ability pays off when the unit is hit (`REWARDS_HITS`). */
export const rewardsHits = (ability: string | null) => Boolean(ability && REWARDS_HITS.test(ability));
/** A spell aimed at the spot where the most enemies stand: its caster starts a step in from the corner, with more of the board in reach. */
const AIMS_AT_CROWD = /\b(location|spot|area)\b[^.]*\bmost\b[^.]*\benemies\b/i;

/** Damage items held: an item with damage stats counts one, one with damage and defensive stats a half. */
const damageItems = (u: LayoutUnit) => u.items.reduce((n, i) => n + (i.kind === "offensive" ? 1 : i.kind === "mixed" ? 0.5 : 0), 0);
const defensiveItems = (u: LayoutUnit) => u.items.reduce((n, i) => n + (i.kind === "defensive" ? 1 : i.kind === "mixed" ? 0.5 : 0), 0);

/** Holds at least one damage item and no more defensive than damage items: a damage dealer, not a tank holding tank items. */
const dealsDamage = (u: LayoutUnit) => damageItems(u) >= 1 && damageItems(u) >= defensiveItems(u);

/** Attack range in hexes (1 for melee and 4 for ranged when the data has none). */
export const rangeOf = (u: Pick<LayoutUnit, "range" | "ranged">) => u.range ?? (u.ranged ? 4 : 1);

/**
 * How much punishment a unit can take, for comparing units: health (grown by
 * star level), raised by its armor and magic resist, plus its defensive items.
 * A rough measure on purpose; it only orders units.
 */
export function sturdiness(u: LayoutUnit): number {
  const health = (u.health ?? 600) * 1.8 ** Math.max(0, u.stars - 1);
  const resist = ((u.armor ?? 40) + (u.magicResist ?? 40)) / 2;
  return Math.round(health * (1 + resist / 100) + defensiveItems(u) * 600);
}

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

/**
 * The part a unit plays, before any hex is chosen:
 * - "line": a tank, or a melee unit holding more defensive than damage items (it holds the front row);
 * - "fighter": a melee unit, or one whose range (2 hexes or less) or job keeps it close to the fight;
 * - "leap" / "rush": a diver by its ability text;
 * - "back": a ranged unit that works from the back rows.
 */
export type Part = "line" | "fighter" | "leap" | "rush" | "back";

export function partOf(u: LayoutUnit): Part {
  if (u.job === "tank") return "line";
  if (!u.ranged && defensiveItems(u) > 0 && defensiveItems(u) > damageItems(u)) return "line";
  const dive = diveOf(u.ability);
  if (u.job === "assassin" && dive) return dive;
  if (u.job === "fighter" && !u.ranged && dive === "leap") return "leap";
  if (u.job === "specialist" && dive) return dive;
  if (!u.ranged || rangeOf(u) <= 2) return "fighter";
  const rows = u.job ? jobRows(u.job) : [];
  if (rows.length > 0 && Math.max(...rows) <= LAYOUT_ROWS.second) return "fighter";
  return "back";
}

/**
 * Damage dealers besides the carry: two damage items or more, or one on a 3-star unit. A unit whose help reaches allies
 * anywhere is a support first, whatever it holds: it takes the far back corner (step 10 in `build`), not a secondary
 * carry's spot beside the carry.
 */
const isSecondary = (u: LayoutUnit) => dealsDamage(u) && (damageItems(u) >= 2 || u.stars >= 3) && supportReach(u.ability) !== "anywhere";

// ---------------------------------------------------------------------------
// Scoring weights (docs/rules/positioning.md, "How a formation is scored", says why each is set where it is)

export const WEIGHTS = {
  /** Per front-row unit, up to FRONT_ENOUGH of them: the first hits land on them. */
  frontUnit: 10,
  /** The share of the team's front-line sturdiness standing in the front row, times this. */
  frontSturdiness: 5,
  /** A front-line unit standing in the back rows, where it protects nobody. */
  lineInBack: -15,
  /** The main tank stands in front of the carry's side. */
  tankCoversCarrySide: 3,
  /** Each empty hex inside the front row's span (a hole enemies walk through). */
  frontGap: -2,
  /** The ranged carry's row (further back is safer), per row. */
  carryRow: 3,
  /** Each hex touching the ranged carry (more open sides, more hexes enemies and splash can reach it from). */
  carryOpenSide: -1,
  /** The melee carry touches the main tank (enemies reach the tank first), or at least a front-row unit. */
  meleeCarryByTank: 4,
  meleeCarryByFront: 2,
  /** Per row a melee unit stands behind the second row (it walks while others fight). */
  meleeWalk: -4,
  /** Per hex a damage dealer's range falls short of the enemy front from its starting hex. */
  outOfRange: -2,
  /** A near support whose help reaches the unit it is for; missing it. */
  supportInReach: 3,
  supportOutOfReach: -2,
  /** Per ally (up to 3) that really gains from a unit that rewards adjacent allies. */
  adjacencyGain: 2,
  /** A unit that wants no neighbors with one. */
  aloneBroken: -3,
  /** Per extra back-line neighbor beyond one (a clump one blast can hit). */
  backClump: -2,
  /** A secondary carry in the back row, and one within 2 hexes of the carry (both behind the same front). */
  secondaryBack: 1,
  secondaryNearCarry: 1,
  /** A leaper on the carry side's edge (its jump starts from the flank); a rusher touching the front line. */
  diverSpot: 2,
  /** A melee unit holding items that work near enemies or while being hit, standing in the front row. */
  nearEnemyItem: 1,
} as const;
/** Front-row units beyond this many add nothing more to the score: three bodies already cover the carry side and the middle. */
export const FRONT_ENOUGH = 3;

// ---------------------------------------------------------------------------
// The generator

const STEP_OF: Record<ReasonCode, BuildStepId> = {
  FRONT_TANK: "front",
  FRONT_SOAK: "front",
  FRONT_FIGHTER: "front",
  FRONT_ANCHOR: "front",
  FRONT_CARRY: "front",
  SECOND_LINE: "front",
  SECOND_MELEE_CARRY: "carry",
  CARRY_BACK_SIDE: "carry",
  SECOND_CARRY: "carry",
  SUPPORT_NEAR_CARRY: "carry",
  SECOND_FIGHTER: "rest",
  BACK_RANGED: "rest",
  ASSASSIN_BY_ABILITY: "rest",
  DIVER_BY_ABILITY: "rest",
  BACK_FAR_CORNER: "rest",
  POSITION_EFFECT: "rest",
  FILL: "rest",
};

/** One candidate formation's choices. */
type Choice = { fightersFront: boolean; anchor: "lean" | "middle"; spot: number; cover: number; far: boolean };

/** What every candidate shares: the units read once. */
type Reading = {
  units: readonly LayoutUnit[];
  side: Side;
  carry: number | null;
  parts: Part[];
  secondary: boolean[];
  wish: ("together" | "alone" | null)[];
  reach: ("near" | "anywhere" | null)[];
  /** Front-line units, sturdiest first (the first is the main tank). */
  line: number[];
  /** Fighters that may stand in the front row (not the carry, not a damage dealer). */
  frontFighters: number[];
  /** Spots the carry may take, as [row, distance from the carry side's edge]. */
  carrySpots: [number, number][];
  /** Back-line units that may stand beside a ranged carry, best first. */
  coverOptions: number[];
  /** How many of `coverOptions` have a reason of their own to stand there (the rest only serve the carry's adjacency bonus). */
  worthyCover: number;
  carryKind: "ranged" | "melee" | "tank" | Dive | null;
  /** The formation this board is built to. */
  formation: Formation;
  /** The unit standing alone in front for a "lone" front (the tank carry or the item tank), or null. */
  anchor: number | null;
};

function read(units: readonly LayoutUnit[], options: LayoutOptions): Reading {
  const side: Side = options.side ?? "left";
  const carry = carryIndex(units, options.carryId ?? null);
  const parts = units.map(partOf);
  const wish = units.map(positionWish);
  const reach = units.map((u) => supportReach(u.ability));
  const secondary = units.map((u, i) => i !== carry && isSecondary(u));
  const notCarry = (i: number) => i !== carry;
  const idx = units.map((_, i) => i);
  const line = idx
    .filter((i) => notCarry(i) && parts[i] === "line" && wish[i] !== "alone")
    .sort((a, b) => (units[a].job === "tank" ? 0 : 1) - (units[b].job === "tank" ? 0 : 1) || defensiveItems(units[b]) - defensiveItems(units[a]) || sturdiness(units[b]) - sturdiness(units[a]) || a - b);
  const frontFighters = idx.filter((i) => notCarry(i) && parts[i] === "fighter" && !units[i].ranged && !secondary[i] && wish[i] !== "alone").sort((a, b) => sturdiness(units[b]) - sturdiness(units[a]) || a - b);
  let carryKind: Reading["carryKind"] = null;
  let carrySpots: [number, number][] = [];
  if (carry !== null) {
    const p = parts[carry];
    carryKind = units[carry].job === "tank" ? "tank" : p === "leap" || p === "rush" ? p : p === "back" ? "ranged" : "melee";
    carrySpots =
      carryKind === "tank"
        ? []
        : carryKind === "ranged"
        ? [[3, 0], [3, 1], [3, 2], [2, 0]]
        : carryKind === "leap"
          ? [[1, 0], [2, 0]]
          : carryKind === "rush"
            ? [[1, 1], [1, 2], [1, 3]]
            : [[1, 0], [1, 1], [1, 2]];
  }
  const back = (i: number) => notCarry(i) && parts[i] === "back" && wish[i] !== "alone";
  // Who may stand beside a ranged carry: first the units with a reason of their own to be there (a secondary carry, behind
  // the same front line; a support whose help reaches the units near it); `worthyCover` counts them. Then, only for a carry
  // whose trait or item rewards adjacent allies, anyone else in the back line. Nobody is placed there as a guard: the
  // front line protects the carry (owner, 2026-11-16).
  const worthy =
    carryKind === "ranged"
      ? [
          ...idx.filter((i) => back(i) && secondary[i]).sort((a, b) => damageItems(units[b]) - damageItems(units[a]) || units[b].stars - units[a].stars || units[b].cost - units[a].cost || a - b),
          ...idx.filter((i) => back(i) && reach[i] === "near"),
        ].filter((v, k, a) => a.indexOf(v) === k).slice(0, 3)
      : [];
  const others =
    carryKind === "ranged" && positionWish(units[carry!]) === "together"
      ? idx.filter((i) => back(i) && !worthy.includes(i)).sort((a, b) => (reach[a] === "anywhere" ? 1 : 0) - (reach[b] === "anywhere" ? 1 : 0) || sturdiness(units[b]) - sturdiness(units[a]) || a - b).slice(0, 2)
      : [];
  const coverOptions = [...worthy, ...others];
  const worthyCover = worthy.length;
  const { formation, anchor } = formationOf(units, { carry, carryKind, parts, line, secondary }, options.intent ?? null);
  if (carryKind === "ranged") carrySpots = formation.carrySpot === "inner" ? [[3, 1], [3, 2]] : [[3, 0], [2, 0]];
  // A tank carry leads from the front only on a lone front; on any other front it stands as a melee carry does.
  if (carryKind === "tank" && formation.front !== "lone") {
    carryKind = "melee";
    carrySpots = [[1, 0], [1, 1], [1, 2]];
  }
  // A melee carry on a lone front waits in the third row on the carry side with the rest of the team: no tank stands in
  // front of a second-row flank hex there, so the carry would be nearer some enemies than the anchor and take the opening hits.
  if (carryKind === "melee" && formation.front === "lone") carrySpots = [[2, 0], [2, 1], [2, 2]];
  // A board's intent may hold a melee carry back: the third row on the carry side, or the back corner there.
  if (carryKind === "melee" && formation.carrySpot === "held-back") carrySpots = [[2, 0], [2, 1], [2, 2]];
  if (carryKind === "melee" && formation.carrySpot === "back-corner") carrySpots = [[3, 0]];
  return { units, side, carry, parts, secondary, wish, reach, line, frontFighters, carrySpots, coverOptions, worthyCover, carryKind, formation, anchor };
}

/**
 * The board's formation intent: each part the board's data gives (`intent`), the rest read from the units
 * (docs/rules/positioning.md, "Formation intents"):
 * - front: a carry that is a tank leads alone from the front ("lone"); so does the board's only item tank when its
 *   ability pays off when hit (`rewardsHits`) and no other front-line unit holds defensive items; a range-1 carry
 *   works one flank ("split"); otherwise one wall;
 * - carry spot: a step in for a caster whose spell lands where the most enemies stand, else the corner;
 * - back line: left to the score.
 * A shape the board cannot form (a lone front with no front-line unit, a split with fewer than three) falls back to a wall.
 */
export function formationOf(
  units: readonly LayoutUnit[],
  r: Pick<Reading, "carry" | "carryKind" | "parts" | "line" | "secondary">,
  intent: Partial<FormationIntent> | null,
): { formation: Formation; anchor: number | null } {
  const { carry, carryKind, line } = r;
  const main = line[0] ?? null;
  const othersBare = line.slice(1).every((i) => defensiveItems(units[i]) === 0);
  const soleItemTank = main !== null && defensiveItems(units[main]) >= 2 && othersBare;
  let front: FrontShape;
  let why: FormationWhy;
  if (intent?.front) [front, why] = [intent.front, "board"];
  else if (carryKind === "tank") [front, why] = ["lone", "tank-carry"];
  else if (soleItemTank && rewardsHits(units[main!].ability)) [front, why] = ["lone", "rewards-hits"];
  else if (carryKind === "melee" && carry !== null && rangeOf(units[carry]) <= 1) [front, why] = ["split", "melee-flank"];
  else [front, why] = ["wall", "default"];
  let anchor: number | null = null;
  if (front === "lone") {
    anchor = carryKind === "tank" ? carry : main;
    if (anchor === null) [front, why] = ["wall", "default"];
  }
  // A split needs a tank for the carry's flank and at least two for the far side.
  if (front === "split" && line.length < 3) [front, why] = ["wall", "default"];
  const carrySpot: CarrySpot = intent?.carrySpot ?? (carryKind === "ranged" && carry !== null && AIMS_AT_CROWD.test(units[carry].ability ?? "") ? "inner" : "corner");
  const backline = intent?.backline ?? null;
  return { formation: { front, carrySpot, backline, why, anchorId: anchor === null ? null : units[anchor].unitId }, anchor };
}

/** Every candidate's choices, in a fixed order: earlier wins a tie. */
function choices(r: Reading): Choice[] {
  const out: Choice[] = [];
  const wall = r.formation.front === "wall";
  // Only a wall may take fighters into the front row, or choose where it starts; the other shapes are fixed by the intent.
  const fighterOptions = wall && r.frontFighters.length > 0 ? [false, true] : [false];
  const anchors = wall ? (["lean", "middle"] as const) : (["lean"] as const);
  const spots = r.carrySpots.length > 0 ? r.carrySpots.map((_, i) => i) : [0];
  // Nobody beside the carry comes after the units worth having there and before the last resorts.
  const allCovers = [...r.coverOptions.slice(0, r.worthyCover).map((_, i) => i), -1, ...r.coverOptions.slice(r.worthyCover).map((_, i) => i + r.worthyCover)];
  const backline = r.formation.backline;
  const covers = backline === "spread" ? [-1] : backline === "corner-pair" && r.coverOptions.length > 0 ? allCovers.filter((c) => c >= 0) : allCovers;
  const fars = r.carryKind === "ranged" ? (backline === "spread" ? [true] : [true, false]) : [false];
  for (const fightersFront of fighterOptions)
    for (const anchor of anchors)
      for (const spot of spots) for (const cover of covers) for (const far of fars) out.push({ fightersFront, anchor, spot, cover, far });
  return out;
}

/** Front-row spots in the order the wall fills them, as distances from the carry side's edge. */
const FRONT_ORDER = {
  // The main tank one hex in from the carry side's edge (in front of the carry, also covering the middle), then toward the middle, then the edge, then the far half.
  lean: [1, 2, 3, 0, 4, 5, 6],
  // The main tank in the middle, then spreading toward the carry side first.
  middle: [3, 2, 4, 1, 5, 0, 6],
  // A split front: the main tank one hex in from the carry side's edge, in front of the carry's flank; the rest from the far edge inward.
  split: [1, 6, 5, 4, 3, 2, 0],
};
/** A lone front's anchor stands in the middle of the front row (as a distance from the carry side's edge). */
const LONE_SPOT = 3;

type Built = { placements: Placement[]; order: number[]; mainTank: number | null };

function build(r: Reading, c: Choice): Built | null {
  const { units, side, carry } = r;
  const taken = new Map<string, number>();
  const out: (Placement | null)[] = units.map(() => null);
  const order: number[] = [];
  const at = (i: number | null): Hex | null => (i === null || !out[i] ? null : { row: out[i]!.row, col: out[i]!.col });
  const lone = r.formation.front === "lone" && r.anchor !== null;
  const anchorHex: Hex | null = lone ? { row: LAYOUT_ROWS.front, col: colFrom(LONE_SPOT, side) } : null;
  // A lone front: nobody else stands in the front row or on a hex touching the anchor (that is what standing alone means).
  const free = (h: Hex) => onBoard(h) && !taken.has(key(h)) && !(anchorHex && (h.row === LAYOUT_ROWS.front || hexesTouch(h, anchorHex)));
  const put = (i: number, h: Hex, reason: ReasonCode, extra: Partial<Placement> = {}) => {
    taken.set(key(h), i);
    out[i] = { index: i, unitId: units[i].unitId, hexes: [h], row: h.row, col: h.col, reason, neighbor: null, step: STEP_OF[reason], ...extra };
    order.push(i);
  };
  /**
   * The best free hex by `score` (lowest first), trying `rows` one at a time in the order given (with `merge`, all of
   * them at once, so the score alone decides between them); ties nearer the carry side. Falls back to the other rows,
   * back first, never the front row for the carry.
   */
  const best = (i: number, rows: number[], score: (h: Hex) => number[], merge = false): Hex | null => {
    const rest = [3, 2, 1, 0].filter((row) => !rows.includes(row) && !(i === carry && row === LAYOUT_ROWS.front));
    for (const group of [...(merge ? [rows] : rows.map((row) => [row])), ...rest.map((row) => [row])]) {
      const spots = group
        .flatMap((row) => Array.from({ length: BOARD_COLS }, (_, col) => ({ row, col })))
        .filter(free)
        .sort((a, b) => compare(score(a), score(b)) || group.indexOf(a.row) - group.indexOf(b.row) || fromSide(a.col, side) - fromSide(b.col, side));
      if (spots.length > 0) return spots[0];
    }
    return null;
  };
  const place = (i: number, rows: number[], score: (h: Hex) => number[], reason: ReasonCode, extra: Partial<Placement> = {}, merge = false) => {
    const h = best(i, rows, score, merge);
    if (h) put(i, h, reason, extra);
    return h;
  };
  const placedFront = () => out.filter((p): p is Placement => p !== null && p.row === LAYOUT_ROWS.front);
  const touchesFront = (h: Hex) => (placedFront().some((p) => hexesTouch(h, p)) ? 0 : 1);
  // Back-line neighbors: back-line units in the back two rows (a lone front's second line waits in the third row too, but it is not the back line a blast would catch).
  const backNeighbors = (h: Hex) => neighborsOf(h).filter((n) => n.row >= LAYOUT_ROWS.third && taken.has(key(n)) && r.parts[taken.get(key(n))!] === "back").length;
  const reasonOf = (i: number): ReasonCode => (units[i].job === "assassin" ? "ASSASSIN_BY_ABILITY" : "DIVER_BY_ABILITY");

  // 1. The front line.
  let mainTank: number | null;
  if (lone && anchorHex) {
    // A lone front: the anchor alone in the middle of the front row. The rest of the front line is placed after the carry.
    const a = r.anchor!;
    put(a, anchorHex, a === carry ? "FRONT_CARRY" : "FRONT_ANCHOR");
    mainTank = a === carry ? (r.line[0] ?? null) : a;
  } else {
    // A wall (tanks and units built to take hits, sturdiest first; with `fightersFront`, melee fighters join it), or a split front.
    const members = [...r.line, ...(c.fightersFront ? r.frontFighters : [])];
    const order = r.formation.front === "split" ? FRONT_ORDER.split : FRONT_ORDER[c.anchor];
    const slots = order.map((d) => ({ row: LAYOUT_ROWS.front, col: colFrom(d, side) }));
    // In a wall, the main tank and every unit holding defensive items take the wall's spots toward the carry side first
    // (the carry's attackers meet them). Units holding no defensive items then extend the wall toward the far side, so the
    // far side is held too, and the carry side's edge comes last; the wall stays unbroken.
    const holdsItems = (i: number) => i === r.line[0] || defensiveItems(units[i]) > 0;
    const isWall = r.formation.front === "wall";
    const wall = isWall ? [...members.filter(holdsItems), ...members.filter((i) => !holdsItems(i))] : members;
    const frontDs = () => placedFront().map((p) => fromSide(p.col, side));
    const extend = (): Hex | undefined => {
      const ds = frontDs();
      if (ds.length === 0) return slots.find(free);
      const far = Math.max(...ds) + 1;
      const near = Math.min(...ds) - 1;
      return [far, near].filter((d) => d >= 0 && d < BOARD_COLS).map((d) => ({ row: LAYOUT_ROWS.front, col: colFrom(d, side) })).find(free) ?? slots.find(free);
    };
    for (const i of wall) {
      const h = isWall && !holdsItems(i) ? extend() : slots.find(free);
      const reason: ReasonCode = r.parts[i] === "fighter" ? "FRONT_FIGHTER" : units[i].job === "tank" ? "FRONT_TANK" : "FRONT_SOAK";
      if (h) put(i, h, reason);
      else place(i, [LAYOUT_ROWS.second], (x) => [touchesFront(x), fromMiddle(x.col)], reason);
    }
    mainTank = r.line[0] ?? (c.fightersFront ? (r.frontFighters[0] ?? null) : null);
  }
  const tankAt = at(mainTank);
  const tankId = mainTank === null ? null : units[mainTank].unitId;

  // 2. The carry, on the spot this candidate gives it (a tank carry already stands in front as the anchor).
  if (carry !== null && !out[carry]) {
    const [row, d] = r.carrySpots[c.spot];
    const h = { row, col: colFrom(d, side) };
    if (!free(h)) return null;
    if (r.carryKind === "ranged") put(carry, h, "CARRY_BACK_SIDE");
    else if (r.carryKind === "melee") put(carry, h, "SECOND_MELEE_CARRY", { neighbor: tankAt && hexesTouch(h, tankAt) ? tankId : null });
    else put(carry, h, reasonOf(carry), { dive: r.carryKind as Dive, step: "carry", neighbor: tankAt && hexesTouch(h, tankAt) ? tankId : null });
  }
  const carryAt = at(carry);
  const carryId = carry === null ? null : units[carry].unitId;

  // 2b. A lone front's second line: the rest of the front line in the third row, behind the anchor (nearest the middle,
  // then the carry side; never beside a ranged carry, which would make it a guard); the second row only when the third is full, never touching the anchor. Units attack the nearest
  // enemy, and a second-row hex on the flank is nearer some enemies than the anchor is: from there a tank would draw the
  // opening hits the anchor is meant to take. Two rows back, the anchor stays the nearest target.
  if (lone) {
    for (const i of r.line.filter((i) => !out[i] && i !== carry)) {
      place(i, [LAYOUT_ROWS.third, LAYOUT_ROWS.second], (h) => [carryAt && r.carryKind === "ranged" && hexesTouch(h, carryAt) ? 1 : 0, fromMiddle(h.col)], "SECOND_LINE");
    }
  }
  // On a lone front the other close-range units wait in the third row too (the second row only when it is full), for the same
  // reason; only the melee carry keeps its second-row spot.
  const fightRows = lone ? [LAYOUT_ROWS.third, LAYOUT_ROWS.second] : [LAYOUT_ROWS.second, LAYOUT_ROWS.front];

  // 3. The ranged carry's neighbor, if this candidate gives it one.
  if (carryAt && c.cover >= 0) {
    const i = r.coverOptions[c.cover];
    const spots = neighborsOf(carryAt).filter((n) => n.row >= LAYOUT_ROWS.third && free(n));
    if (spots.length === 0) return null;
    spots.sort((a, b) => Math.abs(a.row - carryAt.row) - Math.abs(b.row - carryAt.row) || fromSide(a.col, side) - fromSide(b.col, side));
    const reason: ReasonCode = r.secondary[i] ? "SECOND_CARRY" : r.reach[i] === "near" ? "SUPPORT_NEAR_CARRY" : "POSITION_EFFECT";
    put(i, spots[0], reason, { neighbor: carryId });
  }

  const left = (pred: (i: number) => boolean) => units.map((_, i) => i).filter((i) => !out[i] && i !== carry && pred(i));
  const ownRows = (i: number): number[] =>
    r.parts[i] === "back" ? [LAYOUT_ROWS.back, LAYOUT_ROWS.third] : r.parts[i] === "line" ? [LAYOUT_ROWS.front, LAYOUT_ROWS.second] : [LAYOUT_ROWS.second, LAYOUT_ROWS.front];

  // 4. Secondary carries: melee ones touching the front line on the carry side; ranged ones in the back, near the carry without clumping.
  for (const i of left((i) => r.secondary[i] && r.wish[i] !== "alone")) {
    if (r.parts[i] === "back")
      // A spread back line (the board's intent) keeps a gap beside every back-line unit; otherwise near the carry without clumping.
      place(i, [LAYOUT_ROWS.back, LAYOUT_ROWS.third], (h) => [r.formation.backline === "spread" ? backNeighbors(h) : 0, Math.max(0, backNeighbors(h) - 1), carryAt && r.carryKind === "ranged" ? hexDistance(h, carryAt) : fromSide(h.col, side)], "SECOND_CARRY");
    else if (r.parts[i] === "leap" || r.parts[i] === "rush") continue;
    else place(i, fightRows, (h) => [touchesFront(h), fromSide(h.col, side)], "SECOND_CARRY");
  }

  // 5. Supports whose help reaches allies near them: within reach of the carry (else the main tank), in their own rows.
  for (const i of left((i) => r.reach[i] === "near" && r.parts[i] !== "line" && r.wish[i] === null)) {
    const target = carryAt ?? tankAt;
    const reachOf = supportHexes(units[i].ability);
    place(i, ownRows(i), (h) => (target ? [hexDistance(h, target) <= reachOf ? 0 : 1, hexDistance(h, target), backNeighbors(h)] : [fromSide(h.col, side)]), "SUPPORT_NEAR_CARRY", { neighbor: target === carryAt ? carryId : tankId });
  }

  // 6. Fighters behind the front line: touching it, nearest the middle, then the carry side.
  for (const i of left((i) => r.parts[i] === "fighter" && r.wish[i] === null)) place(i, fightRows, (h) => [touchesFront(h), fromMiddle(h.col)], "SECOND_FIGHTER");

  // 7. Divers by ability: a leaper on the carry side's edge (its jump starts from the flank); a rusher touching the front line near the middle.
  for (const i of left((i) => (r.parts[i] === "leap" || r.parts[i] === "rush") && r.wish[i] === null)) {
    const dive = r.parts[i] as Dive;
    const score = dive === "leap" ? (h: Hex) => [fromSide(h.col, side), touchesFront(h)] : (h: Hex) => [touchesFront(h), fromMiddle(h.col)];
    place(i, lone && dive === "rush" ? [LAYOUT_ROWS.third, LAYOUT_ROWS.second] : [LAYOUT_ROWS.second, LAYOUT_ROWS.third], score, r.secondary[i] ? "SECOND_CARRY" : reasonOf(i), { dive }, dive === "leap");
  }

  // 8. Units whose trait or item rewards adjacent allies: in their own rows, where the most allies really gain from it.
  // Back-line units with such a bonus wait until the rest of the back line stands (step 11b).
  const placeTogether = (i: number) => {
    const rows = r.parts[i] === "leap" || r.parts[i] === "rush" ? [LAYOUT_ROWS.second, LAYOUT_ROWS.third] : r.parts[i] === "fighter" ? fightRows : ownRows(i);
    const company = (h: Hex) => (neighborsOf(h).some((n) => taken.has(key(n))) ? 0 : 1);
    const reason: ReasonCode = r.parts[i] === "line" ? (units[i].job === "tank" ? "FRONT_TANK" : "FRONT_SOAK") : r.secondary[i] ? "SECOND_CARRY" : "POSITION_EFFECT";
    const score = (h: Hex) => [-gainAt(units, i, h, taken), company(h), r.parts[i] === "back" ? backNeighbors(h) : 0, fromMiddle(h.col)];
    // A back-line unit stays in the back row, beside an ally there: the bonus never pulls it a row forward, closer to the
    // enemy than its range needs. Only when no back-row hex touches an ally may it take the third row.
    const backSpots = r.parts[i] === "back" ? Array.from({ length: BOARD_COLS }, (_, col) => ({ row: LAYOUT_ROWS.back, col })).filter((h) => free(h) && company(h) === 0) : [];
    if (backSpots.length > 0) put(i, backSpots.sort((a, b) => compare(score(a), score(b)) || fromSide(a.col, side) - fromSide(b.col, side))[0], reason);
    else place(i, rows, score, reason, {}, true);
  };
  for (const i of left((i) => r.wish[i] === "together" && r.parts[i] !== "back")) placeTogether(i);

  // 9. Units that want no neighbors: the free hex in their rows with the fewest.
  for (const i of left((i) => r.wish[i] === "alone")) place(i, ownRows(i), (h) => [neighborsOf(h).filter((n) => taken.has(key(n))).length, fromMiddle(h.col)], "POSITION_EFFECT");

  // 10. The far back corner: only a support whose help reaches allies anywhere (ties: the fewest damage items, then the
  // last listed). Its help does not need it near anyone, and the corner keeps it casting longest. A damage dealer is never
  // sent there just to fill it: it stays with the rest of the back line, nearer the carry's side.
  const anywhere = left((i) => r.parts[i] === "back" && r.wish[i] !== "together" && r.reach[i] === "anywhere");
  if (c.far && carryAt && carryAt.row === LAYOUT_ROWS.back && anywhere.length > 0) {
    const pick = anywhere.reduce((b, i) => (damageItems(units[i]) <= damageItems(units[b]) ? i : b));
    place(pick, [LAYOUT_ROWS.back], (h) => [-fromSide(h.col, side)], "BACK_FAR_CORNER");
  }

  // 11. The rest of the back line: spread out, so no hex has a clump around it (a spread back line weighs the third row
  // equally with the back row, so a gap there beats a crowded back row).
  for (const i of left((i) => r.parts[i] === "back" && r.wish[i] !== "together")) {
    const spread = r.formation.backline === "spread";
    place(i, [LAYOUT_ROWS.back, LAYOUT_ROWS.third], (h) => [spread && carryAt && hexesTouch(h, carryAt) ? 1 : 0, backNeighbors(h), fromSide(h.col, side)], "BACK_RANGED", {}, spread);
  }

  // 11b. Back-line units whose trait or item rewards adjacent allies, now that the rest of the back line stands (step 8).
  for (const i of left((i) => r.wish[i] === "together")) placeTogether(i);

  // 12. Anything left (a front-line unit that wants no neighbors placed above is not left): its own rows, nearest the middle.
  for (const i of left(() => true)) place(i, ownRows(i), (h) => [fromMiddle(h.col)], "FILL");

  if (out.some((p) => p === null)) return null;
  return { placements: out as Placement[], order, mainTank };
}

/** How many allies standing next to `h` would really gain from unit `i`'s adjacency bonus (an ally carrying the same text gains nothing more). */
function gainAt(units: readonly LayoutUnit[], i: number, h: Hex, taken: Map<string, number>): number {
  const own = togetherTexts(units[i]);
  return neighborsOf(h).filter((n) => {
    const j = taken.get(key(n));
    if (j === undefined || j === i) return false;
    const theirs = new Set(togetherTexts(units[j]));
    return own.some((t) => !theirs.has(t));
  }).length;
}

/** A back-line unit (a ranged unit that works from the back rows, `partOf`) in the back two rows: the back line a blast or a jumper can catch. */
const isBackLine = (units: readonly LayoutUnit[], h: Hex & { index?: number }) => h.row >= LAYOUT_ROWS.third && h.index !== undefined && units[h.index] !== undefined && partOf(units[h.index]) === "back";
/** How many back-line units touch a hex. */
const backLineNeighbors = (units: readonly LayoutUnit[], h: Hex, taken: Map<string, number>) =>
  neighborsOf(h).filter((n) => { const j = taken.get(key(n)); return j !== undefined && isBackLine(units, { ...n, index: j }); }).length;

/** The first row that counts as far from the fight for front-line and close-range units: the back row on a lone front (they wait in the third row on purpose), else the third row. */
const farRow = (layout: { formation?: Formation }) => (layout.formation?.front === "lone" ? LAYOUT_ROWS.back : LAYOUT_ROWS.third);

/** A layout's score, factor by factor (higher is better). Each factor and its weight is explained in docs/rules/positioning.md. */
export type ScoreParts = Record<keyof typeof WEIGHTS | "total", number>;

export function scoreLayout(units: readonly LayoutUnit[], layout: Pick<Layout, "placements" | "carryId" | "tankId" | "side"> & { formation?: Formation }): ScoreParts {
  const parts = Object.fromEntries([...Object.keys(WEIGHTS), "total"].map((k) => [k, 0])) as ScoreParts;
  const add = (k: keyof typeof WEIGHTS, times = 1) => (parts[k] += WEIGHTS[k] * times);
  const P = layout.placements;
  const roles = units.map(partOf);
  const carry = P.find((p) => p.unitId === layout.carryId) ?? null;
  const tank = P.find((p) => p.unitId === layout.tankId) ?? null;
  // On a lone front the second line and the close-range units wait in the third row on purpose (behind the anchor), so only the back row counts as far.
  const far = farRow(layout);

  // Front line.
  const front = P.filter((p) => p.row === LAYOUT_ROWS.front && p !== carry);
  add("frontUnit", Math.min(front.length, FRONT_ENOUGH));
  const lineUnits = P.filter((p) => roles[p.index] === "line" && p !== carry);
  const lineTotal = lineUnits.reduce((n, p) => n + sturdiness(units[p.index]), 0);
  if (lineTotal > 0) add("frontSturdiness", front.filter((p) => roles[p.index] === "line").reduce((n, p) => n + sturdiness(units[p.index]), 0) / lineTotal);
  add("lineInBack", lineUnits.filter((p) => p.row >= far).length);
  if (tank && tank.row === LAYOUT_ROWS.front && fromSide(tank.col, layout.side) <= 2) add("tankCoversCarrySide");
  if (front.length > 1) {
    const cols = front.map((p) => p.col);
    add("frontGap", Math.max(...cols) - Math.min(...cols) + 1 - front.length);
  }

  // The carry.
  if (carry) {
    if (roles[carry.index] === "back") {
      add("carryRow", carry.row);
      add("carryOpenSide", neighborsOf(carry).length);
    } else if (roles[carry.index] !== "leap" && roles[carry.index] !== "rush") {
      if (tank && hexesTouch(carry, tank)) add("meleeCarryByTank");
      else if (front.some((p) => hexesTouch(carry, p))) add("meleeCarryByFront");
    }
  }

  // Melee units close to the fight, and damage dealers able to attack from where they start.
  for (const p of P) {
    const u = units[p.index];
    const role = roles[p.index];
    if (role === "fighter" || (role === "line" && p !== carry) || (p === carry && role !== "back" && role !== "leap")) {
      if (p.row >= far) add("meleeWalk", p.row - far + 1);
    }
    if (dealsDamage(u) && u.ranged && role !== "leap" && rangeOf(u) < toEnemyFront(p)) add("outOfRange", toEnemyFront(p) - rangeOf(u));
    if (!u.ranged && p.row === LAYOUT_ROWS.front && u.items.some((it) => NEAR_ENEMY.test(it.text ?? ""))) add("nearEnemyItem");
  }

  // Supports and position effects.
  const taken = new Map(P.map((p) => [key(p), p.index]));
  for (const p of P) {
    const u = units[p.index];
    if (supportReach(u.ability) === "near" && roles[p.index] !== "line") {
      const target = carry ?? tank;
      if (target && target !== p) add(hexDistance(p, target) <= supportHexes(u.ability) ? "supportInReach" : "supportOutOfReach");
    }
    const wish = positionWish(u);
    if (wish === "together") add("adjacencyGain", Math.min(3, gainAt(units, p.index, p, taken)));
    if (wish === "alone" && neighborsOf(p).some((n) => taken.has(key(n)))) add("aloneBroken");
  }

  // A spread back line.
  for (const p of P.filter((p) => isBackLine(units, p))) add("backClump", Math.max(0, backLineNeighbors(units, p, taken) - 1));

  // Secondary carries and divers.
  for (const p of P) {
    const u = units[p.index];
    if (p !== carry && isSecondary(u) && roles[p.index] === "back") {
      if (p.row === LAYOUT_ROWS.back) add("secondaryBack");
      if (carry && hexDistance(p, carry) <= 2) add("secondaryNearCarry");
    }
    if (roles[p.index] === "leap" && fromSide(p.col, layout.side) === 0) add("diverSpot");
    if (roles[p.index] === "rush" && front.some((q) => hexesTouch(p, q))) add("diverSpot");
  }

  parts.total = Object.keys(WEIGHTS).reduce((n, k) => n + parts[k as keyof typeof WEIGHTS], 0);
  return parts;
}

/** Place a board's units: build every candidate formation, score each, keep the best. Same units in the same order give the same layout. */
export function generateLayout(units: readonly LayoutUnit[], options: LayoutOptions = {}): Layout {
  const r = read(units, options);
  let best: { layout: Layout; score: number } | null = null;
  let fallback: Layout | null = null;
  for (const c of choices(r)) {
    const built = build(r, c);
    if (!built) continue;
    const layout = toLayout(r, built);
    fallback ??= layout;
    if (checkLayout(units, layout).length > 0) continue;
    const score = scoreLayout(units, layout).total;
    // Strictly better only: a tie keeps the earlier candidate (the fixed order in `choices`), so the result never depends on anything else.
    if (!best || score > best.score + 1e-9) best = { layout, score };
  }
  const chosen = best?.layout ?? fallback ?? toLayout(r, { placements: [], order: [], mainTank: null });
  if (!options.ownerMoves?.length) return chosen;
  // The owner's own placement wins when it keeps every hard rule; otherwise the engine's layout stands (the tests fail on it).
  const moved = applyOwnerMoves(units, chosen, options.ownerMoves);
  return moved.problems.length === 0 ? moved.layout : chosen;
}

/**
 * The owner's hand placements applied to a layout, in order: each unit keeps its reason and build step (so the
 * guided build highlights the same units) and only changes hex; a tie to a neighbor it no longer touches is dropped.
 * The step lines (lib/boards/positioning-text) read every spot word from the final hexes, so they follow the move. Problems: a unit not on the board, a step off the
 * board or onto a taken hex, or any hard rule (`checkLayout`) the result breaks.
 */
export function applyOwnerMoves(units: readonly LayoutUnit[], layout: Layout, moves: readonly OwnerMove[]): { layout: Layout; problems: string[] } {
  const placements = layout.placements.map((p) => ({ ...p, hexes: [...p.hexes] }));
  const problems: string[] = [];
  for (const m of moves) {
    const p = placements.find((q) => q.unitId === m.unit);
    const from = m.of === undefined ? p : placements.find((q) => q.unitId === m.of);
    if (!p || !from) {
      problems.push(`${m.unit}${m.of ? ` or ${m.of}` : ""} is not on the board`);
      continue;
    }
    const to = stepOnScreen(from.hexes[0], m.to);
    const taken = placements.find((q) => q !== p && q.hexes.some((h) => h.row === to.row && h.col === to.col));
    if (!onBoard(to)) problems.push(`${m.unit} would step off the board`);
    else if (taken) problems.push(`${m.unit} would step onto ${taken.unitId}'s hex`);
    else Object.assign(p, { hexes: [to], row: to.row, col: to.col });
  }
  // A unit stands next to another on purpose only while they still touch: a move that parts them drops the tie, so no word says "beside" a unit that is not.
  for (const p of placements) {
    const n = p.neighbor === null ? undefined : placements.find((q) => q.unitId === p.neighbor);
    if (n && !hexesTouch(p.hexes[0], n.hexes[0])) p.neighbor = null;
  }
  const moved = { ...layout, placements };
  return { layout: moved, problems: [...problems, ...checkLayout(units, moved)] };
}

function toLayout(r: Reading, built: Built): Layout {
  const { placements, order, mainTank } = built;
  const byIndex = new Map(placements.map((p) => [p.index, p]));
  const placed = order.map((i) => byIndex.get(i)!).filter(Boolean);
  return {
    placements,
    carryId: r.carry === null ? null : r.units[r.carry].unitId,
    tankId: mainTank === null ? null : r.units[mainTank].unitId,
    side: r.side,
    steps: BUILD_STEPS.map((id) => ({ id, unitIds: placed.filter((p) => p.step === id).map((p) => p.unitId) })),
    formation: r.formation,
  };
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// The validator (hard rules) and the review (strategic flags)

/**
 * Problems with a layout, judged only by our rules (never by any saved
 * coordinates): every unit placed once on the board, on one hex (a two-space
 * unit too); no hex used twice; the team spaces (a two-space unit counts 2) fit `level`; the
 * carry never in the front row and never on the far half (a melee carry in the second row);
 * a tank in front when the board has one besides the carry; a ranged carry with no melee
 * unit behind it (in a row nearer the back edge, within one column of it); every unit whose
 * trait or item rewards adjacent allies touching at least one ally. Empty when the layout is sound.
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
    // A carry that is a tank leads from the front (a lone front's anchor); any other carry stays out of the front row.
    if (carry.row === LAYOUT_ROWS.front && carry.reason !== "FRONT_CARRY") say(`the carry ${carry.unitId} is in the front row`);
    if (carry.reason === "FRONT_CARRY" && units[carry.index]?.job !== "tank") say(`the carry ${carry.unitId} leads from the front but is not a tank`);
    const s = sideOf(carry.col);
    if (s !== null && s !== layout.side) say(`the carry ${carry.unitId} is on the far half, not the carry side (${layout.side})`);
    // A melee carry stands in the second row, behind its front line; on a lone front it waits in the third row with the rest;
    // a board's intent may hold it back to the third row or the back corner (`meleeCarryRow`).
    const meleeRow = meleeCarryRow(layout.formation);
    if (carry.reason === "SECOND_MELEE_CARRY" && carry.row !== meleeRow) say(`the melee carry ${carry.unitId} is not in the ${["front", "second", "third", "back"][meleeRow]} row`);
  }
  // A tank that is the carry itself stands as the carry does; any other tank holds the front.
  const tanks = layout.placements.filter((p) => units[p.index]?.job === "tank" && p.unitId !== layout.carryId);
  // A tank carry leading a lone front holds it for them.
  if (tanks.length > 0 && !tanks.some((p) => p.row === LAYOUT_ROWS.front) && !(carry?.reason === "FRONT_CARRY" && carry.row === LAYOUT_ROWS.front)) say("the board has a tank but none stands in front");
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
  // A lone front: the anchor is the only unit in the front row, and nobody touches it.
  if (layout.formation?.front === "lone") {
    const anchor = layout.placements.find((p) => p.unitId === layout.formation.anchorId);
    if (!anchor || anchor.row !== LAYOUT_ROWS.front) say("a lone front has no anchor in the front row");
    else {
      for (const p of layout.placements) {
        if (p === anchor) continue;
        if (p.row === LAYOUT_ROWS.front) say(`${p.unitId} shares the front row with the lone anchor ${anchor.unitId}`);
        if (hexesTouch(p, anchor)) say(`${p.unitId} touches the lone anchor ${anchor.unitId}`);
      }
    }
  }
  // Without a carry, the front line still leans to the layout's side: never on the far half.
  const main = layout.placements.find((p) => p.unitId === layout.tankId);
  if (!carry && main) {
    const s = sideOf(main.col);
    if (s !== null && s !== layout.side) say(`the main tank ${main.unitId} is on the far half (${layout.side})`);
  }
  return problems;
}

/** A strategic question about a layout a strong player might raise. Flags never reject a layout: some are right for a board, and the review says why. */
export type ReviewFlag = { code: "THIN_FRONT" | "TANK_BY_CARRY" | "MELEE_FAR" | "BACK_CLUMP" | "LINE_IN_BACK" | "OUT_OF_RANGE" | "ADJACENCY_UNUSED" | "SUPPORT_OUT_OF_REACH" | "LEAPER_INSIDE"; unitId: string | null; note: string };

/**
 * Review flags for a layout (docs/rules/positioning.md, "Review flags"):
 * a thin front line when the board has more front-capable units, a tank
 * beside a ranged carry in the back, a melee unit far from the fight, a
 * clumped back line, a front-line unit in the back rows, a damage dealer that
 * cannot reach the enemy front from its hex, an adjacency bonus nobody gains,
 * a near support out of reach, a leaper away from the flank.
 */
export function reviewLayout(units: readonly LayoutUnit[], layout: Layout): ReviewFlag[] {
  const flags: ReviewFlag[] = [];
  const P = layout.placements;
  const roles = units.map(partOf);
  const carry = P.find((p) => p.unitId === layout.carryId) ?? null;
  const taken = new Map(P.map((p) => [key(p), p.index]));
  const front = P.filter((p) => p.row === LAYOUT_ROWS.front);
  const capable = P.filter((p) => p !== carry && (roles[p.index] === "line" || (roles[p.index] === "fighter" && !units[p.index].ranged && !isSecondary(units[p.index]))));
  if (layout.formation?.front !== "lone" && front.length <= 2 && capable.length > front.length) flags.push({ code: "THIN_FRONT", unitId: null, note: `${front.length} in the front row while ${capable.length} units could hold it` });
  for (const p of P) {
    const u = units[p.index];
    const role = roles[p.index];
    if (carry && roles[carry.index] === "back" && u.job === "tank" && p !== carry && p.row >= LAYOUT_ROWS.third && hexesTouch(p, carry)) flags.push({ code: "TANK_BY_CARRY", unitId: p.unitId, note: "a tank beside the carry in the back" });
    if (role === "line" && p !== carry && p.row >= farRow(layout)) flags.push({ code: "LINE_IN_BACK", unitId: p.unitId, note: "a front-line unit in the back rows" });
    if ((role === "fighter" && !u.ranged) && p.row >= farRow(layout) && !(p === carry && p.row <= meleeCarryRow(layout.formation))) flags.push({ code: "MELEE_FAR", unitId: p.unitId, note: "a melee unit behind the second row" });
    const short = toEnemyFront(p) - rangeOf(u);
    if (u.ranged && role !== "leap" && ((p === carry && short > 0) || (isSecondary(u) && short > 1))) flags.push({ code: "OUT_OF_RANGE", unitId: p.unitId, note: `range ${rangeOf(u)} from row ${p.row}: it walks before it hits` });
    if (positionWish(u) === "together" && gainAt(units, p.index, p, taken) === 0) flags.push({ code: "ADJACENCY_UNUSED", unitId: p.unitId, note: "no neighbor gains from its adjacency bonus" });
    if (supportReach(u.ability) === "near" && role !== "line" && carry && p !== carry && hexDistance(p, carry) > supportHexes(u.ability)) flags.push({ code: "SUPPORT_OUT_OF_REACH", unitId: p.unitId, note: "its help does not reach the carry" });
    if (role === "leap" && fromSide(p.col, layout.side) > 1) flags.push({ code: "LEAPER_INSIDE", unitId: p.unitId, note: "a leaper away from the flank" });
    if (isBackLine(units, p) && backLineNeighbors(units, p, taken) >= 3) flags.push({ code: "BACK_CLUMP", unitId: p.unitId, note: "three or more back-line neighbors" });
  }
  return flags;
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
  stats?: { health: number | null; armor?: number | null; magicResist?: number | null; range?: number | null };
  traits: { id: string }[];
  /** Build profiles (lib/sets/catalog `UnitView.builds`): the held items pick one, whose range, role and ability line apply. */
  /** The build already chosen for this unit (lib/sets/catalog `unitInBuild`); otherwise the held items choose. */
  build?: BuildKind;
  builds?: { default: BuildKind } & Record<BuildKind, { text: string; ranged: boolean; range: number | null; role?: { job: RoleJob; estimated?: boolean } }>;
};

const KIND_OF_WORD = new Map(Object.values(STAT_WORDS).map((s) => [s.word, s.kind]));

/** What an item's stats are for, from its stat words: damage, defense, both ("mixed"), or neither (null). */
export function itemKind(statWords: readonly string[] | undefined): LayoutItem["kind"] {
  const kinds = new Set((statWords ?? []).map((w) => KIND_OF_WORD.get(w)).filter((k) => k));
  if (kinds.size === 2) return "mixed";
  return kinds.has("offensive") ? "offensive" : kinds.has("defensive") ? "defensive" : null;
}

/** Item text that adds attack range ("Gain +1 Attack Range"): read from the items held, added to a known range. */
const ITEM_RANGE = /\bgain \+?(\d+) attack range\b/i;
function withItemRange(range: number | null, items: readonly { description?: string | null; effect?: string }[]): number | null {
  if (range === null) return null;
  return items.reduce((n, i) => n + Number(ITEM_RANGE.exec([i.description, i.effect].filter(Boolean).join(" "))?.[1] ?? 0), range);
}

/** A unit view and its items as the generator reads them. `slots`: team spaces (lib/boards/derive `unitEffects`). */
export function layoutUnit(
  unit: LayoutSource,
  items: readonly { statWords?: string[]; description?: string | null; effect?: string }[],
  traits: readonly { id: string; summary: string; steps: { text: string }[] }[],
  { slots = 1, stars = 1 }: { slots?: number; stars?: number } = {},
): LayoutUnit {
  const own = new Set(unit.traits.map((t) => t.id));
  // A unit whose ability works differently by build plays the build its items decide: that build's range, job and ability line.
  const kind = unit.builds ? (unit.build ?? buildFromItems(unit.builds, items.map((i) => i.statWords))) : null;
  const build = kind && unit.builds ? unit.builds[kind] : null;
  const role = build?.role ?? unit.role;
  return {
    unitId: unit.id,
    cost: unit.cost,
    ranged: build ? build.ranged : unit.ranged,
    range: withItemRange(build ? build.range : (unit.stats?.range ?? null), items),
    job: role && !role.estimated ? role.job : null,
    ability: kind && unit.builds && unit.ability ? abilityForBuild(unit.ability.text, unit.builds, kind) : (unit.ability?.text ?? null),
    health: unit.stats?.health ?? null,
    armor: unit.stats?.armor ?? null,
    magicResist: unit.stats?.magicResist ?? null,
    stars,
    slots,
    items: items.map((i) => ({ kind: itemKind(i.statWords), text: [i.description, i.effect].filter(Boolean).join(" ") || null })),
    traitTexts: traits.filter((t) => own.has(t.id)).flatMap((t) => [t.summary, ...t.steps.map((s) => s.text)]),
  };
}
