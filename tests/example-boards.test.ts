import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import levelling from "@/data/levelling.json";
import rules from "@/data/rules.json";
import { getExampleBoards, getRecommendedBoards } from "@/lib/boards";
import { emblemTraits, unitEffects, type MetaBoardsFile } from "@/lib/boards/derive";
import { MID_LEVEL, TANK_ITEMS, earlyOrder, finishedLevel, levelRound, nextRound, offeredAt, pickExample, stepAt, walkStageOf, type ExampleBoard, type ExamplePiece } from "@/lib/boards/examples";
import { xpToNextLevel } from "@/lib/game/sandbox";
import { getLessonArt } from "@/lib/lessons/art";
import { boardStagesFrom } from "@/lib/lessons/board-stages";
import { boardUnits, carryBehindTank, finalPiece, openingItem, tankBuild, traitTrio } from "@/lib/lessons/example-boards";
import { EXAMPLE_STATES, exampleNeeds, pickExamples, type ExampleUse } from "@/lib/lessons/example-needs";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { teachingBoards, toDemoScreen } from "@/lib/sets/demo-screen";
import { traitRows } from "@/lib/sets/trait-rows";
import { isTankRole } from "@/lib/sets/roles";
import { practicePlan } from "@/content/lessons/practice";
import { getLessons } from "@/lib/lessons";
import { toSandboxKit } from "@/lib/sets/demo-screen";
import { walkOf, walkProblems, type CheckedStep } from "./helpers/walk-check";

/**
 * "Always a strong board": every example board the site draws is a saved
 * recommended board (data/sets/<set>/meta-boards.json), its guide's early
 * board, or a subset of them, or is a labelled mistake state. These tests
 * read the real saved data, so a per-patch refresh that leaves a picture
 * without a qualifying board fails here, with the picture's need in words.
 */

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const catalog = getCatalog(lookup);
const parts = catalog.components.filter((c) => c.imageUrl);
const raw = JSON.parse(readFileSync(path.join(process.cwd(), "data", "sets", String(setNumber), "meta-boards.json"), "utf8")) as MetaBoardsFile;
const boards = getExampleBoards(setNumber);
const needs = exampleNeeds(parts);
const picked = pickExamples(teachingBoards(lookup), parts);
const rawOf = (b: ExampleBoard) => raw.boards.find((r) => r.id === b.id)!;
const views = getRecommendedBoards(setNumber)!.boards;
const viewOf = (b: ExampleBoard) => views.find((v) => v.id === b.id)!;
/** The board's stage walk read back from its /boards card (tests/helpers/walk-check), independently of the step builder. */
const walkFor = (b: ExampleBoard) => walkOf(viewOf(b));
const checked = (label: string, level: number, list: { unit: { id: string; name: string; cost: number }; stars?: number }[], stage?: number, settled = false): CheckedStep => ({
  label,
  level,
  ...(stage !== undefined ? { stage } : {}),
  ...(settled ? { settled } : {}),
  pieces: list.map((p) => ({ id: p.unit.id, name: p.unit.name, cost: p.unit.cost, stars: p.stars ?? 1 })),
});
/** Problems of a step against its board's walk, each with the step's name. */
const disagree = (b: ExampleBoard, step: CheckedStep) => walkProblems(walkFor(b)!, step).map((p) => `${step.label} [${b.id}]: ${p}`);
const ids = (items: { id: string }[]) => items.map((i) => i.id);
const isSubset = (part: string[], whole: string[]) => {
  const left = [...whole];
  return part.every((id) => {
    const i = left.indexOf(id);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
};

/**
 * A lone front held before its anchor arrives (lib/boards/example-steps `holdLoneFront`): a final-board tank may stand on
 * the final board's lone front spot while the unit that stands there on the final board is not on the step.
 */
function standsIn(b: ExampleBoard, pieces: readonly ExamplePiece[], p: ExamplePiece): boolean {
  const front = b.final.pieces.filter((f) => f.row === 0);
  return front.length === 1 && p.row === front[0].row && p.col === front[0].col && !pieces.some((q) => q.unit.id === front[0].unit.id) && isTankRole(p.unit) && b.final.pieces.some((f) => f.unit.id === p.unit.id);
}

/** Each unit on a step at most once, each space once, and no more units than the step's level allows. */
function expectLegal(pieces: ExamplePiece[], level: number, label: string) {
  expect(new Set(pieces.map((p) => p.unit.id)).size, `${label}: a unit twice`).toBe(pieces.length);
  expect(new Set(pieces.map((p) => `${p.row}-${p.col}`)).size, `${label}: two units on one space`).toBe(pieces.length);
  expect(pieces.length, `${label}: more units than level ${level} allows`).toBeLessThanOrEqual(level);
  for (const p of pieces) {
    expect(p.row >= 0 && p.row < 4 && p.col >= 0 && p.col < 7, `${label}: ${p.unit.name} off the board`).toBe(true);
    expect(p.items.length, `${label}: ${p.unit.name} holds too many items`).toBeLessThanOrEqual(rules.itemsPerUnit);
  }
}

/** Trait counts worked out independently: each different unit's traits, its own trait bonus, and (optionally) traits from emblems it holds. */
function countTraits(pieces: ExamplePiece[], withEmblems = true): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of pieces) {
    const gained = withEmblems ? emblemTraits(p.unit, p.items, catalog.traits).gained : [];
    const bonus = unitEffects(p.unit, catalog.traits).bonus;
    for (const t of [...p.unit.traits, ...gained]) counts.set(t.id, (counts.get(t.id) ?? 0) + 1);
    for (const [id, n] of Object.entries(bonus)) counts.set(id, (counts.get(id) ?? 0) + n);
  }
  return counts;
}

const activeIds = (counts: Map<string, number>) =>
  catalog.traits.filter((t) => t.breakpoints.length > 0 && (counts.get(t.id) ?? 0) >= t.breakpoints[0]).map((t) => t.id);

/** The step's trait list equals the independent count, and says on exactly when the first step is reached. */
function expectTraits(pieces: ExamplePiece[], traits: ExampleBoard["final"]["traits"], label: string) {
  const shown = new Map(traits.map((t) => [t.id, t.count]));
  expect(Object.fromEntries(shown), `${label}: trait counts`).toEqual(Object.fromEntries(countTraits(pieces)));
  for (const t of traits) expect(t.active, `${label}: ${t.name} switched on`).toBe(t.breakpoints.length > 0 && t.count >= t.breakpoints[0]);
}

describe("the saved boards as example boards", () => {
  it("has saved boards for the current set", () => {
    expect(boards.length, "no saved recommended boards: run npm run fetch-meta-boards").toBeGreaterThan(0);
    expect(boards.every((b) => !b.madeUp)).toBe(true);
  });

  it("qualifies a board as a general example exactly when the rules hold", () => {
    for (const b of boards) {
      const r = rawOf(b);
      const carry = b.final.pieces.find((p) => p.unit.id === r.carry)!;
      // The tank is the one the /boards card shows.
      const shownTank = viewOf(b).tank;
      const tankOk = !!shownTank && shownTank.items.length >= TANK_ITEMS;
      expect(b.tankId, `${b.id} tank is the /boards tank`).toBe(shownTank?.unit.id ?? null);
      const walk = walkFor(b);
      const walkAddsAll = !!walk && b.final.pieces.every((p) => walk.events.some((e) => e.id === p.unit.id && e.kind === "in"));
      const oneSlot = b.final.pieces.every((p) => unitEffects(p.unit, catalog.traits).slots === 1);
      const noneLeftOut = (r.guide?.leftOut.length ?? 0) === 0;
      const catalogForms = b.final.pieces.every((p) => catalog.units.some((u) => u.id === p.unit.id));
      const without = activeIds(countTraits(b.final.pieces, false));
      const noEmblemOnly = activeIds(countTraits(b.final.pieces)).every((id) => without.includes(id));
      const qualifies = carry.items.length === rules.itemsPerUnit && tankOk && walkAddsAll && oneSlot && noneLeftOut && catalogForms && noEmblemOnly && b.early.pieces.length >= 2;
      expect(b.problems.length === 0, `${b.id}: ${b.problems.join("; ") || "qualifies"}`).toBe(qualifies);
    }
  });

  it("keeps the final board's saved units, stars and items, on the spaces the /boards card draws (our positioning rules)", () => {
    for (const b of boards) {
      const r = rawOf(b);
      expect(b.final.pieces.map((p) => p.unit.id), b.id).toEqual(r.units.map((u) => u.unit));
      const shown = viewOf(b).pieces;
      b.final.pieces.forEach((p, i) => {
        const saved = r.units[i];
        expect(p.stars, `${b.id} ${p.unit.name} stars`).toBe(saved.stars ?? 1);
        expect(ids(p.items), `${b.id} ${p.unit.name} items`).toEqual(saved.items.filter((id) => lookup.item(id)));
        expect({ row: p.row, col: p.col }, `${b.id} ${p.unit.name} space`).toEqual({ row: shown[i].row, col: shown[i].col });
      });
      expect(b.carryId).toBe(r.carry);
    }
  });

  it("makes the early board the guide's early units, the holder holding the guide's items, units the final board keeps on their final spaces", () => {
    for (const b of boards.filter((x) => x.problems.length === 0)) {
      const guide = rawOf(b).guide!;
      const known = guide.early.filter((e) => lookup.unit(e.unit));
      expect(b.early.pieces.map((p) => p.unit.id), b.id).toEqual(known.map((e) => e.unit));
      for (const p of b.early.pieces) {
        const entry = known.find((e) => e.unit === p.unit.id)!;
        expect(ids(p.items), `${b.id} early ${p.unit.name} items`).toEqual(entry.holdsItems ? (entry.items ?? []).filter((id) => lookup.item(id)) : []);
        expect(p.stars).toBe(1);
        const kept = finalPiece(b, p.unit.id);
        if (kept) {
          if (!standsIn(b, b.early.pieces, p)) expect([p.row, p.col], `${b.id} early ${p.unit.name} keeps its final space`).toEqual([kept.row, kept.col]);
        }
        // An early-only unit stays off every final space, so the walk can keep it while final units arrive.
        else expect(b.final.pieces.some((f) => f.row === p.row && f.col === p.col), `${b.id} early ${p.unit.name} off the final spaces`).toBe(false);
      }
      expectLegal(b.early.pieces, b.early.level, `${b.id} early`);
      expectTraits(b.early.pieces, b.early.traits, `${b.id} early`);
    }
  });

  it("makes the mid and stage 3 steps a part of the saved boards: their spaces, stars and items at most as saved, no more units than the level", () => {
    for (const b of boards.filter((x) => x.problems.length === 0)) {
      expect(b.midLevel).toBe(Math.min(MID_LEVEL, b.final.level - 1));
      for (const step of [b.mid, b.transition]) {
        const label = `${b.id} ${step.id}`;
        for (const p of step.pieces) {
          const saved = finalPiece(b, p.unit.id);
          const early = b.early.pieces.find((e) => e.unit.id === p.unit.id);
          expect(saved ?? early, `${label} ${p.unit.name} comes from the board`).toBeDefined();
          const from = saved ?? early!;
          if (!standsIn(b, step.pieces, p)) expect([p.row, p.col], `${label} ${p.unit.name} space`).toEqual([from.row, from.col]);
          expect(p.stars).toBeLessThanOrEqual(saved?.stars ?? 1);
          const held = ids(p.items);
          const allowed = [...ids(saved?.items ?? []), ...ids(early?.items ?? [])];
          expect(isSubset(held, allowed), `${label} ${p.unit.name} items ${held} within ${allowed}`).toBe(true);
        }
        expectLegal(step.pieces, step.level, label);
        expectTraits(step.pieces, step.traits, label);
      }
      // The item storage holds parts of saved carry or tank items not held yet.
      const notBuilt = [b.carryId, b.tankId].flatMap((id) => {
        const saved = finalPiece(b, id)?.items ?? [];
        const now = b.mid.pieces.find((p) => p.unit.id === id)?.items ?? [];
        return saved.filter((i) => !now.includes(i));
      });
      for (const part of b.midParts) expect(notBuilt.some((i) => i.recipe?.some((r) => r.id === part.id)), `${b.id} part ${part.name}`).toBe(true);
      expectLegal(b.final.pieces, b.final.level, `${b.id} final`);
      expectTraits(b.final.pieces, b.final.traits, `${b.id} final`);
    }
  });

  it("keeps every partial board in step with the board's own stage walk on /boards", () => {
    // A unit shown before the walk adds it, one dropped before the walk swaps it out, more units than the
    // level allows, a 5-cost before the level the walk adds it at, or more stars than the walk has rolled for.
    const wrong: string[] = [];
    for (const b of boards.filter((x) => x.problems.length === 0)) {
      wrong.push(...disagree(b, checked("early", b.early.pieces.length, b.early.pieces, 0)));
      wrong.push(...disagree(b, checked(`mid ${b.midRound}`, b.midLevel, b.mid.pieces, walkStageOf(b.midRound))));
      wrong.push(...disagree(b, checked("end of the swap stage", b.transition.level, b.transition.pieces, b.transitionStage, true)));
      for (let level = 1; level <= rules.maxLevel; level++) wrong.push(...disagree(b, checked(`level ${level}`, level, stepAt(b, level))));
    }
    expect(wrong).toEqual([]);
  });

  it("dates the mid step by the board's own stage plan, else the level guide", () => {
    for (const b of boards) {
      const reached = levelRound(b.midLevel, views.find((v) => v.id === b.id)!.tipInput.notes?.stages, levelling.normal);
      expect(b.midRound).toBe(reached ? nextRound(reached) : "3-3");
      expect(finishedLevel(b)).toBeGreaterThanOrEqual(b.final.level);
    }
  });

  it("walks a board through every level as a subset of it", () => {
    for (const b of boards.filter((x) => x.problems.length === 0)) {
      for (let level = 1; level <= rules.maxLevel; level++) {
        const pieces = stepAt(b, level);
        expectLegal(pieces, level, `${b.id} level ${level}`);
        for (const p of pieces) {
          const from = finalPiece(b, p.unit.id) ?? b.early.pieces.find((e) => e.unit.id === p.unit.id);
          expect(from, `${b.id} level ${level}: ${p.unit.name} comes from the board`).toBeDefined();
          if (!standsIn(b, pieces, p)) expect([p.row, p.col]).toEqual([from!.row, from!.col]);
        }
        if (level >= finishedLevel(b)) expect(pieces).toBe(b.final.pieces);
      }
    }
  });

  it("is plain data, safe to hand to client components", () => {
    expect(structuredClone(boards)).toEqual(boards);
  });

  it("falls back to no board at all for a need nothing meets", () => {
    expect(pickExample(boards, { says: "never", test: () => false })).toBeNull();
  });
});

describe("every picture has a qualifying board", () => {
  it.each(Object.keys(needs) as ExampleUse[])("%s", (use) => {
    const board = picked[use];
    expect(board, `No saved board meets the "${use}" picture's need: ${needs[use].says}. Refresh the boards or relax the need in lib/lessons/example-needs.ts.`).not.toBeNull();
    expect(board!.madeUp).toBe(false);
    expect(board!.problems).toEqual([]);
    expect(needs[use].test(board!)).toBe(true);
    // The first qualifying board in the saved order (most played first; the order is internal and never shipped).
    const better = boards.slice(0, boards.indexOf(board!)).filter((b) => b.problems.length === 0 && needs[use].test(b));
    expect(better).toEqual([]);
  });
});

describe("every picture's states are a saved board, part of one, or say what they are", () => {
  it.each(Object.keys(needs) as ExampleUse[])("%s", (use) => {
    const states = EXAMPLE_STATES[use];
    expect(states.some((s) => s.kind === "saved" || s.kind === "subset"), `${use} has no good end`).toBe(true);
    for (const s of states.filter((x) => x.kind === "mistake" || x.kind === "before")) expect(s.shownAs, `${use}: ${s.state}`).toBeTruthy();
  });
});

describe("each picture draws its board's own units, items and spaces", () => {
  const art = getLessonArt();
  const screen = toDemoScreen(lookup)!;

  it("game screen: the mid step of its board, with everything agreeing with it", () => {
    const b = boards.find((x) => x.id === screen.from.boardId)!;
    expect(b).toBe(picked["game-screen"]);
    expect(screen.board.map((p) => [p.unit.id, p.row, p.col, p.stars, ids(p.items)])).toEqual(b.mid.pieces.map((p) => [p.unit.id, p.row, p.col, p.stars, ids(p.items)]));
    expect(screen.level).toBe(b.midLevel);
    expect(screen.board.length).toBeLessThanOrEqual(screen.level);
    expect(screen.stage).toBe(b.midRound);
    expect(screen.xp).toEqual({ have: rules.passiveXpPerRound, need: xpToNextLevel(screen.level) });
    // Tanks in front and carries behind, by our positioning rules.
    const carry = screen.board.find((p) => p.unit.id === b.carryId)!;
    const tank = screen.board.find((p) => p.unit.id === b.tankId)!;
    expect(tank.row).toBeLessThan(carry.row);
    // Bench: the board's own units; with the board, never three 1-star copies of one unit.
    for (const u of screen.bench) expect(finalPiece(b, u.id), u.name).toBeDefined();
    for (const u of screen.bench) {
      const copies = [...screen.board.filter((p) => p.stars === 1).map((p) => p.unit.id), ...screen.bench.map((x) => x.id)].filter((id) => id === u.id);
      expect(copies.length).toBeLessThan(rules.copiesToUpgrade);
      expect(offeredAt(b.odds, screen.level, u.cost), u.name).toBe(true);
    }
    // The bench's first unit is the next one the board's walk adds (that the shop offers at this level).
    const walk = walkFor(b)!;
    const onScreen = new Set(screen.board.map((p) => p.unit.id));
    const nextUp = walk.events.find((e) => e.kind === "in" && !onScreen.has(e.id) && finalPiece(b, e.id) && offeredAt(b.odds, screen.level, finalPiece(b, e.id)!.unit.cost));
    expect(screen.bench[0]?.id).toBe(nextUp?.id);
    // Item storage: parts of the board's saved items.
    expect(ids(screen.itemBench)).toEqual(ids(b.midParts));
    // The trait list the look-around shows equals the practice round's own recount.
    const recount = traitRows(screen.board.map((p) => p.unit), catalog.traits, catalog.units);
    expect(screen.traits.map((t) => [t.id, t.count])).toEqual(recount.map((t) => [t.id, t.count]));
  });

  it("every partial board a picture or the coach draws agrees with its board's stage walk", () => {
    const wrong: string[] = [];
    const sb = picked["game-screen"]!;
    wrong.push(...disagree(sb, checked(`game screen ${screen.stage} (and the practice round's start)`, screen.level, screen.board, walkStageOf(screen.stage))));
    const bs = picked["board-stages"]!;
    const [early, mid, late] = boardStagesFrom(bs).stages;
    wrong.push(...disagree(bs, checked("board stages early", early.level, early.pieces, 0)));
    wrong.push(...disagree(bs, checked(`board stages mid (end of stage ${mid.stage})`, mid.level, mid.pieces, bs.transitionStage, true)));
    wrong.push(...disagree(bs, checked(`board stages late (stage ${late.stage})`, late.level, late.pieces, late.stage! - 2)));
    const ls = picked["level-slots"]!;
    for (let level = 1; level <= rules.maxLevel; level++) wrong.push(...disagree(ls, checked(`level slots ${level}`, level, stepAt(ls, level))));
    const oc = picked["opening-check"]!;
    wrong.push(...disagree(oc, checked("opening check", oc.early.pieces.length, earlyOrder(oc), 0)));
    // The coach's starts: the board and the bench units the tasks move onto it, in Stages 1-2.
    const pr = picked.practice!;
    const ctx = { kit: toSandboxKit(lookup), screen, example: art.boards.practice };
    for (const lesson of [...getLessons("quick-start"), ...getLessons("next-steps")]) {
      const setup = practicePlan(lesson.id, ctx)?.setup;
      if (!setup?.board || lesson.id === "positioning") continue;
      // Lesson 7's start is lesson 9's full level 6 board at 3-5 (practice.ts midBoard), which fills its level from the
      // board's later units when the walk has added too few by then, as lesson 9's moments (not checked here) do.
      if (lesson.id === "level-or-reroll") continue;
      const all = [...setup.board, ...(setup.bench ?? [])];
      wrong.push(...disagree(pr, checked(`coach ${lesson.id}`, Math.max(setup.level ?? 1, all.length), all, 0)));
    }
    expect(wrong).toEqual([]);
  });

  it("level slots and trait tracker use their boards' units", () => {
    const levels = picked["level-slots"]!;
    expect(levels.final.level).toBeGreaterThanOrEqual(8);
    const trio = traitTrio(picked["trait-tracker"]!)!;
    for (const u of trio.units) expect(finalPiece(picked["trait-tracker"]!, u.id), u.name).toBeDefined();
    const first = trio.units.slice(0, 2);
    expect(first.every((u) => u.traits.some((t) => t.id === trio.traitId))).toBe(true);
  });

  it("positioning: the generated spaces are the right answer (carry behind, tank in front)", () => {
    expect(carryBehindTank(picked.positioning!)).toBe(true);
  });

  it("item combine, team strength and opening check show saved items", () => {
    const combine = picked["item-combine"]!;
    expect(ids(art.combine!.builds.map((x) => x.item)).every((id) => ids(finalPiece(combine, combine.carryId)!.items).includes(id))).toBe(true);
    const tank = tankBuild(picked["team-strength"]!)!;
    expect(art.tank?.unit.id).toBe(picked["team-strength"]!.tankId);
    expect(ids(art.tank!.items)).toEqual(ids(tank.items));
    const words = new Set(tank.items.flatMap((i) => i.statWords ?? []));
    expect(tank.mixed).toBe(["health", "armor", "magic resist"].every((w) => words.has(w)));
    const opening = picked["opening-check"]!;
    const holder = opening.early.pieces.find((p) => p.unit.id === opening.holderId)!;
    expect(ids(holder.items)).toContain(openingItem(opening)!.id);
  });

  it("spend or save uses only its board's units, and stages come from one board", () => {
    const board = picked["spend-or-save"]!;
    for (const u of art.spend.units) expect(finalPiece(board, u.id) ?? board.early.pieces.find((p) => p.unit.id === u.id), u.name).toBeDefined();
    expect(art.spend.units).toEqual(boardUnits(board));
    expect(art.boardStages?.board.id).toBe(picked["board-stages"]!.id);
  });
});
