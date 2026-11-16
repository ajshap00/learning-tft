import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { endRoundReply, guarded, interestFor, practicePlan, type Moment, type PracticePlan } from "@/content/lessons/practice";
import { framePractice, healthAt, nextRound, stageForLevel } from "@/lib/game/practice-frame";
import { fightRoundsBefore, healthProblem, healthRange, stageBaseDamage } from "@/lib/game/player-damage";
import { allPieces, buy, buyXp, createSandbox, giveItem, move, reroll, seededRng, type Place, type SandboxState } from "@/lib/game/sandbox";
import { getLevelling } from "@/lib/levelling";
import { getLessons } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const kit = toSandboxKit(lookup);
const screen = toDemoScreen(lookup)!;
const example = getLessonArt().boards.practice!;
const ctx = { kit, screen, example };
const plan = practicePlan("first-game-plan", ctx)!;
const moments = plan.moments ?? [];
const moment = (id: string): Moment => moments.find((m) => m.id === id)!;

function start(p: PracticePlan): SandboxState {
  return createSandbox(kit, p.setup!, seededRng(p.seed ?? 1));
}

/** Where a unit stands (board first, then bench). */
function placeOf(s: SandboxState, unitId: string): Place {
  const onBoard = s.board.find((p) => p.unit.id === unitId);
  if (onBoard) return { at: "board", row: onBoard.row, col: onBoard.col };
  const slot = s.bench.findIndex((p) => p?.unit.id === unitId);
  if (slot < 0) throw new Error(`${unitId} is not owned`);
  return { at: "bench", slot };
}

const free = (s: SandboxState, row: number, cols = [3, 2, 4, 1, 5, 0, 6]): Place => ({
  at: "board",
  row,
  col: cols.find((c) => !s.board.some((p) => p.row === row && p.col === c))!,
});
const shopSlot = (s: SandboxState, unitId: string) => s.shop.findIndex((u) => u?.id === unitId);
const reply = (p: PracticePlan, now: SandboxState, s0: SandboxState) => endRoundReply(p, now, s0);
const stars = (s: SandboxState, unitId: string) => Math.max(0, ...allPieces(s).filter((p) => p.unit.id === unitId).map((p) => p.stars));

describe("lesson 9: one game in six moments", () => {
  it("builds all six moments from the current set, in game order, each with a legal start", () => {
    expect(moments.map((m) => m.id)).toEqual(["opening", "first-items", "save-or-spend", "level-or-roll", "position", "late-game"]);
    expect(plan.setup).toBe(moments[0].variants[0].setup);
    let last = 0;
    for (const m of moments) {
      for (const v of m.variants) {
        const s = start(v);
        expect(s.board.length, m.id).toBeLessThanOrEqual(s.level);
        expect(new Set(s.board.map((p) => `${p.row}-${p.col}`)).size, m.id).toBe(s.board.length);
        expect(v.tasks.length, m.id).toBeGreaterThan(0);
        expect(v.tasks[0].done(s, null, s), `${m.id} done at start`).toBe(false);
        const stage = framePractice(screen, v.setup!.level, v.frame).stage;
        expect(Number(stage.split("-")[0]), m.id).toBeGreaterThanOrEqual(last);
        last = Number(stage.split("-")[0]);
      }
    }
    expect(moment("save-or-spend").variants).toHaveLength(2);
    expect(moment("level-or-roll").variants).toHaveLength(2);
  });

  it("words every moment with the owner's terms: components, no exclamation marks or dashes", () => {
    for (const m of moments)
      for (const v of m.variants)
        for (const t of v.tasks) {
          const text = [t.instruction, t.why ?? "", t.hint, t.praise].join(" ");
          expect(text, m.id).not.toMatch(/\bparts?\b|item part|!|—/);
        }
  });

  it("moment 1: buy the third copy for a 2-star, then field the unit that switches on the trait", () => {
    const p = moment("opening").variants[0];
    const s0 = start(p);
    const copy = s0.bench.find(Boolean)!.unit;
    const joinerSlot = s0.shop.findIndex((u, i) => u && i !== shopSlot(s0, copy.id) && p.tasks[1].instruction.includes(u.name));
    expect(joinerSlot).toBeGreaterThanOrEqual(0);
    // A stray buy is answered: it pairs with nothing.
    const straySlot = s0.shop.findIndex((u, i) => u && i !== joinerSlot && u.id !== copy.id);
    const stray = buy(s0, kit, straySlot);
    expect(p.tasks[0].notQuite!(stray, null, s0)).toMatch(/pairs with nothing you own/);
    let s = buy(s0, kit, shopSlot(s0, copy.id));
    expect(stars(s, copy.id)).toBe(2);
    expect(p.tasks[0].done(s, null, s0)).toBe(true);
    expect(p.tasks[1].done(s, null, s0)).toBe(false);
    const joiner = s0.shop[joinerSlot]!;
    s = buy(s, kit, joinerSlot);
    s = move(s, placeOf(s, joiner.id), free(s, 0));
    expect(p.tasks[1].done(s, null, s0)).toBe(true);
    expect(p.tasks[1].praise).toContain(`costs ${stageBaseDamage(2)} health, plus ${rules.playerDamagePerUnit}`);
    expect(framePractice(screen, s0.level, p.frame).stage.startsWith("2-")).toBe(true);
  });

  it("moment 2: components split over two units are answered; two on one unit make the item", () => {
    const p = moment("first-items").variants[0];
    const s0 = start(p);
    expect(s0.items).toHaveLength(4);
    expect(p.tasks[0].instruction).toMatch(/four components/);
    const [a, b] = s0.board;
    let split = giveItem(s0, kit, 0, { at: "board", row: a.row, col: a.col });
    split = giveItem(split, kit, 0, { at: "board", row: b.row, col: b.col });
    expect(p.tasks[0].done(split, null, s0)).toBe(false);
    expect(p.tasks[0].notQuite!(split, null, s0)).toMatch(/join only on the same unit/);
    let s = giveItem(s0, kit, 0, { at: "board", row: a.row, col: a.col });
    s = giveItem(s, kit, 0, { at: "board", row: a.row, col: a.col });
    expect(p.tasks[0].done(s, null, s0)).toBe(true);
    expect(framePractice(screen, s0.level, p.frame).stage).toBe(`2-${rules.carouselRound + 1}`);
  });

  it("moment 3 on high health: saving (or spending only above the last full step) is right, dropping a step is not", () => {
    const p = moment("save-or-spend").variants[0];
    const s0 = start(p);
    expect(s0.gold).toBe(rules.maxInterestGold - rules.xpCost);
    const hold = reply(p, s0, s0);
    expect(hold.notQuite).toBeNull();
    expect(hold.well).toContain(`+${interestFor(s0.gold)} interest`);
    const cheap = s0.shop.findIndex((u) => u !== null && s0.gold - u.cost >= Math.floor(s0.gold / rules.interestPerGold) * rules.interestPerGold);
    expect(reply(p, buy(s0, kit, cheap), s0).notQuite).toBeNull();
    // A roll that keeps the step still has no purpose here: nothing pairs on high health in stage 3.
    expect(reply(p, reroll(s0, kit, seededRng(1)), s0).notQuite).toMatch(/little to finish/);
    let rolled = s0;
    for (let i = 0; i < 4; i++) rolled = reroll(rolled, kit, seededRng(i + 1));
    const r = reply(p, rolled, s0);
    expect(r.notQuite).toMatch(/gave up 1 interest/);
    expect(r.notQuite).toContain(`costs ${stageBaseDamage(3)} health`);
  });

  it("moment 3's twist after a losing streak: holding is the weaker move, spending for an upgrade is right", () => {
    const p = moment("save-or-spend").variants[1];
    expect(moment("save-or-spend").twist?.[0]).toBe("Same moment after a losing streak");
    const s0 = start(p);
    const framed = framePractice(screen, s0.level, p.frame);
    const you = framed.players.find((x) => x.you)!;
    // Worked out from the lowest health the damage rules allow by then (this stage's fights lost), kept clear of it, and
    // lower than every made-up player's row.
    const lostThisStage = "L".repeat(fightRoundsBefore(framed.stage).filter((f) => f.stage === 3).length);
    expect(you.health).toBeGreaterThan(healthRange(framed.stage, lostThisStage).min);
    expect(healthProblem(framed.stage, you.health, lostThisStage)).toBeNull();
    expect(framed.players.filter((x) => !x.you).every((x) => x.health > you.health)).toBe(true);
    expect(framed.streakKind).toBe("loss");
    expect(reply(p, s0, s0).notQuite).toMatch(/knock you out/);
    // The fixed rerolls show copies of the cheapest unit on the board, so two rerolls and two buys make a 2-star in every set.
    const cheap = [...s0.board].sort((a, b) => a.unit.cost - b.unit.cost)[0].unit;
    let s = s0;
    for (let i = 0; i < 2; i++) {
      s = reroll(s, kit, seededRng(i + 3));
      s = buy(s, kit, shopSlot(s, cheap.id));
    }
    expect(stars(s, cheap.id)).toBe(2);
    expect(reply(p, s, s0).notQuite).toBeNull();
    // A level up with nobody new on the board is answered: the slot is empty.
    let up = s0;
    while (up.level === s0.level) up = buyXp(up, kit);
    expect(reply(p, up, s0).notQuite).toMatch(/new slot is empty/);
    // Gold spent with nothing gained is answered too.
    expect(reply(p, reroll(s0, kit, seededRng(2)), s0).notQuite).toMatch(/didn't make your board stronger/);
  });

  it("moment 4, two pairs: leveling on pace is right, with a roll or two from the gold above full interest; rolling at 6 instead is weaker", () => {
    const p = moment("level-or-roll").variants[0];
    const s0 = start(p);
    expect(s0.gold).toBe(rules.maxInterestGold + rules.xpCost * 2);
    expect(reply(p, s0, s0).notQuite).toMatch(/usual round for level 7/);
    // One Buy XP reaches level 7 and leaves gold above full interest.
    const up = buyXp(s0, kit);
    expect(up.level).toBe(s0.level + 1);
    expect(up.gold).toBeGreaterThan(rules.maxInterestGold);
    expect(reply(p, up, s0).notQuite).toMatch(/new slot is empty/);
    const pair = s0.bench.find(Boolean)!.unit;
    const fielded = move(up, { at: "bench", slot: up.bench.findIndex((x) => x?.unit.id === pair.id) }, free(up, 1));
    const good = reply(p, fielded, s0);
    expect(good.notQuite).toBeNull();
    expect(good.well).toMatch(/on pace/);
    expect(good.well).toMatch(/Pairs alone don't call for a roll/);
    // A roll or two with the gold above full interest is still fine, and a found copy can be bought.
    let two = reroll(fielded, kit, seededRng(1));
    two = reroll(two, kit, seededRng(2));
    expect(reply(p, two, s0).notQuite).toBeNull();
    let more = two;
    for (let i = 0; i < 3; i++) more = reroll(more, kit, seededRng(i + 3));
    expect(reply(p, more, s0).notQuite).toMatch(/roll or two/);
    // Buying a copy the rolls show is fine: only experience and rolls count against the gold above full interest.
    // (The other pair's bench copy stays benched, so its 2-star keeps the new slot filled.)
    const other = s0.bench.filter(Boolean).find((x) => x!.unit.id !== pair.id)!.unit;
    let bought = reroll(reroll(fielded, kit, seededRng(1)), kit, seededRng(2));
    bought = buy(bought, kit, shopSlot(bought, other.id));
    expect(stars(bought, other.id)).toBe(2);
    expect(bought.gold).toBeLessThan(rules.maxInterestGold);
    expect(reply(p, bought, s0).notQuite).toBeNull();
    // A second Buy XP plus two rolls spends more than the gold above full interest.
    let ahead = reroll(buyXp(fielded, kit), kit, seededRng(1));
    ahead = reroll(ahead, kit, seededRng(2));
    expect(reply(p, ahead, s0).notQuite).toMatch(/roll or two/);
    // Rolling at 6 without leveling, even when it finds a copy, is the weaker move.
    let s = reroll(s0, kit, seededRng(1));
    s = buy(s, kit, shopSlot(s, pair.id));
    expect(stars(s, pair.id)).toBe(2);
    expect(reply(p, s, s0).notQuite).toMatch(/Pairs alone don't mean roll/);
  });

  it("moment 4, a unit that would switch on a trait: level up and field it", () => {
    const p = moment("level-or-roll").variants[1];
    const s0 = start(p);
    const unit = s0.bench.find(Boolean)!.unit;
    const up = buyXp(s0, kit);
    expect(up.level).toBe(s0.level + 1);
    expect(reply(p, up, s0).notQuite).toMatch(/Move .* onto the board/);
    const fielded = move(up, placeOf(up, unit.id), free(up, 1));
    expect(reply(p, fielded, s0).notQuite).toBeNull();
    expect(reply(p, reroll(s0, kit, seededRng(1)), s0).notQuite).toMatch(/usual round for level 7/);
    expect(reply(p, s0, s0).notQuite).toMatch(/board is full/);
  });

  it("moment 5: tank in front, carry in the back on the far side and guarded; each weaker layout is answered", () => {
    const p = moment("position").variants[0];
    const s0 = start(p);
    expect(p.enemySide).toBeDefined();
    const far = p.enemySide === "left" ? [6, 5, 4] : [0, 1, 2];
    const near = p.enemySide === "left" ? [0, 1, 2] : [6, 5, 4];
    const carry = example.final.pieces.find((x) => x.unit.id === example.carryId)!.unit;
    const tank = example.final.pieces.find((x) => x.unit.id === example.tankId)!.unit;
    expect(reply(p, s0, s0).notQuite).toMatch(/main tank/);
    // Carry to the far back corner, tank left behind: no guard.
    const lonely = move(s0, placeOf(s0, carry.id), free(s0, 3, far));
    expect(guarded(lonely, carry.id)).toBe(false);
    expect(reply(p, lonely, s0).notQuite).toMatch(/main tank/);
    const front = move(lonely, placeOf(lonely, tank.id), free(lonely, 1, far));
    expect(reply(p, front, s0).notQuite).toBeNull();
    // Carry in the back on the marked side: answered with the side.
    const wrongSide = move(move(s0, placeOf(s0, tank.id), free(s0, 1, far)), placeOf(s0, carry.id), { at: "board", row: 2, col: near[0] });
    expect(reply(p, wrongSide, s0).notQuite).toMatch(/side their strongest units will attack/);
    // Tank in front but on the marked side, carry far back: nothing guards it.
    const apart0 = move(s0, placeOf(s0, carry.id), free(s0, 3, far));
    const apart = move(apart0, placeOf(apart0, tank.id), { at: "board", row: 1, col: 3 });
    expect(guarded(apart, carry.id)).toBe(false);
    expect(reply(p, apart, s0).notQuite).toMatch(/Nothing guards/);
  });

  it("moment 6: at low health in stage 5, spend to make the carry and the main tank 2-star", () => {
    const p = moment("late-game").variants[0];
    const s0 = start(p);
    const carry = example.carryId;
    const tank = example.tankId!;
    expect(s0.gold).toBeGreaterThan(rules.maxInterestGold);
    expect(framePractice(screen, s0.level, p.frame).stage.startsWith("5-")).toBe(true);
    expect(reply(p, s0, s0).notQuite).toMatch(/wasted/);
    let s = buy(s0, kit, shopSlot(s0, tank));
    expect(stars(s, tank)).toBe(2);
    expect(reply(p, s, s0).notQuite).toMatch(/still 1-star/);
    s = reroll(s, kit, seededRng(1));
    s = buy(s, kit, shopSlot(s, carry));
    expect(stars(s, carry)).toBe(2);
    expect(reply(p, s, s0).notQuite).toBeNull();
  });
});

describe("the practice round's frame from its own moment", () => {
  it("puts a level at the round after its usual one, and stage 1 levels on stage 1's free experience", () => {
    const rows = getLevelling().normal;
    expect(stageForLevel(2)).toBe("1-2");
    expect(stageForLevel(3)).toBe("1-3");
    for (const row of rows) expect(stageForLevel(row.level)).toBe(nextRound(row.mixed.split(" or ")[0]));
    expect(nextRound(`2-${Math.max(rules.carouselRound, rules.monsterRound)}`)).toBe("3-1");
    expect(nextRound(`1-${rules.stageOneRounds}`)).toBe("2-1");
  });

  it("moves your row, the other players, the stage bar and the streak to the moment", () => {
    const f = framePractice(screen, 2, {});
    expect(f.stage).toBe("1-2");
    expect(f.rounds.find((r) => r.when === "now")?.name).toBe("1-2");
    // No player fights in stage 1, so nobody has lost health yet.
    expect(f.players.every((p) => p.health === rules.startingHealth)).toBe(true);
    const you = f.players.find((p) => p.you)!;
    expect(you.level).toBe(2);
    expect(f.players.filter((p) => p.next)).toHaveLength(1);
    expect(f.winStreak).toBe(0);
    const low = framePractice(screen, 6, { stage: "3-3", health: 20, lost: true });
    expect(low.players.find((p) => p.you)!.health).toBe(20);
    expect(low.streakKind).toBe("loss");
    expect(low.rounds.filter((r) => r.result === "lost").length).toBe(low.winStreak);
    for (const p of low.players.filter((x) => !x.you)) expect(p.level).toBeLessThanOrEqual(rules.maxLevel);
    // Health scales by round: nobody has lost any before the first player fight, the picture's own round keeps its health.
    expect(healthAt(50, "2-1", screen.stage)).toBe(rules.startingHealth);
    expect(healthAt(50, screen.stage, screen.stage)).toBe(50);
    // Fights shown won cost your row nothing: at 2-2 after a won 2-1 you still have every point.
    const won = framePractice(screen, 3, { stage: "2-2" });
    expect(won.players.find((p) => p.you)!.health).toBe(rules.startingHealth);
    for (const p of won.players) expect(healthProblem("2-2", p.health, p.you ? "W" : ""), p.name).toBeNull();
  });

  it("gives every lesson's Try it a stage that fits its own level", () => {
    for (const lesson of getLessons("quick-start")) {
      const p = practicePlan(lesson.id, ctx);
      if (!p || p.mode !== "play" || !p.setup) continue;
      const f = framePractice(screen, p.setup.level, p.frame);
      expect(f.players.find((x) => x.you)!.level, lesson.id).toBe(p.setup.level);
      if (!p.frame?.stage) expect(f.stage, lesson.id).toBe(stageForLevel(p.setup.level));
    }
  });
});
