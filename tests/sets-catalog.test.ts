import { describe, expect, it } from "vitest";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { baseName, formOnlyTraits, formsAddOneTraitEach, getCatalog, memberName, toItemView, toTraitView, toUnitView, unknownItem, unknownUnit } from "@/lib/sets/catalog";
import { createSetLookup } from "@/lib/sets/lookup";

/** A small made-up set: two forms of one unit, a ranged unit, a trait, two parts and the item they make. */
const lookup = createSetLookup({
  setNumber: 5,
  dataDragonVersion: "1.2.3",
  champions: {
    data: {
      b: { id: "Set_B", name: "Beta", cost: 2, image: { full: "b.png", group: "tft-champion" } },
      a2: { id: "Set_A_Fire", name: "Alpha (Fire)", cost: 5 },
      a1: { id: "Set_A_Plain", name: "Alpha", cost: 5 },
      a3: { id: "Set_A_Ice", name: "Alpha (Ice)", cost: 5 },
      c: { id: "Set_C", name: "Gamma", cost: 1 },
    },
  },
  items: {
    data: {
      p: { id: "Set_Component_P", name: "Part P", image: { full: "p.png", group: "tft-item" } },
      q: { id: "Set_Component_Q", name: "Part Q" },
      f: { id: "Set_Finished", name: "Finished" },
    },
  },
  traits: {
    data: {
      t: { id: "T", name: "Team", image: { full: "t.png", group: "tft-trait" } },
      fire: { id: "Fire", name: "Fire" },
      ice: { id: "Ice", name: "Ice" },
      own: { id: "Own", name: "Own" },
    },
  },
  details: {
    units: {
      Set_B: {
        traits: ["T"],
        range: 4,
        mana: 50,
        ability: { name: "Zap", text: "Deal damage.", lines: [["Deal ", { n: [100, 150, 225], scale: ["AP"] }, " damage."]], gaps: 0 },
        stats: { health: 600, attackDamage: 40, armor: 20, magicResist: 20, attackSpeed: 0.7, range: 4, startMana: 10, maxMana: 50 },
        icon: true,
      },
      Set_A_Plain: { traits: ["Own"], range: 1, role: "APTankManaless", roleSource: "site", roleSite: "Some site" },
      Set_A_Fire: { traits: ["Fire", "Own"], range: 1 },
      Set_A_Ice: { traits: ["Ice", "Own"], range: 1 },
      Set_C: { traits: ["T", "Fire"], range: 1, role: "ADFighter", roleSource: "estimated" },
    },
    traits: {
      T: { breakpoints: [2, 4], summary: "Work together.", steps: [{ units: 2, text: "A bit" }] },
      Fire: { breakpoints: [2] },
      Ice: { breakpoints: [1] },
      Own: { breakpoints: [1] },
    },
    recipes: { Set_Finished: ["Set_Component_P", "Set_Component_Q"] },
    items: { Set_Component_P: { text: "+10 Armor" }, Set_Finished: { text: "Hits twice." } },
  },
});

describe("toUnitView", () => {
  it("gives one plain shape with both pictures, named traits with icons, range, stats and ability numbers", () => {
    expect(toUnitView(lookup.unit("Set_B")!, lookup)).toEqual({
      id: "Set_B",
      name: "Beta",
      cost: 2,
      portraitUrl: "/sets/5/units/Set_B.png",
      splashUrl: "https://ddragon.leagueoflegends.com/cdn/1.2.3/img/tft-champion/b.png",
      traits: [{ id: "T", name: "Team", iconUrl: "https://ddragon.leagueoflegends.com/cdn/1.2.3/img/tft-trait/t.png" }],
      ranged: true,
      mana: 50,
      ability: { name: "Zap", text: "Deal damage.", lines: [["Deal ", { n: [100, 150, 225], scale: ["AP"] }, " damage."]], gaps: 0 },
      stats: { health: 600, attackDamage: 40, armor: 20, magicResist: 20, attackSpeed: 0.7, range: 4, startMana: 10, maxMana: 50 },
    });
    // A unit saved before stats existed has no stats field at all.
    expect(toUnitView(lookup.unit("Set_C")!, lookup)).not.toHaveProperty("stats");
    expect(toUnitView(lookup.unit("Set_C")!, lookup).ranged).toBe(false);
  });

  it("keeps where a role came from off the page and marks an old estimated one", () => {
    expect(toUnitView(lookup.unit("Set_A_Plain")!, lookup).role).toEqual({ damage: "magic", job: "tank" });
    expect(toUnitView(lookup.unit("Set_C")!, lookup).role).toEqual({ damage: "attack", job: "fighter", estimated: true });
  });

  it("has a plain stand-in for a unit the files do not know", () => {
    expect(unknownUnit("X")).toMatchObject({ id: "X", name: "Unknown unit", cost: 0, portraitUrl: null, splashUrl: null });
  });
});

describe("toItemView", () => {
  it("names a finished item's parts and carries its description", () => {
    const view = toItemView(lookup.item("Set_Finished")!, lookup);
    expect(view).toMatchObject({ id: "Set_Finished", isComponent: false, description: "Hits twice.", madeFromText: "Part P + Part Q" });
    expect(view.recipe?.map((p) => p.name)).toEqual(["Part P", "Part Q"]);
    expect(view.recipe?.[0].imageUrl).toMatch(/tft-item\/p\.png$/);
  });

  it("marks a part, which has no recipe", () => {
    expect(toItemView(lookup.item("Set_Component_P")!, lookup)).toMatchObject({
      isComponent: true,
      recipe: null,
      madeFromText: null,
      description: "+10 Armor",
    });
    expect(toItemView(lookup.item("Set_Component_Q")!, lookup).description).toBeNull();
    expect(unknownItem("Y_Component_Z", true)).toMatchObject({ name: "Unknown item", isComponent: true, recipe: null });
  });
});

describe("toTraitView", () => {
  it("lists the trait's units by id", () => {
    expect(toTraitView(lookup.trait("T")!, lookup)).toMatchObject({
      id: "T",
      name: "Team",
      breakpoints: [2, 4],
      summary: "Work together.",
      unitIds: ["Set_C", "Set_B"],
    });
  });
});

describe("getCatalog", () => {
  const catalog = getCatalog(lookup);

  it("shows one unit per name: the plain-named form, with the other forms' traits", () => {
    expect(baseName("Alpha (Fire)")).toBe("Alpha");
    expect(catalog.units.map((u) => u.id)).toEqual(["Set_C", "Set_B", "Set_A_Plain"]);
    const alpha = catalog.units.find((u) => u.id === "Set_A_Plain")!;
    expect(alpha.forms?.map((f) => f.id)).toEqual(["Set_A_Fire", "Set_A_Ice"]);
    expect(alpha.forms?.[0].traits.map((t) => t.name)).toEqual(["Fire", "Own"]);
    expect(catalog.units.find((u) => u.id === "Set_B")!.forms).toBeUndefined();
  });

  it("names the form that carries a trait, and says when each form adds one trait", () => {
    const alpha = catalog.units.find((u) => u.id === "Set_A_Plain")!;
    expect(memberName(alpha, "Fire")).toBe("Alpha (Fire)");
    expect(memberName(alpha, alpha.traits[0]?.id ?? "Own")).toBe("Alpha");
    const extra = formOnlyTraits(alpha).map((t) => t.id);
    expect(extra.length).toBeGreaterThan(0);
    expect(formsAddOneTraitEach(alpha)).toBe(extra.length === alpha.forms!.length);
  });

  it("counts a unit for a trait any of its forms has, once", () => {
    expect(catalog.traits.find((t) => t.id === "Fire")!.unitIds).toEqual(["Set_C", "Set_A_Plain"]);
    expect(catalog.traits.find((t) => t.id === "Own")!.unitIds).toEqual(["Set_A_Plain"]);
  });

  it("lists parts and recipes as item views", () => {
    expect(catalog.components.map((c) => c.id)).toEqual(["Set_Component_P", "Set_Component_Q"]);
    expect(catalog.recipes.map((r) => r.id)).toEqual(["Set_Finished"]);
  });

  it("returns the same catalogue for the same lookup", () => {
    expect(getCatalog(lookup)).toBe(catalog);
  });

  it("on the saved current set, shows no unit name twice", () => {
    const real = getCatalog(getSetLookup(currentSetNumber())!);
    const names = real.units.map((u) => baseName(u.name));
    expect(new Set(names).size).toBe(names.length);
    for (const unit of real.units) expect(unit.portraitUrl ?? unit.splashUrl).toBeTruthy();
  });
});
