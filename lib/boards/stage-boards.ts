import type { Catalog, ItemView, UnitView } from "@/lib/sets/catalog";
import { baseName } from "@/lib/sets/catalog";
import { listWords } from "@/lib/format";
import type { DemoTrait } from "@/lib/sets/trait-rows";
import { unitEffects, type BoardView } from "./derive";
import { boardAt, levelAtEndOf, levelStages, type ExampleBoard, type ExamplePiece } from "./example-steps";
import { exampleTraits } from "./examples";
import { checkLayout, generateLayout, layoutUnit, LAYOUT_ROWS, type Hex, type Layout, type LayoutUnit } from "./positioning";

/**
 * Example boards for the early, mid and late game on the Boards panel (the
 * Positioning section's Early / Mid / Late tabs). A thin layer over the
 * example boards (./examples, ./example-steps), which already follow each
 * board's own stage walk, the one its "How to play it" stage cards print:
 * - Early: the guide's early board (`ExampleBoard.early`): the opener, the
 *   unit holding the carry's early items holding them (at most
 *   `EARLY_FINISHED_MAX` finished items each), at the level the card reaches
 *   by the end of stage 2. No tab when the plan names no opener.
 * - Mid: the walk read at level 7 (`MID_LEVEL`) at the stage it holds that
 *   level with the most units (as `stepAt` reads it), so the first core units
 *   of the final board have joined the opener units that stay; a reroll board
 *   instead at its roll level in the stage it rolls, its units with a 3-star
 *   goal there shown 2-star (going for 3). The early item holder stays while
 *   the carry has not arrived. A fast board's mid that the walk cannot fill
 *   shows the level its units fill; no tab when it is the finished board.
 * - Late: the finished board as the panel draws it (the board's own layout).
 * Units, stars and items never leave the saved board and its guide's early
 * board. Every board is placed by our own engine (./positioning
 * `generateLayout`; Late keeps the board's own layout, owner moves included),
 * and `problems` lists any hard rule (`checkLayout`) or spec check a stage
 * fails, for the tests. Pure: no names are written here, they come from the
 * units.
 */

export type StageId = "early" | "mid" | "late";

/** The level the mid board stands for on boards that level up (the usual level late in stage 3 and early in stage 4, data/levelling.json). */
export const MID_LEVEL = 7;
/** The level the early board shows at least (the usual level from early stage 2, data/levelling.json). */
export const EARLY_LEVEL = 4;
/** Most finished items a unit holds on the early board: a third finished item at stage 2 is ahead of any real game. */
export const EARLY_FINISHED_MAX = 2;
/** About how many words a stage sentence may take. */
export const SENTENCE_WORDS = 20;
/** Most new units a sentence names; with more it counts them (the board marks them "New"). */
const NAMED_MAX = 5;

export type StageUnit = {
  unit: UnitView;
  stars: number;
  items: ItemView[];
  hex: Hex;
  /** Team spaces it takes (a two-space unit stands on one hex and counts 2). */
  slots: number;
  role: "carry" | "tank" | null;
  /** On the board in this stage and not in the one before. */
  isNew: boolean;
};

export type StageChanges = {
  /** Unit ids new in this stage. */
  added: string[];
  /** Unit ids on the board in the stage before and not in this one. */
  removed: string[];
  /** The unit the carry's items move to in this stage (the carry arriving), or null. */
  itemsTo: string | null;
};

export type StageBoard = {
  stage: StageId;
  level: number;
  /** "around stage 2", "early stage 4": where in a game the board stands. */
  roundLabel: string;
  /** The stage of the board's stage walk it stands in (index: 0 "Stages 1-2", 1 "Stage 3", 2 "Stage 4", 3 "Stage 5 and later"). */
  walkStage: number;
  /** The level the walk was read at (the shown `level` is lower when a mid board has fewer units than that). */
  walkLevel: number;
  units: StageUnit[];
  /** Switched-on traits, in the game's order. */
  traitsOn: DemoTrait[];
  changesFromPrevious: StageChanges;
  /** One plain sentence: what changed and why. */
  sentence: string;
  /** Spec or rule checks the stage fails (empty when sound); the tests fail on them. */
  problems: string[];
  /** The layout the units stand on (./positioning), with what it read about each unit (Late: the board's own layout, read on /boards). Server only: the panel gets the hexes. */
  layout: Layout;
  layoutUnits: LayoutUnit[];
};

/** Units new in `after` and units gone since `before`, by unit id (shared with the lessons' BoardStages picture). */
export function stageChanges(before: readonly { unit: { id: string } }[], after: readonly { unit: { id: string } }[]): { added: string[]; removed: string[] } {
  const was = new Set(before.map((p) => p.unit.id));
  const now = new Set(after.map((p) => p.unit.id));
  return { added: [...now].filter((id) => !was.has(id)), removed: [...was].filter((id) => !now.has(id)) };
}

/** Whether a board is played as a reroll (its play style). */
export const isReroll = (view: Pick<BoardView, "style">) => view.style.id.startsWith("reroll");

/** The walk stage (`WALK_STAGES` index) a game stage label reads: index 0 ends with stage 2. */
const gameStage = (index: number) => index + 2;

type Picked = { pieces: ExamplePiece[]; level: number; stage: number; label: string };

/** The mid board: the walk at `MID_LEVEL` (a reroll board at its roll level, in its rolling stage), as ./example-steps reads it. */
function midPick(view: BoardView, board: ExampleBoard, lateLevel: number): Picked {
  const walk = board.walk!;
  if (isReroll(view)) {
    const level = view.tipInput.rollLevel ?? lateLevel;
    // The stage it rolls for the carry, else the first stage it holds the roll level.
    const rolls = walk.targets.filter((t) => t.id === board.carryId && t.stars >= 2).map((t) => t.stage);
    const stage = rolls.length > 0 ? Math.min(...rolls) : Math.max(1, levelStages(walk, level).from);
    // Going for 3-star: a unit the stage rolls 3-stars for shows 2-star (the walk holds a unit with a 2-star and a 3-star goal in one stage at 1).
    const goingFor3 = new Set(walk.targets.filter((t) => t.stage === stage && t.stars >= 3).map((t) => t.id));
    const pieces = boardAt(board, stage, level).map((p) => {
      const saved = board.final.pieces.find((f) => f.unit.id === p.unit.id)?.stars ?? p.stars;
      return goingFor3.has(p.unit.id) && p.stars < 2 ? { ...p, stars: Math.min(2, saved) } : p;
    });
    return { pieces, level, stage, label: `around stage ${gameStage(stage)}` };
  }
  const level = Math.min(MID_LEVEL, lateLevel - 1);
  const { from, to } = levelStages(walk, level);
  // The stage it holds the level with the most units (`stepAt`), never before stage 3.
  let best: { pieces: ExamplePiece[]; stage: number } | null = null;
  for (let stage = Math.max(1, from); stage <= Math.max(1, to); stage++) {
    const pieces = boardAt(board, stage, level);
    if (!best || pieces.length > best.pieces.length) best = { pieces, stage };
  }
  const { pieces, stage } = best!;
  return { pieces, level, stage, label: stage === 1 ? "around stage 3" : `early stage ${gameStage(stage)}` };
}

/** The early item holder stays while the carry has not arrived (it holds the items until then): it takes the last new unit's place when the level is full. */
function keepHolder(pieces: ExamplePiece[], board: ExampleBoard, level: number, slotsOf: (p: ExamplePiece) => number): ExamplePiece[] {
  const holder = board.early.pieces.find((p) => p.unit.id === board.holderId);
  if (!holder || pieces.some((p) => p.unit.id === board.carryId || p.unit.id === holder.unit.id)) return pieces;
  const out = [...pieces];
  const finalIds = new Set(board.final.pieces.map((p) => p.unit.id));
  const spaces = () => out.reduce((n, p) => n + slotsOf(p), 0);
  while (spaces() + slotsOf(holder) > level) {
    // Drop the last unit that is not the tank (the walk's order puts this stage's newest last).
    const i = out.map((p, j) => ({ p, j })).reverse().find(({ p }) => p.unit.id !== board.tankId && finalIds.has(p.unit.id))?.j ?? -1;
    if (i < 0) return pieces;
    out.splice(i, 1);
  }
  return [...out, holder];
}

/** A unit's items with at most `EARLY_FINISHED_MAX` finished ones (the first, as saved); components stay. */
const capFinished = (items: ItemView[]) => {
  let finished = 0;
  return items.filter((i) => i.isComponent || ++finished <= EARLY_FINISHED_MAX);
};

/** The unit holding the carry's items: the carry once on the board, else the early holder when it is. */
const itemHolder = (pieces: readonly { unit: { id: string } }[], board: Pick<ExampleBoard, "carryId" | "holderId">) =>
  pieces.some((p) => p.unit.id === board.carryId) ? board.carryId : board.holderId && pieces.some((p) => p.unit.id === board.holderId) ? board.holderId : null;

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** Where the late board's carry fights, in a few words, from its spot and why the engine put it there. */
function carryWhere(layout: Layout, carryId: string): string {
  const p = layout.placements.find((q) => q.unitId === carryId);
  if (!p) return "";
  if (p.reason === "FRONT_CARRY") return " from the front";
  if (p.reason === "ASSASSIN_BY_ABILITY" || p.reason === "DIVER_BY_ABILITY") return " by jumping into the fight";
  if (p.reason === "SECOND_MELEE_CARRY") return p.row >= LAYOUT_ROWS.third ? " up close, joining once the fight starts" : " up close";
  return p.row >= LAYOUT_ROWS.third ? " from the back" : "";
}

type SentenceInput = {
  stage: StageId;
  units: StageUnit[];
  changes: StageChanges;
  holderId: string | null;
  carryId: string;
  level: number;
  reroll: boolean;
  /** Units the mid board rolls 3-stars for (a reroll board). */
  rolling: string[];
  layout: Layout;
  /** The carry's name, for a board it is not on yet. */
  carryName: string;
};

/** The stage's one plain sentence (at most about `SENTENCE_WORDS` words, no round numbers), from its data. */
export function stageSentence({ stage, units, changes, holderId, carryId, level, reroll, rolling, layout, carryName }: SentenceInput): string {
  const name = (id: string) => baseName(units.find((u) => u.unit.id === id)?.unit.name ?? "");
  const names = (ids: string[]) => listWords(ids.map(name));
  const carryHere = units.some((u) => u.unit.id === carryId);
  const holderHere = holderId !== null && units.some((u) => u.unit.id === holderId && u.items.length > 0);
  if (stage === "early") {
    // A plan that names no opener: say so rather than make one up.
    if (units.length === 0) return "This plan names no opening units, so play the strongest cheap units you find while you save.";
    const play = `Play ${names(units.map((u) => u.unit.id))} while you save.`;
    const ways =
      holderHere && holderId !== carryId
        ? [`${play} ${name(holderId!)} holds the carry's items for now.`]
        : holderHere
          ? [`${play} ${name(holderId!)} is the carry and holds its items.`, `${play} ${name(holderId!)} holds the items.`]
          : [];
    return ways.find((s) => words(s) <= SENTENCE_WORDS) ?? play;
  }
  if (stage === "mid") {
    const added = changes.added;
    // New units by name while the sentence stays short, else counted (the board marks them "New").
    const counted = `${NUMBER_WORDS[added.length] ?? added.length} units from the finished board`;
    const addWays = added.length === 0 ? [""] : added.length <= NAMED_MAX ? [names(added), counted] : [counted];
    const roll = rolling.filter((id) => units.some((u) => u.unit.id === id));
    const rollWays = roll.length > 0 && roll.length <= NAMED_MAX ? [` and roll for 3-star ${names(roll)}.`, " and roll for your 3-stars."] : [" and roll for your 3-stars."];
    const tail = !carryHere && holderHere && holderId !== carryId ? ` ${name(holderId!)} keeps the items until you find ${carryName}.` : "";
    const ways = addWays.flatMap((add) => {
      if (reroll) return rollWays.map((r) => `${add ? `Add ${add}, then stay` : "Stay"} at level ${level}${r}${tail}`);
      const leads = !add ? ["Level up and keep your strongest units"] : add === counted ? [`Add ${add}`] : [`Add ${add} for a stronger board`, `Add ${add}`];
      return leads.map((lead) => (changes.itemsTo ? `${lead}, and move the items to ${name(changes.itemsTo)}.` : `${lead}.${tail}`));
    });
    return ways.find((s) => words(s) <= SENTENCE_WORDS) ?? ways[ways.length - 1];
  }
  // Late: the carry, where it fights, and the units in front of it.
  const carry = units.find((u) => u.role === "carry") ?? units.find((u) => u.unit.id === carryId);
  const front = units.filter((u) => u.hex.row === LAYOUT_ROWS.front && u !== carry);
  const tank = units.find((u) => u.role === "tank" && u !== carry);
  const guards = [...(tank ? [tank] : []), ...front.filter((u) => u !== tank)].slice(0, 2).map((u) => u.unit.id);
  if (!carry) return guards.length > 0 ? `The finished board: ${names(guards)} hold the front while the rest deal damage.` : "The finished board.";
  const guarded = guards.length > 0 ? `, protected by ${names(guards)}` : "";
  return `The finished board: ${name(carry.unit.id)} carries${carryWhere(layout, carry.unit.id)}${guarded}.`;
}

export type StageInputs = {
  view: BoardView;
  example: ExampleBoard;
  catalog: Catalog;
};

/** A board's three stage boards (Early, Mid, Late), or null when it has no stage walk to follow. */
export function stageBoards({ view, example, catalog }: StageInputs): StageBoard[] | null {
  if (!example.walk || example.madeUp) return null;
  const slotsOf = (p: { unit: UnitView }) => unitEffects(p.unit, catalog.traits).slots;
  const spaces = (list: { unit: UnitView }[]) => list.reduce((n, p) => n + slotsOf(p), 0);
  const lateLevel = view.level;
  const reroll = isReroll(view);
  const carryUnit = example.final.pieces.find((p) => p.unit.id === example.carryId)!.unit;

  // Early: the opener at the level the card reaches by the end of stage 2, each unit holding at most its first finished items.
  const earlyPieces = example.early.pieces.map((p) => ({ ...p, items: capFinished(p.items) }));
  const early: Picked = { pieces: earlyPieces, level: Math.max(EARLY_LEVEL, spaces(earlyPieces), levelAtEndOf(example.walk, 0)), stage: 0, label: "around stage 2" };
  const midRaw = midPick(view, example, lateLevel);
  const mid: Picked = { ...midRaw, pieces: keepHolder(midRaw.pieces, example, midRaw.level, slotsOf) };
  // A mid board the walk cannot fill shows the level its units fill (a reroll board keeps its roll level: the plan rolls there).
  const midLevel = reroll ? mid.level : Math.min(mid.level, Math.max(EARLY_LEVEL, spaces(mid.pieces)));
  const lastArrival = Math.max(0, ...example.walk.arrivals.filter((a) => view.pieces.some((p) => p.unit.id === a.id)).map((a) => a.stage));
  const rolling = reroll ? example.walk.targets.filter((t) => t.stage === mid.stage && t.stars >= 3).map((t) => t.id) : [];

  // Early and mid: placed by our engine, the item holder as the carry until the carry arrives (as ./examples places the early board).
  const placed = (pieces: ExamplePiece[]): { units: Omit<StageUnit, "isNew">[]; layout: Layout; layoutUnits: LayoutUnit[] } => {
    const layoutUnits = pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: slotsOf(p), stars: p.stars }));
    const layout = generateLayout(layoutUnits, { carryId: itemHolder(pieces, example), side: view.layout.side });
    const units = pieces.map((p, i) => {
      const at = layout.placements.find((q) => q.index === i)!;
      const role = p.unit.id === layout.carryId ? ("carry" as const) : p.unit.id === layout.tankId ? ("tank" as const) : null;
      return { unit: p.unit, stars: p.stars, items: p.items, hex: at.hexes[0], slots: slotsOf(p), role };
    });
    return { units, layout, layoutUnits };
  };
  const earlyPlaced = placed(early.pieces);
  const midPlaced = placed(mid.pieces);
  // Late: the board as the panel draws it, on its own layout (owner moves and formation intent included).
  const latePlaced = {
    layout: view.layout,
    layoutUnits: view.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: slotsOf(p), stars: p.stars ?? 1 })),
    units: view.pieces.map((p, i) => {
      const at = view.layout.placements.find((q) => q.index === i)!;
      const role = p.unit.id === view.layout.carryId ? ("carry" as const) : p.unit.id === view.layout.tankId ? ("tank" as const) : null;
      return { unit: p.unit, stars: p.stars ?? 1, items: p.items, hex: at.hexes[0], slots: slotsOf(p), role };
    }),
  };

  const look = (units: { unit: { id: string }; stars: number; items: { id: string }[] }[]) => JSON.stringify(units.map((u) => [u.unit.id, u.stars, u.items.map((i) => i.id)]).sort());
  const steps = [
    { id: "early" as const, picked: early, shownLevel: early.level, ...earlyPlaced },
    { id: "mid" as const, picked: mid, shownLevel: midLevel, ...midPlaced },
    { id: "late" as const, picked: { pieces: example.final.pieces, level: lateLevel, stage: lastArrival, label: `around stage ${Math.min(5, gameStage(lastArrival))}` }, shownLevel: lateLevel, ...latePlaced },
  ].filter((step) =>
    // No tab for a stage with nothing to show: a plan that names no opener, or a mid board that is the finished board.
    step.id === "early" ? step.units.length > 0 : step.id === "mid" ? look(step.units) !== look(latePlaced.units) : true,
  );
  const out: StageBoard[] = [];
  steps.forEach((step, i) => {
    const before = i > 0 ? steps[i - 1].units : [];
    const { added, removed } = stageChanges(before, step.units);
    const holderBefore = itemHolder(before, example);
    const holderNow = itemHolder(step.units, example);
    const changes: StageChanges = { added, removed, itemsTo: i > 0 && holderNow === example.carryId && holderBefore !== example.carryId ? example.carryId : null };
    const units = step.units.map((u) => ({ ...u, isNew: i > 0 && added.includes(u.unit.id) }));
    const problems: string[] = [];
    const used = spaces(units);
    if (used > step.shownLevel) problems.push(`${used} team spaces at level ${step.shownLevel}`);
    problems.push(...checkLayout(step.layoutUnits, step.layout, step.shownLevel));
    // A mid board shown first (the plan names no opener) still says which units the plan adds.
    const told = i === 0 && step.id === "mid" ? { ...changes, added: units.map((u) => u.unit.id) } : changes;
    const sentence = stageSentence({ stage: step.id, units, changes: told, holderId: example.holderId, carryId: example.carryId, level: step.shownLevel, reroll, rolling, layout: step.layout, carryName: baseName(carryUnit.name) });
    if (words(sentence) > SENTENCE_WORDS + 2) problems.push(`the sentence takes ${words(sentence)} words`);
    out.push({
      stage: step.id,
      level: step.shownLevel,
      roundLabel: step.picked.label,
      walkStage: step.picked.stage,
      walkLevel: step.picked.level,
      units,
      traitsOn: exampleTraits(step.units, catalog).filter((t) => t.active),
      changesFromPrevious: changes,
      sentence,
      problems,
      layout: step.layout,
      layoutUnits: step.layoutUnits,
    });
  });
  return out;
}
