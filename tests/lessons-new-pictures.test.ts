import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { augmentRoundList, cardFor, fitOf, KINDS, SITUATIONS } from "@/lib/lessons/augment-choice";
import { FIXES, fallenIn, fixVerdict, reviewBoard } from "@/lib/lessons/fight-review";
import { damageFit } from "@/lib/game/item-fit";
import { finalPiece } from "@/lib/lessons/example-boards";
import { pickExamples } from "@/lib/lessons/example-needs";
import { give, handoutItems, handoutTeam, summarise, verdictFor, type Handout } from "@/lib/lessons/item-handout";
import { PART_ARRIVES_AFTER, ROUNDS, healthTrack, itemInRound, resultsOf, slamFromCarry, winsOf } from "@/lib/lessons/slam-or-wait";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { teachingBoards } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const catalog = getCatalog(lookup);
const parts = catalog.components.filter((c) => c.imageUrl);
const boards = pickExamples(teachingBoards(lookup), parts);
const cap = rules.itemsPerUnit;

describe("item hand-out picture", () => {
  const board = boards["item-handout"]!;
  const team = handoutTeam(board)!;
  const items = handoutItems(board);
  const carry = team.find((m) => m.role === "carry")!;
  const tank = team.find((m) => m.role === "tank")!;
  const other = team.find((m) => m.role === "other")!;
  const off = items.find((i) => i.item.statKind === "offensive")!;
  const def = items.find((i) => i.item.statKind === "defensive")!;

  it("shows the recommended board on its saved spaces, carry and tank first", () => {
    expect(team.map((m) => m.role).slice(0, 2)).toEqual(["carry", "tank"]);
    expect(team).toHaveLength(board.final.pieces.length);
    for (const m of team) {
      const saved = finalPiece(board, m.unit.id)!;
      expect([m.row, m.col, m.stars]).toEqual([saved.row, saved.col, saved.stars]);
    }
  });

  it("puts the carry's and the tank's saved items on the bench, each copy once", () => {
    const want = [...finalPiece(board, board.carryId)!.items, ...finalPiece(board, board.tankId)!.items].map((i) => i.id).sort();
    expect(items.map((i) => i.item.id).sort()).toEqual(want);
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
  });

  it("calls the saved build right: every carry item good on the carry, every tank item good on the tank", () => {
    const carryItems = finalPiece(board, board.carryId)!.items;
    const tankItems = finalPiece(board, board.tankId)!.items;
    for (const item of carryItems) expect(verdictFor(item, carry, 0, cap).tone).toBe("good");
    for (const item of tankItems) expect(verdictFor(item, tank, 0, cap).tone).toBe("good");
  });

  it("points a mismatch to the other unit and caps a full unit", () => {
    expect(verdictFor(def.item, carry, 0, cap).text).toMatch(/helps your main tank more/);
    expect(verdictFor(off.item, tank, 0, cap).text).toMatch(/helps your carry more/);
    expect(verdictFor(off.item, other, 0, cap).tone).toBe("okay");
    expect(verdictFor(off.item, carry, cap, cap).tone).toBe("full");
    expect(damageFit(off.item, carry.unit)).not.toBe("mismatch");
  });

  it("says when a damage item does not suit the carry's role", () => {
    const attackCarry = { ...carry, unit: { ...carry.unit, role: { damage: "attack" as const, job: "marksman" as const } } };
    const apItem = { ...off.item, name: "Test Rod", statWords: ["ability power"] };
    const v = verdictFor(apItem, attackCarry, 0, cap);
    expect(v.tone).toBe("okay");
    expect(v.text).toMatch(/ability power.*Attack Marksman/);
  });

  it("enforces the item cap and gives each bench item once", () => {
    let h: Handout = {};
    for (const item of items) h = give(h, item.key, carry.unit.id, cap);
    expect(h[carry.unit.id]).toHaveLength(cap);
    expect(give(h, items[0].key, tank.unit.id, cap)).toBe(h);
  });

  it("counts stacked, spread and matched items", () => {
    let h: Handout = {};
    h = give(h, off.key, carry.unit.id, cap);
    h = give(h, def.key, tank.unit.id, cap);
    h = give(h, items.find((i) => i.key !== off.key && i.item.statKind === "offensive")!.key, other.unit.id, cap);
    expect(summarise(h, team, items)).toEqual({ stacked: 2, spread: 1, matched: 2, given: 3 });
  });
});

describe("slam-or-wait picture", () => {
  const board = boards["slam-or-wait"]!;
  const carry = finalPiece(board, board.carryId)!;
  const recommended = carry.unit.recommendedItems ?? [];
  const example = slamFromCarry(carry.items, recommended, parts)!;

  it("waits for an item on the carry's saved build and slams a weaker one from its recommended list, sharing a part", () => {
    expect(example).not.toBeNull();
    const [keep, other] = example.parts;
    expect(carry.items.map((i) => i.id)).toContain(example.waited.id);
    const rank = (id: string) => recommended.findIndex((r) => r.id === id);
    expect(rank(example.slammed.id)).toBeGreaterThan(rank(example.waited.id));
    expect(example.slammed.recipe!.map((p) => p.id).sort()).toEqual([keep.id, other.id].sort());
    expect(example.waited.recipe!.map((p) => p.id).sort()).toEqual([keep.id, example.arriving.id].sort());
    expect(example.arriving.id).not.toBe(other.id);
  });

  it("the slammed path wins more and keeps more health; waiting builds later", () => {
    expect(resultsOf("slam")).toHaveLength(ROUNDS);
    expect(winsOf("slam")).toBeGreaterThan(winsOf("wait"));
    const slam = healthTrack("slam", rules.startingHealth);
    const wait = healthTrack("wait", rules.startingHealth);
    expect(slam[ROUNDS - 1]).toBeGreaterThan(wait[ROUNDS - 1]);
    expect(itemInRound("slam", 1)).toBe("slammed");
    expect(itemInRound("wait", PART_ARRIVES_AFTER)).toBeNull();
    expect(itemInRound("wait", PART_ARRIVES_AFTER + 1)).toBe("waited");
    // Once the waited item is built, the waiting path stops losing.
    expect(resultsOf("wait").slice(PART_ARRIVES_AFTER).every((r) => r === "win")).toBe(true);
  });

  it("is the same every time", () => {
    expect(slamFromCarry(carry.items, recommended, parts)?.slammed.id).toBe(example.slammed.id);
    expect(healthTrack("wait", 100)).toEqual(healthTrack("wait", 100));
  });
});

describe("fight review picture", () => {
  const example = boards["fight-review"]!;
  const spare = catalog.units.filter((u) => !u.ranged && !example.final.pieces.some((p) => p.unit.id === u.id));
  const board = reviewBoard(example, spare)!;

  it("is the recommended board on its saved spaces, with a tank, a carry and an enemy on a free space by the carry", () => {
    expect(board.pieces).toHaveLength(example.final.pieces.length);
    for (const p of board.pieces) {
      const saved = finalPiece(example, p.unit.id)!;
      expect([p.row, p.col]).toEqual([saved.row, saved.col]);
    }
    expect(board.pieces.filter((p) => p.role === "tank")).toHaveLength(1);
    expect(board.pieces.filter((p) => p.role === "carry")).toHaveLength(1);
    expect(board.enemy).not.toBeNull();
    expect(board.pieces.some((p) => p.row === board.enemy!.row && p.col === board.enemy!.col)).toBe(false);
    expect(board.pieces.some((p) => p.unit.id === board.enemy!.unit.id)).toBe(false);
  });

  it("drops the front line in one case and the carry in the other", () => {
    const front = fallenIn("front-fell", board);
    const back = fallenIn("back-fell", board);
    expect(board.pieces.filter((p) => front.has(p.unit.id)).every((p) => p.row <= 1)).toBe(true);
    const carry = board.pieces.find((p) => p.role === "carry")!;
    expect(front.has(carry.unit.id)).toBe(false);
    expect([...back]).toEqual([carry.unit.id]);
  });

  it("has exactly one right fix per case", () => {
    for (const fixes of Object.values(FIXES)) expect(fixes.filter((f) => f.correct)).toHaveLength(1);
    expect(fixVerdict("front-fell", "tougher-front")?.correct).toBe(true);
    expect(fixVerdict("back-fell", "protect-carry")?.correct).toBe(true);
    expect(fixVerdict("back-fell", "front-item")?.correct).toBe(false);
  });
});

describe("augment choice picture", () => {
  it("each situation has one best kind, and an off-plan card never fits", () => {
    const best = { low: "combat", ahead: "economy", trait: "plan" } as const;
    for (const s of SITUATIONS) {
      const fits = KINDS.map((k) => fitOf(s.id, cardFor(k, 0)));
      expect(fits.filter((f) => f.fit === "best")).toHaveLength(1);
      expect(fitOf(s.id, cardFor(best[s.id], 0)).fit).toBe("best");
      expect(fitOf(s.id, cardFor("plan", 1)).fit).toBe("poor");
    }
  });

  it("a reroll swaps a card for another of its kind", () => {
    for (const k of KINDS) {
      expect(cardFor(k, 1).kind).toBe(k);
      expect(cardFor(k, 1).text).not.toBe(cardFor(k, 0).text);
      expect(cardFor(k, 2).text).toBe(cardFor(k, 0).text);
    }
  });

  it("reads the augment rounds from the rules text", () => {
    expect(augmentRoundList(rules.augmentRounds).length).toBeGreaterThanOrEqual(1);
    expect(augmentRoundList("2-1, 3-2 and 4-2")).toEqual(["2-1", "3-2", "4-2"]);
  });
});
