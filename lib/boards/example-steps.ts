import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { isTankRole } from "@/lib/sets/roles";
import type { DemoTrait } from "@/lib/sets/trait-rows";

/**
 * Example boards for teaching (lesson pictures, the game screen picture, the
 * practice round), as plain data: no functions, so they can be handed to
 * client components. Every unit and item comes from one saved recommended
 * board (data/sets/<set>/meta-boards.json) or its guide's early board, and
 * every space from our positioning rules (./positioning); the pictures never
 * compose a board of their own. Built on the server
 * by ./examples; this file holds the types and the pure steps a picture may
 * also work out in the browser (the board at any level).
 */

export type ExamplePiece = {
  unit: UnitView;
  row: number;
  col: number;
  stars: number;
  items: ItemView[];
};

export type ExampleStepId = "early" | "mid" | "transition" | "final";

export type ExampleStep = {
  id: ExampleStepId;
  /** The level this step needs (one team space per unit; boards with wider units never qualify). */
  level: number;
  pieces: ExamplePiece[];
  /** The whole trait list for these units (lib/sets/trait-rows), counting emblems the units hold; pictures cut it to what they show. */
  traits: DemoTrait[];
};

/** Stage blocks of the /boards card's stage walk, by index: "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later". */
export const WALK_STAGES = ["1-2", "3", "4", "5+"] as const;

/**
 * The board's own stage plan as the /boards card prints it (lib/boards/derive
 * `BoardView.steps`, read by ./examples `walkPlan`), as plain data. Stages are
 * indexes into `WALK_STAGES`. `level` is the level the sentence that adds a
 * unit states (0 when it states none).
 */
export type WalkPlan = {
  /** Units the walk adds, in the card's order: the early units in Stages 1-2, then each stage's additions. */
  arrivals: { id: string; stage: number; level: number }[];
  /** Units the walk swaps out, and in which stage. */
  leaves: { id: string; stage: number }[];
  /** Star levels the walk rolls (or buys) for, and in which stage. */
  targets: { id: string; stars: number; stage: number }[];
  /** Levels the walk reaches, in which stage, at which round when it says. */
  levels: { level: number; stage: number; round?: string }[];
};

export type ExampleBoard = {
  /** The saved board's id (meta-boards.json), or "made-up" for the fallback. */
  id: string;
  name: string;
  /**
   * Only for a set with no saved boards at all: the old made-up board
   * (lib/sets/demo-screen `madeUpExampleBoard`), labelled "Example board".
   */
  madeUp: boolean;
  carryId: string;
  /** The board's tank as the /boards card names it (lib/boards/derive `boardTank`); null when none. */
  tankId: string | null;
  /** The guide's early item holder, when the guide names one. */
  holderId: string | null;
  /** The guide's early board: its units, each unit the guide gives items early holding them. */
  early: ExampleStep;
  /** The board at `midLevel` at round `midRound`, as its stage walk has it then (`boardAt`). */
  mid: ExampleStep;
  /**
   * The board at the end of the stage where its walk swaps early units out
   * (`transitionStage`), at the level the walk holds then, once that stage's
   * swaps are done (`boardAt` with `settled`).
   */
  transition: ExampleStep;
  /** The walk stage (`WALK_STAGES` index) of `transition`; stage 3 when the walk swaps nothing out. */
  transitionStage: number;
  /** The saved final board, its units on the spaces the /boards card draws. */
  final: ExampleStep;
  midLevel: number;
  /** The round the mid step stands for: the one after the board reaches `midLevel` ("3-3"). */
  midRound: string;
  /** Parts of saved items not yet built at the mid step: the carry's last item and the tank's second. */
  midParts: ItemView[];
  /** The board's stage walk, or null (made-up boards, and boards whose card has no stage plan: those never qualify). */
  walk: WalkPlan | null;
  /** Shop odds per level (level 1 first, costs 1 to 5), or null. */
  odds: number[][] | null;
  /** Why the board is not a general example (empty: it qualifies). Made-up boards list "made up". */
  problems: string[];
};

/** Highest star level shown before the final board for a unit the walk sets no star goal for. */
export const MID_MAX_STARS = 2;

/** Whether the shop can offer a unit of this cost at this level (any cost without saved odds). */
export function offeredAt(odds: number[][] | null, level: number, cost: number): boolean {
  if (!odds || odds.length === 0) return true;
  const row = odds[Math.min(Math.max(level, 1), odds.length) - 1];
  return (row?.[cost - 1] ?? 0) > 0;
}

/** Early pieces in the order they fill a smaller board: the holder, then units the final board keeps, then the rest. */
export function earlyOrder(board: Pick<ExampleBoard, "early" | "final" | "holderId">): ExamplePiece[] {
  const kept = new Set(board.final.pieces.map((p) => p.unit.id));
  const rank = (p: ExamplePiece) => (p.unit.id === board.holderId ? 0 : kept.has(p.unit.id) ? 1 : 2);
  return board.early.pieces.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);
}

/** The carry's saved item still waiting as parts on the mid board: its last item made from two parts. */
export function waitingItem(items: ItemView[]): ItemView | null {
  return [...items].reverse().find((i) => i.recipe !== null && !i.isComponent) ?? null;
}

/** The walk stage a round falls in ("3-3" -> 1, for "Stage 3"). */
export function walkStageOf(round: string): number {
  const stage = Number(round.split("-")[0]);
  return stage <= 2 ? 0 : Math.min(stage - 2, WALK_STAGES.length - 1);
}

/** The first round of stage 3, 4 or 5 ("4-1"): a level reached there ends the level before at the end of the stage before. */
const opensStage = (round?: string) => !!round && /^[3-9]-1$/.test(round);

/**
 * The walk stages the board is at `level` in: from the stage the walk reaches
 * it (levels 1 to 3 from the start) to the stage it reaches the next level.
 * Levels above the walk's last level run to the last stage.
 */
export function levelStages(walk: WalkPlan, level: number): { from: number; to: number } {
  const last = WALK_STAGES.length - 1;
  const reached = walk.levels.filter((l) => l.level >= level).map((l) => l.stage);
  const from = level <= 3 || reached.length === 0 ? (reached.length === 0 && level > 3 ? last : 0) : Math.min(...reached);
  const next = walk.levels.filter((l) => l.level > level).map((l) => (opensStage(l.round) ? l.stage - 1 : l.stage));
  const to = next.length === 0 ? last : Math.min(...next);
  return { from, to: Math.max(from, Math.min(to, last)) };
}

/** The highest level the board holds during a walk stage. */
export function levelAtEndOf(walk: WalkPlan, stage: number, maxLevel = 10): number {
  let best = 1;
  for (let level = 1; level <= maxLevel; level++) {
    const { from, to } = levelStages(walk, level);
    if (from <= stage && stage <= to) best = level;
  }
  return best;
}

type WalkBoard = Pick<ExampleBoard, "early" | "final" | "holderId" | "carryId" | "tankId" | "walk">;

/** Most stars the walk allows a unit in a stage: goals met in earlier stages, below a goal still ahead; null when it sets none. */
function walkStars(walk: WalkPlan, id: string, stage: number): number | null {
  const list = walk.targets.filter((t) => t.id === id);
  if (list.length === 0) return null;
  const met = Math.max(1, ...list.filter((t) => t.stage < stage).map((t) => t.stars));
  const ahead = list.filter((t) => t.stage >= stage).map((t) => t.stars);
  return ahead.length > 0 ? Math.max(met, Math.min(...ahead) - 1) : met;
}

/**
 * The board at a moment of its own stage walk (`walk`: the /boards card's
 * plan), as a subset of the saved boards, never a new composition:
 * - first the units the walk added in an earlier stage and has not swapped out;
 * - then the units it adds in this stage (once the level reaches the level the adding sentence states), in the card's order;
 * - then the units it swaps out in this stage, while there is room;
 * - at most `level` units; early units in `earlyOrder`. Final units stand on the final board's spaces,
 *   early-only units on the early board's spaces (both from ./positioning).
 * Stars: the saved stars, held below a star goal the walk has not met yet (a roll in this stage or
 * later), and at most `MID_MAX_STARS` for units it sets no goal for; in Stages 1-2 early units are
 * as on the guide's early board (1-star, holders holding their items). Items: the carry its saved
 * items but the last (`waitingItem`), the tank its first; before the carry arrives, the guide's
 * early holders keep their items. `settled`: the end of the stage, its swaps done: units it swaps
 * out are gone (except the early item holder while the carry has not arrived) and its star goals
 * are met. Once every final unit is there at the final board's level,
 * the final board as saved. Without a walk, the early board up to its size, then the final board.
 */
export function boardAt(board: WalkBoard, stage: number, level: number, { settled = false }: { settled?: boolean } = {}): ExamplePiece[] {
  const walk = board.walk;
  if (!walk) return level >= board.final.level ? board.final.pieces : holdLoneFront(earlyOrder(board).slice(0, Math.max(0, level)), board.final.pieces);
  const finalById = new Map(board.final.pieces.map((p) => [p.unit.id, p]));
  const earlyById = new Map(board.early.pieces.map((p) => [p.unit.id, p]));
  const earlyRank = new Map(earlyOrder(board).map((p, i) => [p.unit.id, i]));
  type Here = { id: string; state: "kept" | "new" | "leaving"; order: number };
  const here = new Map<string, Here>();
  // Replay the walk up to this moment: arrivals and leaves in stage order (a stage's arrivals before its leaves).
  const events = [
    ...walk.arrivals.map((a, i) => ({ ...a, kind: "in" as const, i })),
    ...walk.leaves.map((l, i) => ({ ...l, level: 0, kind: "out" as const, i: walk.arrivals.length + i })),
  ].sort((a, b) => a.stage - b.stage || Number(a.kind === "out") - Number(b.kind === "out") || a.i - b.i);
  for (const e of events) {
    if (e.stage > stage) break;
    if (e.kind === "in") {
      if (e.stage === stage && e.level > level) continue;
      if (here.has(e.id) && here.get(e.id)!.state !== "leaving") continue;
      const order = (earlyRank.get(e.id) ?? earlyRank.size) * 1000 + e.i;
      here.set(e.id, { id: e.id, state: e.stage < stage ? "kept" : "new", order });
    } else if (here.has(e.id)) {
      if (e.stage < stage) here.delete(e.id);
      else here.get(e.id)!.state = "leaving";
    }
  }
  const rank = { kept: 0, new: 1, leaving: 2 } as const;
  // Settled: the stage's swaps are done. Only the early item holder stays while the carry has not arrived (it holds the items until then).
  const carryArrived = here.has(board.carryId);
  const chosen = [...here.values()]
    .filter((h) => finalById.has(h.id) || earlyById.has(h.id))
    .filter((h) => !settled || h.state !== "leaving" || (h.id === board.holderId && !carryArrived))
    .sort((a, b) => rank[a.state] - rank[b.state] || a.order - b.order)
    .slice(0, Math.max(0, level))
    .map((h) => finalById.get(h.id) ?? earlyById.get(h.id)!);
  if (level >= board.final.level && board.final.pieces.every((p) => chosen.includes(p))) {
    // Before the last stage, star goals the walk has not met yet stay unmet even on the full board
    // (a 3-cost reroll board at 4-2 has its 2-star carry and is still slow rolling for its 3-stars: docs/rules/spending.md rule 3).
    const last = WALK_STAGES.length - 1;
    const capped = stage >= last ? board.final.pieces : board.final.pieces.map((p) => {
      const goal = walkStars(walk, p.unit.id, settled ? stage + 1 : stage);
      return goal !== null && goal < p.stars ? { ...p, stars: goal } : p;
    });
    return capped.every((p, i) => p === board.final.pieces[i]) ? board.final.pieces : capped;
  }
  const carryHere = chosen.some((p) => p.unit.id === board.carryId);
  return holdLoneFront(chosen.map((p) => {
    // Stages 1-2 are the guide's early board: its units 1-star, its holders holding their items.
    const opening = stage === 0 ? earlyById.get(p.unit.id) : undefined;
    if (opening) return opening;
    let items: ItemView[] = [];
    if (p.unit.id === board.carryId) {
      const waiting = waitingItem(p.items);
      items = waiting ? p.items.filter((i) => i !== waiting) : p.items.slice(0, -1);
    } else if (p.unit.id === board.tankId) items = p.items.slice(0, 1);
    else if (!carryHere) items = earlyById.get(p.unit.id)?.items ?? [];
    // Settled: the stage's rolls are done too.
    const goal = walkStars(walk, p.unit.id, settled ? stage + 1 : stage);
    const stars = Math.min(p.stars, goal ?? MID_MAX_STARS);
    return { ...p, stars, items };
  }), board.final.pieces);
}

/**
 * A lone front held on a step before its anchor arrives (lib/boards/positioning, "lone" front): when the
 * final board has one unit alone in the front row and this step has nobody in front, the final board's
 * tank standing nearest that spot steps up onto it, so the front is never empty while the rest wait a row back.
 * Other steps come back as they are.
 */
export function holdLoneFront(pieces: ExamplePiece[], final: readonly ExamplePiece[]): ExamplePiece[] {
  const finalFront = final.filter((p) => p.row === 0);
  if (finalFront.length !== 1 || pieces.some((p) => p.row === 0)) return pieces;
  const spot = finalFront[0];
  // Only a unit of the final board steps up: its own space comes back from the final board in later steps, so nothing collides when the anchor arrives.
  const tanks = pieces.filter((p) => isTankRole(p.unit) && final.some((f) => f.unit.id === p.unit.id));
  if (tanks.length === 0) return pieces;
  const step = tanks.reduce((a, b) => (Math.abs(b.row - spot.row) + Math.abs(b.col - spot.col) < Math.abs(a.row - spot.row) + Math.abs(a.col - spot.col) ? b : a));
  return pieces.map((p) => (p === step ? { ...p, row: spot.row, col: spot.col } : p));
}

/**
 * The board at a level (LevelSlots): the walk's board at the stage it holds
 * that level with the most units (the earliest such stage), so a level up
 * never shows fewer units than the level before.
 */
export function stepAt(board: WalkBoard, level: number): ExamplePiece[] {
  if (!board.walk) return boardAt(board, 0, level);
  const { from, to } = levelStages(board.walk, level);
  let best = boardAt(board, from, level);
  for (let stage = from + 1; stage <= to; stage++) {
    const here = boardAt(board, stage, level);
    if (here.length > best.length) best = here;
  }
  return best;
}

/** The level from which `stepAt` shows the finished board (the final board's level, or later when the walk adds a unit later). */
export function finishedLevel(board: WalkBoard, maxLevel = 10): number {
  for (let level = 1; level <= maxLevel; level++) if (stepAt(board, level) === board.final.pieces) return level;
  return board.final.level;
}

/** Final and early units in the order the walk adds them (early units in `earlyOrder` first): every unit the board uses. */
export function walkOrder(board: WalkBoard): ExamplePiece[] {
  const out: ExamplePiece[] = [...earlyOrder(board)];
  const add = (p: ExamplePiece | undefined) => p && !out.some((q) => q.unit.id === p.unit.id) && out.push(p);
  for (const a of board.walk?.arrivals ?? []) add(board.final.pieces.find((p) => p.unit.id === a.id));
  board.final.pieces.forEach(add);
  return out;
}

/**
 * The board without what a client picture does not use, to keep the page
 * small: the mid and transition steps' pieces (`boardAt` works them out again) and, unless
 * `traits` is set, the steps' trait lists.
 */
export function leanExample(board: ExampleBoard, { traits = false }: { traits?: boolean } = {}): ExampleBoard {
  const step = (s: ExampleStep, keepPieces = true): ExampleStep => ({ ...s, pieces: keepPieces ? s.pieces : [], traits: traits ? s.traits : [] });
  return { ...board, early: step(board.early), mid: step(board.mid, false), transition: step(board.transition, false), final: step(board.final) };
}
