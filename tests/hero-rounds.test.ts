import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getHeroRound, heroSetFacts, readHeroRounds } from "@/lib/hero-rounds/load";
import { gradeBuild, proBuild, type HeroRoundsFile } from "@/lib/hero-rounds/types";
import { validateHeroRounds } from "@/lib/hero-rounds/validate";
import { currentPatch, getSetLookup } from "@/lib/sets";

const patches = readdirSync(path.join(process.cwd(), "data", "hero-rounds"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

describe("hero rounds data", () => {
  it.each(patches)("%s passes the validator against its set data", (patch) => {
    const file = readHeroRounds(patch)!;
    const lookup = getSetLookup(file.setNumber);
    expect(lookup).not.toBeNull();
    expect(validateHeroRounds(file, heroSetFacts(lookup!))).toEqual([]);
  });

  it("the current patch has a round ready for the card", () => {
    const view = getHeroRound();
    expect(view, `no valid data/hero-rounds/${currentPatch().patch}.json`).not.toBeNull();
    for (const c of view!.round.components) expect(view!.items[c]?.imageUrl).toBeTruthy();
    expect(Object.keys(view!.combos)).toHaveLength(6);
    // Owner notes never reach the page.
    expect(JSON.stringify(view)).not.toContain("todo");
  });
});

describe("hero rounds validator and grading", () => {
  const lookup = getSetLookup(18)!;
  const facts = heroSetFacts(lookup);
  const base = readHeroRounds("18.7")!;
  const clone = (): HeroRoundsFile => JSON.parse(JSON.stringify(base));

  it("grades the 18.7 round as the owner asked", () => {
    const round = base.rounds[0];
    const grade = (aph: string, hec: string) => gradeBuild(round, { DA_18_Aphelios: aph, DA_18_Hecarim: hec })?.tier;
    expect(grade("DA_KrakensFury", "DA_SteadfastHeart")).toBe("great");
    expect(grade("DA_LastWhisper", "DA_GargoyleStoneplate")).toBe("good");
    expect(grade("DA_Quicksilver", "DA_TitansResolve")).toBe("weak");
    expect(grade("DA_TitansResolve", "DA_Quicksilver")).toBe("weak");
    expect(grade("DA_SteadfastHeart", "DA_KrakensFury")).toBe("oops");
    expect(grade("DA_GargoyleStoneplate", "DA_LastWhisper")).toBe("oops");
    expect(proBuild(round)?.place).toEqual({ DA_18_Aphelios: "DA_KrakensFury", DA_18_Hecarim: "DA_SteadfastHeart" });
  });

  it("reports a missing grade, a wrong recipe item, a non-tank and a full unit", () => {
    const f = clone();
    const r = f.rounds[0];
    r.builds = r.builds.filter((b) => b.tier !== "weak");
    r.builds[0].place!.DA_18_Aphelios = "DA_InfinityEdge";
    r.units[0].unit = "DA_18_Xayah";
    r.units[1].holds.push({ item: "DA_InfinityEdge" }, { item: "DA_InfinityEdge" });
    const errors = validateHeroRounds(f, facts).join("\n");
    expect(errors).toMatch(/no grade for/);
    expect(errors).toMatch(/cannot make/);
    expect(errors).toMatch(/is not a tank/);
    expect(errors).toMatch(/no free item slot/);
  });

  it("reports a missing item line and a second great build", () => {
    const f = clone();
    const r = f.rounds[0];
    delete r.itemLines.DA_LastWhisper;
    r.builds[1].tier = "great";
    const errors = validateHeroRounds(f, facts).join("\n");
    expect(errors).toMatch(/no item line for DA_LastWhisper/);
    expect(errors).toMatch(/exactly one great/);
  });
});
