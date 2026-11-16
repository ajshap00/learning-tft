import { describe, expect, it } from "vitest";
import rules from "@/data/rules.json";
import { getExampleBoards, getRecommendedBoards } from "@/lib/boards";
import { unitEffects } from "@/lib/boards/derive";
import type { ExamplePiece } from "@/lib/boards/example-steps";
import {
  BUILD_STEPS,
  checkLayout,
  diveOf,
  generateLayout,
  hexesTouch,
  jobRows,
  LAYOUT_ROWS,
  layoutUnit,
  sideOf,
  type Layout,
  type LayoutUnit,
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
 * two-space units on two hexes, team spaces within the level, the carry never
 * in front (a melee carry in the second row on the carry side), a tank in
 * front when the board has one, a carry side (never centred), the same board
 * giving the same layout. The checks run over every saved board and every
 * place a generated board is drawn.
 */

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const catalog = getCatalog(lookup);
const views = getRecommendedBoards(setNumber)!.boards;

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
function stepProblems(pieces: readonly Pick<ExamplePiece, "unit" | "row" | "col">[], level: number, carryId: string | null): string[] {
  const problems: string[] = [];
  const hexes = new Set(pieces.map((p) => `${p.row},${p.col}`));
  if (hexes.size !== pieces.length) problems.push("a hex used twice");
  if (pieces.some((p) => p.row < 0 || p.row > 3 || p.col < 0 || p.col > 6)) problems.push("a unit off the board");
  if (pieces.length > level) problems.push(`${pieces.length} units at level ${level}`);
  const carry = pieces.find((p) => p.unit.id === carryId);
  if (carry && carry.row === LAYOUT_ROWS.front) problems.push(`the carry ${carry.unit.name} is in front`);
  const tanks = pieces.filter((p) => isTankRole(p.unit) && p.unit.id !== carryId);
  if (tanks.length > 0 && !tanks.some((p) => p.row === LAYOUT_ROWS.front)) problems.push("a tank but none in front");
  return problems;
}

describe("the generator's rules", () => {
  const tank = unit({ unitId: "tank", job: "tank", cost: 4, items: [defense, defense] });
  const tank2 = unit({ unitId: "tank2", job: "tank", cost: 2 });
  const fighter = unit({ unitId: "fighter", job: "fighter", cost: 3 });
  const archer = unit({ unitId: "archer", job: "marksman", ranged: true, cost: 4, items: [damage, damage, damage] });
  const mage = unit({ unitId: "mage", job: "caster", ranged: true, cost: 2, health: 500 });
  const sturdy = unit({ unitId: "sturdy", job: "caster", ranged: true, cost: 3, health: 900, items: [defense] });

  it("puts tanks in front, fighters in the second row, the ranged carry in the back corner of the carry side with a sturdy unit beside it", () => {
    const units = [mage, fighter, archer, tank2, sturdy, tank];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(layout.carryId).toBe("archer");
    expect(layout.side).toBe("left");
    expect(at(layout, "tank").row).toBe(0);
    expect(at(layout, "tank2").row).toBe(0);
    expect(at(layout, "fighter")).toMatchObject({ row: 1, reason: "SECOND_FIGHTER" });
    expect(at(layout, "archer")).toMatchObject({ row: 3, col: 0, reason: "CARRY_BACK_SIDE" });
    expect(at(layout, "sturdy")).toMatchObject({ reason: "PROTECT_CARRY", neighbor: "archer" });
    expect(hexesTouch(at(layout, "sturdy"), at(layout, "archer"))).toBe(true);
    expect(at(layout, "mage").reason).toBe("BACK_RANGED");
    expect(layout.tankId).toBe("tank");
  });

  it("gives the same layout for the same board, and mirrors it to the other side when asked", () => {
    const units = [mage, fighter, archer, tank2, sturdy, tank];
    expect(generateLayout(units)).toEqual(generateLayout(units));
    const right = generateLayout(units, { side: "right" });
    expect(checkLayout(units, right)).toEqual([]);
    expect(at(right, "archer")).toMatchObject({ row: 3, col: 6 });
  });

  it("stands a melee carry in the second row on the carry side, touching the main tank", () => {
    const blade = unit({ unitId: "blade", job: "fighter", cost: 4, items: [damage, damage, damage] });
    const units = [blade, tank, tank2, mage];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "blade")).toMatchObject({ row: 1, reason: "SECOND_MELEE_CARRY", neighbor: "tank" });
    expect(sideOf(at(layout, "blade").col)).toBe("left");
    expect(hexesTouch(at(layout, "blade"), at(layout, "tank"))).toBe(true);
    expect(layout.divers).toBeNull();
  });

  it("lays out a board with no carry (no unit holds a damage item)", () => {
    const units = [tank2, fighter, mage, unit({ unitId: "tankish", job: "tank", items: [defense, defense, defense] })];
    const layout = generateLayout(units);
    expect(layout.carryId).toBeNull();
    expect(checkLayout(units, layout)).toEqual([]);
  });

  it("makes the divers variant: the sturdy unit takes the corner and the carry moves one hex in", () => {
    const units = [archer, sturdy, tank];
    const layout = generateLayout(units);
    expect(layout.divers).not.toBeNull();
    const carry = layout.divers!.find((p) => p.unitId === "archer")!;
    const cover = layout.divers!.find((p) => p.unitId === "sturdy")!;
    expect([carry.row, carry.col]).toEqual([3, 1]);
    expect([cover.row, cover.col]).toEqual([3, 0]);
    expect(checkLayout(units, { ...layout, placements: layout.divers! })).toEqual([]);
    // Nothing to swap: no variant.
    expect(generateLayout([archer, tank]).divers).toBeNull();
  });

  it("picks the carry's cover from sturdy units: defensive items in the back, then a fighter, then a spare tank, never the main tank", () => {
    expect(at(generateLayout([archer, fighter, tank, mage]), "fighter")).toMatchObject({ reason: "PROTECT_CARRY", sturdy: true, row: 3 });
    const spare = generateLayout([archer, tank, tank2, unit({ unitId: "tank3", job: "tank" }), mage]);
    expect(at(spare, "tank2")).toMatchObject({ reason: "PROTECT_CARRY", sturdy: true });
    expect(at(spare, "tank")).toMatchObject({ reason: "FRONT_TANK", row: 0 });
    expect(spare.divers).not.toBeNull();
    // A front line of two keeps both tanks.
    expect(at(generateLayout([archer, tank, tank2, mage]), "tank2").row).toBe(0);
    // Only the main tank: a back-line unit stands beside the carry, not sturdy, and there is no divers variant.
    const lone = generateLayout([archer, tank, mage]);
    expect(at(lone, "tank").row).toBe(0);
    expect(at(lone, "mage")).toMatchObject({ reason: "PROTECT_CARRY", sturdy: false });
    expect(lone.divers).toBeNull();
  });

  it("places an assassin carry by its ability, in the second row on the carry side", () => {
    const leaper = unit({ unitId: "leaper", job: "assassin", cost: 4, items: [damage, damage, damage], ability: "Leap to the farthest enemy nearby and strike." });
    const rusher = unit({ unitId: "rusher", job: "assassin", cost: 4, items: [damage, damage, damage], ability: "Gain a shield and rush through a nearby group of enemies." });
    for (const carry of [leaper, rusher]) {
      const units = [carry, tank, tank2, mage];
      const layout = generateLayout(units);
      expect(checkLayout(units, layout), carry.unitId).toEqual([]);
      expect(at(layout, carry.unitId)).toMatchObject({ row: 1, reason: "ASSASSIN_BY_ABILITY", step: "carry", dive: carry === leaper ? "leap" : "rush" });
      expect(sideOf(at(layout, carry.unitId).col), carry.unitId).toBe("left");
    }
  });

  it("puts a two-space unit on two touching hexes", () => {
    const big = unit({ unitId: "big", job: "fighter", slots: 2, ranged: true });
    const units = [tank, big, archer];
    const layout = generateLayout(units);
    expect(at(layout, "big").hexes).toHaveLength(2);
    expect(checkLayout(units, layout, 4)).toEqual([]);
    expect(checkLayout(units, layout, 3)).toEqual(["4 team spaces at level 3"]);
  });

  it("places assassins by their ability: a leap on the far flank, a rush in the middle near the fight", () => {
    const leaper = unit({ unitId: "leaper", job: "assassin", ability: "Leap to the farthest enemy nearby and strike." });
    const rusher = unit({ unitId: "rusher", job: "assassin", ability: "Gain a shield and rush through a nearby group of enemies." });
    const units = [tank, tank2, archer, leaper, rusher];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "leaper")).toMatchObject({ row: 1, col: 6, reason: "ASSASSIN_BY_ABILITY", dive: "leap" });
    expect(at(layout, "rusher")).toMatchObject({ row: 1, reason: "ASSASSIN_BY_ABILITY", dive: "rush" });
    expect(Math.abs(at(layout, "rusher").col - 3)).toBeLessThanOrEqual(1);
    expect(diveOf("Fire a bolt at the current target.")).toBeNull();
  });

  it("stands supports and units that reward adjacent allies touching the carry; a unit that wants no neighbours alone", () => {
    const healer = unit({ unitId: "healer", job: "caster", ranged: true, ability: "Heal the lowest health ally and shield nearby allies." });
    const lunar = unit({ unitId: "lunar", job: "caster", ranged: true, traitTexts: ["Lunar champions and adjacent allies gain Attack Speed."] });
    const loner = unit({ unitId: "loner", job: "fighter", items: [{ kind: "mixed", text: "Combat Start: If there are no adjacent allies, gain Health." }] });
    const units = [tank, archer, sturdy, healer, lunar, loner];
    const layout = generateLayout(units);
    expect(checkLayout(units, layout)).toEqual([]);
    expect(at(layout, "healer")).toMatchObject({ reason: "SUPPORT_NEAR_CARRY", neighbor: "archer" });
    expect(hexesTouch(at(layout, "healer"), at(layout, "archer"))).toBe(true);
    expect(at(layout, "lunar").reason).toBe("POSITION_EFFECT");
    expect(hexesTouch(at(layout, "lunar"), at(layout, "archer"))).toBe(true);
    const lonerAt = at(layout, "loner");
    expect(lonerAt.reason).toBe("POSITION_EFFECT");
    expect(layout.placements.filter((p) => p !== lonerAt && hexesTouch(p, lonerAt))).toEqual([]);
  });

  it("lists the build in three steps: front line, the carry and its cover, the rest", () => {
    const units = [mage, fighter, archer, tank2, sturdy, tank];
    const layout = generateLayout(units);
    expect(layout.steps.map((s) => s.id)).toEqual([...BUILD_STEPS]);
    expect(layout.steps[0].unitIds).toEqual(["tank", "tank2"]);
    expect(layout.steps[1].unitIds).toEqual(["archer", "sturdy"]);
    expect(layout.steps[2].unitIds.sort()).toEqual(["fighter", "mage"]);
    expect(layout.steps.flatMap((s) => s.unitIds).sort()).toEqual(units.map((u) => u.unitId).sort());
  });

  it("flags a broken layout", () => {
    const units = [archer, tank];
    const layout = generateLayout(units);
    const front = { ...layout, placements: layout.placements.map((p) => (p.unitId === "archer" ? { ...p, row: 0, col: 3, hexes: [{ row: 0, col: 3 }] } : p)) };
    expect(checkLayout(units, front).join("; ")).toMatch(/the carry archer is in the front row/);
    const twice = { ...layout, placements: layout.placements.map((p) => ({ ...p, row: 0, col: 1, hexes: [{ row: 0, col: 1 }] })) };
    expect(checkLayout(units, twice).join("; ")).toMatch(/used twice/);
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
      expect(generateLayout(units, { carryId: v.carry.unit.id }), `${v.id} is deterministic`).toEqual(v.layout);
      if (v.layout.divers) {
        // The divers variant keeps the rules, and its corner bait is sturdy: a tank, a fighter or a unit holding defensive items.
        expect(checkLayout(units, { ...v.layout, placements: v.layout.divers }, v.level), `${v.id} divers`).toEqual([]);
        const bait = v.layout.divers.find((p) => p.reason === "PROTECT_CARRY")!;
        const u = units[bait.index];
        expect(u.job === "tank" || u.job === "fighter" || u.items.some((i) => i.kind === "defensive") || u.items.filter((i) => i.kind === "mixed").length >= 2, `${v.id} ${bait.unitId}`).toBe(true);
      }
      for (const p of v.layout.placements) {
        const job = units[p.index].job;
        const full = (rows: number[]) => rows.every((r) => v.layout.placements.filter((q) => q.row === r).length >= 7);
        if (p.reason === "FRONT_TANK" && !full(jobRows("tank"))) expect(jobRows("tank"), `${v.id} ${p.unitId}`).toContain(p.row);
        if (p.reason === "SECOND_FIGHTER" && job === "fighter" && !full(jobRows("fighter"))) expect(jobRows("fighter"), `${v.id} ${p.unitId}`).toContain(p.row);
        if (p.reason === "BACK_RANGED" && (job === "marksman" || job === "caster") && !full(jobRows(job))) expect(jobRows(job), `${v.id} ${p.unitId}`).toContain(p.row);
      }
    }
  });

  it("marks a carry that holds damage items as the carry, and stands every other unit somewhere with a reason", () => {
    for (const v of views) {
      for (const p of v.layout.placements) expect(p.reason, `${v.id} ${p.unitId}`).toBeTruthy();
      if (v.layout.carryId) expect(v.layout.placements.find((p) => p.unitId === v.layout.carryId)!.row, v.id).not.toBe(LAYOUT_ROWS.front);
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
