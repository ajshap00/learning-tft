import type { ItemView } from "@/lib/sets/catalog";
import type { ItemCategory, ItemStat } from "@/lib/sets/lookup";
import type { RoleDamage, RoleJob } from "@/lib/sets/roles";

/**
 * How well a unit uses an item, judged from set data: the unit's role (damage
 * type Attack, Magic or Hybrid, and its job) and the item's saved stats. A
 * unit's usual items (unit-items.json) are its best fits, not the only items
 * it can use; these rules say whether an item's stats serve the unit's job at
 * all, so an item off the list can still be a good fit and a quiz never calls
 * it unusable for that reason alone. The unit-classes lesson teaches the base
 * rule: attack damage makes Attack units stronger, ability power makes Magic
 * units stronger, Hybrid units use both.
 */
export type DamageFit = "fits" | "mismatch" | "unknown";

const ATTACK_WORDS = ["attack damage", "critical strike chance"];
const MAGIC_WORDS = ["ability power"];

type FitItem = Pick<ItemView, "statWords"> & {
  stats?: readonly ItemStat[];
  id?: string;
  category?: ItemCategory | string;
  /** For a radiant item: the ordinary item it upgrades, which shares its holders. */
  radiantOf?: { id: string } | null;
};
type FitUnit = {
  role?: { damage: RoleDamage; job: RoleJob };
  /** The unit's usual item ids (unit-items.json), as a quiz unit carries them. */
  usualItems?: readonly string[];
  /** The same list as a catalogue unit carries it. */
  recommendedItems?: readonly { id: string }[];
};

/**
 * The damage type an item leans to, if any. From stat values when saved:
 * "attack" when its attack damage plus attack speed is more than twice its
 * ability power (attack speed multiplies attack damage), "magic" when its
 * ability power is more than twice its attack damage plus attack speed, else
 * none (it serves both, like an item giving equal ability power and attack
 * speed). Without values, from the stat words: attack damage or crit against
 * ability power.
 */
export function itemDamageLean(item: FitItem): "attack" | "magic" | null {
  if (item.stats && item.stats.length > 0) {
    const value = (key: string) => item.stats!.find((s) => s.key === key)?.value ?? 0;
    const ad = value("AD");
    const ap = value("AP");
    const attackSide = ad + value("AS");
    if (ad > 0 && attackSide > 2 * ap) return "attack";
    if (ap > 0 && ap > 2 * attackSide) return "magic";
    return null;
  }
  const words = item.statWords ?? [];
  const attack = words.some((w) => ATTACK_WORDS.includes(w));
  const magic = words.some((w) => MAGIC_WORDS.includes(w));
  return attack === magic ? null : attack ? "attack" : "magic";
}

/** Whether a damage item suits a unit's damage type: an item leaning to one type does little for a unit of the other. */
export function damageFit(item: FitItem, unit: FitUnit): DamageFit {
  const known = (item.stats?.length ?? 0) > 0 || (item.statWords?.length ?? 0) > 0;
  if (!unit.role || !known) return "unknown";
  const lean = itemDamageLean(item);
  if (!lean || unit.role.damage === "hybrid") return "fits";
  return lean === unit.role.damage ? "fits" : "mismatch";
}

/**
 * A holder's fit for an item: "good" when the item's stats serve the unit's
 * job, "poor" when nothing in it does, "unknown" when it is mixed or the data
 * is missing.
 *
 * - On the unit's usual list (or the radiant form of an item on it): always
 *   good. Top players build it there, so a quiz never shows it as a wrong
 *   holder, even when the stats alone point the other way (a unit whose
 *   ability changes with its higher damage stat, a tank whose attacks deal
 *   magic damage).
 * - Emblems, artifacts and other special items: unknown off the list. Their
 *   point is the trait or the effect, which stats do not measure.
 * - Tank: good with any health, armor or magic resist; poor when it gives
 *   damage stats only.
 * - Fighter or assassin (fights up close, so defences help it too): good with
 *   defences or a damage stat of its type; poor when the item leans to the
 *   other damage type and gives no defences.
 * - Marksman, caster or specialist (the back line): poor when the item leans
 *   to the other damage type or gives none of the stats the unit uses
 *   (Attack: attack damage, attack speed, crit, damage amp, mana; Magic:
 *   ability power, mana, damage amp, and attack speed for a marksman or
 *   specialist, whose attacks carry its damage; mana counts for both, since
 *   every back-line unit casts an ability); unknown when defences outnumber
 *   the stats it uses; else good. So a defensive item that also gives mana
 *   is never a poor fit there.
 */
export type HolderFit = "good" | "poor" | "unknown";

const DEFENCE = new Set(["Health", "Armor", "MagicResist"]);
const DAMAGE = new Set(["AD", "AP", "AS", "CritChance", "DamageAmp"]);
const KNOWN = new Set([...DEFENCE, ...DAMAGE, "ManaRegen", "Omnivamp"]);
const USES: Record<RoleDamage, readonly string[]> = {
  attack: ["AD", "AS", "CritChance", "DamageAmp", "ManaRegen"],
  magic: ["AP", "ManaRegen", "DamageAmp"],
  hybrid: ["AD", "AP", "AS", "CritChance", "DamageAmp", "ManaRegen"],
};

/** Kinds of item judged by their stats; the rest are judged by their trait or effect. */
const STAT_KINDS = new Set<string>(["part", "finished", "radiant"]);

/** Whether the item, or the ordinary item a radiant one upgrades, is on the unit's usual list. */
export function isUsualItem(item: FitItem, unit: FitUnit): boolean {
  const ids = unit.usualItems ?? unit.recommendedItems?.map((i) => i.id) ?? [];
  return ids.some((id) => id === item.id || id === item.radiantOf?.id);
}

export function holderFit(item: FitItem, unit: FitUnit): HolderFit {
  return isUsualItem(item, unit) ? "good" : statFit(item, unit);
}

/**
 * The fit by the item's kind and stats alone (every rule above but the usual
 * list). A beginner question's right answer uses this, so the answer follows
 * the plain rule the lessons teach (attack damage for Attack units, ability
 * power for Magic units); its wrong answers use holderFit, so a usual holder
 * is never one of them.
 */
export function statFit(item: FitItem, unit: FitUnit): HolderFit {
  if (item.category && !STAT_KINDS.has(item.category)) return "unknown";
  const keys = (item.stats ?? []).map((s) => s.key);
  if (!unit.role || keys.length === 0 || keys.some((k) => !KNOWN.has(k))) return "unknown";
  const { damage, job } = unit.role;
  const defences = keys.filter((k) => DEFENCE.has(k)).length;
  const lean = itemDamageLean(item);
  const opposite = lean !== null && damage !== "hybrid" && lean !== damage;
  if (job === "tank") return defences > 0 ? "good" : keys.some((k) => DAMAGE.has(k)) ? "poor" : "unknown";
  const uses = new Set([...USES[damage], ...(damage === "magic" && (job === "marksman" || job === "specialist") ? ["AS"] : [])]);
  const used = keys.filter((k) => uses.has(k)).length;
  if (job === "fighter" || job === "assassin") {
    if (opposite && defences === 0) return "poor";
    return defences > 0 || (used > 0 && !opposite) ? "good" : "unknown";
  }
  if (opposite || used === 0) return "poor";
  return defences > used ? "unknown" : "good";
}
