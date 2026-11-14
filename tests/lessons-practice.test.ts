import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { freePlaySetup, practicePlan, showsPartRow, startPart, type PracticePlan } from "@/content/lessons/practice";
import { buy, buyXp, combine, createSandbox, giveItem, move, reroll, sell, seededRng, type Place, type SandboxState } from "@/lib/game/sandbox";
import { getLessons } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { pickExamples } from "@/lib/lessons/example-needs";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { teachingBoards, toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const kit = toSandboxKit(lookup);
const screen = toDemoScreen(lookup)!;
// The board as the page hands it to the coach (lean: lib/boards/example-steps `leanExample`), the same one the practice need picks.
const example = getLessonArt().boards.practice!;
const ctx = { kit, screen, example };

function start(plan: PracticePlan): SandboxState {
  return createSandbox(kit, plan.setup!, seededRng(plan.seed ?? 1));
}

/** Index of the first task not done, walking in order as the coach does. */
function progress(plan: PracticePlan, state: SandboxState | null, picked: string | null, first: SandboxState | null) {
  let i = 0;
  while (i < plan.tasks.length && plan.tasks[i].done(state, picked as never, first)) i++;
  return i;
}

/** Where a unit stands (board first, then bench). */
function placeOf(s: SandboxState, unitId: string, stars?: number): Place {
  const onBoard = s.board.find((p) => p.unit.id === unitId && (stars === undefined || p.stars === stars));
  if (onBoard) return { at: "board", row: onBoard.row, col: onBoard.col };
  const slot = s.bench.findIndex((p) => p?.unit.id === unitId && (stars === undefined || p.stars === stars));
  if (slot < 0) throw new Error(`${unitId} is not owned`);
  return { at: "bench", slot };
}

/** A free board space in `row`. */
function free(s: SandboxState, row: number): Place {
  const col = [3, 2, 4, 1, 5, 0, 6].find((c) => !s.board.some((p) => p.row === row && p.col === c))!;
  return { at: "board", row, col };
}

const emptyBench = (s: SandboxState): Place => ({ at: "bench", slot: s.bench.findIndex((p) => p === null) });

/** Every unit on the practice board's early or final board. */
const boardIds = new Set([...example.early.pieces, ...example.final.pieces].map((p) => p.unit.id));
/** Every finished item and part of every item on the practice board (early holder and final). */
const itemIds = new Set(
  [...example.early.pieces, ...example.final.pieces].flatMap((p) => p.items.flatMap((i) => [i.id, ...(i.recipe ?? []).map((r) => r.id)])),
);

describe("practice plans for the quick-start lessons", () => {
  it("has a recommended board for the plans", () => {
    expect(example, "no saved board meets the practice need (see lib/lessons/example-needs)").not.toBeNull();
    expect(example.madeUp).toBe(false);
    expect(example.id).toBe(pickExamples(teachingBoards(lookup), kit.components).practice!.id);
  });

  it("every lesson has a plan built from the current set, with a legal start", () => {
    for (const lesson of [...getLessons("quick-start"), ...getLessons("next-steps")]) {
      const plan = practicePlan(lesson.id, ctx);
      if (!plan) continue;
      expect(plan.tasks.length).toBeGreaterThan(0);
      if (plan.mode === "play") {
        const s = start(plan);
        expect(s.board.length, lesson.id).toBeLessThanOrEqual(s.level);
        const spaces = new Set(s.board.map((p) => `${p.row}-${p.col}`));
        expect(spaces.size).toBe(s.board.length);
        expect(plan.tasks[0].done(s, null, s), `${lesson.id} first task done at start`).toBe(false);
      } else {
        expect(plan.tasks[0].done(null, null, null)).toBe(false);
      }
    }
    for (const lesson of getLessons("quick-start")) expect(practicePlan(lesson.id, ctx), lesson.id).not.toBeNull();
  });

  it("starts every play plan with the board's own units and parts of the board's own items", () => {
    for (const lesson of [...getLessons("quick-start"), ...getLessons("next-steps")]) {
      const plan = practicePlan(lesson.id, ctx);
      if (!plan || plan.mode !== "play") continue;
      const s = start(plan);
      for (const p of [...s.board, ...s.bench.filter((b) => b !== null)]) expect(boardIds.has(p!.unit.id), `${lesson.id}: ${p!.unit.name}`).toBe(true);
      for (const item of s.items) expect(itemIds.has(item.id), `${lesson.id}: ${item.name}`).toBe(true);
    }
  });

  it("stands the early units on their early spaces (except the positioning mistake)", () => {
    for (const id of ["gold", "items", "level-or-reroll", "first-game-plan", "who-gets-the-item", "tempo-and-slamming", "shop-and-upgrades", "shop-odds"]) {
      const s = start(practicePlan(id, ctx)!);
      for (const p of s.board) {
        const early = example.early.pieces.find((e) => e.unit.id === p.unit.id)!;
        expect([p.row, p.col], `${id}: ${p.unit.name}`).toEqual([early.row, early.col]);
      }
    }
    // The traits task uses early units too: at its level the board's stage walk has only those.
    const traits = start(practicePlan("traits", ctx)!);
    for (const p of [...traits.board, ...traits.bench.filter((b) => b !== null)]) expect(example.early.pieces.some((e) => e.unit.id === p!.unit.id), p!.unit.name).toBe(true);
    for (const p of traits.board) {
      const early = example.early.pieces.find((e) => e.unit.id === p.unit.id)!;
      expect([p.row, p.col]).toEqual([early.row, early.col]);
    }
  });

  it("look-around tasks finish when the right part is picked", () => {
    expect(progress(practicePlan("how-you-win", ctx)!, null, "players", null)).toBe(1);
    expect(progress(practicePlan("game-flow", ctx)!, null, "shop", null)).toBe(0);
    expect(progress(practicePlan("game-flow", ctx)!, null, "stage", null)).toBe(1);
  });

  it("shop and upgrades: buying the third copy, then fielding the 2-star", () => {
    const plan = practicePlan("shop-and-upgrades", ctx)!;
    const s0 = start(plan);
    const copy = s0.bench[0]!.unit;
    const s1 = buy(s0, kit, s0.shop.findIndex((u) => u?.id === copy.id));
    expect(progress(plan, s1, null, s0)).toBe(1);
    const s2 = move(s1, placeOf(s1, copy.id, 2), free(s1, 1));
    expect(progress(plan, s2, null, s0)).toBe(2);
  });

  it("traits: fielding the bench unit switches the trait on, benching it switches it off", () => {
    const plan = practicePlan("traits", ctx)!;
    const s0 = start(plan);
    const joiner = s0.bench[0]!.unit;
    const s1 = move(s0, { at: "bench", slot: 0 }, free(s0, 1));
    expect(plan.tasks[0].done(s1, null, s0)).toBe(true);
    expect(plan.tasks[1].done(s1, null, s0)).toBe(false);
    const s2 = move(s1, placeOf(s1, joiner.id), emptyBench(s1));
    expect(plan.tasks[1].done(s2, null, s0)).toBe(true);
  });

  it("items: two parts on the ranged carry make a finished item", () => {
    const plan = practicePlan("items", ctx)!;
    const s0 = start(plan);
    const carry = s0.board.find((p) => p.unit.ranged)!;
    const at = { at: "board", row: carry.row, col: carry.col } as const;
    expect(carry.row).toBe(3);
    const s1 = giveItem(s0, kit, 0, at);
    expect(progress(plan, s1, null, s0)).toBe(1);
    const s2 = giveItem(s1, kit, 0, at);
    expect(progress(plan, s2, null, s0)).toBe(2);
  });

  it("level or reroll: buying XP levels up, then one more unit fits", () => {
    const plan = practicePlan("level-or-reroll", ctx)!;
    const s0 = start(plan);
    let s = s0;
    while (s.level === s0.level) s = buyXp(s, kit);
    expect(progress(plan, s, null, s0)).toBe(1);
    s = move(s, { at: "bench", slot: 0 }, free(s, 2));
    expect(progress(plan, s, null, s0)).toBe(2);
  });

  it("positioning: melee to the front row, ranged to the back row", () => {
    const plan = practicePlan("positioning", ctx)!;
    const s0 = start(plan);
    const melee = s0.board.find((p) => !p.unit.ranged)!;
    const ranged = s0.board.find((p) => p.unit.ranged)!;
    expect(melee.row).toBe(3);
    expect(ranged.row).toBe(0);
    const s1 = move(s0, placeOf(s0, melee.unit.id), { at: "board", row: 0, col: 1 });
    expect(progress(plan, s1, null, s0)).toBe(1);
    const s2 = move(s1, placeOf(s1, ranged.unit.id), { at: "board", row: 3, col: 5 });
    expect(progress(plan, s2, null, s0)).toBe(2);
  });

  it("gold: find it, buy, then sell back up to the interest line", () => {
    const plan = practicePlan("gold", ctx)!;
    const s0 = start(plan);
    expect(progress(plan, s0, "gold", s0)).toBe(1);
    const s1 = buy(s0, kit, 0);
    expect(progress(plan, s1, "gold", s0)).toBe(2);
    const s2 = sell(s1, kit, { at: "bench", slot: 0 });
    expect(progress(plan, s2, "gold", s0)).toBe(3);
  });

  it("first game plan: buy, field, make an item and end on the interest line", () => {
    const plan = practicePlan("first-game-plan", ctx)!;
    const s0 = start(plan);
    let s = buy(s0, kit, s0.shop.findIndex((u) => u !== null && u.cost <= s0.gold));
    const bought = s.bench.find((p) => p !== null && p.uid >= s0.nextUid)!;
    s = move(s, placeOf(s, bought.unit.id, 1), free(s, 1));
    const carry = s.board.find((p) => p.unit.ranged)!;
    s = giveItem(s, kit, 0, { at: "board", row: carry.row, col: carry.col });
    s = giveItem(s, kit, 0, { at: "board", row: carry.row, col: carry.col });
    expect(s.gold).toBeGreaterThanOrEqual(rules.interestPerGold);
    for (const task of plan.tasks) expect(task.done(s, null, s0), task.instruction).toBe(true);
  });

  it("who gets the item: the defensive part to the front unit, the offensive part to the back unit", () => {
    const plan = practicePlan("who-gets-the-item", ctx)!;
    expect(plan).not.toBeNull();
    let s = start(plan);
    const [guard, hit] = s.items;
    expect(guard.statKind).toBe("defensive");
    expect(hit.statKind).toBe("offensive");
    const front = s.board.find((p) => p.row === 0)!;
    const back = s.board.find((p) => p.row === 3)!;
    expect(progress(plan, s, null, s)).toBe(0);
    s = giveItem(s, kit, 0, { at: "board", row: front.row, col: front.col });
    expect(progress(plan, s, null, s)).toBe(1);
    s = giveItem(s, kit, 0, { at: "board", row: back.row, col: back.col });
    expect(progress(plan, s, null, s)).toBe(2);
  });

  it("tempo and slamming: both parts on one unit makes a finished item", () => {
    const plan = practicePlan("tempo-and-slamming", ctx)!;
    expect(plan).not.toBeNull();
    let s = start(plan);
    expect(s.items).toHaveLength(2);
    const back = s.board.find((p) => p.row === 3)!;
    expect(progress(plan, s, null, s)).toBe(0);
    s = giveItem(s, kit, 0, { at: "board", row: back.row, col: back.col });
    expect(progress(plan, s, null, s)).toBe(0);
    s = giveItem(s, kit, 0, { at: "board", row: back.row, col: back.col });
    expect(progress(plan, s, null, s)).toBe(1);
  });

  it("shop odds: find the strip, level up, then refresh at the new level", () => {
    const plan = practicePlan("shop-odds", ctx)!;
    expect(plan.highlight).toBe("odds");
    const s0 = start(plan);
    expect(progress(plan, s0, null, s0)).toBe(0);
    expect(progress(plan, s0, "odds", s0)).toBe(1);
    let s = s0;
    while (s.level === s0.level && s.gold >= kit.rules.xpCost) s = buyXp(s, kit);
    expect(s.level).toBe(s0.level + 1);
    expect(progress(plan, s, "odds", s0)).toBe(2);
    s = reroll(s, kit, seededRng(3));
    expect(progress(plan, s, "odds", s0)).toBe(3);
  });

  it("tasks that ask for a part of the picture name the action and the part, with the right verb", () => {
    const cases = [
      ["how-you-win", "players"],
      ["game-flow", "stage"],
      ["gold", "gold"],
      ["shop-odds", "odds"],
    ] as const;
    for (const [id, area] of cases) {
      for (const press of ["Click", "Tap"] as const) {
        const task = practicePlan(id, { ...ctx, press })!.tasks.find((t) => t.target)!;
        expect(task.target, id).toBe(area);
        expect(task.instruction.startsWith(`${press} `), id).toBe(true);
        expect(task.instruction).not.toMatch(/^Find /);
        expect(task.done(null, area, null)).toBe(true);
        expect(task.done(null, "shop", null)).toBe(false);
      }
    }
    // No verb given: "Click".
    expect(practicePlan("gold", ctx)!.tasks[0].instruction).toMatch(/^Click /);
  });

  it("keeps the part buttons out of the way during tasks, except where a task needs them", () => {
    const kept: string[] = [];
    for (const lesson of [...getLessons("quick-start"), ...getLessons("next-steps")]) {
      const plan = practicePlan(lesson.id, ctx);
      if (!plan) continue;
      // Every task is done on the picture itself: the row comes back only for exploring afterwards.
      expect(showsPartRow(plan, null), lesson.id).toBe(true);
      plan.tasks.forEach((task, i) => {
        const shown = showsPartRow(plan, task);
        // In the practice round a part is not a button, so a keyboard player presses its name in the row.
        expect(shown, `${lesson.id} task ${i + 1}`).toBe(Boolean(task.target) && plan.mode === "play");
        if (shown) kept.push(`${lesson.id} ${i + 1}`);
        // Every "press this part" hint offers the row as the other way, so an open hint shows it.
        if (task.target) {
          expect(task.hint, lesson.id).toMatch(/row of buttons above/);
          expect(showsPartRow(plan, task, true), lesson.id).toBe(true);
        } else expect(showsPartRow(plan, task, true), lesson.id).toBe(false);
      });
      // No part is picked at the start of a plan that asks the player to press one.
      if (plan.tasks.some((t) => t.target)) expect(startPart(plan), lesson.id).toBeNull();
      else expect(startPart(plan), lesson.id).toBe(plan.highlight ?? null);
    }
    expect(kept.sort()).toEqual(["gold 1", "shop-odds 1"]);
  });
});

describe("the cheat sheet's free practice round", () => {
  const setup = freePlaySetup(screen);
  const s0 = createSandbox(kit, setup, seededRng(11));

  it("starts from the look-around moment", () => {
    expect(s0.board).toHaveLength(screen.board.length);
    expect(s0.level).toBe(screen.level);
    expect(s0.gold).toBe(screen.gold);
    expect(s0.xp).toBe(screen.xp.have);
    expect(s0.items.map((i) => i.id)).toEqual(screen.itemBench.map((i) => i.id));
    expect(s0.bench.filter((p) => p !== null).map((p) => p!.unit.id)).toEqual(screen.bench.map((u) => u.id));
  });

  it("plays: buy, sell, reroll, buy XP, move a unit and combine two parts", () => {
    let s = buy(s0, kit, s0.shop.findIndex((u) => u !== null && u.cost <= s0.gold));
    expect(s.event?.ok).toBe(true);
    s = sell(s, kit, placeOf(s, s.bench.find((p) => p !== null)!.unit.id));
    expect(s.event?.ok).toBe(true);
    s = reroll(s, kit, seededRng(2));
    expect(s.event?.ok).toBe(true);
    s = buyXp(s, kit);
    expect(s.event?.ok).toBe(true);
    const piece = s.board[0];
    s = move(s, { at: "board", row: piece.row, col: piece.col }, free(s, 2));
    expect(s.event?.ok).toBe(true);
    // Two parts in storage that make an item: give both to the carry.
    const i = s.items.findIndex((a, n) => s.items.some((b, m) => m !== n && combine(kit, a, b)));
    const j = s.items.findIndex((b, m) => m !== i && combine(kit, s.items[i], b));
    expect(i).toBeGreaterThanOrEqual(0);
    const pair = [s.items[i], s.items[j]];
    const holder = s.board.find((p) => p.items.length < kit.rules.itemsPerUnit - 1 && !p.items.some((x) => x.isComponent))!;
    const at = { at: "board", row: holder.row, col: holder.col } as const;
    s = giveItem(s, kit, s.items.indexOf(pair[0]), at);
    s = giveItem(s, kit, s.items.indexOf(pair[1]), at);
    expect(s.counts.itemsMade).toBe(1);
  });
});
