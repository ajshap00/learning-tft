import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import type { BoardPiece } from "@/lib/boards/derive";
import { generateLayout, type LayoutUnit } from "@/lib/boards/positioning";
import { guidedLayout } from "@/lib/boards/positioning-text";
import { itemsCarryId } from "@/lib/boards/present";
import { STAT_WORDS, type UnitView } from "@/lib/sets/catalog";

/*
 * The guided board's words (lib/boards/positioning-text): the three build
 * steps, worded from the layout's reason codes and the units' own facts.
 * Synthetic units for the wording; every shown board for the general checks.
 * The guided board shows no per-unit reason lines and no divers layout
 * (owner, 2026-11-16), so the payload carries neither.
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
describe("build steps", () => {
  const specs: Spec[] = [
    { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
    { id: "f", name: "Brawly", job: "fighter", cost: 3 },
    { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    { id: "s", name: "Sturdo", job: "caster", ranged: true, cost: 3, health: 900, items: [DEFENSE] },
    { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2, health: 500 },
  ];

  it("lists units in build order with the three steps worded for the board", () => {
    const { guide } = board(specs);
    expect(guide.units.map((u) => u.step)).toEqual(["front", "front", "carry", "rest", "rest"]);
    expect(guide.steps.map((s) => s.title)).toEqual(["Build the frontline", "Position and protect your carries", "Position the remaining units to maximize the composition"]);
    expect(guide.steps[0].line).toBe("Rocky and Brawly form one front row, with Rocky in front of your carry's side, so they take the first hits. Fighters join the line because the board is short on tanks.");
    // Default positions only (owner, 2026-11-16): no unit is set beside the carry as a guard; the front line protects it.
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, behind your front line and as far from the enemy as it can get.");
    expect(guide.steps[2].line).toMatch(/^Everyone else goes where they help most: fighters close behind the front line, ranged units spread out in the back/);
  });

  it("names a secondary carry beside the carry, and the far corner when a support whose help reaches anywhere takes it", () => {
    const { layout, guide } = board([...specs, { id: "g", name: "Gunny", job: "marksman", ranged: true, cost: 2, items: [DAMAGE, DAMAGE] }, { id: "h", name: "Helpy", job: "caster", ranged: true, cost: 5, ability: "Grant allies Shield for a short time." }]);
    expect(layout.placements.find((p) => p.unitId === "g")!.reason).toBe("SECOND_CARRY");
    expect(layout.placements.find((p) => p.unitId === "h")!.reason).toBe("BACK_FAR_CORNER");
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, with Gunny beside it as a second damage dealer behind the same front line.");
    expect(guide.steps[2].line).toMatch(/Helpy in the far back corner, since its help reaches allies from anywhere and the corner keeps it safe longest\.$/);
  });

  it("never sets a guard beside the carry, and leaves a carry alone rather than give it a neighbor with no purpose", () => {
    const { guide } = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
      { id: "m", name: "Magda", job: "caster", ranged: true, cost: 2 },
    ]);
    expect(guide.steps[1].line).toBe("Archie holds the damage items, so it goes in a back corner, behind your front line and as far from the enemy as it can get.");
    expect(guide.steps[1].line).not.toMatch(/sturd/i);
    expect(Object.keys(guide).sort()).toEqual(["side", "steps", "units"]);
    for (const u of guide.units) expect(Object.keys(u).sort()).toEqual(["hexes", "piece", "role", "step"]);
  });

  it("words an assassin carry by its ability, and a tank holding the items without a carry as the main tank", () => {
    const leap = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE] },
      { id: "x", name: "Leapy", job: "assassin", cost: 4, items: [DAMAGE, DAMAGE, DAMAGE], ability: "Leap to the farthest enemy and strike." },
    ]).guide;
    expect(leap.steps[1].line).toBe("Leapy's ability leaps onto a far or weak enemy, so it starts on the edge of your board, ready to jump.");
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
    expect(melee.steps[1].line).toBe("Slasher fights up close, so it starts in the second row, right behind Rocky.");
    const none = board([
      { id: "t", name: "Rocky", job: "tank" },
      { id: "m", name: "Magda", job: "caster", ranged: true },
    ]).guide;
    expect(none.units.some((u) => u.role === "carry")).toBe(false);
    expect(none.steps[1].line).toBe("No unit on this board holds damage items, so there is no carry to hide.");
  });

  it("words a lone front, a split front and a tank carry from the formation", () => {
    const lone = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE], ability: "Taunt, forcing enemies to attack this champion." },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
      { id: "s", name: "Stony", job: "tank", cost: 1 },
      { id: "a", name: "Archie", job: "marksman", ranged: true, cost: 4, items: [DAMAGE, DAMAGE, DAMAGE] },
    ]).guide;
    expect(lone.steps[0].line).toMatch(/^Rocky stands alone in the middle of the front row, so the enemy's first attacks and spells all land on it\. Its ability pays off when the enemy focuses it\. (Bulky and Stony|Stony and Bulky) wait two rows back, behind it, so Rocky stays the nearest target, and join the fight fresh\.$/);
    const split = board([
      { id: "t", name: "Rocky", job: "tank", cost: 4, items: [DEFENSE, DEFENSE] },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
      { id: "s", name: "Stony", job: "tank", cost: 1 },
      { id: "c", name: "Slasher", job: "fighter", cost: 4, items: [DAMAGE, DAMAGE] },
    ]).guide;
    expect(split.steps[0].line).toMatch(/^Rocky stands in front of your carry's side, and (Stony and Bulky|Bulky and Stony) hold the far side, so your carry's flank is not where the crowd forms\.$/);
    const brute = board([
      { id: "x", name: "Brutus", job: "tank", cost: 4, items: [DAMAGE, DAMAGE, DEFENSE] },
      { id: "b", name: "Bulky", job: "tank", cost: 2 },
    ]).guide;
    expect(brute.steps[0].line).toMatch(/^Brutus stands alone in the middle of the front row, so the enemy's first attacks and spells all land on it\. It is a tank that also holds damage items/);
    expect(brute.steps[1].line).toBe("Brutus is the carry and the front line at once, so the units behind it are there to keep it fighting.");
  });

});

describe("every shown board's lines", () => {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const shown = data && db ? boardsPage(data.boards, db.records).boards : [];

  it("place every unit once and word all three steps plainly", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const b of shown) {
      const guide = guidedLayout(b);
      expect(guide.units).toHaveLength(b.pieces.length);
      expect(guide.units.map((u) => u.piece).sort((x, y) => x - y), b.id).toEqual(b.pieces.map((_, i) => i));
      expect(guide.steps.map((s) => s.id), b.id).toEqual(["front", "carry", "rest"]);
      for (const s of guide.steps) {
        expect(s.line.length, b.id).toBeGreaterThan(0);
        expect(s.line, b.id).not.toMatch(/undefined|null|NaN|[A-Z]{2,}_[A-Z]/);
      }
      // Default positions only: no guard beside the carry, nothing tied to an opponent.
      expect(guide.steps.map((s) => s.line).join(" "), b.id).not.toMatch(/sturd|diver|assassins? (?:jump|target)|against /i);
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
