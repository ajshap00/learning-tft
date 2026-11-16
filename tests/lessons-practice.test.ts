import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { freePlaySetup, guarded, practicePlan, showsPartRow, startPart, type PracticePlan } from "@/content/lessons/practice";
import { allPieces, buy, buyXp, combine, createSandbox, giveItem, move, reroll, sell, seededRng, shopOddsFor, type Place, type SandboxState } from "@/lib/game/sandbox";
import { lossDamage, stageBaseDamage } from "@/lib/game/player-damage";
import { getLessons } from "@/lib/lessons";
import { getLevelling } from "@/lib/levelling";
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
    // (Lesson 7's Try it is a full level 6 board, whose later units stand on their saved spaces: lesson 9's level moment.)
    for (const id of ["gold", "items", "first-game-plan", "who-gets-the-item", "tempo-and-slamming", "shop-and-upgrades", "shop-odds"]) {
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

  it("lesson 1: after the player list, press the player in danger", () => {
    const plan = practicePlan("how-you-win", ctx)!;
    expect(plan.tasks).toHaveLength(2);
    const [list, danger] = plan.tasks;
    // The why line fits the picture: everyone started full, and it is a later round now.
    expect(list.why).toContain(`started with ${rules.startingHealth} health`);
    expect(list.why).toContain(screen.stage);
    const [lowest, second] = [...screen.players].sort((a, b) => a.health - b.health);
    expect(lowest.health, "one player clearly has the least health").toBeLessThan(second.health);
    expect(lowest.you).toBe(false);
    expect(danger.target).toBeUndefined();
    expect(danger.done(null, "players", null, null)).toBe(false);
    expect(danger.done(null, "players", null, { part: "players", player: lowest.name })).toBe(true);
    expect(danger.done(null, "players", null, { part: "players", player: second.name })).toBe(false);
    expect(danger.notQuite!(null, "players", null, { part: "players", player: second.name })).toBe(`That player has ${second.health} health. Look for a smaller number.`);
    expect(danger.notQuite!(null, "players", null, { part: "players", player: "You" })).toMatch(/^That's you, on \d+ health\./);
    expect(danger.notQuite!(null, "players", null, null)).toBeNull();
    expect(danger.notQuite!(null, "shop", null, { part: "shop" })).toBe("That's not the player list. Click a player in the list.");
    // One or two big losses (a full enemy team at your level left standing) would knock them out, as the praise says.
    const stage = Number(screen.stage.split("-")[0]);
    const losses = Math.ceil(lowest.health / lossDamage(stage, screen.level));
    expect(losses).toBeGreaterThanOrEqual(1);
    expect(losses).toBeLessThanOrEqual(2);
    expect(danger.praise).toContain(`${losses === 1 ? "one big loss" : "two big losses"} would knock this player out`);
    expect(danger.praise).toContain(`${lowest.health} health`);
    expect(danger.praise).toContain(`costs ${stageBaseDamage(stage)} health, plus ${rules.playerDamagePerUnit}`);
  });

  it("lesson 2: after the stage tracker, press the next round's icon and read its kind", () => {
    const plan = practicePlan("game-flow", ctx)!;
    expect(plan.tasks).toHaveLength(2);
    const [tracker, read] = plan.tasks;
    const next = screen.rounds.find((r) => r.when === "next")!;
    const now = screen.rounds.find((r) => r.when === "now")!;
    expect(read.target).toBeUndefined();
    expect(read.done(null, "stage", null, null)).toBe(false);
    expect(read.done(null, "stage", null, { part: "stage", round: next.name })).toBe(true);
    expect(read.done(null, "stage", null, { part: "stage", round: now.name })).toBe(false);
    expect(read.notQuite!(null, "stage", null, { part: "stage", round: now.name })).toMatch(/the gold one, the round you're in now/);
    expect(read.notQuite!(null, "board", null, { part: "board" })).toBe("That's not the stage tracker. Click an icon in the stage tracker.");
    // A press on the stage tracker away from the icons (its label, its clock) names no round, so it says nothing.
    expect(read.notQuite!(null, "stage", null, { part: "stage" })).toBeNull();
    expect(read.praise).toContain(`round ${next.name} comes next`);
    const kind = { fight: /fight against another player/, augment: /augment/, carousel: /carousel/, monster: /monster/, encounter: /encounter/ }[next.kind];
    expect(read.praise).toMatch(kind);
    // The first task's praise names no round kind, so it does not give the answer away.
    expect(tracker.praise).not.toMatch(/swords|monster|carousel|augment|fight/i);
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

  it("level or reroll: a full board and two pairs on the usual round for the next level, so leveling on pace is the move", () => {
    const plan = practicePlan("level-or-reroll", ctx)!;
    const s0 = start(plan);
    expect(plan.tasks).toHaveLength(1);
    expect(s0.board).toHaveLength(s0.level);
    // The round is the usual one for the next level (data/levelling.json).
    const next = getLevelling().normal.find((r) => r.level === s0.level + 1)!;
    expect(plan.frame?.stage).toBe(next.mixed.split(" or ")[0]);
    // Two pairs: one copy of each fights and the rest wait on the bench, so they tempt a roll.
    const benched = s0.bench.filter((p) => p !== null).map((p) => p!.unit.id);
    const kinds = [...new Set(benched)];
    expect(kinds).toHaveLength(2);
    for (const id of kinds) {
      expect(allPieces(s0).filter((p) => p.unit.id === id)).toHaveLength(rules.copiesToUpgrade - 1);
      expect(s0.board.some((p) => p.unit.id === id)).toBe(true);
      // The shop can show the third copy at this level.
      expect(shopOddsFor(s0.level, kit.rules)[kit.units.find((u) => u.id === id)!.cost - 1]).toBeGreaterThan(0);
    }
    // The first shop holds no third copy, so the choice is level or roll, not a cheap buy.
    for (const id of kinds) expect(s0.shop.some((u) => u?.id === id)).toBe(false);
    // Enough gold for either move, and one Buy XP reaches the next level.
    expect(s0.gold).toBeGreaterThanOrEqual(kit.rules.xpCost + kit.rules.rerollCost);
    const task = plan.tasks[0];
    expect(task.done(s0, null, s0)).toBe(false);
    expect(task.notQuite!(s0, null, s0)).toBeNull();

    // Leveling with the new slot still empty: not done yet.
    const leveled = buyXp(s0, kit);
    expect(leveled.level).toBe(s0.level + 1);
    expect(task.done(leveled, null, s0)).toBe(false);
    expect(task.notQuite!(leveled, null, s0)).toMatch(/new slot is empty/);
    // A second copy from the bench fills it: done, with the "when rolling wins" line in the praise.
    const slot = leveled.bench.findIndex((p) => p !== null);
    const fielded = move(leveled, { at: "bench", slot }, free(leveled, 3));
    expect(task.done(fielded, null, s0)).toBe(true);
    expect(task.praise).toMatch(/Rolling at your level wins instead on a board that stays there on purpose/);

    // Rolling first: not done, a "not quite" that points back to leveling, then leveling still finishes it.
    const rolled = reroll(s0, kit, seededRng(2));
    expect(task.done(rolled, null, s0)).toBe(false);
    expect(task.notQuite!(rolled, null, s0)).toMatch(/Pairs alone don't mean roll.*You still have gold to level\./);
    let broke = rolled;
    while (broke.gold >= kit.rules.rerollCost) broke = reroll(broke, kit, seededRng(3));
    expect(task.notQuite!(broke, null, s0)).toMatch(/Start over/);
    const thenLeveled = buyXp(rolled, kit);
    const thenSlot = thenLeveled.bench.findIndex((p) => p !== null);
    expect(task.done(move(thenLeveled, { at: "bench", slot: thenSlot }, free(thenLeveled, 3)), null, s0)).toBe(true);
  });

  it("positioning: melee to either front row, then the ranged carry guarded in the back rows", () => {
    const plan = practicePlan("positioning", ctx)!;
    const [front, back] = plan.tasks;
    const s0 = start(plan);
    const melee = s0.board.find((p) => !p.unit.ranged)!;
    const ranged = s0.board.find((p) => p.unit.ranged)!;
    expect(melee.row).toBe(3);
    expect(ranged.row).toBe(0);
    expect(front.notQuite!(s0, null, s0)).toBeNull();
    // A back-row move does not count, with a reason; row 2 (index 1) is a front row and counts.
    const stillBack = move(s0, placeOf(s0, melee.unit.id), { at: "board", row: 2, col: 2 });
    expect(front.done(stillBack, null, s0)).toBe(false);
    expect(front.notQuite!(stillBack, null, s0)).toMatch(/back rows/);
    const s1 = move(s0, placeOf(s0, melee.unit.id), { at: "board", row: 1, col: 1 });
    expect(progress(plan, s1, null, s0)).toBe(1);
    expect(back.notQuite!(s1, null, s0)).toBeNull();

    // Still in a front row: not yet.
    const frontRow = move(s1, placeOf(s1, ranged.unit.id), { at: "board", row: 1, col: 5 });
    expect(back.done(frontRow, null, s0)).toBe(false);
    expect(back.notQuite!(frontRow, null, s0)).toMatch(/front rows/);
    // Back corner on the other side from the tank, nothing in front: not yet, and no praise.
    const corner = move(s1, placeOf(s1, ranged.unit.id), { at: "board", row: 3, col: 6 });
    expect(guarded(corner, ranged.unit.id)).toBe(false);
    expect(back.done(corner, null, s0)).toBe(false);
    expect(back.notQuite!(corner, null, s0)).toMatch(/nothing guards it/);
    // Behind the tank, either back row: done.
    const behind = move(s1, placeOf(s1, ranged.unit.id), { at: "board", row: 3, col: 1 });
    expect(progress(plan, behind, null, s0)).toBe(2);
    const behindRow2 = move(s1, placeOf(s1, ranged.unit.id), { at: "board", row: 2, col: 2 });
    expect(back.done(behindRow2, null, s0)).toBe(true);
    // The natural first move, dropping the melee unit onto the ranged one, swaps them into a guarded pair.
    const swapped = move(s0, placeOf(s0, melee.unit.id), placeOf(s0, ranged.unit.id));
    expect(progress(plan, swapped, null, s0)).toBe(2);
  });

  it("guarded: a back-row carry with a melee unit in front of it, on the same side (a tank pulled back beside it does not count)", () => {
    const [tank, carry] = [example.early.pieces.find((p) => !p.unit.ranged)!.unit, example.early.pieces.find((p) => p.unit.ranged)!.unit];
    const at = (t: [number, number], c: [number, number]) =>
      createSandbox(kit, { gold: 0, level: 2, board: [{ unit: tank, row: t[0], col: t[1] }, { unit: carry, row: c[0], col: c[1] }] }, seededRng(1));
    expect(guarded(at([0, 3], [3, 3]), carry.id)).toBe(true); // straight behind
    expect(guarded(at([0, 3], [3, 4]), carry.id)).toBe(true); // next column
    expect(guarded(at([0, 0], [3, 2]), carry.id)).toBe(true); // same half
    expect(guarded(at([3, 5], [3, 6]), carry.id)).toBe(false); // a tank pulled back beside it (owner, 2026-11-16)
    expect(guarded(at([0, 1], [3, 6]), carry.id)).toBe(false); // the other side
    expect(guarded(at([0, 3], [3, 6]), carry.id)).toBe(false); // middle tank, far corner
    expect(guarded(at([3, 3], [2, 3]), carry.id)).toBe(false); // tank behind the carry
    expect(guarded(at([0, 3], [1, 3]), carry.id)).toBe(false); // carry in a front row
  });

  it("gold: find it, then buy the copy of a team unit and stay on the interest line", () => {
    const plan = practicePlan("gold", ctx)!;
    expect(plan.tasks).toHaveLength(2);
    const s0 = start(plan);
    const line = rules.interestPerGold;
    expect(s0.gold).toBeGreaterThan(line);
    expect(s0.gold).toBeLessThanOrEqual(line + 2);
    expect(s0.bench.every((p) => p === null)).toBe(true);
    expect(progress(plan, s0, "gold", s0)).toBe(1);
    const task = plan.tasks[1];
    // The shop holds exactly one card your team uses: a copy of a unit on the board, cheap enough to stay on the line.
    const copy = s0.shop.findIndex((u) => u !== null && s0.board.some((p) => p.unit.id === u.id));
    expect(copy).toBeGreaterThanOrEqual(0);
    expect(s0.shop.filter((u) => u !== null && s0.board.some((p) => p.unit.id === u.id))).toHaveLength(1);
    expect(s0.gold - s0.shop[copy]!.cost).toBeGreaterThanOrEqual(line);
    expect(task.instruction).toBe(`Buy the ${s0.shop[copy]!.name} copy and still end on ${line} gold or more.`);
    expect(task.notQuite!(s0, "gold", s0)).toBeNull();
    expect(task.praise).toMatch(new RegExp(`only what's above your last full ${line}, on something your team uses, and keep saving toward ${rules.maxInterestGold}`));
    // The copy works.
    expect(progress(plan, buy(s0, kit, copy), "gold", s0)).toBe(2);
    // A card that pairs with nothing, even one that keeps you on the line, is not the lesson.
    const stray = s0.shop.findIndex((u, i) => u !== null && i !== copy && s0.gold - u.cost >= line);
    expect(stray).toBeGreaterThanOrEqual(0);
    const sStray = buy(s0, kit, stray);
    expect(progress(plan, sStray, "gold", s0)).toBe(1);
    expect(task.notQuite!(sStray, "gold", s0)).toMatch(new RegExp(`${s0.shop[stray]!.name} pairs with nothing you own.*Then buy the ${s0.shop[copy]!.name}`));
    // A pricier card drops below: not quite, with the reason and selling back as the way out.
    const dear = s0.shop.findIndex((u) => u !== null && s0.gold - u.cost < line);
    expect(dear).toBeGreaterThanOrEqual(0);
    const s1 = buy(s0, kit, dear);
    expect(progress(plan, s1, "gold", s0)).toBe(1);
    expect(task.notQuite!(s1, "gold", s0)).toMatch(new RegExp(`under ${line}.*Sell ${s0.shop[dear]!.name} to get its gold back`));
    // Selling it back, then buying the copy, finishes it.
    const s2 = sell(s1, kit, placeOf(s1, s0.shop[dear]!.id));
    expect(task.notQuite!(s2, "gold", s0)).toBeNull();
    // Buying and selling back is not the lesson: nothing bought is held, so it does not count.
    expect(progress(plan, s2, "gold", s0)).toBe(1);
    expect(progress(plan, buy(s2, kit, copy), "gold", s0)).toBe(2);
    // A reroll spends gold that does not come back.
    expect(task.notQuite!(reroll(s0, kit, seededRng(2)), "gold", s0)).toMatch(/Start over/);
  });

  it("first game plan: a walk of moments whose plan fields are the first moment's (tests/lessons-first-game.test.ts)", () => {
    const plan = practicePlan("first-game-plan", ctx)!;
    expect(plan.moments?.length).toBe(6);
    expect(plan.tasks).toBe(plan.moments![0].variants[0].tasks);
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
          expect(task.hint, lesson.id).toMatch(/row of part buttons/);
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
