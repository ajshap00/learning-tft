import { describe, expect, it } from "vitest";
import { itemGroup, sortItems, sortParts } from "@/lib/sets/item-order";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";

const special = { pan: "PAN", spatula: "SPAT" };
const item = (name: string, parts: string[] | null) => ({ id: name, name, recipe: parts ? parts.map((id) => ({ id })) : null });

describe("sortItems", () => {
  it("lists ordinary items, then pan items, then spatula items, then two-special items, each A to Z", () => {
    const items = [
      item("Spat Emblem", ["SPAT", "A"]),
      item("Crown", ["SPAT", "SPAT"]),
      item("the Zeal", ["A", "B"]),
      item("Pan Emblem", ["B", "PAN"]),
      item("Cape", ["PAN", "SPAT"]),
      item("apple", ["A", "A"]),
      item("Lone Emblem", null),
      item("Another Pan Emblem", ["PAN", "C"]),
    ];
    expect(sortItems(items, special).map((i) => i.name)).toEqual([
      "apple",
      "Lone Emblem",
      "the Zeal",
      "Another Pan Emblem",
      "Pan Emblem",
      "Spat Emblem",
      "Cape",
      "Crown",
    ]);
  });

  it("puts an item with no recipe with the ordinary items", () => {
    expect(itemGroup(item("X", null), special)).toBe("ordinary");
    expect(itemGroup(item("X", ["PAN", "PAN"]), special)).toBe("two-special");
  });

  it("lists parts A to Z with the pan and then the spatula last", () => {
    const parts = [{ id: "SPAT", name: "Spatula" }, { id: "B", name: "Bow" }, { id: "PAN", name: "Pan" }, { id: "A", name: "Axe" }];
    expect(sortParts(parts, special).map((p) => p.id)).toEqual(["A", "B", "PAN", "SPAT"]);
  });
});

describe("the cheat sheet's item lists for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const sheet = toCheatSheet(lookup)!;
  const special = lookup.specialParts();

  it("knows the set's two special parts", () => {
    expect(special.pan).toBeTruthy();
    expect(special.spatula).toBeTruthy();
    expect(special.pan).not.toBe(special.spatula);
  });

  it("lists recipes, radiant items and artifacts in the shared order", () => {
    expect(sheet.recipes.map((i) => i.id)).toEqual(sortItems(sheet.recipes, special).map((i) => i.id));
    expect(sheet.radiants.map((i) => i.id)).toEqual(sortItems(sheet.radiants, special).map((i) => i.id));
    expect(sheet.artifacts.map((i) => i.id)).toEqual(sortItems(sheet.artifacts, special).map((i) => i.id));
    expect(sheet.components.slice(-2).map((p) => p.id)).toEqual([special.pan, special.spatula]);
  });
});
