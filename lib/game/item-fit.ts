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

// ---------------------------------------------------------------------------
// Why an item suits a unit: the reason a question gives, led by what the
// unit needs to do its job (owner, 2026-11-15). An ability carry needs mana to
// cast often and the damage stat its ability scales with; an attacker needs
// its damage stat and attack speed together; a tank needs toughness. The
// reason names what the unit needs, then what the item gives towards it,
// never the item's popularity or the component it leaves.

/** A unit as the reasons read it: its role, max mana and the stats its ability scales with, all from set data. */
export type ReasonUnit = FitUnit & {
  name: string;
  /** Max mana; 0 for a unit that never casts from mana. */
  mana?: number | null;
  /** The stats its ability's numbers scale with ("AD", "AP"), when saved. */
  scales?: readonly string[];
  /** The ability with per-star numbers, read for `scales` when that is not given. */
  ability?: { lines?: readonly (readonly (string | { scale?: readonly string[] })[])[] } | null;
};

type ReasonItem = FitItem & { name: string; manaOnAttack?: boolean; description?: string | null };

/** "Attacks grant 5 bonus Mana": mana on every attack, which the item's text gives but its stats do not. */
const MANA_ON_ATTACK = /\battacks? grants? \d+(?:\.\d+)? (?:bonus )?mana\b/i;

/** Whether an item's game text gives mana on every attack. */
export function textGivesManaOnAttack(text: string | null | undefined): boolean {
  return typeof text === "string" && MANA_ON_ATTACK.test(text);
}

/** The stats a unit's ability scales with, from its saved ability numbers. */
export function abilityScales(unit: Pick<ReasonUnit, "scales" | "ability">): string[] {
  if (unit.scales) return [...unit.scales];
  const found = new Set<string>();
  for (const line of unit.ability?.lines ?? []) for (const part of line) if (typeof part !== "string") for (const s of part.scale ?? []) found.add(s);
  return [...found];
}

/** "Mana" stands for mana regen and mana on attack alike; defences share one reason. */
type Need = "Mana" | "AD" | "AP" | "AS" | "CritChance" | "DamageAmp" | "Toughness" | "Omnivamp";

/** Whether mana drives its ability: not at 0 mana, nor for a specialist, which gains its resource in its own way. */
const casts = (unit: ReasonUnit) => unit.mana !== 0 && unit.role?.job !== "specialist";

/** What a unit's role needs to do its job, most important first. */
export function roleNeeds(unit: ReasonUnit): Need[] {
  if (!unit.role) return [];
  const { damage, job } = unit.role;
  const dmg: Need[] = damage === "attack" ? ["AD"] : damage === "magic" ? ["AP"] : ["AD", "AP"];
  const mana: Need[] = casts(unit) ? ["Mana"] : [];
  switch (job) {
    case "tank":
      return ["Toughness", ...mana];
    case "fighter":
    case "assassin":
      return [...dmg, "AS", "Toughness", "Omnivamp", "CritChance", "DamageAmp"];
    case "caster":
      return [...mana, ...dmg, "AS", "CritChance", "DamageAmp"];
    default:
      // Marksman and specialist: the attacks carry the damage.
      return [...dmg, "AS", "CritChance", "DamageAmp", ...mana];
  }
}

const NEED_WORD: Record<Need, string> = {
  Mana: "mana",
  AD: "attack damage",
  AP: "ability power",
  AS: "attack speed",
  CritChance: "critical strike chance",
  DamageAmp: "damage amp",
  Toughness: "toughness",
  Omnivamp: "healing",
};

/** The two things a unit needs most, in words: "mana and ability power". */
export function needWords(unit: ReasonUnit): string {
  if (unit.role?.job === "tank") return "health, armor and magic resist";
  const needs = roleNeeds(unit).slice(0, 2).map((n) => NEED_WORD[n]);
  return needs.join(" and ");
}

/**
 * One sentence on what a unit needs for its job, from its role, mana and
 * ability: "Karma is a Magic Caster: it wins fights with its spell, which it
 * casts when its mana bar fills, so it needs mana to cast often and ability
 * power to make each cast count." Null without a role.
 */
export function needSentence(unit: ReasonUnit, roleWords: string): string | null {
  if (!unit.role) return null;
  const { damage, job } = unit.role;
  const scales = abilityScales(unit);
  const dmg = damage === "attack" ? "attack damage" : damage === "magic" ? "ability power" : "attack damage or ability power";
  const castDmg = job === "caster" && scales.length === 1 ? (scales[0] === "AD" ? "attack damage" : "ability power") : dmg;
  // No mana number (owner, 2026-11-16): the plain rule is that it casts when its mana bar fills.
  const mana = unit.mana === 0 ? "" : ", which it casts when its mana bar fills";
  const head = `${unit.name} is ${/^[AEIOU]/.test(roleWords) ? "an" : "a"} ${roleWords}`;
  switch (job) {
    case "tank":
      return `${head}: it holds the front line, so it needs health, armor and magic resist to stay standing.`;
    case "fighter":
      return `${head}: it fights up close, so it needs ${dmg} and attack speed, plus some toughness to stay alive.`;
    case "assassin":
      return `${head}: it jumps to the enemy's back line, so it needs ${dmg} to finish its targets, plus some toughness to survive there.`;
    case "caster":
      return `${head}: it wins fights with its spell${mana}, so it needs mana to cast often and ${castDmg} to make each cast count.`;
    case "marksman":
      return `${head}: its damage comes from its attacks, so it needs ${dmg} and attack speed together.`;
    default:
      return unit.mana === 0
        ? `${head}: it never waits for mana, so its attacks carry its damage and it needs ${dmg} and attack speed.`
        : `${head}: it gains its power in its own way, so read its ability. It mostly needs ${dmg}, and attack speed when its attacks carry the damage.`;
  }
}

/**
 * Mana regen at or above this is a main source of mana (like a mana item's 5);
 * below it, a little (a damage item's 1 or 2, under a caster's own 2 per second).
 */
const MAIN_MANA_REGEN = 3;

/** How much the item helps a unit cast: mana on every attack or plenty of regen is a main source. */
function manaLevel(item: ReasonItem): "main" | "little" | null {
  const regen = (item.stats ?? []).find((s) => s.key === "ManaRegen")?.value ?? 0;
  if (regen >= MAIN_MANA_REGEN || item.manaOnAttack || textGivesManaOnAttack(item.description)) return "main";
  return regen > 0 ? "little" : null;
}

/** What the item gives towards each need, as the reason words it. A little mana is not counted here (see manaLevel). */
function gives(item: ReasonItem): Set<Need> {
  const keys = new Set((item.stats ?? []).map((s) => s.key));
  const out = new Set<Need>();
  if (manaLevel(item) === "main") out.add("Mana");
  for (const k of ["AD", "AP", "AS", "CritChance", "DamageAmp", "Omnivamp"] as const) if (keys.has(k)) out.add(k);
  if ([...keys].some((k) => DEFENCE.has(k))) out.add("Toughness");
  return out;
}

function effect(need: Need, item: ReasonItem, unit: ReasonUnit): string {
  const caster = unit.role?.job === "caster";
  switch (need) {
    case "Mana":
      if (manaLevel(item) === "little") return "a little mana, so it casts a bit sooner";
      return item.manaOnAttack || textGivesManaOnAttack(item.description) ? "mana on every attack, so it casts sooner" : "mana, so it casts sooner and more often";
    case "AD":
      return caster ? "attack damage, so its ability hits harder" : "attack damage, so each attack hits harder";
    case "AP":
      return caster ? "ability power, so each cast hits harder" : "ability power, so its magic damage hits harder";
    case "AS":
      return casts(unit) ? "attack speed, so it attacks more often and fills its mana faster" : "attack speed, so it attacks more often";
    case "CritChance":
      return "critical strike chance, so some hits deal extra damage";
    case "DamageAmp":
      return "damage amp, so all of its damage grows";
    case "Omnivamp":
      return "omnivamp, so it heals from the damage it deals";
    case "Toughness": {
      const words = (item.stats ?? []).filter((s) => DEFENCE.has(s.key)).map((s) => STAT_WORDS_PLAIN[s.key]);
      return `${joinWords(words)}, so it stays standing longer`;
    }
  }
}

const STAT_WORDS_PLAIN: Record<string, string> = { Health: "health", Armor: "armor", MagicResist: "magic resist" };
const joinWords = (w: string[]) => (w.length <= 1 ? (w[0] ?? "") : `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}`);

/**
 * Why an item suits a unit, from what the unit needs: "Blue Buff gives Karma
 * mana, so it casts sooner and more often, and ability power, so each cast
 * hits harder." At most the two needs it serves first. With the unit's other
 * items, it names a core need the item fills that they leave open. Null when
 * the item gives nothing the unit's role needs (or the role is unknown).
 */
export function fitReason(item: ReasonItem, unit: ReasonUnit, held: readonly ReasonItem[] = []): string | null {
  const needs = roleNeeds(unit);
  const got = gives(item);
  const served = needs.filter((n) => got.has(n));
  const core = needs.slice(0, 2);
  const covered = new Set(held.flatMap((h) => [...gives(h)]));
  const fills = core.filter((n) => got.has(n) && !covered.has(n));
  const already = core.filter((n) => covered.has(n));
  // A little mana comes last, after everything the item gives in full.
  const little = manaLevel(item) === "little" && needs.includes("Mana") ? (["Mana"] as Need[]) : [];
  const first = [...fills, ...served.filter((n) => !fills.includes(n)), ...little].slice(0, 2);
  if (first.length === 0) return null;
  const parts = first.map((n) => effect(n, item, unit));
  const sentence = `${item.name} gives ${unit.name} ${parts.join(", and ")}.`;
  if (held.length > 0 && fills.length > 0 && already.length > 0) {
    const names = joinWords([...new Set(held.map((h) => h.name))]);
    return `${sentence} It also holds ${names}, which already ${held.length === 1 ? "gives" : "give"} it ${joinWords(already.map((n) => NEED_WORD[n]))}, so the ${joinWords(fills.map((n) => NEED_WORD[n]))} is what it lacks.`;
  }
  return sentence;
}
