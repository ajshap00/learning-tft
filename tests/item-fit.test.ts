// Item fit (lib/game/item-fit.ts): whether a holder's role uses an item's
// stats. Fixed cases pin the rule; the set check goes through every pair in
// the set's unit-items.json and makes sure none of them comes out poor, so a
// quiz never shows a recommended holder as a wrong one.
import { describe, expect, it } from "vitest";
import { abilityScales, damageFit, fitReason, holderFit, itemDamageLean, needSentence, needWords, roleNeeds, statFit, textGivesManaOnAttack } from "@/lib/game/item-fit";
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

// Why an item suits a unit (owner, 2026-11-15): the reason leads with what the
// unit needs for its job, mana first for an ability carry, and never with the
// item's popularity or the component it leaves.
describe("fitReason", () => {
  const named = <T extends object>(name: string, x: T) => ({ name, ...x });
  const caster = { name: "Caster", role: { damage: "magic" as const, job: "caster" as const }, mana: 40 };
  const marksman = { name: "Marksman", role: { damage: "attack" as const, job: "marksman" as const }, mana: 50 };
  const tank = { name: "Tank", role: { damage: "magic" as const, job: "tank" as const }, mana: 100 };
  const blue = named("Blue Buff", item({ AD: 15, AP: 15, ManaRegen: 5 }));
  const archangel = named("Archangel's Staff", item({ AP: 30, ManaRegen: 1 }));
  const spear = named("Spear of Shojin", { ...item({ AD: 15, AP: 15 }), description: "Attacks grant 5 bonus Mana." });
  const edge = named("Infinity Edge", item({ AD: 35, CritChance: 35 }));
  const rage = named("Guinsoo's Rageblade", rageblade);

  it("an ability carry needs mana first, then the damage stat its ability scales with", () => {
    expect(roleNeeds(caster).slice(0, 2)).toEqual(["Mana", "AP"]);
    expect(needWords(caster)).toBe("mana and ability power");
    expect(needSentence(caster, "Magic Caster")).toBe(
      "Caster is a Magic Caster: it wins fights with its spell, which it casts when its mana bar fills, so it needs mana to cast often and ability power to make each cast count.",
    );
    expect(needSentence({ ...caster, role: { damage: "attack", job: "caster" }, scales: ["AD"] }, "Attack Caster")).toMatch(/attack damage to make each cast count/);
  });

  it("an attacker needs its damage stat and attack speed together; a tank needs toughness", () => {
    expect(roleNeeds(marksman).slice(0, 2)).toEqual(["AD", "AS"]);
    expect(needSentence(marksman, "Attack Marksman")).toMatch(/needs attack damage and attack speed together/);
    expect(needWords(tank)).toBe("health, armor and magic resist");
    expect(fitReason(named("Warmog's Armor", warmog), tank)).toBe("Warmog's Armor gives Tank health, so it stays standing longer.");
  });

  it("a main mana source leads for a caster; a little mana comes after the item's damage", () => {
    expect(fitReason(blue, caster)).toBe("Blue Buff gives Caster mana, so it casts sooner and more often, and ability power, so each cast hits harder.");
    expect(fitReason(archangel, caster)).toBe("Archangel's Staff gives Caster ability power, so each cast hits harder, and a little mana, so it casts a bit sooner.");
    expect(fitReason(spear, caster)).toMatch(/^Spear of Shojin gives Caster mana on every attack, so it casts sooner/);
  });

  it("names the core need the item fills that the unit's other items leave open", () => {
    expect(fitReason(edge, marksman, [rage])).toBe(
      "Infinity Edge gives Marksman attack damage, so each attack hits harder, and critical strike chance, so some hits deal extra damage. It also holds Guinsoo's Rageblade, which already gives it attack speed, so the attack damage is what it lacks.",
    );
    expect(fitReason(blue, caster, [named("Jeweled Gauntlet", gauntlet)])).toMatch(/already gives it ability power, so the mana is what it lacks\.$/);
  });

  it("never gives a mana reason to a unit that does not cast from mana, and none for an item the role does not use", () => {
    const manaless = { name: "Ascender", role: { damage: "magic" as const, job: "specialist" as const }, mana: 0 };
    expect(roleNeeds(manaless)).not.toContain("Mana");
    expect(fitReason(rage, manaless)).toBe("Guinsoo's Rageblade gives Ascender ability power, so its magic damage hits harder, and attack speed, so it attacks more often.");
    expect(fitReason(blue, manaless)).not.toMatch(/mana/);
    expect(fitReason(named("Warmog's Armor", warmog), marksman)).toBeNull();
    expect(fitReason(edge, { name: "No role" })).toBeNull();
    // A specialist gains its resource in its own way, so attack speed is not sold as mana for it.
    const ammo = { name: "Ammo", role: { damage: "attack" as const, job: "specialist" as const }, mana: 3 };
    expect(fitReason(rage, ammo)).toBe("Guinsoo's Rageblade gives Ammo attack speed, so it attacks more often.");
  });

  it("reads mana on attack from item text and ability scaling from the saved ability numbers", () => {
    expect(textGivesManaOnAttack("Attacks grant 5 bonus Mana.")).toBe(true);
    expect(textGivesManaOnAttack("Attacks grant 2 bonus Mana, increased to 4 if they critically strike.")).toBe(true);
    expect(textGivesManaOnAttack("Gain an additional 15% Mana from all sources.")).toBe(false);
    expect(textGivesManaOnAttack(null)).toBe(false);
    expect(abilityScales({ ability: { lines: [["Deal ", { scale: ["AP"] }, " damage"]] } })).toEqual(["AP"]);
  });

  it("gives every carry on the set's saved boards a reason for each damage item it holds", () => {
    const set = currentSetNumber();
    const lookup = getSetLookup(set)!;
    const file = loadSetFile<UnitItemsFile>("unit-items.json", set);
    const missing: string[] = [];
    for (const [unitId, ids] of Object.entries(file.units ?? {})) {
      const u = lookup.unit(unitId);
      if (!u) continue;
      const holder = toUnitView(u, lookup);
      if (!holder.role || holder.role.job === "tank") continue;
      for (const id of ids) {
        const it = lookup.item(id);
        if (!it) continue;
        const view = toItemView(it, lookup);
        if (view.statKind === "offensive" && statFit(view, holder) === "good" && !fitReason(view, holder)) missing.push(`${holder.name}: ${view.name}`);
      }
    }
    expect(missing, missing.join("; ")).toEqual([]);
  });
});
