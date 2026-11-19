import "server-only";

import rules from "@/data/rules.json";
import { getExampleBoards, getRecommendedBoards } from "@/lib/boards";
import { boardAt, walkOrder, walkStageOf, type ExampleBoard, type ExamplePiece } from "@/lib/boards/example-steps";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, type Catalog, type ItemView } from "@/lib/sets/catalog";
import { traitRows } from "@/lib/sets/trait-rows";
import type { TraitTier } from "@/lib/sets/tiers";
import { boardTraits, type FigureFace, type FigureItem, type FigureTrait } from "./figure-resolve";
import { PICTURE_WHAT } from "./example-boards";
import { bandOf, type LessonScenario, type SceneSpec, type ScenarioState } from "./scenarios";
import { SCENE_CLAIMS, seenOf } from "./scene-claims";

/*
 * Turns a situation's scene spec (./scenarios) into the plain props its
 * picture draws (components/lesson/ScenarioScene), on the server, from the
 * current set's saved recommended boards. The board is picked by rule (the
 * most popular general example board of the spec's plan and carry cost whose
 * picture shows what the situation's words say, ./scene-claims) and shown at the situation's own stage and level as the board's
 * stage walk has it then (lib/boards/example-steps `boardAt`), so its units
 * and items are a saved board's. Extras (a carry's star level, pairs, a unit
 * waiting, components, items taken off) make it a made-up moment, and the label says so.
 * Nothing is chosen by name. A spec the set cannot fill resolves to null and
 * tests/lessons-advanced.test.ts fails.
 */

/** A unit on the scene's board. Items are the catalogue's views (the board shows each item's card on hover). */
export type ScenePiece = { row: number; col: number; face: FigureFace; stars: number; marked: boolean; items: ItemView[] };
export type SceneBenchUnit = { face: FigureFace; stars: number; pair: boolean; waiting: boolean };

export type SceneView = {
  label: string;
  alt: string;
  pieces: ScenePiece[];
  /** The bench, `rules.benchSize` slots, empty ones null. */
  bench: (SceneBenchUnit | null)[];
  parts: FigureItem[];
  note: string | null;
  traitList?: { trait: FigureTrait; count: number; tier: TraitTier }[];
};

/** The facts strip over the picture: the moment's numbers, the derived ones worked out from data/rules.json. */
export type SceneFacts = {
  stage: string;
  health: number;
  band: "high" | "medium" | "low";
  gold: number;
  interest: number;
  level: number;
  /** Experience towards the next level, and what that level takes; null at the top level. */
  xp: { have: number; need: number } | null;
  /** The streak the results end on ("mixed" below the first streak step), with its length; null without results. */
  streak: { kind: "win" | "loss" | "mixed"; length: number } | null;
};

const PICTURE = "Picture of the game";

type Context = { catalog: Catalog; boards: ExampleBoard[]; styleOf: Map<string, string> };
const contexts = new Map<number, Context | null>();

function context(): Context | null {
  const setNumber = currentSetNumber();
  if (!contexts.has(setNumber)) {
    const lookup = getSetLookup(setNumber);
    const saved = getRecommendedBoards(setNumber);
    if (!lookup || !saved) contexts.set(setNumber, null);
    else {
      contexts.set(setNumber, {
        catalog: getCatalog(lookup),
        boards: getExampleBoards(setNumber).filter((b) => !b.madeUp && b.problems.length === 0),
        styleOf: new Map(saved.boards.map((b) => [b.id, b.style.id])),
      });
    }
  }
  return contexts.get(setNumber) ?? null;
}

const face = (p: ExamplePiece["unit"]): FigureFace => ({ name: p.name, cost: p.cost, portraitUrl: p.portraitUrl, splashUrl: p.portraitUrl ? null : p.splashUrl });
const figureItem = (i: ItemView): FigureItem => ({
  name: i.name,
  imageUrl: i.imageUrl,
  ...(i.category ? { category: i.category } : {}),
  ...(i.unframedIcon ? { unframedIcon: true } : {}),
});
const list = (words: string[]) => (words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const interestOn = (gold: number) => Math.min(Math.floor(gold / rules.interestPerGold) * rules.interestPerStep, rules.maxInterest);

/** Whether a board's play style is the plan's: "fast-8" and "fast-9" level first; "reroll-…" stays and rolls. */
const planOf = (styleId: string | undefined) => (styleId?.startsWith("fast-") ? "fast-level" : styleId?.startsWith("reroll") ? "reroll" : null);

/** General example boards of the spec's plan (and carry cost), most popular first. */
function candidates(ctx: Context, spec: Pick<SceneSpec, "plan" | "carryCost">): ExampleBoard[] {
  return ctx.boards.filter((b) => {
    if (planOf(ctx.styleOf.get(b.id)) !== spec.plan) return false;
    const carry = b.final.pieces.find((p) => p.unit.id === b.carryId);
    return !spec.carryCost || carry?.unit.cost === spec.carryCost;
  });
}

/**
 * Whether a drawn picture fits its situation: a unit ready on the bench is one the level's shop can offer, and
 * the situation's words hold for it (`SCENE_CLAIMS`, by the situation's id). A situation without a claim fits any.
 */
function fits(b: ExampleBoard, view: SceneView, spec: SceneSpec, state: ScenarioState): boolean {
  const ready = view.bench.find((u) => u?.waiting);
  if (ready && b.odds && !((b.odds[state.level - 1]?.[ready.face.cost - 1] ?? 0) > 0)) return false;
  const claim = spec.claim ? SCENE_CLAIMS[spec.claim] : undefined;
  return !claim || claim(seenOf(b, view, state));
}

const picks = new Map<string, { board: ExampleBoard; view: SceneView } | null>();

/**
 * The situation's board and picture: the most popular general board of its plan (and carry cost) whose picture
 * at the situation's stage and level fits it (`fits`). When none fits, the first one that can be drawn, so the
 * page still shows a picture; the lesson tests then fail and the situation needs new words. Nothing is chosen by name.
 */
function pick(spec: SceneSpec, state: ScenarioState): { board: ExampleBoard; view: SceneView } | null {
  const ctx = context();
  if (!ctx) return null;
  const key = `${currentSetNumber()}|${JSON.stringify(spec)}|${JSON.stringify(state)}`;
  if (!picks.has(key)) {
    let first: { board: ExampleBoard; view: SceneView } | null = null;
    let chosen: { board: ExampleBoard; view: SceneView } | null = null;
    for (const board of candidates(ctx, spec)) {
      const view = drawScene(ctx, board, spec, state);
      if (!view) continue;
      first ??= { board, view };
      if (fits(board, view, spec, state)) {
        chosen = { board, view };
        break;
      }
    }
    picks.set(key, chosen ?? first);
  }
  return picks.get(key) ?? null;
}

/** The board a situation's picture is drawn from (`pick`). */
export function sceneBoard(spec: SceneSpec, state: ScenarioState): ExampleBoard | null {
  return pick(spec, state)?.board ?? null;
}

/** The moment's numbers for the facts strip. */
export function sceneFacts(state: ScenarioState): SceneFacts {
  let streak: SceneFacts["streak"] = null;
  if (state.results) {
    const last = state.results[state.results.length - 1];
    let length = 0;
    for (let i = state.results.length - 1; i >= 0 && state.results[i] === last; i--) length++;
    streak = { kind: length < rules.streakStep1Length ? "mixed" : last === "W" ? "win" : "loss", length };
  }
  const need = (rules as Record<string, unknown>)[`xpToLevel${state.level + 1}`] as number | undefined;
  return {
    stage: state.stage,
    health: state.health,
    band: bandOf(state.health),
    gold: state.gold,
    interest: interestOn(state.gold),
    level: state.level,
    xp: need === undefined ? null : { have: state.xp ?? 0, need },
    streak,
  };
}

/** The situation's picture: its board (`pick`) at the situation's stage and level, with the spec's extras applied. */
export function resolveScene(spec: SceneSpec, state: ScenarioState): SceneView | null {
  return pick(spec, state)?.view ?? null;
}

/** One board's picture at the situation's stage and level, with the spec's extras applied; null when it cannot be drawn. */
function drawScene(ctx: Context, b: ExampleBoard, spec: SceneSpec, state: ScenarioState): SceneView | null {
  const stage = walkStageOf(state.stage);
  const base = boardAt(b, stage, state.level);
  if (base.length !== state.level) return null;
  let pieces = base.map((p) => ({ ...p }));
  const notes: string[] = [];
  let madeUp = false;

  if (spec.noItems) {
    if (pieces.some((p) => p.items.length > 0)) madeUp = true;
    pieces = pieces.map((p) => ({ ...p, items: [] }));
  }
  if (spec.upgraded) {
    if (pieces.some((p) => p.stars < 2)) madeUp = true;
    pieces = pieces.map((p) => (p.stars < 2 ? { ...p, stars: 2 } : p));
  }
  const carry = pieces.find((p) => p.unit.id === b.carryId);
  if (spec.carryStars) {
    if (!carry) return null;
    if (carry.stars !== spec.carryStars) madeUp = true;
    carry.stars = spec.carryStars;
  }

  // Pairs: a board unit at 1 star plus one copy on the bench. The carry first when it is drawn at 1 star; then the cheapest others.
  const pairs = spec.pairs ?? 0;
  const pairIds: string[] = [];
  if (pairs > 0) {
    madeUp = true;
    if (carry && carry.stars === 1) pairIds.push(carry.unit.id);
    const others = pieces
      .filter((p) => p.unit.id !== b.carryId && p.unit.id !== b.tankId)
      .sort((x, y) => x.stars - y.stars || x.unit.cost - y.unit.cost || x.unit.name.localeCompare(y.unit.name));
    for (const p of others) if (pairIds.length < pairs) pairIds.push(p.unit.id);
    if (pairIds.length < pairs) return null;
    pieces = pieces.map((p) => (pairIds.includes(p.unit.id) ? { ...p, stars: 1 } : p));
  }

  let waiting: ExamplePiece | null = null;
  if (spec.waiting) {
    madeUp = true;
    const here = new Set(pieces.map((p) => p.unit.id));
    waiting = walkOrder(b).find((p) => !here.has(p.unit.id) && b.final.pieces.includes(p)) ?? null;
    if (!waiting) return null;
  }

  let parts: ItemView[] = [];
  if (spec.parts) {
    madeUp = true;
    const finalCarry = b.final.pieces.find((p) => p.unit.id === b.carryId);
    const held = new Set(pieces.flatMap((p) => p.items.map((i) => i.id)));
    const missing = (finalCarry?.items ?? []).filter((i) => !held.has(i.id) && i.recipe);
    const byId = new Map(ctx.catalog.components.map((c) => [c.id, c]));
    parts = missing.flatMap((i) => i.recipe!.map((r) => byId.get(r.id)).filter((c): c is ItemView => Boolean(c))).slice(0, spec.parts);
    if (parts.length < spec.parts) return null;
  }

  // Highlights: before the carry arrives, the early item holder stands in for it.
  const marked = new Set<string>();
  if (spec.highlight === "carry" || spec.highlight === "carry-and-tank") {
    const who = carry ?? pieces.find((p) => p.unit.id === b.holderId);
    if (!who) return null;
    marked.add(who.unit.id);
    notes.push(carry ? `Outlined: ${who.unit.name}, the carry` : `Outlined: ${who.unit.name}, holding the carry's items`);
  }
  if (spec.highlight === "tank" || spec.highlight === "carry-and-tank") {
    const tank = pieces.find((p) => p.unit.id === b.tankId);
    if (!tank) return null;
    marked.add(tank.unit.id);
    notes.push(`Outlined: ${tank.unit.name}, the main tank`);
  }

  const bench: (SceneBenchUnit | null)[] = [];
  for (const id of pairIds) {
    const p = pieces.find((q) => q.unit.id === id)!;
    bench.push({ face: face(p.unit), stars: 1, pair: true, waiting: false });
  }
  if (waiting) bench.push({ face: face(waiting.unit), stars: 1, pair: false, waiting: true });
  while (bench.length < rules.benchSize) bench.push(null);

  const traitList = spec.traits
    ? boardTraits(
        traitRows(
          pieces.map((p) => p.unit),
          ctx.catalog.traits,
          ctx.catalog.units,
          99,
        ),
      )
    : undefined;

  const describe = (p: ExamplePiece) =>
    `${p.unit.name}${p.stars >= 2 ? ` (${p.stars}-star)` : ""}${p.items.length ? ` holding ${list(p.items.map((i) => i.name))}` : ""}`;
  const front = pieces.filter((p) => p.row <= 1).map(describe);
  const back = pieces.filter((p) => p.row >= 2).map(describe);
  const benchWords = [
    ...pairIds.map((id) => `a second copy of ${pieces.find((p) => p.unit.id === id)!.unit.name}`),
    ...(waiting ? [waitingWords(b, waiting, pieces, state.level)] : []),
  ];
  const on = traitList?.filter((t) => t.tier !== "inactive") ?? [];
  const alt = [
    `${PICTURE}: your board at level ${state.level}, ${pieces.length} units.`,
    `Front rows: ${list(front) || "empty"}.`,
    `Back rows: ${list(back) || "empty"}.`,
    benchWords.length ? `Bench: ${list(benchWords)}.` : "",
    parts.length ? `Components waiting: ${list(parts.map((i) => i.name))}.` : "",
    notes.length ? `${notes.join(". ")}.` : "",
    traitList ? (on.length ? `Traits switched on: ${list(on.map((t) => `${t.trait.name} with ${t.count}`))}.` : "No trait is switched on yet.") : "",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    label: madeUp ? `${PICTURE} · ${PICTURE_WHAT.madeUpMoment}` : `${PICTURE} · a recommended board at this stage`,
    alt,
    pieces: pieces.map((p) => ({ row: p.row, col: p.col, face: face(p.unit), stars: p.stars, marked: marked.has(p.unit.id), items: p.items })),
    bench,
    parts: parts.map(figureItem),
    note: notes.length ? notes.join(" · ") : null,
    ...(traitList ? { traitList } : {}),
  };
}

/**
 * The bench's waiting unit in words, as the board's stage walk adds it: at
 * the level the walk names ("once you reach level 8"), in place of a unit
 * the walk swaps out then, or else at the next level up. A unit already on
 * the bench can take the next level's slot, so a walk that adds it later
 * still reads as the next level.
 */
function waitingWords(b: ExampleBoard, waiting: ExamplePiece, pieces: ExamplePiece[], level: number): string {
  const arrival = b.walk?.arrivals.find((a) => a.id === waiting.unit.id);
  if (arrival && arrival.level > level) return `${waiting.unit.name}, a strong unit ready for the board once you reach level ${Math.min(arrival.level, level + 1)}`;
  const out = arrival ? (b.walk?.leaves ?? []).filter((l) => l.stage === arrival.stage).flatMap((l) => pieces.filter((p) => p.unit.id === l.id)) : [];
  if (out.length > 0) return `${waiting.unit.name}, a strong unit your board swaps in later for ${list(out.map((p) => p.unit.name))}`;
  return `${waiting.unit.name}, a strong unit ready for the board once you level up`;
}

/** Every situation of a lesson resolved, for the page; a situation whose picture cannot be drawn keeps its text and facts. */
export function resolveScenarios(scenarios: LessonScenario[]): { scene: SceneView | null; facts: SceneFacts }[] {
  return scenarios.map((s) => ({ scene: resolveScene(s.scene, s.state), facts: sceneFacts(s.state) }));
}
