import { describe, expect, it } from "vitest";
import { freePlaySetup, practicePlan, type PracticePlan } from "@/content/lessons/practice";
import { buy, buyXp, createSandbox, giveItem, move, reroll, sell, seededRng, type SandboxState } from "@/lib/game/sandbox";
import { getLessons } from "@/lib/lessons";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const kit = toSandboxKit(lookup);
const screen = toDemoScreen(lookup)!;
const ctx = { kit, screen };

function start(plan: PracticePlan): SandboxState {
  return createSandbox(kit, plan.setup!, seededRng(plan.seed ?? 1));
}

/** Index of the first task not done, walking in order as the coach does. */
function progress(plan: PracticePlan, state: SandboxState | null, picked: string | null, first: SandboxState | null) {
  let i = 0;
  while (i < plan.tasks.length && plan.tasks[i].done(state, picked as never, first)) i++;
  return i;
}

describe("practice plans for the quick-start lessons", () => {
  it("every lesson has a plan built from the current set, with a legal start", () => {
    for (const lesson of getLessons("quick-start")) {
      const plan = practicePlan(lesson.id, ctx);
      expect(plan, lesson.id).not.toBeNull();
      expect(plan!.tasks.length).toBeGreaterThan(0);
      if (plan!.mode === "play") {
        const s = start(plan!);
        expect(s.board.length, lesson.id).toBeLessThanOrEqual(s.level);
        const spaces = new Set(s.board.map((p) => `${p.row}-${p.col}`));
        expect(spaces.size).toBe(s.board.length);
        expect(plan!.tasks[0].done(s, null, s), `${lesson.id} first task done at start`).toBe(false);
      } else {
        expect(plan!.tasks[0].done(null, null, null)).toBe(false);
      }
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
    const s1 = buy(s0, kit, 1);
    expect(progress(plan, s1, null, s0)).toBe(1);
    const slot = s1.bench.findIndex((p) => p?.stars === 2);
    const s2 = move(s1, { at: "bench", slot }, { at: "board", row: 1, col: 1 });
    expect(progress(plan, s2, null, s0)).toBe(2);
  });

  it("traits: fielding the bench unit switches the trait on, benching it switches it off", () => {
    const plan = practicePlan("traits", ctx)!;
    const s0 = start(plan);
    const s1 = move(s0, { at: "bench", slot: 0 }, { at: "board", row: 1, col: 3 });
    expect(plan.tasks[0].done(s1, null, s0)).toBe(true);
    expect(plan.tasks[1].done(s1, null, s0)).toBe(false);
    const s2 = move(s1, { at: "board", row: 1, col: 3 }, { at: "bench", slot: 5 });
    expect(plan.tasks[1].done(s2, null, s0)).toBe(true);
  });

  it("items: two parts on the carry make a finished item", () => {
    const plan = practicePlan("items", ctx)!;
    const s0 = start(plan);
    const carry = { at: "board", row: 3, col: 3 } as const;
    const s1 = giveItem(s0, kit, 0, carry);
    expect(progress(plan, s1, null, s0)).toBe(1);
    const s2 = giveItem(s1, kit, 0, carry);
    expect(progress(plan, s2, null, s0)).toBe(2);
  });

  it("level or reroll: buying XP levels up, then one more unit fits", () => {
    const plan = practicePlan("level-or-reroll", ctx)!;
    const s0 = start(plan);
    let s = s0;
    while (s.level === s0.level) s = buyXp(s, kit);
    expect(progress(plan, s, null, s0)).toBe(1);
    s = move(s, { at: "bench", slot: 0 }, { at: "board", row: 2, col: 3 });
    expect(progress(plan, s, null, s0)).toBe(2);
  });

  it("positioning: melee to the front row, ranged to the back row", () => {
    const plan = practicePlan("positioning", ctx)!;
    const s0 = start(plan);
    const s1 = move(s0, { at: "board", row: 3, col: 2 }, { at: "board", row: 0, col: 1 });
    expect(progress(plan, s1, null, s0)).toBe(1);
    const s2 = move(s1, { at: "board", row: 0, col: 4 }, { at: "board", row: 3, col: 5 });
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

  it("the cheat sheet's free round starts from the look-around moment", () => {
    const s = createSandbox(kit, freePlaySetup(screen), seededRng(1));
    expect(s.board).toHaveLength(screen.board.length);
    expect(s.level).toBe(screen.level);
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
});

