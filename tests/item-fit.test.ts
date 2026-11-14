// Item fit (lib/game/item-fit.ts): whether a holder's role uses an item's
// stats. Fixed cases pin the rule; the set check makes sure it agrees with
// the units' usual items without depending on them.
import { describe, expect, it } from "vitest";
import { damageFit, holderFit, itemDamageLean } from "@/lib/game/item-fit";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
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

  it("front-line damage dealers use defences; mixed back-line items stay unclear", () => {
    expect(holderFit(warmog, unit("attack", "fighter"))).toBe("good");
    expect(holderFit(gauntlet, unit("attack", "assassin"))).toBe("poor");
    expect(holderFit(steadfast, unit("attack", "marksman"))).toBe("unknown");
    expect(holderFit(item({ Health: 100 }), {})).toBe("unknown");
    expect(holderFit({}, unit("magic", "caster"))).toBe("unknown");
  });

  it("agrees with the set's usual items: almost none of them comes out poor for its unit", () => {
    const lookup = getSetLookup(currentSetNumber())!;
    const catalog = getCatalog(lookup);
    const items = new Map(catalog.recipes.map((i) => [i.id, i]));
    let pairs = 0;
    const poor: string[] = [];
    for (const u of catalog.units) {
      if (!u.role) continue;
      for (const id of lookup.recommendedItems(u.id)) {
        const it = items.get(id);
        if (!it || (it.category && it.category !== "finished") || !it.stats) continue;
        pairs++;
        if (holderFit(it, u) === "poor") poor.push(`${u.name}: ${it.name}`);
      }
    }
    expect(pairs).toBeGreaterThan(100);
    // Units that change form between damage types share one list, so a few pairs disagree.
    expect(poor.length / pairs, poor.join("; ")).toBeLessThan(0.05);
  });
});
