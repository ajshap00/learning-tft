import { describe, expect, it } from "vitest";
import { applySiteOverride, lookupPatch, overrideActive } from "@/scripts/lib/site-override.mjs";

const lookup = (release: string, extra: object = {}) => ({ _metadata: { release }, units: [], traits: [], augments: [], ...extra });

describe("site override for a patch whose game files lag", () => {
  it("applies only for the patch current.json names and the lookup was built from", () => {
    const file = { patch: "18.7" };
    expect(lookupPatch(lookup("rls-18.7.0.5951209.Set18FullPC.Shipping.pbe"))).toBe("18.7");
    expect(overrideActive(file, { setNumber: 18, patch: "18.7" }, 18, lookup("rls-18.7.0.1")).active).toBe(true);
    expect(overrideActive(file, { setNumber: 18, patch: "18.8" }, 18, lookup("rls-18.8.0.1")).active).toBe(false);
    expect(overrideActive(file, { setNumber: 18, patch: "18.7" }, 18, lookup("rls-18.6.0.1")).active).toBe(false);
    expect(overrideActive(file, { setNumber: 19, patch: "19.1" }, 18, lookup("rls-19.1.0.1")).active).toBe(false);
    expect(overrideActive(null, { setNumber: 18, patch: "18.7" }, 18, lookup("rls-18.7.0.1")).active).toBe(false);
  });

  const cdragon = () => ({
    sets: {
      "18": {
        traits: [
          { apiName: "T", name: "Tee", effects: [{ minUnits: 2, variables: { Share: 0.15, Delay: 8 } }, { minUnits: 4, variables: { Share: 0.55, Delay: 8 } }] },
          { apiName: "Other", name: "Other", effects: [{ minUnits: 2, variables: { Share: 0.1 } }] },
        ],
        champions: [{ apiName: "U", traits: ["Tee"], stats: { damage: 50 }, ability: { variables: [] } }],
      },
    },
    items: [{ apiName: "A", isAugment: true, effects: { Gold: 20, Damage: 50, Damage_4: 140 } }],
  });
  const site = lookup("rls-18.7.0.1", {
    traits: [
      { apiName: "T", curveValues: { Share: [[1, 1.15], [2, 1.45]], Delay: [[1, 9]] } },
      { apiName: "Other", curveValues: { Share: [[1, 1.12]] } },
    ],
    units: [{ apiName: "U", traits: ["Tee", "Other"], stats: { damage: 60 } }],
    augments: [{ apiName: "A", curveTable: { Gold: [[1, 22]], Damage: [[1, 35], [2, 65], [4, 120]] } }],
  });

  it("replaces numbers and trait lists in scope, in the files' format, and lists the rest", () => {
    const { cdragon: out, changes, outOfScope } = applySiteOverride(cdragon(), 18, site, new Set(["U"]), { traits: ["T"], units: ["U"], augments: ["A"] });
    const t = out.sets["18"].traits[0].effects;
    // A multiplier (1.45) becomes the files' share (0.45); a plain number (9) stays as it is.
    expect(t[1].variables.Share).toBe(0.45);
    expect(t[0].variables.Delay).toBe(9);
    expect(out.sets["18"].champions[0].traits).toEqual(["Tee", "Other"]);
    expect(out.sets["18"].champions[0].stats.damage).toBe(60);
    // "<row>_4" is the row's top value.
    expect(out.items[0].effects).toEqual({ Gold: 22, Damage: 35, Damage_4: 120 });
    expect(changes.every((c: { id: string }) => ["T", "U", "A"].includes(c.id))).toBe(true);
    // Out of scope: kept as the files have it, listed for review.
    expect(out.sets["18"].traits[1].effects[0].variables.Share).toBe(0.1);
    expect(outOfScope.map((c: { id: string }) => c.id)).toEqual(["Other"]);
  });

  it("changes nothing outside its scope", () => {
    const { cdragon: out, changes } = applySiteOverride(cdragon(), 18, site, new Set(["U"]), {});
    expect(changes).toEqual([]);
    expect(out).toEqual(cdragon());
  });
});
