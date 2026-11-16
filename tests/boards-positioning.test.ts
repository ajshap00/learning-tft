import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { getExampleBoards, getRecommendedBoards, loadFormationIntents } from "@/lib/boards";
import { boardLayoutOptions, validateIntents } from "@/lib/boards/intents";
import { unitEffects } from "@/lib/boards/derive";
import type { ExamplePiece } from "@/lib/boards/example-steps";
import {
  applyOwnerMoves,
  BUILD_STEPS,
  checkLayout,
  diveOf,
  generateLayout,
  hexDistance,
  hexesTouch,
  jobRows,
  LAYOUT_ROWS,
  layoutUnit,
  partOf,
  positionWish,
  reviewLayout,
  scoreLayout,
  sideOf,
  supportReach,
  type Layout,
  type LayoutUnit,
  type Placement,
} from "@/lib/boards/positioning";
import { toQuizBoards } from "@/lib/quizzes/kit";
import { loadAdvancedQuiz, scenarioLayout, scenarioUnits } from "@/lib/quizzes/load";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog, toUnitView } from "@/lib/sets/catalog";
import { madeUpExampleBoard, toDemoScreen } from "@/lib/sets/demo-screen";
import { isTankRole } from "@/lib/sets/roles";

/*
 * Where units stand comes from our own positioning rules (lib/boards/positioning,
 * owner 2026-11-16). Every layout is judged only against those rules, never
 * against any saved coordinates: every unit placed, no hex used twice,
 * every unit on one hex (a two-space unit too, counting 2 team spaces toward
 * the level), team spaces within the level, the carry never
 * in front (a melee carry in the second row on the carry side), a tank in
 * front when the board has one, a carry side (never centred), the same board
 * giving the same layout. The checks run over every saved board and every
 * place a generated board is drawn.
 */

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const catalog = getCatalog(lookup);
const views = getRecommendedBoards(setNumber)!.boards;
const savedBoards = JSON.parse(readFileSync(path.join(process.cwd(), "data", "sets", String(setNumber), "meta-boards.json"), "utf8"));
const intents = loadFormationIntents(setNumber, savedBoards);

const unit = (over: Partial<LayoutUnit> & { unitId: string }): LayoutUnit => ({
  cost: 1,
  ranged: false,
  job: null,
  ability: null,
  health: 600,
  stars: 1,
  slots: 1,
  items: [],
  traitTexts: [],
  ...over,
});
const damage = { kind: "offensive" as const, text: null };
const defense = { kind: "defensive" as const, text: null };
const at = (layout: Layout, id: string) => layout.placements.find((p) => p.unitId === id)!;

/** Basic rules for a drawn step that keeps the final board's spaces: units and hexes once, within the level, the carry not in front, a tank in front. */
function stepProblems(pieces: readonly (Pick<ExamplePiece, "unit" | "row" | "col"> & { items?: ExamplePiece["items"] })[], level: number, carryId: string | null): string[] {
  const problems: string[] = [];
  const touch = (a: { row: number; col: number }, b: { row: number; col: number }) => hexesTouch(a, b);
  // A ranged carry in the back rows has no melee unit behind it, within one column.
  const rc = pieces.find((p) => p.unit.id === carryId && p.unit.ranged && p.row >= LAYOUT_ROWS.third);
  if (rc) for (const p of pieces) if (p !== rc && !p.unit.ranged && p.row > rc.row && Math.abs(p.col - rc.col) <= 1) problems.push(`melee ${p.unit.name} behind the carry`);
  // A unit whose trait or item rewards adjacent allies touches one, when it has company on the board.
  for (const p of pieces) {
    if (pieces.length < 2 || positionWish(layoutUnit(p.unit, p.items ?? [], catalog.traits)) !== "together") continue;
    if (!pieces.some((q) => q !== p && touch(p, q))) problems.push(`${p.unit.name} rewards adjacent allies but touches none`);
  }
  const hexes = new Set(pieces.map((p) => `${p.row},${p.col}`));
  if (hexes.size !== pieces.length) problems.push("a hex used twice");
  if (pieces.some((p) => p.row < 0 || p.row > 3 || p.col < 0 || p.col > 6)) problems.push("a unit off the board");
  if (pieces.length > level) problems.push(`${pieces.length} units at level ${level}`);
  const carry = pieces.find((p) => p.unit.id === carryId);
  // A carry that is a tank leads from the front (a lone front's anchor); any other carry stays out of it.
  if (carry && carry.row === LAYOUT_ROWS.front && !isTankRole(carry.unit)) problems.push(`the carry ${carry.unit.name} is in front`);
  const tanks = pieces.filter((p) => isTankRole(p.unit) && p.unit.id !== carryId);
  const carryLeads = carry !== undefined && carry.row === LAYOUT_ROWS.front && isTankRole(carry.unit);
  if (tanks.length > 0 && !carryLeads && !tanks.some((p) => p.row === LAYOUT_ROWS.front)) problems.push("a tank but none in front");
  return problems;
}

describe("the generator's rules (made-up boards)", () => {
  const tank = unit({ unitId: "tank", job: "tank", cost: 4, health: 1100, items: [defense, defense] });
  const tank2 = unit({ unitId: "tank2", job: "tank", cost: 2, health: 800 });
  const fighter = unit({ unitId: "fighter", job: "fighter", cost: 3 });
  const archer = unit({ unitId: "archer", job: "marksman", ranged: true, range: 4, cost: 4, items: [damage, damage, damage] });
  const gunner = unit({ unitId: "gunner", job: "marksman", ranged: true, range: 4, cost: 3, items: [damage, damage] });
  const mage = unit({ unitId: "mage", job: "caster", ranged: true, range: 4, cost: 2, health: 500 });
  const sturdy = unit({ unitId: "sturdy", job: "caster", ranged: true, range: 4, cost: 3, health: 900, items: [defense] });
  const tank3 = unit({ unitId: "tank3", job: "tank", cost: 1 });

  it("builds one front wall of tanks, fighters behind it, the ranged carry in the back corner with the secondary carry beside it", () => {
    const units = [mage, fighter, archer, tank2, gunner, tank, tank3];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(layout.carryId).toBe("archer");
    expect(layout.tankId).toBe("tank");
    expect(at(layout, "tank")).toMatchObject({ row: 0, col: 1, reason: "FRONT_TANK" });
    expect(at(layout, "tank2")).toMatchObject({ row: 0, reason: "FRONT_TANK" });
    expect(at(layout, "fighter")).toMatchObject({ row: 1, reason: "SECOND_FIGHTER" });
    expect(at(layout, "archer")).toMatchObject({ row: 3, col: 0, reason: "CARRY_BACK_SIDE" });
    expect(at(layout, "gunner")).toMatchObject({ reason: "SECOND_CARRY", neighbor: "archer", step: "carry" });
    expect(hexesTouch(at(layout, "gunner"), at(layout, "archer"))).toBe(true);
    expect(at(layout, "mage").row).toBe(3);
  });

  it("gives the same layout for the same board, and mirrors it to the other side when asked", () => {
    const units = [mage, fighter, archer, tank2, sturdy, tank];
    expect(generateLayout(units)).toEqual(generateLayout(units));
    const right = generateLayout(units, { side: "right" });
    expect(checkLayout(units, right)).toEqual([]);
    expect(at(right, "archer")).toMatchObject({ row: 3, col: 6 });
    expect(at(right, "tank")).toMatchObject({ row: 0, col: 5 });
  });

  it("never pulls a tank off the front line to guard the carry", () => {
    for (const units of [
      [archer, tank, tank2, unit({ unitId: "tank3", job: "tank" }), mage],
      [archer, tank, tank2, unit({ unitId: "tank3", job: "tank" }), unit({ unitId: "tank4", job: "tank" }), mage, sturdy],
      [archer, tank, mage],
    ]) {
      const layout = generateLayout(units);
      expect(checkLayout(units, layout)).toEqual([]);
      for (const p of layout.placements) if (units[p.index].job === "tank") expect(p.row, p.unitId).toBe(0);
      expect(reviewLayout(units, layout).filter((f) => f.code === "TANK_BY_CARRY" || f.code === "LINE_IN_BACK")).toEqual([]);
    }
  });

  it("never sets a sturdy back-line unit beside the carry as a guard: the front line protects it (owner, 2026-11-16)", () => {
    const layout = generateLayout([archer, tank, tank2, sturdy, mage]);
    expect(at(layout, "sturdy").neighbor).toBeNull();
    expect(at(layout, "archer")).toMatchObject({ row: 3, col: 0, reason: "CARRY_BACK_SIDE" });
  });

  it("lets melee fighters join the front row when the board is short on tanks, rather than leaving a thin front", () => {
    const brawler = unit({ unitId: "brawler", job: "fighter", cost: 3, health: 900 });
    const units = [tank, fighter, brawler, archer, gunner, mage, sturdy];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(layout.placements.filter((p) => p.row === 0).length).toBeGreaterThanOrEqual(3);
    expect(at(layout, "brawler").reason).toBe("FRONT_FIGHTER");
    expect(reviewLayout(units, layout).map((f) => f.code)).not.toContain("THIN_FRONT");
    // With tanks enough, fighters stay just behind the wall.
    const many = [tank, tank2, unit({ unitId: "tank3", job: "tank" }), unit({ unitId: "tank4", job: "tank" }), fighter, archer];
    expect(at(generateLayout(many), "fighter").row).toBe(1);
  });

  it("stands a melee carry in the second row on the carry side, touching the main tank", () => {
    const blade = unit({ unitId: "blade", job: "fighter", cost: 4, items: [damage, damage, damage] });
    const units = [blade, tank, tank2, mage];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "blade")).toMatchObject({ row: 1, reason: "SECOND_MELEE_CARRY", neighbor: "tank" });
    expect(sideOf(at(layout, "blade").col)).toBe("left");
    expect(hexesTouch(at(layout, "blade"), at(layout, "tank"))).toBe(true);
  });

  it("keeps short-range units (2 hexes) in the front rows, where they can attack from their starting hex", () => {
    const short = unit({ unitId: "short", job: "caster", ranged: true, range: 2, cost: 4, items: [damage, damage] });
    const units = [tank, tank2, archer, short, mage];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "short").row).toBeLessThanOrEqual(1);
    expect(reviewLayout(units, layout).map((f) => f.code)).not.toContain("OUT_OF_RANGE");
  });

  it("lays out a board with no carry (no unit holds a damage item)", () => {
    const units = [tank2, fighter, mage, unit({ unitId: "tankish", job: "tank", items: [defense, defense, defense] })];
    const layout = generateLayout(units);
    expect(layout.carryId).toBeNull();
    expect(checkLayout(units, layout)).toEqual([]);
  });

  it("makes one layout only: no alternate layout for jumpers", () => {
    const layout = generateLayout([archer, sturdy, tank]);
    expect(Object.keys(layout).sort()).toEqual(["carryId", "formation", "placements", "side", "steps", "tankId"]);
  });

  it("places an assassin carry by its ability, in the second rows on the carry side", () => {
    const leaper = unit({ unitId: "leaper", job: "assassin", cost: 4, items: [damage, damage, damage], ability: "Leap to the farthest enemy nearby and strike." });
    const rusher = unit({ unitId: "rusher", job: "assassin", cost: 4, items: [damage, damage, damage], ability: "Gain a shield and rush through a nearby group of enemies." });
    for (const carry of [leaper, rusher]) {
      const units = [carry, tank, tank2, mage];
      const layout = generateLayout(units);
      expect(checkLayout(units, layout), carry.unitId).toEqual([]);
      expect(at(layout, carry.unitId)).toMatchObject({ reason: "ASSASSIN_BY_ABILITY", step: "carry", dive: carry === leaper ? "leap" : "rush" });
      expect([1, 2]).toContain(at(layout, carry.unitId).row);
      expect(sideOf(at(layout, carry.unitId).col), carry.unitId).not.toBe("right");
    }
  });

  it("stands a two-space unit on one hex, counting it as 2 team spaces toward the level", () => {
    const big = unit({ unitId: "big", job: "fighter", slots: 2, ranged: true, range: 2 });
    const units = [tank, big, archer];
    const layout = generateLayout(units);
    expect(at(layout, "big").hexes).toHaveLength(1);
    expect(at(layout, "big").row).toBeLessThanOrEqual(1);
    expect(checkLayout(units, layout, 4)).toEqual([]);
    expect(checkLayout(units, layout, 3)).toEqual(["4 team spaces at level 3"]);
  });

  it("places divers by their ability: a leap on the carry side's edge, a rush touching the front line near the middle", () => {
    const leaper = unit({ unitId: "leaper", job: "assassin", ability: "Leap to the farthest enemy nearby and strike." });
    const rusher = unit({ unitId: "rusher", job: "assassin", ability: "Gain a shield and rush through a nearby group of enemies." });
    const units = [tank, tank2, archer, leaper, rusher];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "leaper")).toMatchObject({ row: 1, col: 0, reason: "ASSASSIN_BY_ABILITY", dive: "leap" });
    expect(at(layout, "rusher")).toMatchObject({ row: 1, reason: "ASSASSIN_BY_ABILITY", dive: "rush" });
    expect(Math.abs(at(layout, "rusher").col - 3)).toBeLessThanOrEqual(1);
    expect(diveOf("Fire a bolt at the current target.")).toBeNull();
    const jumper = unit({ unitId: "jumper", job: "fighter", ability: "Jump to the lowest percent Health enemy nearby and stab them." });
    const mirrored = generateLayout([tank, tank2, archer, jumper], { side: "right" });
    expect(at(mirrored, "jumper")).toMatchObject({ row: 1, col: 6, reason: "DIVER_BY_ABILITY", dive: "leap" });
  });

  it("sends a support whose help reaches anywhere to the far back corner, and reads help that only comes on death as no support", () => {
    const global = unit({ unitId: "global", job: "caster", ranged: true, ability: "Grant allies Shield for a short time." });
    const units = [tank, tank2, archer, gunner, global];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "global")).toMatchObject({ row: 3, col: 6, reason: "BACK_FAR_CORNER" });
    // Holding damage items does not make it a secondary carry: it still takes the far corner.
    const armed = unit({ unitId: "armed", job: "caster", ranged: true, range: 3, ability: "Grant allies Shield and Damage Amp for a short time.", items: [damage, damage] });
    const withItems = generateLayout([tank, tank2, archer, armed]);
    expect(at(withItems, "armed")).toMatchObject({ row: 3, col: 6, reason: "BACK_FAR_CORNER" });
    // A damage dealer is never sent to the far corner just to fill it.
    const bare = generateLayout([tank, tank2, unit({ unitId: "tank3", job: "tank" }), archer, mage]);
    expect(checkLayout([tank, tank2, unit({ unitId: "tank3", job: "tank" }), archer, mage], bare)).toEqual([]);
    expect(bare.placements.some((p) => p.reason === "BACK_FAR_CORNER")).toBe(false);
    expect(at(bare, "mage")).not.toMatchObject({ row: 3, col: 6 });
    expect(supportReach("Restore Health and shield allies nearby.")).toBe("near");
    expect(supportReach("Grant allies Shield and Damage Amp. Then deal damage to enemies adjacent to them.")).toBe("anywhere");
    expect(supportReach("Passive: On death, split in two. Active: Roll into the target. On death, Shield allies for max Health.")).toBeNull();
    expect(supportReach("Fire a bolt at the current target.")).toBeNull();
  });

  it("starts the front wall one hex in from the carry side's edge and grows it across the middle before taking the edge", () => {
    const units = [archer, tank, tank2, unit({ unitId: "tank3", job: "tank" }), unit({ unitId: "tank4", job: "tank" }), unit({ unitId: "tank5", job: "tank" })];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "tank")).toMatchObject({ row: 0, col: 1 });
    // Tanks holding no items extend the wall toward the far side; the carry side's edge comes last.
    expect(layout.placements.filter((p) => p.row === 0).map((p) => p.col).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("leans tanks holding items toward the carry side and sends tanks without items to the far side, keeping the wall unbroken", () => {
    const held = unit({ unitId: "held", job: "tank", items: [defense] });
    const bare1 = unit({ unitId: "bare1", job: "tank", health: 1200 });
    const bare2 = unit({ unitId: "bare2", job: "tank", health: 1100 });
    const units = [bare1, archer, bare2, held, tank];
    for (const side of ["left", "right"] as const) {
      const layout = generateLayout(units, { side, intent: { front: "wall" } });
      expect(checkLayout(units, layout)).toEqual([]);
      const d = (id: string) => (side === "left" ? at(layout, id).col : 6 - at(layout, id).col);
      expect([d("tank"), d("held")].sort()).toEqual([1, 2]);
      expect([d("bare1"), d("bare2")].sort()).toEqual([3, 4]);
      expect(layout.placements.filter((p) => p.row === 0).some((p) => d(p.unitId) === 0)).toBe(false);
    }
  });

  it("stands a melee unit that rewards adjacent allies in its own rows, where allies really gain from it", () => {
    const moon = unit({ unitId: "moon", job: "fighter", traitTexts: ["Moon champions and adjacent allies gain Attack Speed."] });
    const units = [tank, tank2, unit({ unitId: "tank3", job: "tank" }), archer, sturdy, moon];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    const spot = at(layout, "moon");
    expect(spot.reason).toBe("POSITION_EFFECT");
    expect(spot.row).toBeLessThanOrEqual(1);
    expect(layout.placements.filter((p) => p !== spot && hexesTouch(p, spot)).length).toBeGreaterThanOrEqual(2);
  });

  it("keeps a back-line unit that rewards adjacent allies in the back row: the bonus never pulls it a row forward", () => {
    const moonCaster = unit({ unitId: "moonCaster", job: "caster", ranged: true, range: 4, traitTexts: ["Moon champions and adjacent allies gain Attack Speed."] });
    const units = [tank, tank2, unit({ unitId: "tank3", job: "tank" }), fighter, archer, mage, moonCaster];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    const spot = at(layout, "moonCaster");
    expect(spot).toMatchObject({ row: LAYOUT_ROWS.back, reason: "POSITION_EFFECT" });
    expect(layout.placements.some((p) => p !== spot && hexesTouch(p, spot))).toBe(true);
  });

  it("stands a near support within reach of the carry, and a unit that wants no neighbors alone", () => {
    const healer = unit({ unitId: "healer", job: "caster", ranged: true, ability: "Heal the lowest health ally and shield nearby allies." });
    const loner = unit({ unitId: "loner", job: "fighter", items: [{ kind: "mixed", text: "Combat Start: If there are no adjacent allies, gain Health." }] });
    const units = [tank, archer, sturdy, healer, loner];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "healer").reason).toBe("SUPPORT_NEAR_CARRY");
    expect(hexDistance(at(layout, "healer"), at(layout, "archer"))).toBeLessThanOrEqual(2);
    const lonerAt = at(layout, "loner");
    expect(lonerAt.reason).toBe("POSITION_EFFECT");
    expect(layout.placements.filter((p) => p !== lonerAt && hexesTouch(p, lonerAt))).toEqual([]);
  });

  it("lists the build in three steps: front line, the carries and their cover, the rest", () => {
    const units = [mage, fighter, archer, tank2, gunner, tank, tank3];
    const layout = generateLayout(units);
    expect(layout.steps.map((s) => s.id)).toEqual([...BUILD_STEPS]);
    expect(layout.steps[0].unitIds).toEqual(["tank", "tank2", "tank3"]);
    expect(layout.steps[1].unitIds).toEqual(["archer", "gunner"]);
    expect(layout.steps[2].unitIds.sort()).toEqual(["fighter", "mage"]);
    expect(layout.steps.flatMap((s) => s.unitIds).sort()).toEqual(units.map((u) => u.unitId).sort());
  });

  it("measures hexes on the board's grid: touching spaces are 1 apart", () => {
    expect(hexDistance({ row: 0, col: 0 }, { row: 3, col: 0 })).toBe(3);
    expect(hexDistance({ row: 3, col: 0 }, { row: 3, col: 6 })).toBe(6);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 7; c++)
        for (const n of [
          { row: r, col: c + 1 },
          { row: r + 1, col: c },
          { row: r + 1, col: c + (r % 2 === 1 ? 1 : -1) },
        ])
          expect(hexDistance({ row: r, col: c }, n), `${r},${c} to ${n.row},${n.col}`).toBe(1);
  });

  it("keeps the best-scoring candidate: moving a tank beside the carry, or the carry forward, scores lower", () => {
    const units = [archer, tank, tank2, unit({ unitId: "tank3", job: "tank" }), mage, sturdy];
    const layout = generateLayout(units);
    const best = scoreLayout(units, layout).total;
    const move = (id: string, row: number, col: number) => ({ ...layout, placements: layout.placements.map((p) => (p.unitId === id ? { ...p, row, col, hexes: [{ row, col }] } : p)) });
    const tank3 = at(layout, "tank3");
    const free = [{ row: 2, col: 0 }, { row: 2, col: 1 }].find((h) => !layout.placements.some((p) => p.row === h.row && p.col === h.col))!;
    expect(scoreLayout(units, move(tank3.unitId, free.row, free.col)).total).toBeLessThan(best);
    expect(scoreLayout(units, move("archer", 2, 2)).total).toBeLessThan(best);
  });

  it("flags a broken layout", () => {
    const units = [archer, tank];
    const layout = generateLayout(units);
    const front = { ...layout, placements: layout.placements.map((p) => (p.unitId === "archer" ? { ...p, row: 0, col: 3, hexes: [{ row: 0, col: 3 }] } : p)) };
    expect(checkLayout(units, front).join("; ")).toMatch(/the carry archer is in the front row/);
    const twice = { ...layout, placements: layout.placements.map((p) => ({ ...p, row: 0, col: 1, hexes: [{ row: 0, col: 1 }] })) };
    expect(checkLayout(units, twice).join("; ")).toMatch(/used twice/);
    const far = { ...layout, placements: layout.placements.map((p) => (p.unitId === "archer" ? { ...p, row: 3, col: 6, hexes: [{ row: 3, col: 6 }] } : p)) };
    expect(checkLayout(units, far).join("; ")).toMatch(/far half/);
    const brute = unit({ unitId: "brute", job: "fighter" });
    const moon = unit({ unitId: "moon", job: "caster", ranged: true, traitTexts: ["Moon champions and adjacent allies gain Attack Speed."] });
    const three = [archer, tank, brute, moon];
    const laid = generateLayout(three);
    expect(checkLayout(three, laid)).toEqual([]);
    const move = (id: string, row: number, col: number) => (p: Placement) => (p.unitId === id ? { ...p, row, col, hexes: [{ row, col }] } : p);
    const forward = { ...laid, placements: laid.placements.map(move("archer", 2, 0)).map(move("brute", 3, 0)) };
    expect(checkLayout(three, forward).join("; ")).toMatch(/the melee unit brute stands behind the ranged carry archer/);
    const alone = { ...laid, placements: laid.placements.map(move("moon", 3, 6)) };
    expect(checkLayout(three, alone).join("; ")).toMatch(/moon rewards adjacent allies but touches none/);
  });
});

describe("strategic review flags (they question a layout, never reject it)", () => {
  const tank = unit({ unitId: "tank", job: "tank", cost: 4, items: [defense, defense] });
  const tank2 = unit({ unitId: "tank2", job: "tank", cost: 2 });
  const tank3 = unit({ unitId: "tank3", job: "tank", cost: 2 });
  const fighter = unit({ unitId: "fighter", job: "fighter", cost: 3 });
  const archer = unit({ unitId: "archer", job: "marksman", ranged: true, range: 4, cost: 4, items: [damage, damage, damage] });
  const shorty = unit({ unitId: "shorty", job: "marksman", ranged: true, range: 2, cost: 4, items: [damage, damage] });
  const mage = unit({ unitId: "mage", job: "caster", ranged: true, range: 4 });
  const mage2 = unit({ unitId: "mage2", job: "caster", ranged: true, range: 4 });
  const healer = unit({ unitId: "healer", job: "caster", ranged: true, ability: "Shield adjacent allies." });
  const moon = unit({ unitId: "moon", job: "caster", ranged: true, traitTexts: ["Moon champions and adjacent allies gain Attack Speed."] });
  const leaper = unit({ unitId: "leaper", job: "assassin", ability: "Leap to the farthest enemy nearby and strike." });
  const mage3 = unit({ unitId: "mage3", job: "caster", ranged: true, range: 4 });
  const units = [tank, tank2, tank3, fighter, archer, shorty, mage, mage2, mage3, healer, moon, leaper];
  const spots: Record<string, [number, number]> = {
    tank: [0, 2], tank2: [3, 1], tank3: [1, 3], fighter: [2, 6], archer: [3, 0], shorty: [3, 2], mage: [3, 3], mage2: [2, 3], mage3: [2, 4], healer: [3, 4], moon: [0, 6], leaper: [1, 4],
  };
  const layout: Layout = {
    placements: units.map((u, index) => ({ index, unitId: u.unitId, row: spots[u.unitId][0], col: spots[u.unitId][1], hexes: [{ row: spots[u.unitId][0], col: spots[u.unitId][1] }], reason: "FILL", neighbor: null, step: "rest" })),
    carryId: "archer",
    tankId: "tank",
    side: "left",
    steps: [],
    formation: { front: "wall", carrySpot: "corner", backline: null, why: "default", anchorId: null },
  };

  it("names each weakness a strong player would question", () => {
    const codes = new Set(reviewLayout(units, layout).map((f) => `${f.code} ${f.unitId ?? ""}`.trim()));
    for (const c of ["THIN_FRONT", "TANK_BY_CARRY tank2", "LINE_IN_BACK tank2", "MELEE_FAR fighter", "OUT_OF_RANGE shorty", "SUPPORT_OUT_OF_REACH healer", "ADJACENCY_UNUSED moon", "LEAPER_INSIDE leaper", "BACK_CLUMP mage"]) expect(codes, c).toContain(c);
  });

  it("raises none of them on a sound generated layout", () => {
    const sound = [tank, tank2, tank3, fighter, archer, mage, leaper];
    expect(reviewLayout(sound, generateLayout(sound))).toEqual([]);
  });
});

describe("every assassin in the set", () => {
  it("resolves to a reason from its ability text (leap or rush)", () => {
    const assassins = lookup.setUnits().map((u) => toUnitView(u, lookup)).filter((u) => u.role?.job === "assassin" && !u.role.estimated);
    expect(assassins.length).toBeGreaterThan(0);
    for (const a of assassins) expect(diveOf(a.ability?.text ?? null), `${a.name}: "${a.ability?.text}"`).not.toBeNull();
  });
});

describe("every saved board, laid out by our rules", () => {
  it("passes the layout checks, the same each time, with each unit in its job's rows from the role chart unless a rule moves it", () => {
    expect(views.length).toBeGreaterThan(0);
    for (const v of views) {
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      expect(checkLayout(units, v.layout, v.level), v.id).toEqual([]);
      expect(v.level).toBeLessThanOrEqual(rules.maxLevel);
      expect(generateLayout(units, { carryId: v.carry.unit.id, ...boardLayoutOptions(intents.intents, v.id) }), `${v.id} is deterministic`).toEqual(v.layout);
      for (const p of v.layout.placements) {
        const job = units[p.index].job;
        const full = (rows: number[]) => rows.every((r) => v.layout.placements.filter((q) => q.row === r).length >= 7);
        if (p.reason === "FRONT_TANK" && !full(jobRows("tank"))) expect(jobRows("tank"), `${v.id} ${p.unitId}`).toContain(p.row);
        // On a lone front the close-range units wait in the third row, behind the anchor (docs/rules/positioning.md, "Formation intents").
        const fighterRows = v.layout.formation.front === "lone" ? [...jobRows("fighter"), LAYOUT_ROWS.third] : jobRows("fighter");
        if (p.reason === "SECOND_FIGHTER" && job === "fighter" && !full(jobRows("fighter"))) expect(fighterRows, `${v.id} ${p.unitId}`).toContain(p.row);
        // A spread back line uses the third row for its gaps.
        if (p.reason === "BACK_RANGED" && (job === "marksman" || job === "caster") && !full(jobRows(job))) expect(v.layout.formation.backline === "spread" ? [...jobRows(job), LAYOUT_ROWS.third] : jobRows(job), `${v.id} ${p.unitId}`).toContain(p.row);
      }
    }
  });

  it("never sends a front-line unit or a melee fighter to the back rows, or a tank to stand guard beside the carry", () => {
    for (const v of views) {
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      const hard = reviewLayout(units, v.layout).filter((f) => f.code === "LINE_IN_BACK" || f.code === "MELEE_FAR" || f.code === "TANK_BY_CARRY");
      expect(hard, v.id).toEqual([]);
    }
  });

  it("marks a carry that holds damage items as the carry, and stands every other unit somewhere with a reason", () => {
    for (const v of views) {
      for (const p of v.layout.placements) expect(p.reason, `${v.id} ${p.unitId}`).toBeTruthy();
      // A carry that is a tank leads from the front; any other carry never stands there.
      const carry = v.layout.placements.find((p) => p.unitId === v.layout.carryId);
      if (carry && carry.reason !== "FRONT_CARRY") expect(carry.row, v.id).not.toBe(LAYOUT_ROWS.front);
    }
  });
});

describe("every place a generated board is drawn", () => {
  it("example boards: the final board is the /boards layout; every step keeps the rules", () => {
    for (const b of getExampleBoards(setNumber)) {
      const view = views.find((v) => v.id === b.id)!;
      expect(b.final.pieces.map((p) => [p.row, p.col]), b.id).toEqual(view.pieces.map((p) => [p.row, p.col]));
      // The carry the layout placed (a board whose named carry is a tank holding tank items has its damage items' holder as the carry).
      for (const step of [b.early, b.mid, b.transition, b.final]) expect(stepProblems(step.pieces, step.level, view.layout.carryId), `${b.id} ${step.id}`).toEqual([]);
    }
  });

  it("the game screen and practice round board, and the made-up fallback", () => {
    const screen = toDemoScreen(lookup)!;
    const view = views.find((v) => v.id === screen.from.boardId)!;
    expect(stepProblems(screen.board, screen.level, view.layout.carryId)).toEqual([]);
    const madeUp = madeUpExampleBoard(lookup)!;
    expect(stepProblems(madeUp.final.pieces, madeUp.final.level, madeUp.carryId)).toEqual([]);
  });

  it("quiz boards are the /boards layouts", () => {
    const { boards } = toQuizBoards(views);
    for (const q of boards) {
      const view = views.find((v) => v.id === q.id)!;
      expect(q.pieces.map((p) => [p.row, p.col]), q.id).toEqual(view.pieces.map((p) => [p.row, p.col]));
    }
  });

  it("advanced quiz scenarios are placed by our rules on their carry side", () => {
    const { file, problems } = loadAdvancedQuiz(setNumber, lookup);
    expect(problems).toEqual([]);
    for (const s of file!.scenarios) {
      const layout = scenarioLayout(s, lookup)!;
      expect(layout, s.id).not.toBeNull();
      expect(checkLayout(scenarioUnits(s, lookup)!, layout, s.facts.level), s.id).toEqual([]);
      expect(layout.side, s.id).toBe(s.carrySide ?? "left");
      expect(scenarioLayout(s, lookup), `${s.id} is deterministic`).toEqual(layout);
    }
  });
});

/*
 * Formation intents (docs/rules/positioning.md, "Formation intents"): each board's front shape, carry
 * spot and back line, read from its units or from data/sets/<set>/formation-intents.json (words only),
 * turned into hexes by our own rules. The checks measure the geometry, never saved coordinates.
 */
describe("formation intents", () => {
  const tank = unit({ unitId: "tank", job: "tank", cost: 4, health: 1100, items: [defense, defense] });
  const taunter = unit({ unitId: "taunter", job: "tank", cost: 4, health: 1100, items: [defense, defense, defense], ability: "Taunt, forcing enemies to attack this champion. When the shield breaks, deal damage." });
  const tank2 = unit({ unitId: "tank2", job: "tank", cost: 2, health: 800 });
  const tank3 = unit({ unitId: "tank3", job: "tank", cost: 1 });
  const archer = unit({ unitId: "archer", job: "marksman", ranged: true, range: 4, cost: 4, items: [damage, damage, damage] });
  const gunner = unit({ unitId: "gunner", job: "marksman", ranged: true, range: 4, cost: 3, items: [damage, damage] });
  const mage = unit({ unitId: "mage", job: "caster", ranged: true, range: 4, cost: 2 });
  const middle = 3;
  const touching = (layout: Layout, id: string) => layout.placements.filter((p) => p.unitId !== id && hexesTouch(p, at(layout, id)));
  const frontRow = (layout: Layout) => layout.placements.filter((p) => p.row === LAYOUT_ROWS.front);

  /** The geometry each front shape promises. */
  function expectShape(units: readonly LayoutUnit[], layout: Layout, label: string) {
    expect(checkLayout(units, layout), label).toEqual([]);
    const front = frontRow(layout);
    const f = layout.formation;
    if (f.front === "lone") {
      expect(front.map((p) => p.unitId), `${label}: only the anchor in front`).toEqual([f.anchorId]);
      expect(front[0].col, `${label}: the anchor in the middle`).toBe(middle);
      expect(touching(layout, f.anchorId!), `${label}: nobody touches the anchor`).toEqual([]);
      // The second line waits in the third row behind the anchor (the second row only when the third is full), never beside a ranged carry.
      const thirdFull = layout.placements.filter((p) => p.row === LAYOUT_ROWS.third).length >= 7;
      const carryAt = layout.placements.find((p) => p.unitId === layout.carryId && p.reason === "CARRY_BACK_SIDE");
      for (const p of layout.placements.filter((q) => q.reason === "SECOND_LINE")) {
        expect(thirdFull ? [LAYOUT_ROWS.second, LAYOUT_ROWS.third] : [LAYOUT_ROWS.third], `${label}: ${p.unitId} in the third row`).toContain(p.row);
        if (carryAt) expect(hexesTouch(p, carryAt), `${label}: ${p.unitId} not beside the carry`).toBe(false);
      }
    } else if (f.front === "split") {
      const tankAt = at(layout, layout.tankId!);
      const near = front.filter((p) => (layout.side === "left" ? p.col <= 2 : p.col >= 4));
      expect(tankAt.row, label).toBe(0);
      expect(near.map((p) => p.unitId), `${label}: one tank alone on the carry's flank`).toEqual([layout.tankId]);
      expect(front.some((p) => p.col === (layout.side === "left" ? 6 : 0)), `${label}: the rest holds the far edge`).toBe(true);
    } else {
      const lineUnits = layout.placements.filter((p) => partOf(units[p.index]) === "line" && p.unitId !== layout.carryId);
      expect(front.length, `${label}: a wall`).toBeGreaterThanOrEqual(Math.min(lineUnits.length, 3));
    }
    const carry = layout.placements.find((p) => p.unitId === layout.carryId);
    if (carry && carry.reason === "CARRY_BACK_SIDE") {
      const backBeside = layout.placements.filter((p) => p !== carry && p.row >= LAYOUT_ROWS.third && hexesTouch(p, carry));
      if (f.backline === "spread") expect(backBeside.map((p) => p.unitId), `${label}: nobody beside the carry in a spread back line`).toEqual([]);
      if (f.backline === "corner-pair") expect(backBeside.length, `${label}: a partner beside the carry`).toBeGreaterThan(0);
      const fromEdge = layout.side === "left" ? carry.col : 6 - carry.col;
      if (f.carrySpot === "corner") expect(fromEdge, `${label}: carry in the corner`).toBe(0);
      else expect([1, 2], `${label}: carry a step in`).toContain(fromEdge);
    }
  }

  it("stands a tank whose ability pays off when hit alone in the middle, the other tanks two rows back behind it", () => {
    const units = [archer, taunter, tank2, tank3, mage];
    const layout = generateLayout(units);
    expect(layout.formation).toMatchObject({ front: "lone", why: "rewards-hits", anchorId: "taunter" });
    expectShape(units, layout, "taunter");
    for (const id of ["tank2", "tank3"]) expect(at(layout, id), id).toMatchObject({ row: 2, reason: "SECOND_LINE", step: "front" });
    // Behind the anchor: in the middle three columns, so the anchor stays the nearest target for the enemy.
    for (const id of ["tank2", "tank3"]) expect(Math.abs(at(layout, id).col - middle), id).toBeLessThanOrEqual(1);
    expect(reviewLayout(units, layout).map((f) => f.code)).not.toContain("LINE_IN_BACK");
    expect(reviewLayout(units, layout).map((f) => f.code)).not.toContain("THIN_FRONT");
    // Another front-line unit holding defensive items keeps the wall: the lone front is for the board's only item tank.
    const shared = [archer, taunter, unit({ unitId: "tank2", job: "tank", items: [defense] }), tank3, mage];
    expect(generateLayout(shared).formation.front).toBe("wall");
  });

  it("keeps a melee carry behind a lone front in the third row on the carry side, with the rest of the team", () => {
    const blade = unit({ unitId: "blade", job: "fighter", cost: 4, items: [damage, damage, damage] });
    const units = [blade, taunter, tank2, tank3, mage];
    const layout = generateLayout(units, { intent: { front: "lone" } });
    expect(layout.formation.front).toBe("lone");
    expectShape(units, layout, "blade behind a lone front");
    expect(at(layout, "blade")).toMatchObject({ row: 2, col: 0, reason: "SECOND_MELEE_CARRY" });
  });

  it("lets a carry that is a tank lead alone from the front", () => {
    const brute = unit({ unitId: "brute", job: "tank", cost: 4, health: 1000, items: [damage, damage, defense] });
    const units = [brute, tank2, tank3, mage];
    const layout = generateLayout(units, { carryId: "brute" });
    expect(layout.carryId).toBe("brute");
    expect(layout.formation).toMatchObject({ front: "lone", why: "tank-carry", anchorId: "brute" });
    expect(at(layout, "brute")).toMatchObject({ row: 0, col: middle, reason: "FRONT_CARRY" });
    expectShape(units, layout, "brute");
  });

  it("splits the front for a range-1 carry: one tank on the carry's flank, the rest on the far side", () => {
    const blade = unit({ unitId: "blade", job: "fighter", cost: 4, items: [damage, damage, damage] });
    const units = [blade, tank, tank2, tank3, mage];
    const layout = generateLayout(units);
    expect(layout.formation).toMatchObject({ front: "split", why: "melee-flank" });
    expectShape(units, layout, "blade");
    expect(hexesTouch(at(layout, "blade"), at(layout, "tank"))).toBe(true);
  });

  it("builds one wall by default, and follows a board's intent over the units' reading", () => {
    const units = [archer, tank, tank2, tank3, mage];
    const wall = generateLayout(units);
    expect(wall.formation).toMatchObject({ front: "wall", why: "default" });
    expectShape(units, wall, "wall");
    const lone = generateLayout(units, { intent: { front: "lone" } });
    expect(lone.formation).toMatchObject({ front: "lone", why: "board", anchorId: "tank" });
    expectShape(units, lone, "lone by intent");
    const kept = generateLayout([archer, taunter, tank2, tank3, mage], { intent: { front: "wall" } });
    expect(kept.formation.front).toBe("wall");
    // A shape the board cannot form falls back to a wall: no front-line unit to stand alone.
    const bare = [archer, mage, unit({ unitId: "fighter", job: "fighter" })];
    expect(generateLayout(bare, { intent: { front: "lone" } }).formation.front).toBe("wall");
  });

  it("starts a caster whose spell lands where the most enemies stand a step in; others in the corner", () => {
    const bomber = unit({ unitId: "bomber", job: "caster", ranged: true, range: 4, cost: 4, items: [damage, damage, damage], ability: "Launch a bomb at the location nearby that has the most surrounding enemies." });
    const units = [bomber, tank, tank2, mage];
    const layout = generateLayout(units);
    expect(layout.formation.carrySpot).toBe("inner");
    expectShape(units, layout, "bomber");
    expect(generateLayout(units, { intent: { carrySpot: "corner" } }).placements.find((p) => p.unitId === "bomber")!.col).toBe(0);
  });

  it("pairs the carry with its partner, or spreads the back line, as the intent says", () => {
    const units = [archer, gunner, tank, tank2, mage];
    const pair = generateLayout(units, { intent: { backline: "corner-pair" } });
    expect(hexesTouch(at(pair, "gunner"), at(pair, "archer"))).toBe(true);
    const spread = generateLayout(units, { intent: { backline: "spread" } });
    expect(checkLayout(units, spread)).toEqual([]);
    expect(spread.placements.filter((p) => p.row >= LAYOUT_ROWS.third && p.unitId !== "archer" && hexesTouch(p, at(spread, "archer")))).toEqual([]);
  });

  it("lays out every saved board to its formation intent: the file's words where it names one, the shape's geometry everywhere", () => {
    const named = intents.intents?.intents ?? {};
    for (const v of views) {
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      const entry = named[v.id];
      if (entry?.front) expect(v.layout.formation.front, v.id).toBe(entry.front);
      if (entry?.carrySpot) expect(v.layout.formation.carrySpot, v.id).toBe(entry.carrySpot);
      if (entry?.backline) expect(v.layout.formation.backline, v.id).toBe(entry.backline);
      expectShape(units, v.layout, v.id);
    }
  });

  it("holds a melee carry back when the board's intent says so: the third row, or the back corner on the carry side", () => {
    const blade = unit({ unitId: "blade", job: "fighter", cost: 4, items: [damage, damage, damage] });
    const units = [unit({ unitId: "t1", job: "tank", items: [defense, defense] }), unit({ unitId: "t2", job: "tank" }), unit({ unitId: "t3", job: "tank" }), blade, unit({ unitId: "mage", job: "caster", ranged: true, range: 4 })];
    const plain = generateLayout(units, { intent: { front: "wall" } });
    expect(at(plain, "blade").row).toBe(LAYOUT_ROWS.second);
    const held = generateLayout(units, { intent: { front: "wall", carrySpot: "held-back" } });
    expect(checkLayout(units, held)).toEqual([]);
    expect(at(held, "blade")).toMatchObject({ row: LAYOUT_ROWS.third, reason: "SECOND_MELEE_CARRY" });
    expect(sideOf(at(held, "blade").col)).toBe("left");
    const corner = generateLayout(units, { intent: { front: "wall", carrySpot: "back-corner" } });
    expect(checkLayout(units, corner)).toEqual([]);
    expect(at(corner, "blade")).toMatchObject({ row: LAYOUT_ROWS.back, col: 0, reason: "SECOND_MELEE_CARRY" });
    expect(reviewLayout(units, corner).filter((f) => f.code === "MELEE_FAR" && f.unitId === "blade")).toEqual([]);
    // Without the intent, a melee carry in the back corner breaks the hard rule.
    expect(checkLayout(units, { ...corner, formation: { ...corner.formation, carrySpot: "corner" } })).toContain("the melee carry blade is not in the second row");
  });

  it("puts a tank carry on a wall in the second row, as a melee carry, without breaking", () => {
    const brute = unit({ unitId: "brute", job: "tank", cost: 4, health: 1000, items: [damage, damage, defense] });
    const units = [brute, tank2, tank3, mage];
    const layout = generateLayout(units, { carryId: "brute", intent: { front: "wall" } });
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "brute")).toMatchObject({ row: 1, reason: "SECOND_MELEE_CARRY" });
  });

  it("keeps the intents file to words: known boards, the vocabulary, a reason, no numbers or positions", () => {
    expect(intents.problems).toEqual([]);
    const raw = readFileSync(path.join(process.cwd(), "data", "sets", String(setNumber), "formation-intents.json"), "utf8");
    const file = JSON.parse(raw);
    expect(positionKeysIn(file)).toEqual([]);
    for (const [id, entry] of Object.entries(file.intents as Record<string, Record<string, unknown>>)) {
      // Words only; the one exception is the owner's own hand (`ownerMoves`, directions, checked below).
      for (const [k, value] of Object.entries(entry)) if (k !== "ownerMoves") expect(typeof value, `${id}.${k}`).toBe("string");
    }
    const ids = new Set(views.map((v) => v.id));
    expect(validateIntents({ ...file, intents: { nope: { front: "wall", reason: "x".repeat(30) } } }, ids)).toEqual(["nope: no saved board has this id"]);
    expect(validateIntents({ ...file, intents: { [views[0].id]: { front: "lone", row: 0, reason: "x".repeat(30) } as never } }, ids)).toEqual([`${views[0].id}: unknown field "row"`]);
    // An owner move holds a unit and a direction, with the owner and date in its reason: never a coordinate.
    const owned = (ownerMoves: unknown) => validateIntents({ ...file, intents: { [views[0].id]: { reason: "x".repeat(30), ownerMoves } as never } }, ids);
    expect(owned({ reason: "owner, 2026-11-16: by hand", moves: [{ unit: "U", to: "down-right" }] })).toEqual([]);
    expect(owned({ reason: "owner, 2026-11-16: by hand", moves: [{ unit: "U", row: 2, col: 1, to: "left" }] })).toEqual([`${views[0].id}.ownerMoves[0]: unknown field "row"`, `${views[0].id}.ownerMoves[0]: unknown field "col"`]);
    expect(owned({ reason: "from a guide", moves: [{ unit: "U", to: "down" }] })).toEqual([`${views[0].id}.ownerMoves: the reason must say "owner, <date>"`, `${views[0].id}.ownerMoves[0]: "to" is not one of left, right, up-left, up-right, down-left, down-right`]);
  });

  it("applies the owner's hand placements after the engine, keeping every hard rule, reason and build step", () => {
    const owned = Object.entries(intents.intents!.intents).filter(([, e]) => e.ownerMoves);
    expect(owned.length).toBeGreaterThan(0);
    for (const [id, entry] of owned) {
      const v = views.find((x) => x.id === id)!;
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      const engine = generateLayout(units, { carryId: v.carry.unit.id, intent: boardLayoutOptions(intents.intents, id).intent });
      const moved = applyOwnerMoves(units, engine, entry.ownerMoves!.moves);
      expect(moved.problems, id).toEqual([]);
      expect(v.layout, `${id} shows the owner's placement`).toEqual(moved.layout);
      expect(v.layout.steps, `${id} keeps its build steps`).toEqual(engine.steps);
      expect(v.layout.placements.map((p) => [p.reason, p.step]), id).toEqual(engine.placements.map((p) => [p.reason, p.step]));
    }
  });

  it("refuses an owner move onto a taken hex or off the board", () => {
    const tank = unit({ unitId: "tank", job: "tank", items: [defense, defense] });
    const mage = unit({ unitId: "mage", ranged: true, range: 4, items: [damage, damage] });
    const units = [tank, mage];
    const layout = generateLayout(units, { carryId: "mage" });
    const carry = at(layout, "mage");
    expect(applyOwnerMoves(units, layout, [{ unit: "mage", to: carry.col === 0 ? "left" : "right" }]).problems[0]).toBe("mage would step off the board");
    expect(applyOwnerMoves(units, layout, [{ unit: "ghost", to: "left" }]).problems).toContain("ghost is not on the board");
    expect(generateLayout(units, { carryId: "mage", ownerMoves: [{ unit: "ghost", to: "left" }] }), "a bad move leaves the engine's layout").toEqual(layout);
  });
});

/** Any position-like key anywhere in a value: a hex, a row with a column, coordinates. */
function positionKeysIn(value: unknown, at = "$"): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => positionKeysIn(v, `${at}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) => [...(["hex", "hexes", "row", "col", "position", "positions", "boardIndex"].includes(k) ? [`${at}.${k}`] : []), ...positionKeysIn(v, `${at}.${k}`)]);
  }
  return [];
}
