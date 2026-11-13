import { describe, expect, it } from "vitest";
import { LEVELLING } from "@/config/rating";
import { getLevelling } from "@/lib/levelling";
import { boardStyle, findCarry, findMainCarry, findTank, itemDamage, itemRoleKind, roleSide } from "@/lib/rating/board";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import type { SetDetails } from "@/lib/sets/lookup";
import { defensive, finished, offensive, unit, units } from "./helpers/ratingFakes";

describe("item kinds for roles", () => {
  it("compares offensive and defensive stat kinds; mana counts for neither", () => {
    expect(itemRoleKind({ stats: ["AD", "CritChance"], category: "finished" })).toBe("offensive");
    expect(itemRoleKind({ stats: ["Armor"], category: "finished" })).toBe("defensive");
    expect(itemRoleKind({ stats: ["MagicResist", "ManaRegen"], category: "finished" })).toBe("defensive");
    expect(itemRoleKind({ stats: ["AP", "Armor", "Health"], category: "finished" })).toBe("defensive");
    expect(itemRoleKind({ stats: ["AD", "AP", "AS", "Armor"], category: "radiant" })).toBe("offensive");
    expect(itemRoleKind({ stats: ["AP", "Health", "ManaRegen"], category: "artifact" })).toBe("flexible");
  });

  it("treats emblems, tactician's items and support items as flexible, and random-item givers as random", () => {
    expect(itemRoleKind({ stats: ["Health"], category: "emblem" })).toBe("flexible");
    expect(itemRoleKind({ stats: [], category: "tactician" })).toBe("flexible");
    expect(itemRoleKind({ stats: ["CritChance", "Health"], description: "Each round: Equip 2 random items." })).toBe("random");
  });

  it("reads an item's damage type: attack damage alone, ability power alone, or both", () => {
    expect(itemDamage(["AD"])).toBe("attack");
    expect(itemDamage(["AD", "CritChance"])).toBe("attack");
    expect(itemDamage(["AD", "AS", "CritChance"])).toBe("attack");
    expect(itemDamage(["AP"])).toBe("magic");
    expect(itemDamage(["AP", "CritChance"])).toBe("magic");
    // Attack speed with ability power feeds attack carries too; attack speed or crit alone suit any carry.
    expect(itemDamage(["AP", "AS"])).toBe("mixed");
    expect(itemDamage(["AD", "AP", "ManaRegen"])).toBe("mixed");
    expect(itemDamage(["AS", "DamageAmp"])).toBeNull();
    expect(itemDamage(["AS", "CritChance"])).toBeNull();
  });

  it("classifies the saved set's items sensibly", () => {
    const set = currentSetNumber();
    const lookup = getSetLookup(set)!;
    const details = loadSetFile<SetDetails>("set-details.json", set);
    const kinds = Object.keys(details.items ?? {}).map((id) => {
      const item = lookup.item(id);
      return { item, kind: item ? itemRoleKind(item) : null };
    });
    // Every random-item giver is a finished or radiant item whose text says so.
    const random = kinds.filter((k) => k.kind === "random");
    expect(random.length).toBeGreaterThan(0);
    for (const { item } of random) expect(item?.description).toMatch(/random/i);
    // Items with only one defensive stat are defensive; only one offensive stat, offensive.
    for (const { item, kind } of kinds) {
      if (!item || item.isComponent || kind === "random" || item.category !== "finished") continue;
      if (item.stats.length === 1 && ["Armor", "MagicResist", "Health"].includes(item.stats[0])) expect(kind).toBe("defensive");
      if (item.stats.length === 1 && ["AD", "AP", "AS"].includes(item.stats[0])) expect(kind).toBe("offensive");
    }
    // Emblems never count for a side.
    for (const { item, kind } of kinds) if (item?.category === "emblem") expect(kind).toBe("flexible");
  });
});

describe("role sides", () => {
  it("puts tanks in front, casters and marksmen behind, the rest either", () => {
    expect(roleSide("tank")).toBe("front");
    expect(roleSide("caster")).toBe("back");
    expect(roleSide("marksman")).toBe("back");
    for (const job of ["fighter", "assassin", "specialist", "unknown"] as const) expect(roleSide(job)).toBe("either");
  });
});

describe("carry and tank", () => {
  it("picks the unit with the most items of the kind, at least 2, ties to the more valuable unit", () => {
    const a = unit(2, 2, offensive(2), { name: "A" });
    const b = unit(4, 2, offensive(2), { name: "B" });
    const c = unit(1, 2, offensive(1), { name: "C" });
    expect(findCarry([a, b, c])?.name).toBe("B");
    expect(findCarry([c, unit(3, 2, defensive(3))])).toBeNull();
    expect(findTank([unit(3, 2, defensive(3), { name: "T" }), a])?.name).toBe("T");
  });

  it("takes the main carry from units that are not tanks, unless only tanks hold items", () => {
    const tank = unit(5, 2, defensive(3), { name: "Tank", side: "front" });
    expect(findMainCarry([tank, unit(3, 2, finished(2), { name: "Dps" })])?.name).toBe("Dps");
    expect(findMainCarry([tank, unit(3, 2)])?.name).toBe("Tank");
    expect(findMainCarry(units(3, 2))).toBeNull();
  });
});

describe("board style", () => {
  it("calls a board reroll when a low-cost 3-star holds 2 items, at that unit's cost", () => {
    expect(boardStyle([unit(2, 3, finished(2)), unit(1, 3), ...units(6, 4, 2)])).toEqual({ kind: "reroll", rerollCost: 2 });
  });

  it("calls a board reroll with two low-cost 3-stars, at the higher cost", () => {
    expect(boardStyle([unit(1, 3), unit(3, 3), ...units(6, 4, 2)])).toEqual({ kind: "reroll", rerollCost: 3 });
  });

  it("calls a board high-cost when half its units cost 4 or 5", () => {
    expect(boardStyle([...units(4, 4, 2), ...units(4, 2, 2)])).toEqual({ kind: "high-cost", rerollCost: null });
    expect(boardStyle([...units(3, 4, 2), ...units(5, 2, 2)])).toEqual({ kind: "standard", rerollCost: null });
  });

  it("does not call one unitemized low-cost 3-star a reroll board", () => {
    expect(boardStyle([unit(1, 3), ...units(7, 3, 2)]).kind).toBe("standard");
  });
});

describe("levelling table agrees with the levelling guide", () => {
  it("holds each reroll cost at the guide's stay-at level somewhere from stage 3", () => {
    for (const row of getLevelling().reroll) {
      const table = LEVELLING.rerollByCost[row.cost];
      expect(table, `reroll cost ${row.cost}`).toBeDefined();
      expect(Object.entries(table).some(([stage, level]) => Number(stage) >= 3 && level === row.stayAt)).toBe(true);
    }
  });
});
