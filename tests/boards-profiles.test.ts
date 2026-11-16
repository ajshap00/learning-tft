import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { unitEffects } from "@/lib/boards/derive";
import { generateLayout, layoutUnit, type LayoutUnit } from "@/lib/boards/positioning";
import { checkProfiles, validateProfiles, zoneOf, type ProfileFlag, type UnitProfilesFile } from "@/lib/boards/profiles";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { buildFromItems } from "@/lib/sets/builds";
import { getCatalog } from "@/lib/sets/catalog";

/*
 * Unit profiles (data/sets/<set>/unit-profiles.json, owner 2026-11-16): where a
 * unit tends to stand when it is not the carry, in zone words. They never move a
 * unit; the check only flags placements outside a profile. These tests keep the
 * file to words and check the flagging; over the saved boards they list the
 * flags (for a person to read after a patch or an engine change) and pass.
 */

const setNumber = currentSetNumber();
const file = JSON.parse(readFileSync(path.join(process.cwd(), "data", "sets", String(setNumber), "unit-profiles.json"), "utf8")) as UnitProfilesFile;
const details = JSON.parse(readFileSync(path.join(process.cwd(), "data", "sets", String(setNumber), "set-details.json"), "utf8")) as { units: Record<string, unknown> };

const unit = (over: Partial<LayoutUnit> & { unitId: string }): LayoutUnit => ({ cost: 1, ranged: false, job: null, ability: null, health: 600, stars: 1, slots: 1, items: [], traitTexts: [], ...over });

describe("the unit profiles file", () => {
  it("names only units of the set, in the zone vocabulary, each with a confidence and its evidence", () => {
    expect(validateProfiles(file, new Set(Object.keys(details.units)))).toEqual([]);
    expect(Object.keys(file.profiles).length).toBeGreaterThan(0);
  });

  it("refuses positions and words outside the vocabulary", () => {
    const bad = {
      patch: "x",
      profiles: {
        A: { preferred: { rows: ["front"], col: 2 }, allowed: { rows: ["middle"] }, confidence: "sure", evidence: "" },
        Z: { preferred: {}, allowed: {}, confidence: "low", evidence: "seen on many boards", byBuild: { XX: { preferred: { hex: 1 }, confidence: "low", evidence: "few boards here" } } },
      },
    } as unknown as UnitProfilesFile;
    const problems = validateProfiles(bad, new Set(["A"]));
    expect(problems).toEqual(expect.arrayContaining([
      'A.preferred: unknown field "col" (a position never belongs here)',
      "A.allowed.rows: a list of front, second, third, back",
      "A: confidence must be one of high, medium, low",
      "A: needs its evidence in words",
      "Z: no unit in the set has this id",
      'Z.byBuild: unknown build "XX"',
      'Z.byBuild.XX.preferred: unknown field "hex" (a position never belongs here)',
    ]));
  });
});

describe("checking a layout against the profiles", () => {
  const tank = unit({ unitId: "tank", job: "tank", items: [{ kind: "defensive", text: null }, { kind: "defensive", text: null }] });
  const edgeTank = unit({ unitId: "edgeTank", job: "tank" });
  const archer = unit({ unitId: "archer", job: "marksman", ranged: true, range: 4, items: [{ kind: "offensive", text: null }, { kind: "offensive", text: null }] });
  const mage = unit({ unitId: "mage", job: "caster", ranged: true, range: 4 });
  const units = [tank, edgeTank, archer, mage];
  const layout = generateLayout(units);
  const profiles: UnitProfilesFile["profiles"] = {
    edgeTank: { preferred: { rows: ["front"], edge: true }, allowed: { rows: ["front"] }, confidence: "high", evidence: "made-up board for the test" },
    mage: { preferred: { rows: ["back"], sides: ["far"] }, allowed: { rows: ["second"] }, confidence: "low", evidence: "made-up board for the test", byBuild: { AP: { preferred: { rows: ["back"] }, confidence: "low", evidence: "made-up board for the test" } } },
    archer: { preferred: { rows: ["front"] }, allowed: { rows: ["front"] }, confidence: "high", evidence: "made-up board for the test" },
  };

  it("reads zones relative to the carry side", () => {
    expect(zoneOf({ row: 3, col: 6 }, "left")).toEqual({ row: "back", side: "far", edge: true, farCorner: true });
    expect(zoneOf({ row: 3, col: 0 }, "right")).toEqual({ row: "back", side: "far", edge: true, farCorner: true });
    expect(zoneOf({ row: 1, col: 3 }, "left")).toEqual({ row: "second", side: "middle", edge: false, farCorner: false });
  });

  it("flags a placement outside where a unit stands at all, and softly outside where it stands most; never the carry; never moves anyone", () => {
    const before = JSON.stringify(layout);
    const flags = checkProfiles(layout, profiles);
    expect(JSON.stringify(layout)).toBe(before);
    expect(flags.some((f) => f.unitId === "archer")).toBe(false);
    expect(flags).toEqual(expect.arrayContaining([expect.objectContaining({ unitId: "mage", level: "allowed", rule: "rows", confidence: "low" })]));
    const edge = flags.filter((f) => f.unitId === "edgeTank");
    expect(edge.every((f) => f.level === "preferred" && f.rule === "edge")).toBe(true);
    // The build a unit plays picks its preferred zone where the profile has one per build.
    const apFlags = checkProfiles(layout, profiles, units.map((u) => (u.unitId === "mage" ? "AP" : null)));
    expect(apFlags.some((f) => f.unitId === "mage" && f.rule === "sides")).toBe(false);
  });
});

describe("every saved board against the profiles (flags are listed, never failed on)", () => {
  it("lists each flag by board", () => {
    const lookup = getSetLookup(setNumber)!;
    const catalog = getCatalog(lookup);
    const views = getRecommendedBoards(setNumber)!.boards;
    const all: (ProfileFlag & { board: string; front: string })[] = [];
    for (const v of views) {
      const builds = v.pieces.map((p) => (p.unit.builds ? (p.unit.build ?? buildFromItems(p.unit.builds, p.items.map((i) => i.statWords))) : null));
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits, { slots: unitEffects(p.unit, catalog.traits).slots, stars: p.stars ?? 1 }));
      expect(units.length).toBe(v.layout.placements.length);
      for (const f of checkProfiles(v.layout, file.profiles, builds)) all.push({ ...f, board: v.id, front: v.layout.formation.front });
    }
    for (const f of all) expect(["allowed", "preferred"]).toContain(f.level);
    const strong = all.filter((f) => f.level === "allowed");
    console.log(`unit profiles: ${all.length} flags on ${new Set(all.map((f) => f.board)).size} boards (${strong.length} outside the allowed zone)\n${all.map((f) => `  ${f.level.padEnd(9)} ${f.confidence.padEnd(6)} ${f.board} (${f.front}) ${f.unitId}: ${f.rule}, ${f.note}`).join("\n")}`);
  });
});
