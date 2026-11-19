import "server-only";

import { boardAt, walkOrder, walkStageOf, type ExampleBoard } from "@/lib/boards/example-steps";
import { loadSetFile, currentSetNumber } from "@/lib/sets";
import type { SetDetails } from "@/lib/sets/lookup";
import type { SceneView } from "./scenario-scene";
import type { ScenarioState } from "./scenarios";

/*
 * What each situation's words say about its picture, by situation id. The scene picker
 * (./scenario-scene) draws the most popular saved board whose picture makes the claim true,
 * so a board refresh moves a picture to another board instead of making its words false;
 * tests/lessons-replays.test.ts and tests/lessons-advanced.test.ts check every situation has
 * one and that the drawn picture meets it. Nothing here names a unit, trait or board: claims
 * read roles (carry, tank, item holder, the unit ready on the bench), costs, stars, items and
 * trait steps from the set data, so they hold for any set. A new situation needs a claim here.
 */

type Details = Pick<SetDetails, "units" | "traits" | "items">;
const detailsBySet = new Map<number, Details>();
function details(): Details {
  const set = currentSetNumber();
  if (!detailsBySet.has(set)) detailsBySet.set(set, loadSetFile<Details>("set-details.json", set));
  return detailsBySet.get(set)!;
}

/** Active trait counts for a set of unit ids, each unit once. */
export function traitCounts(ids: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of new Set(ids)) for (const t of details().units[id]?.traits ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  return counts;
}
const stepOf = (trait: string, count: number) => (details().traits[trait]?.breakpoints ?? []).filter((b) => count >= b).length;

/** What a situation's picture shows, by role (carry, tank, holder, the unit ready on the bench, pairs, parts). */
export function seenOf(b: ExampleBoard, view: SceneView, state: ScenarioState) {
  const raw = boardAt(b, walkStageOf(state.stage), state.level);
  const byName = new Map(raw.map((p) => [p.unit.name, p]));
  const pieces = view.pieces.map((p) => ({ ...p, id: byName.get(p.face.name)?.unit.id ?? "" }));
  const piece = (id: string | null) => pieces.find((p) => p.id === id);
  const carry = piece(b.carryId);
  const tank = piece(b.tankId);
  const holder = b.holderId !== b.carryId ? piece(b.holderId) : undefined;
  const ready = view.bench.find((u) => u?.waiting);
  const readyId = ready ? (walkOrder(b).find((p) => p.unit.name === ready.face.name)?.unit.id ?? null) : null;
  const pairs = view.bench.filter((u) => u?.pair).map((u) => pieces.find((p) => p.face.name === u!.face.name)!);
  const unit = (id: string) => details().units[id];
  return {
    board: b,
    state,
    carry: carry && { id: carry.id, cost: carry.face.cost, stars: carry.stars, items: carry.items.length },
    tank: tank && { cost: tank.face.cost, stars: tank.stars, items: tank.items.length, itemIds: tank.items.map((i) => i.id) },
    holder: holder && { cost: holder.face.cost, stars: holder.stars, items: holder.items.length },
    holderItems: holder ? holder.items.length : 0,
    waiting: readyId ? { id: readyId, cost: ready!.face.cost, range: unit(readyId)?.range ?? 0, role: unit(readyId)?.role ?? "", traits: unit(readyId)?.traits ?? [] } : null,
    waitingIsCarry: readyId !== null && readyId === b.carryId,
    pairs: pairs.filter(Boolean).map((p) => ({ id: p.id, cost: p.face.cost, traits: unit(p.id)?.traits ?? [], isCarry: p.id === b.carryId })),
    parts: view.parts.length,
    boardIds: pieces.map((p) => p.id),
    pieces: pieces.map((p) => ({ id: p.id, cost: p.face.cost, stars: p.stars, items: p.items.length, row: p.row, col: p.col })),
    twoStars: pieces.filter((p) => p.stars >= 2).length,
    boardItems: pieces.reduce((n, p) => n + p.items.length, 0),
    lowestStars: Math.min(...pieces.filter((p) => p !== carry).map((p) => p.stars)),
    lowestAll: Math.min(...pieces.map((p) => p.stars)),
  };
}
export type Seen = ReturnType<typeof seenOf>;

/** Traits a unit added from the bench switches on (from none) or raises (to a higher step). */
function traitLift(v: Seen, add: string, remove?: string) {
  const before = traitCounts(v.boardIds);
  const after = traitCounts([...v.boardIds.filter((id) => id !== remove), add]);
  let raised = 0;
  let switched = 0;
  let lost = 0;
  for (const t of new Set([...before.keys(), ...after.keys()])) {
    const a = stepOf(t, before.get(t) ?? 0);
    const z = stepOf(t, after.get(t) ?? 0);
    if (z > a && a === 0) switched++;
    else if (z > a) raised++;
    if (z < a) lost++;
  }
  return { raised, switched, lost };
}

const onTraits = (v: Seen) => [...traitCounts(v.boardIds)].filter(([t, n]) => stepOf(t, n) > 0);

const front = <T extends { row: number }>(ps: T[]) => ps.filter((p) => p.row <= 1);

export const SCENE_CLAIMS: Record<string, (v: Seen) => boolean> = {
  // quick-start: gold
  "gold-r1-below-a-step": (v) => v.pairs.length === 0 && !v.waiting && v.pieces.length === 4,
  "gold-r2-spend-late": (v) => v.pieces.length === 9 && !v.waiting,
  "gold-r3-losing-streak": (v) => v.pieces.length === 6 && !v.waiting && v.pairs.length === 0,
  // level-or-reroll
  "level-or-reroll-r1-spare-gold": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.pairs.length === 2 && v.pairs.every((p) => p.cost <= 2) && !v.waiting,
  "level-or-reroll-r2-unit-ready": (v) => {
    const t = traitLift(v, v.waiting?.id ?? "");
    return v.waiting?.cost === 4 && v.pairs.length === 0 && t.raised >= 1 && t.switched >= 1;
  },
  "level-or-reroll-r3-usual-time": (v) => v.carry?.cost === 2 && v.carry.stars === 1 && v.pairs.length === 2 && v.pairs.some((p) => p.id === v.carry!.id) && !v.waiting,
  // first-game-plan
  "first-game-plan-r1-early-game": (v) => v.pairs.length === 2 && v.parts === 2 && v.carry != null && v.pieces.every((p) => p.items === 0) && !v.waiting,
  "first-game-plan-r2-steady-pace": (v) => !!v.waiting && v.pairs.length === 0,
  "first-game-plan-r3-spend-savings": (v) => v.carry?.cost === 4 && v.carry.stars === 1 && v.tank?.stars === 1 && v.pairs.length === 2 && v.pairs.some((p) => p.id === v.carry!.id),
  // shop-and-upgrades
  "shop-and-upgrades-r1-cheap-copy": (v) => v.pairs.length === 2 && v.pairs.some((p) => p.cost === 1) && !v.waiting,
  "shop-and-upgrades-r2-contested": (v) => v.carry?.cost === 2 && v.carry.stars === 2 && v.pairs.length === 0,
  "shop-and-upgrades-r3-uncontested": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.pairs.length === 0,
  // how-you-win
  "how-you-win-r1-early-losses": (v) => v.pieces.length === 4 && v.pairs.length === 0 && !v.waiting,
  "how-you-win-r2-five-left": (v) => v.pieces.length === 9 && v.state.health - (10 + 4) > 0 && v.state.health - 2 * (10 + 4) <= 0,
  "how-you-win-r3-dearer-losses": (v) => v.pieces.length === 6 && v.pairs.length === 0 && v.carry?.cost === 2 && v.carry.stars === 1,
  // game-flow
  "game-flow-r1-early-pick": (v) => v.carry?.items === 2 && Math.max(...v.pieces.map((p) => p.items)) === 2,
  "game-flow-r2-augment-fit": (v) => onTraits(v).length >= 1,
  "game-flow-r3-late-pick": (v) => v.pieces.length === 4,
  // traits
  "traits-r1-copies-count-once": (v) => {
    const counts = traitCounts(v.boardIds);
    const [top, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    const next = details().traits[top]?.breakpoints.find((b) => b > n);
    const tie = [...counts].filter(([, m]) => m === n).length;
    return n === 3 && next === 5 && tie === 1 && v.pairs.length === 2 && v.pairs.every((p) => p.traits.includes(top));
  },
  "traits-r2-shared-trait": (v) => {
    const on = onTraits(v);
    return on.length === 3 && on.every(([t, n]) => stepOf(t, n) === 1);
  },
  "traits-r3-bench-unit": (v) => {
    const twos = v.pieces.filter((p) => p.cost === 2);
    if (!v.waiting || v.waiting.cost !== 4 || twos.length !== 1) return false;
    const shared = v.waiting.traits.filter((t) => traitCounts(v.boardIds).has(t)).length;
    const t = traitLift(v, v.waiting.id, twos[0].id);
    return shared === 2 && t.switched === 1 && t.lost === 0;
  },
  // items
  "items-r1-four-parts": (v) => v.parts === 4 && v.pieces.every((p) => p.items === 0) && v.carry != null && v.carry.items === 0,
  "items-r2-third-item": (v) => v.parts === 2 && v.carry?.items === 2 && v.tank?.items === 1,
  "items-r3-holder-items": (v) => {
    if (!v.waitingIsCarry || v.waiting?.cost !== 4 || v.holder?.cost !== 1 || v.holder.items !== 2) return false;
    const before = traitCounts(v.boardIds);
    const after = traitCounts([...v.boardIds.filter((id) => id !== v.board.holderId), v.waiting.id]);
    return [...new Set([...before.keys(), ...after.keys()])].every((t) => stepOf(t, before.get(t) ?? 0) === stepOf(t, after.get(t) ?? 0));
  },
  // positioning
  "positioning-r1-new-tank": (v) => {
    const carryRow = v.pieces.find((p) => p.id === v.carry?.id)?.row ?? -1;
    return v.waiting?.cost === 5 && /Tank/.test(v.waiting.role) && v.waiting.range === 1 && carryRow >= 2;
  },
  "positioning-r2-new-caster": (v) => {
    const f = front(v.pieces);
    return v.waiting?.cost === 4 && v.waiting.range >= 2 && /Caster/.test(v.waiting.role) && f.length > 0 && f.every((p) => details().units[p.id]?.range === 1);
  },
  // The carry in one back corner (our positioning rules), so "the back corner on the other side" is a real move.
  "positioning-r3-strong-side": (v) => {
    const c = v.pieces.find((p) => p.id === v.carry?.id);
    return !!c && c.row === 3 && (c.col === 0 || c.col === 6);
  },

  // decisions: spend-or-save
  "spare-gold-unit-ready": (v) => v.carry?.cost === 2 && v.carry.stars === 3 && v.carry.items === 2 && !!v.waiting && !v.waitingIsCarry && v.pairs.length === 0,
  "medium-nothing-to-finish": (v) => v.carry?.cost === 2 && v.carry.stars === 1 && v.carry.items === 2 && v.pairs.length === 0 && !v.waiting,
  "streak-on-a-cheap-board": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.carry.items === 2 && v.pairs.length === 2 && !v.waiting,
  // team-strength
  "enemy-heals-back": (v) => v.carry?.cost === 4 && v.carry.stars === 1 && v.carry.items === 2 && v.tank?.items === 1,
  // The words: the tank holds one item that gives only health (no armor or magic resist).
  "one-resistance-tank": (v) => {
    const stats = v.tank?.itemIds.length === 1 ? (details().items?.[v.tank.itemIds[0]]?.stats ?? []) : [];
    return v.carry?.cost === 4 && v.carry.stars === 2 && v.carry.items === 2 && v.tank?.stars === 2 && stats.includes("Health") && !stats.includes("Armor") && !stats.includes("MagicResist") && v.lowestStars >= 2;
  },
  "pricier-unit-late": (v) => v.carry?.cost === 1 && v.carry.stars === 3 && v.carry.items === 3 && v.tank?.stars === 3,
  // your-opening
  "bare-opening": (v) => v.twoStars === 0 && v.boardItems === 0,
  "opening-worth-a-streak": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.carry.items >= 1 && v.pairs.length === 2,
  "saving-through-stage-2": (v) => v.holderItems === 2 && v.twoStars === 0 && !v.carry,
  // roll-down-or-save
  "pairs-in-stage-2": (v) => v.carry?.cost === 2 && v.carry.stars === 1 && v.pairs.length === 2 && v.pairs[0].isCarry,
  "low-health-late-gold": (v) => v.carry?.cost === 3 && v.carry.stars === 3 && v.carry.items === 3 && v.lowestStars >= 2,
  "ahead-at-level-8": (v) => v.carry?.cost === 4 && v.carry.stars === 2 && v.carry.items === 2 && v.tank?.stars === 1 && v.pairs.length === 0,
  // streak-or-stabilise
  "loss-streak-at-the-spike": (v) => v.carry?.cost === 2 && v.carry.stars === 1 && v.carry.items === 2 && v.pairs.length === 2 && v.pairs[0].isCarry,
  "upgraded-streak": (v) => v.carry?.cost === 4 && v.carry.stars === 2 && v.lowestStars >= 2 && v.pairs.length === 0 && !v.waiting,
  "streak-before-the-spike": (v) => v.carry?.cost === 2 && v.carry.stars === 3 && !!v.waiting && !v.waitingIsCarry && v.pairs.length === 0,
  // transitions-and-holders
  "aim-the-rolls": (v) => v.carry?.cost === 4 && v.carry.stars === 1 && v.carry.items === 2 && v.pairs.length === 2 && v.pairs[0].isCarry && v.pairs[1].cost === 1,
  "carry-before-the-level": (v) => !v.carry && v.waitingIsCarry && v.waiting?.cost === 5 && v.holderItems === 2,
  "collect-then-swap": (v) => v.carry?.cost === 2 && v.carry.stars === 2 && v.carry.items === 2 && v.pairs.length === 0 && !v.waiting,
  // item-calls
  "late-emblem": (v) => v.carry?.cost === 3 && v.carry.stars === 2 && v.carry.items === 3 && v.tank?.stars === 2 && v.tank.items === 3,
  "carry-jumped": (v) => v.carry?.cost === 4 && v.carry.items === 2 && v.tank?.items === 1,
  // The words: the carry is not on the board yet, a back-row unit holds its two items, and the main tank already
  // stands in the front row holding one item.
  "tank-item-early": (v) => {
    const tank = v.pieces.find((p) => p.id === v.board.tankId);
    const holder = v.pieces.find((p) => p.id === v.board.holderId);
    return !v.carry && v.holderItems === 2 && !!holder && holder.row >= 2 && !!tank && tank.row <= 1 && tank.items === 1 && v.boardItems === 3 && !v.waiting;
  },
  // contested-boards
  "four-cost-two-star": (v) => v.carry?.cost === 4 && v.carry.stars === 1 && v.pairs.length === 1 && v.pairs[0].isCarry,
  "one-cost-plenty-left": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.carry.items === 2,
  "early-three-way-contest": (v) => v.carry?.cost === 2 && v.carry.stars === 1 && v.carry.items === 2 && v.pairs.length === 1 && v.pairs[0].isCarry,
  // augments-in-context
  "mid-game-trait-card": (v) => onTraits(v).some(([, n]) => n >= 3),
  "card-that-fits-the-carry": (v) => v.carry?.cost === 4 && v.carry.stars === 1 && v.carry.items === 2,
  "healthy-late-card": (v) => v.carry?.cost === 3 && v.carry.stars === 2 && v.carry.items === 3 && v.tank?.stars === 2 && v.pieces.every((p) => p.stars < 3),
  // late-game-cap-out
  "level-ten-low": (v) => v.carry?.cost === 5 && v.carry.stars === 2 && v.lowestStars >= 2 && v.carry.items === 3,
  "keep-third-safe": (v) => v.carry?.cost === 3 && v.carry.stars === 3 && v.tank?.stars === 3,
  // The words: no copies of the flex-slot units on the bench, so a roll at 8 has no pairs to finish.
  "core-done-level-9": (v) => v.carry?.cost === 1 && v.carry.stars === 3 && v.carry.items === 3 && v.tank?.stars === 3 && v.pairs.length === 0,

  // Advanced lessons' worked situations.
  "level-8-moment": (v) => !v.carry && v.holderItems === 2,
  "settle-moment": (v) => v.carry?.cost === 3 && v.carry.stars === 2 && v.carry.items === 3,
  "spend-it-moment": (v) => v.carry?.cost === 4 && v.carry.stars === 1,
  "protect-streak": (v) => v.carry?.stars === 1 && v.carry.items === 2 && v.tank?.stars === 2 && v.tank.items === 1,
  "cash-in": (v) => !v.carry && v.holderItems > 0,
  "stay-flexible": (v) => v.twoStars === 0 && v.holderItems === 2,
  "carry-arrives": (v) => !v.carry && v.waitingIsCarry && v.holderItems > 0,
  "three-parts": (v) => v.carry?.cost === 3 && v.carry.stars === 1,
  "carry-or-tank": (v) => v.carry?.cost === 4 && v.carry.items === 2 && v.tank?.items === 1,
  "fair-contest": (v) => v.carry?.cost === 2 && v.carry.stars === 2,
  "lost-race": (v) => v.carry?.cost === 3 && v.carry.stars === 1,
  "strong-opening": (v) => v.carry?.cost === 1 && v.carry.stars === 2 && v.carry.items > 0,
  "low-late": (v) => v.carry?.cost === 4 && v.carry.stars === 1,
  "roll-or-level-9": (v) => v.carry?.cost === 5 && v.carry.stars === 1 && v.carry.items > 0 && v.tank?.cost === 4 && v.tank.stars === 1 && v.tank.items > 0,
  matchup: (v) => v.lowestStars >= 2 && (v.carry?.stars ?? 0) >= 2,
  "go-for-first": (v) => v.carry?.stars === 1 && v.lowestStars >= 2,
};
