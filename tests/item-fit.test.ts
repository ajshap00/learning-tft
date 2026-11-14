// Item fit (lib/game/item-fit.ts): whether a holder's role uses an item's
// stats. Fixed cases pin the rule; the set check goes through every pair in
// the set's unit-items.json and makes sure none of them comes out poor, so a
// quiz never shows a recommended holder as a wrong one.
import { describe, expect, it } from "vitest";
import { damageFit, holderFit, itemDamageLean, statFit } from "@/lib/game/item-fit";
import { currentSetNumber, getSetLookup, loadSetFile } from "@/lib/sets";
import { toItemView, toUnitView } from "@/lib/sets/catalog";
import type { UnitItemsFile } from "@/lib/sets/lookup";
import type { RoleDamage, RoleJob } from "@/lib/sets/roles";

const unit = (damage: RoleDamage, job: RoleJob) => ({ role: { damage, job } });
const item = (stats: Record<string, number>) => ({ stats: Object.entries(stats).map(([key, value]) => ({ key, value })) });

// Stat shapes like the set's finished items (values as saved).
const rageblade = item({ AP: 10, AS: 10 });
const morello = item({ AP: 20, Health: 150, ManaRegen: 1 });
const gauntlet = item({ AP: 35, CritChance: 35 });
const deathblade = item({ AD: 55, DamageAmp: 10 });
const voidStaff = item({ AP: 35, AS: 15, ManaRegen: 1 });
const kraken = item({ AD: 10, AS: 10, MagicResist: 20 });
const warmog = item({ Health: 600 });
const titans = item({ AS: 10, Armor: 20 });
const steadfast = item({ CritChance: 20, Armor: 20, Health: 250 });
const spear = item({ AD: 15, AP: 15 });

describe("itemDamageLean", () => {
  it("reads the lean from stat values: attack speed counts with attack damage", () => {
    expect(itemDamageLean(deathblade)).toBe("attack");
    expect(itemDamageLean(kraken)).toBe("attack");
    expect(itemDamageLean(gauntlet)).toBe("magic");
    expect(itemDamageLean(voidStaff)).toBe("magic");
    expect(itemDamageLean(rageblade)).toBeNull();
    expect(itemDamageLean(spear)).toBeNull();
    expect(itemDamageLean(item({ AS: 45, DamageAmp: 3 }))).toBeNull();
  });
});

describe("damageFit", () => {
  it("an attack-speed item with a little ability power suits Attack units too", () => {
    expect(damageFit(rageblade, unit("attack", "caster"))).toBe("fits");
    expect(damageFit(gauntlet, unit("attack", "marksman"))).toBe("mismatch");
    expect(damageFit(deathblade, unit("magic", "caster"))).toBe("mismatch");
  });
});

describe("holderFit", () => {
  it("good fits off any list: stats that serve the unit's job", () => {
    expect(holderFit(rageblade, unit("attack", "caster"))).toBe("good");
    expect(holderFit(rageblade, unit("magic", "specialist"))).toBe("good");
    expect(holderFit(morello, unit("magic", "caster"))).toBe("good");
    expect(holderFit(warmog, unit("magic", "tank"))).toBe("good");
    expect(holderFit(titans, unit("attack", "marksman"))).toBe("good");
    expect(holderFit(spear, unit("attack", "caster"))).toBe("good");
    expect(holderFit(spear, unit("magic", "caster"))).toBe("good");
  });

  it("poor holders: nothing in the item serves the unit's job", () => {
    expect(holderFit(gauntlet, unit("attack", "marksman"))).toBe("poor");
    expect(holderFit(deathblade, unit("magic", "caster"))).toBe("poor");
    expect(holderFit(voidStaff, unit("attack", "caster"))).toBe("poor");
    expect(holderFit(warmog, unit("attack", "marksman"))).toBe("poor");
    expect(holderFit(deathblade, unit("magic", "tank"))).toBe("poor");
    expect(holderFit(titans, unit("magic", "caster"))).toBe("poor");
  });

  it("mana serves every back-line unit, Attack ones too: a defensive item with mana is never poor there", () => {
    const helm = item({ MagicResist: 20, ManaRegen: 3 });
    const vow = item({ Armor: 25, MagicResist: 25, ManaRegen: 1 });
    for (const holder of [unit("attack", "caster"), unit("attack", "marksman"), unit("magic", "caster")]) {
      expect(holderFit(helm, holder)).not.toBe("poor");
      expect(holderFit(vow, holder)).not.toBe("poor");
    }
    expect(holderFit(helm, unit("attack", "caster"))).toBe("good");
    expect(holderFit(item({ MagicResist: 60 }), unit("attack", "caster"))).toBe("poor");
  });

  it("front-line damage dealers use defences; mixed back-line items stay unclear", () => {
    expect(holderFit(warmog, unit("attack", "fighter"))).toBe("good");
    expect(holderFit(gauntlet, unit("attack", "assassin"))).toBe("poor");
    expect(holderFit(steadfast, unit("attack", "marksman"))).toBe("unknown");
    expect(holderFit(item({ Health: 100 }), {})).toBe("unknown");
    expect(holderFit({}, unit("magic", "caster"))).toBe("unknown");
  });

  it("a usual item is always good, whatever its stats; emblems and artifacts are judged by their trait or effect", () => {
    const listed = { ...unit("magic", "caster"), usualItems: ["edge"] };
    const edge = { id: "edge", ...item({ AD: 35, CritChance: 35 }) };
    expect(statFit(edge, listed)).toBe("poor");
    expect(holderFit(edge, listed)).toBe("good");
    expect(holderFit({ ...edge, id: "radiant-edge", radiantOf: { id: "edge" } }, listed)).toBe("good");
    expect(holderFit({ ...edge, id: "other" }, listed)).toBe("poor");
    expect(holderFit(edge, { ...unit("magic", "caster"), recommendedItems: [{ id: "edge" }] })).toBe("good");
    expect(holderFit({ id: "badge", category: "emblem", ...item({ CritChance: 20 }) }, unit("magic", "caster"))).toBe("unknown");
    expect(holderFit({ id: "relic", category: "artifact", ...item({ AD: 30, AS: 20 }) }, unit("magic", "caster"))).toBe("unknown");
    expect(holderFit({ id: "deathblade", category: "finished", ...deathblade }, unit("magic", "caster"))).toBe("poor");
  });

  it("never calls a holder in the set's unit-items.json poor: every unit's items and every item's holders", () => {
    const set = currentSetNumber();
    const lookup = getSetLookup(set)!;
    const file = loadSetFile<UnitItemsFile>("unit-items.json", set);
    const pairs: [string, string][] = [
      ...Object.entries(file.units ?? {}).flatMap(([unitId, ids]) => ids.map((id): [string, string] => [unitId, id])),
      ...Object.entries(file.itemUsers ?? {}).flatMap(([id, { units }]) => units.map((unitId): [string, string] => [unitId, id])),
    ];
    const poor: string[] = [];
    const missing: string[] = [];
    let checked = 0;
    for (const [unitId, itemId] of pairs) {
      const u = lookup.unit(unitId);
      const it = lookup.item(itemId);
      if (!u || !it) {
        missing.push(`${unitId}: ${itemId}`);
        continue;
      }
      checked++;
      const holder = toUnitView(u, lookup);
      const view = toItemView(it, lookup);
      if (holderFit(view, holder) === "poor") poor.push(`${holder.name}: ${view.name}`);
    }
    expect(checked).toBeGreaterThan(500);
    // Only ids the set data lacks are skipped (nothing can picture or quiz them).
    expect(missing.length / pairs.length, missing.join("; ")).toBeLessThan(0.02);
    expect(poor, poor.join("; ")).toEqual([]);
  });
});
