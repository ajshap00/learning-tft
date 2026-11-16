import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import type { BoardPiece } from "@/lib/boards/derive";
import { generateLayout, type LayoutUnit } from "@/lib/boards/positioning";
import { guidedLayout } from "@/lib/boards/positioning-text";
import { itemsCarryId } from "@/lib/boards/present";
import { STAT_WORDS, type UnitView } from "@/lib/sets/catalog";

/*
 * The guided board's words (lib/boards/positioning-text): one line per unit,
 * worded from its reason code and its own facts, that matches the spot it
 * really got. Synthetic units for the wording; every shown board, both
 * variants, for the general checks.
 */

const word = (kind: "offensive" | "defensive") => Object.values(STAT_WORDS).find((s) => s.kind === kind)!.word;
const DAMAGE = { statWords: [word("offensive")] };
const DEFENSE = { statWords: [word("defensive")] };

type Spec = { id: string; name: string; job: LayoutUnit["job"]; ranged?: boolean; ability?: string; items?: (typeof DAMAGE)[]; cost?: number; health?: number };
function board(specs: Spec[]) {
  const units: LayoutUnit[] = specs.map((s) => ({
    unitId: s.id,
    cost: s.cost ?? 1,
    ranged: s.ranged ?? false,
    job: s.job,
    ability: s.ability ?? null,
    health: s.health ?? 600,
    stars: 1,
    slots: 1,
    items: (s.items ?? []).map((i) => ({ kind: i === DAMAGE ? ("offensive" as const) : ("defensive" as const), text: null })),
    traitTexts: [],
  }));
  const pieces = specs.map((s) => ({
    unit: { id: s.id, name: s.name, ranged: s.ranged ?? false, role: s.job ? { job: s.job, damage: "attack" } : undefined, ability: s.ability ? { text: s.ability } : null } as unknown as UnitView,
    items: (s.items ?? []) as unknown as BoardPiece["items"],
  }));
  const layout = generateLayout(units);
  return { layout, guide: guidedLayout({ pieces, layout }) };
}
const textOf = (g: ReturnType<typeof board>["guide"], name: string) => g.units.find((u) => u.text.startsWith(`${name}:`))!.text;

describe("reason lines", () => {
  const specs: Spec[] = [
    { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
    { id: "f", name: "Brawly", job: "fighter", cost: 3 },
    { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    { id: "s", name: "Sturdo", job: "caster", ranged: true, cost: 3, health: 900, items: [DEFENSE] },
    { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2, health: 500 },
  ];

  it("words each unit by its job, items and the spot it got", () => {
    const { guide } = board(specs);
    expect(textOf(guide, "Rocky")).toBe("Rocky: main tank, front row so it takes the first hits before they reach Archie");
    expect(textOf(guide, "Archie")).toBe("Archie: main carry with 3 damage items, back row in the corner, the hardest spot for enemies to reach");
    expect(textOf(guide, "Sturdo")).toBe("Sturdo: holds 1 defensive item, sturdy enough to stand next to Archie and cover it");
    expect(textOf(guide, "Brawly")).toMatch(/^Brawly: fighter, second row right behind the tanks/);
    expect(textOf(guide, "Magda")).toMatch(/^Magda: attacks from range, so it stays in the (back|third) row behind the front line$/);
  });

  it("lists units in build order with the three steps worded for the board", () => {
    const { guide } = board(specs);
    expect(guide.units.map((u) => u.step)).toEqual(["front", "carry", "carry", "rest", "rest"]);
    expect(guide.steps.map((s) => s.title)).toEqual(["Set your front line", "Protect your carry", "Fill the rest"]);
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner with a sturdy unit beside it.");
  });

  it("words the divers variant by why the carry and its cover moved", () => {
    const { guide } = board(specs);
    expect(guide.divers).not.toBeNull();
    const moved = guide.divers!.filter((s) => s.moved);
    expect(moved.map((s) => s.text)).toEqual(
      expect.arrayContaining([
        "Archie: main carry, one space in from the corner, so a jumper that goes for the unit furthest back lands on Sturdo first",
        "Sturdo: holds 1 defensive item, so it takes the back corner and jumpers that go for the unit furthest back hit it instead of Archie",
      ]),
    );
    // The toggle label carries the condition (not every jumper goes for the back corner), so the line does not repeat it.
    expect(guide.diversLine).toBe("A sturdy unit takes that back corner instead, and your carry moves one space in.");
  });

  it("never calls a cover sturdy unless it is a tank, a fighter or holds defensive items; such a cover makes no divers variant", () => {
    const { guide } = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
      { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2 },
    ]);
    expect(textOf(guide, "Magda")).toBe("Magda: stands next to Archie, so the carry is never alone");
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner with a teammate beside it.");
    expect(guide.divers).toBeNull();
  });

  it("words an assassin carry by its ability, a tank carry as a tank, and a tank holding the items without a carry as the main tank", () => {
    const leap = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "x", name: "Leapy", job: "assassin", cost: 4, items: [DAMAGE, DAMAGE, DAMAGE], ability: "Leap to the farthest enemy and strike." },
    ]).guide;
    expect(textOf(leap, "Leapy")).toBe("Leapy: main carry with 3 damage items, and its ability leaps onto a far or weak enemy, so it starts in the second row behind Rocky, ready to jump");
    expect(leap.steps[1].line).toBe("Leapy's ability leaps onto a far or weak enemy, so it starts in the second row, ready to jump.");
    const tankCarry = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "e", name: "Webby", job: "tank", cost: 2, items: [DAMAGE, DAMAGE] },
    ]).guide;
    expect(textOf(tankCarry, "Webby")).toBe("Webby: a tank holding 2 damage items, so it's the main carry here and starts in the second row behind Rocky, close to the fight without taking the first hits");
    const tankHolds = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
      { id: "m", name: "Magda", job: "caster", ranged: true },
    ]).guide;
    expect(tankHolds.steps[1].line).toBe("Rocky holds this board's items as its main tank, so it stays in front while the rest of the team deals the damage.");
  });

  it("says a melee carry starts behind the tank, and a board with no carry has none to hide", () => {
    const melee = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "c", name: "Slasher", job: "fighter", cost: 4, items: [DAMAGE, DAMAGE] },
    ]).guide;
    expect(textOf(melee, "Slasher")).toBe("Slasher: main carry with 2 damage items, fights up close, so it starts in the second row behind Rocky instead of taking the first hits");
    const none = board([
      { id: "t", name: "Rocky", job: "tank" },
      { id: "m", name: "Magda", job: "caster", ranged: true },
    ]).guide;
    expect(none.units.some((u) => u.role === "carry")).toBe(false);
    expect(none.steps[1].line).toBe("No unit on this board holds damage items, so there is no carry to hide.");
    expect(none.divers).toBeNull();
  });

  it("words a support by what its ability does, and assassins by how they move", () => {
    const { guide } = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4 },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE] },
      { id: "s", name: "Sturdo", job: "caster", ranged: true, cost: 3, health: 900 },
      { id: "h", name: "Healy", job: "caster", ranged: true, health: 400, ability: "Heal the lowest health ally for 200." },
      { id: "x", name: "Leapy", job: "assassin", ability: "Leap to the farthest enemy and strike." },
    ]);
    expect(textOf(guide, "Healy")).toMatch(/^Healy: its ability heals allies, so it stands (next to|close to) Archie$/);
    expect(textOf(guide, "Leapy")).toMatch(/^Leapy: its ability leaps onto a far or weak enemy, so it starts in the \w+ row on the side away from Archie, ready to jump$/);
  });
});

describe("every shown board's lines", () => {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const shown = data && db ? boardsPage(data.boards, db.records).boards : [];
  const ROW = ["front row", "second row", "third row", "back row"];

  it("give every unit a plain line in both variants, naming its real row when it names one", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const b of shown) {
      const guide = guidedLayout(b);
      expect(guide.units).toHaveLength(b.pieces.length);
      const lines = [...guide.units.map((u) => ({ text: u.text, row: u.hexes[0].row })), ...(guide.divers ?? []).map((s) => ({ text: s.text, row: s.hexes[0].row }))];
      for (const { text, row } of lines) {
        expect(text, b.id).toMatch(/^[^:]+: \S/);
        expect(text, b.id).not.toMatch(/undefined|null|NaN|\d\.\d|[A-Z]{2,}_[A-Z]/);
        const named = ROW.filter((r) => text.includes(r) && !text.includes(`because the ${r} is full`) && !text.includes("back rows are full"));
        if (named.length > 0) expect(named, `${b.id}: ${text}`).toContain(ROW[row]);
      }
      for (const s of guide.steps) expect(s.line.length, b.id).toBeGreaterThan(0);
      // "Sturdy" only for a cover that is (a tank, a fighter or a unit holding defensive items); a divers bait always is.
      const cover = b.layout.placements.find((p) => p.reason === "PROTECT_CARRY");
      const coverLine = cover && guide.units.find((u) => u.piece === cover.index)!.text;
      if (cover && !cover.sturdy) expect(coverLine, b.id).not.toMatch(/sturd/i);
      if (guide.divers) expect(cover?.sturdy, b.id).toBe(true);
    }
  });

  it("name the same carry as the Items list's Carry mark", () => {
    for (const b of shown) {
      const guide = guidedLayout(b);
      const carry = guide.units.find((u) => u.role === "carry");
      expect(carry ? b.pieces[carry.piece].unit.id : null, b.id).toBe(itemsCarryId(b.pieces, b.carry.unit.id));
    }
  });
});
