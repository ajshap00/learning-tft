import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { augmentRoundList, cardFor, fitOf, KINDS, SITUATIONS } from "@/lib/lessons/augment-choice";
import { FIXES, fallenIn, fixVerdict, reviewBoard } from "@/lib/lessons/fight-review";
import { damageFit, itemDamageLean } from "@/lib/game/item-fit";
import { give, handoutItems, handoutTeam, summarise, verdictFor, type Handout } from "@/lib/lessons/item-handout";
import { PART_ARRIVES_AFTER, ROUNDS, healthTrack, itemInRound, resultsOf, slamExample, winsOf } from "@/lib/lessons/slam-or-wait";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { toDemoScreen } from "@/lib/sets/demo-screen";

const lookup = getSetLookup(currentSetNumber())!;
const catalog = getCatalog(lookup);
const demo = toDemoScreen(lookup)!;
const teamUnits = demo.board.map((b) => b.unit);
const cap = rules.itemsPerUnit;

describe("item hand-out picture", () => {
  const team = handoutTeam(teamUnits)!;
  const items = handoutItems(catalog.recipes);
  const carry = team.find((m) => m.role === "carry")!;
  const tank = team.find((m) => m.role === "tank")!;
  const other = team.find((m) => m.role === "other")!;
  const off = items.find((i) => i.statKind === "offensive" && damageFit(i, carry.unit) !== "mismatch")!;
  const def = items.find((i) => i.statKind === "defensive")!;

  it("picks one ranged carry, one melee tank and a few others by data", () => {
    expect(carry.unit.ranged).toBe(true);
    expect(tank.unit.ranged).toBe(false);
    expect(carry.row).toBe(3);
    expect(tank.row).toBe(0);
    const others = team.filter((m) => m.role === "other");
    expect(others.length).toBeGreaterThanOrEqual(2);
    expect(others.length).toBeLessThanOrEqual(3);
    expect(new Set(team.map((m) => `${m.row}-${m.col}`)).size).toBe(team.length);
    expect(handoutTeam(teamUnits.filter((u) => u.ranged))).toBeNull();
  });

  it("puts about five finished items on the bench, all offensive or all defensive", () => {
    expect(items).toHaveLength(5);
    expect(items.filter((i) => i.statKind === "offensive")).toHaveLength(3);
    expect(items.filter((i) => i.statKind === "defensive")).toHaveLength(2);
    expect(items.every((i) => i.imageUrl && !i.isComponent)).toBe(true);
  });

  it("praises a matching hand-out and points a mismatch to the other unit", () => {
    expect(verdictFor(off, carry, 0, cap).tone).toBe("good");
    expect(verdictFor(def, tank, 0, cap).tone).toBe("good");
    expect(verdictFor(def, carry, 0, cap).text).toMatch(/helps your main tank more/);
    expect(verdictFor(off, tank, 0, cap).text).toMatch(/helps your carry more/);
    expect(verdictFor(off, other, 0, cap).tone).toBe("okay");
    expect(verdictFor(off, carry, cap, cap).tone).toBe("full");
  });

  it("offers an attack item and an ability power item, and says when a damage item does not suit the carry's role", () => {
    const leans = items.map((i) => itemDamageLean(i));
    expect(leans).toContain("attack");
    expect(leans).toContain("magic");
    const attackCarry = { ...carry, unit: { ...carry.unit, role: { damage: "attack" as const, job: "marksman" as const } } };
    const apItem = { ...off, name: "Test Rod", statWords: ["ability power"] };
    const v = verdictFor(apItem, attackCarry, 0, cap);
    expect(v.tone).toBe("okay");
    expect(v.text).toMatch(/ability power.*Attack Marksman/);
  });

  it("enforces the item cap and gives each item once", () => {
    let h: Handout = {};
    for (const item of items) h = give(h, item.id, carry.unit.id, cap);
    expect(h[carry.unit.id]).toHaveLength(cap);
    expect(give(h, items[0].id, tank.unit.id, cap)).toBe(h);
  });

  it("counts stacked, spread and matched items", () => {
    let h: Handout = {};
    h = give(h, off.id, carry.unit.id, cap);
    h = give(h, def.id, tank.unit.id, cap);
    h = give(h, items.find((i) => i.id !== off.id && i.statKind === "offensive")!.id, other.unit.id, cap);
    expect(summarise(h, team, items)).toEqual({ stacked: 2, spread: 1, matched: 2, given: 3 });
  });
});

describe("slam-or-wait picture", () => {
  const example = slamExample(catalog.components, catalog.recipes)!;

  it("finds two parts, what they make now, and a later part for a different item", () => {
    expect(example).not.toBeNull();
    const [keep, other] = example.parts;
    expect(example.slammed.recipe!.map((p) => p.id).sort()).toEqual([keep.id, other.id].sort());
    expect(example.waited.recipe!.map((p) => p.id).sort()).toEqual([keep.id, example.arriving.id].sort());
    expect(example.arriving.id).not.toBe(other.id);
    expect(example.waited.id).not.toBe(example.slammed.id);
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
    expect(slamExample(catalog.components, catalog.recipes)?.slammed.id).toBe(example.slammed.id);
    expect(healthTrack("wait", 100)).toEqual(healthTrack("wait", 100));
  });
});

describe("fight review picture", () => {
  const board = reviewBoard(teamUnits, [...demo.bench, ...demo.shop, ...catalog.units])!;

  it("stands melee in front, ranged behind, with a tank, a carry and an enemy beside the carry", () => {
    expect(board.pieces.filter((p) => p.role === "tank")).toHaveLength(1);
    expect(board.pieces.filter((p) => p.role === "carry")).toHaveLength(1);
    for (const p of board.pieces) expect(p.unit.ranged ? p.row === 3 : p.row === 0).toBe(true);
    expect(board.enemy).not.toBeNull();
    expect(board.pieces.some((p) => p.unit.id === board.enemy!.unit.id)).toBe(false);
  });

  it("drops the front line in one case and the carry in the other", () => {
    const front = fallenIn("front-fell", board);
    const back = fallenIn("back-fell", board);
    expect(board.pieces.filter((p) => front.has(p.unit.id)).every((p) => p.row === 0)).toBe(true);
    expect(front.size).toBe(board.pieces.filter((p) => p.row === 0).length);
    const carry = board.pieces.find((p) => p.role === "carry")!;
    expect(back.has(carry.unit.id)).toBe(true);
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
