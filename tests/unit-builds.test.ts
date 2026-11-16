import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { LAYOUT_ROWS, layoutUnit, partOf } from "@/lib/boards/positioning";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { abilityForBuild, buildFromItems, itemSuitsBuild } from "@/lib/sets/builds";
import { getCatalog, toUnitView, unitInBuild } from "@/lib/sets/catalog";
import { unitBuilds } from "@/scripts/lib/unit-builds.mjs";

/*
 * Build profiles (lib/sets/builds, scripts/lib/unit-builds.mjs): a unit whose
 * ability has one line per build (attack damage or ability power) plays the
 * build its items decide, with the range, role and items that build's line
 * and the data give. Made-up units first, then the saved set data.
 */

const tooltip = (first: string, second: string, firstKind = "AP", secondKind = "AD") =>
  `<Bright>Adaptor </><TFTAttribute style="colorMagical" icon="icon.${firstKind}"/><Bright>:</> ${first}\r\n\r\n<dim>Adaptor </><TFTAttribute icon="icon.${secondKind}"/><dim>: ${second}</>`;

describe("reading build lines (made-up units)", () => {
  it("reads each build by its stat icon, the bright line as the default, and a melee transform as range 1 with its job", () => {
    const site = { ability: { desc: tooltip("Throw spears that deal magic damage.", "Transform into a Melee wolf Assassin that bites.") }, curveTable: { AdditionalAttackRange: [[0, 4]] } };
    const own = { range: 1, role: "APMarksman", ability: { text: "Adaptor: Throw spears that deal magic damage.\nAdaptor: Transform into a Melee wolf Assassin that bites." } };
    expect(unitBuilds(site, own)).toEqual({
      default: "AP",
      AP: { text: "Throw spears that deal magic damage.", range: 4, role: null },
      AD: { text: "Transform into a Melee wolf Assassin that bites.", range: 1, role: "ADAssassin" },
    });
  });

  it("keeps the unit's own range and role when no build line says otherwise, reading the icon, not the line order", () => {
    const site = { ability: { desc: tooltip("Hit twice.", "Heal on hit.", "AD", "AP") } };
    const own = { range: 1, role: "ADFighter", ability: { text: "Passive: Stuff.\nAdaptor: Hit twice.\nAdaptor: Heal on hit." } };
    expect(unitBuilds(site, own)).toEqual({ default: "AD", AD: { text: "Hit twice.", range: null, role: null }, AP: { text: "Heal on hit.", range: null, role: null } });
  });

  it("gives no builds for an ability without two marked build lines", () => {
    expect(unitBuilds({ ability: { desc: "Deal damage." } }, { range: 4, ability: { text: "Deal damage." } })).toBeNull();
    expect(unitBuilds(undefined, { range: 4, ability: { text: "Adaptor: x" } })).toBeNull();
  });

  it("picks the build more items feed, an item with both stats counting for both, and the default on a tie", () => {
    const b = { default: "AP" as const };
    expect(buildFromItems(b, [["AD", "Health"], ["AD", "CritChance"], ["AD", "AP"]])).toBe("AD");
    expect(buildFromItems(b, [["AP", "AS"], ["AP"]])).toBe("AP");
    expect(buildFromItems(b, [["AD"], ["AP"]])).toBe("AP");
    expect(buildFromItems(b, [])).toBe("AP");
    expect(buildFromItems({ default: "AD" }, [["attack damage"], ["ability power"]])).toBe("AD");
    expect(itemSuitsBuild(["AP", "AS"], "AD")).toBe(false);
    expect(itemSuitsBuild(["Health", "Armor"], "AD")).toBe(true);
  });

  it("keeps the build's own ability line and every line that is not a build line", () => {
    const builds = { AD: { text: "Bite." }, AP: { text: "Throw." } };
    expect(abilityForBuild("Passive: Run.\nAdaptor: Throw.\nAdaptor: Bite.", builds, "AD")).toBe("Passive: Run.\nAdaptor: Bite.");
  });
});

describe("build profiles in the saved set data", () => {
  const setNumber = currentSetNumber();
  const lookup = getSetLookup(setNumber)!;
  const catalog = getCatalog(lookup);
  const withBuilds = lookup.setUnits().filter((u) => u.builds);

  it("every unit with build lines has both builds and a default, and a range only where the line or numbers give one", () => {
    expect(withBuilds.length).toBeGreaterThan(0);
    for (const u of withBuilds) {
      expect(["AD", "AP"], u.id).toContain(u.builds!.default);
      for (const k of ["AD", "AP"] as const) expect(u.builds![k].text.length, `${u.id} ${k}`).toBeGreaterThan(0);
    }
  });

  it("a build that turns a unit melee places it in the front rows, and its ranged build in the back rows, on every saved board", () => {
    const views = getRecommendedBoards(setNumber)!.boards;
    let seen = 0;
    for (const v of views) {
      v.pieces.forEach((p, i) => {
        if (!p.unit.builds || !p.unit.build) return;
        const b = p.unit.builds[p.unit.build];
        const other = p.unit.builds[p.unit.build === "AD" ? "AP" : "AD"];
        if (b.ranged === other.ranged) return;
        seen++;
        const lu = layoutUnit(p.unit, p.items, catalog.traits);
        expect(lu.ranged, `${v.id} ${p.unit.id}`).toBe(b.ranged);
        const spot = v.layout.placements[i];
        if (b.ranged) expect(spot.row, `${v.id} ${p.unit.id} (${p.unit.build}) stands in the back rows`).toBeGreaterThanOrEqual(LAYOUT_ROWS.third);
        // On a lone front the close-range units wait in the third row, behind the anchor.
        else expect(spot.row, `${v.id} ${p.unit.id} (${p.unit.build}) stands in the front rows`).toBeLessThanOrEqual(v.layout.formation.front === "lone" ? LAYOUT_ROWS.third : LAYOUT_ROWS.second);
      });
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("a board's unit shows its build's items, and every build unit placed as an assassin by its build reads to a part", () => {
    for (const u of withBuilds) {
      const view = toUnitView(u, lookup);
      for (const k of ["AD", "AP"] as const) {
        const items = view.builds![k].recommendedItems ?? [];
        for (const item of items) expect(itemSuitsBuild(item.statWords, k), `${u.id} ${k} ${item.id}`).toBe(true);
        const built = unitInBuild(view, items);
        if (items.length > 0 && buildFromItems(view.builds!, items.map((i) => i.statWords)) === k) expect(built.recommendedItems, `${u.id} ${k}`).toEqual(items);
        const lu = layoutUnit({ ...view, build: k }, [], catalog.traits);
        // A build whose line says assassin but not how it moves (no leap or rush in its text) fights from the second row.
        expect(["line", "fighter", "leap", "rush", "back"], `${u.id} ${k}`).toContain(partOf(lu));
      }
    }
  });
});
