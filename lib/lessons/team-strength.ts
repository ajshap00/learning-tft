import { STAT_WORDS, type ItemView } from "@/lib/sets/catalog";
import type { ItemTextNumber } from "@/lib/sets/lookup";

/**
 * The "Spot what your team lacks" picture's logic.
 *
 * (a) Stack or mix: a recommended board's tank, with its real health, armor and
 * magic resist at the board's star level, and three item slots, each filled
 * with one of three kinds (health, armor, magic resist): one finished item per
 * kind (`toughItems`, picked by recipe and saved stats, never by name). Each
 * item adds its saved stat and its max-health bonus from its text numbers
 * (bonuses add up, then multiply the tank's health); other effects are left
 * out. Toughness against each damage type uses the game's damage-reduction
 * rule: damage taken is multiplied by 100 / (100 + resistance), so a unit
 * survives health x (100 + resistance) / 100 worth of raw damage. The verdicts
 * only say what the bars show: armor guards only against attacks, magic resist
 * only against magic, health against both.
 *
 * (b) The damage and tank checklists as tick lists for a made-up board, with
 * "baseline met" when every condition that is not optional is ticked.
 */

export type ToughKind = "health" | "armor" | "magicResist";
export const TOUGH_KINDS: readonly ToughKind[] = ["health", "armor", "magicResist"];
export const TOUGH_WORDS: Record<ToughKind, string> = { health: "Health", armor: "Armor", magicResist: "Magic resist" };
/** The saved stat key each kind stands for. */
export const TOUGH_STAT: Record<ToughKind, string> = { health: "Health", armor: "Armor", magicResist: "MagicResist" };
/** Game-file rows that hold an item's max-health bonus (the files spell it both ways), as raw multipliers (1.06 = +6%). */
export const MAX_HEALTH_ROWS: readonly string[] = ["MaxHealthMultiplier", "HealthMaxMultiplier"];
/** The shorter bar is a weak spot when it is more than this share below the taller one. */
export const WEAK_SPOT_GAP = 0.15;
export const SLOTS = 3;

export type Slots = readonly (ToughKind | null)[];
/** What one item adds: its kind's flat stat and its max-health bonus (0.18 = +18%). */
export type ItemAdd = { stat: number; maxHealth: number };
export type ItemAdds = Record<ToughKind, ItemAdd>;
/** The tank before items: its real numbers at `stars`. */
export type TankBase = { health: number; armor: number; magicResist: number; stars: number };
/** Everything the picture's part one needs, worked out on the server. */
export type ToughSetup = { items: Record<ToughKind, ItemView>; adds: ItemAdds; base: TankBase };
type Numbers = Pick<ToughSetup, "adds" | "base">;

export type Toughness = {
  health: number;
  armor: number;
  magicResist: number;
  /** Raw attack damage it takes to bring the tank down. */
  vsAttack: number;
  /** Raw magic damage it takes to bring the tank down. */
  vsMagic: number;
  /** The weaker of the two: what a smart enemy will hit it with. */
  worst: number;
};

/** Damage taken is multiplied by this, for a given resistance (armor or magic resist). */
export function damageTakenMultiplier(resistance: number): number {
  return 100 / (100 + resistance);
}

/** Raw damage a unit with this health and resistance can take before it falls. */
export function effectiveHealth(health: number, resistance: number): number {
  return Math.round(health / damageTakenMultiplier(resistance));
}

/** The tank's own numbers at a star level: health scales by the star multiplier, armor and magic resist do not. */
export function tankBase(
  stats: { health: number | null; armor: number | null; magicResist: number | null } | undefined,
  stars: number,
  healthStarMultipliers: readonly number[],
): TankBase | null {
  const multiplier = healthStarMultipliers[stars - 1];
  if (!stats || stats.health === null || stats.armor === null || stats.magicResist === null || multiplier === undefined) return null;
  return { health: Math.round(stats.health * multiplier), armor: stats.armor, magicResist: stats.magicResist, stars };
}

export function toughness(slots: Slots, { adds, base }: Numbers): Toughness {
  const filled = slots.filter((s): s is ToughKind => s !== null);
  const sum = (kind: ToughKind) => filled.filter((s) => s === kind).length * adds[kind].stat;
  const bonus = filled.reduce((total, kind) => total + adds[kind].maxHealth, 0);
  const health = Math.round((base.health + sum("health")) * (1 + bonus));
  const armor = base.armor + sum("armor");
  const magicResist = base.magicResist + sum("magicResist");
  const vsAttack = effectiveHealth(health, armor);
  const vsMagic = effectiveHealth(health, magicResist);
  return { health, armor, magicResist, vsAttack, vsMagic, worst: Math.min(vsAttack, vsMagic) };
}

/** Every way to fill the slots (order does not matter), as counts of each kind. */
export function allBuilds(): ToughKind[][] {
  const out: ToughKind[][] = [];
  for (let h = 0; h <= SLOTS; h++)
    for (let a = 0; a <= SLOTS - h; a++) {
      const m = SLOTS - h - a;
      out.push([...Array(h).fill("health"), ...Array(a).fill("armor"), ...Array(m).fill("magicResist")]);
    }
  return out;
}

/** The highest bar any full build reaches, so the picture's bars share one scale. */
export function barScale(numbers: Numbers): number {
  return Math.max(...allBuilds().map((b) => Math.max(toughness(b, numbers).vsAttack, toughness(b, numbers).vsMagic)));
}

/** Which bar is a weak spot: the shorter one, when it is more than WEAK_SPOT_GAP below the taller. */
export function weakSpot(t: Toughness): "attack" | "magic" | null {
  if (t.worst >= Math.max(t.vsAttack, t.vsMagic) * (1 - WEAK_SPOT_GAP)) return null;
  return t.vsAttack < t.vsMagic ? "attack" : "magic";
}

/** A short verdict on the build that says only what the bars show, for the live caption. */
export function buildVerdict(slots: Slots, numbers: Numbers): string {
  const filled = slots.filter((s): s is ToughKind => s !== null);
  if (filled.length < SLOTS) return `Fill all ${SLOTS} slots and compare the two bars.`;
  const t = toughness(slots, numbers);
  const count = (kind: ToughKind) => filled.filter((s) => s === kind).length;
  if (count("health") === SLOTS) {
    const best = Math.max(...allBuilds().map((b) => toughness(b, numbers).worst));
    return (
      "Three health items: health counts against both kinds of damage, so both bars rise together. It adds no resistances, so each hit is cut only by the tank's own armor and magic resist." +
      (t.worst === best ? " With these items, that gives the tallest shorter bar of any mix." : "")
    );
  }
  if (count("armor") === SLOTS)
    return "Three armor items: the attack bar is tall, but armor does nothing against magic, so the magic bar stays short. A smart enemy hits it with magic instead.";
  if (count("magicResist") === SLOTS)
    return "Three magic resist items: the magic bar is tall, but magic resist does nothing against attacks, so the attack bar stays short. A smart enemy hits it with attacks instead.";
  const weak = weakSpot(t);
  if (weak === "magic") return "The magic bar is the weak spot: armor only guards against attacks, so with more armor than magic resist, magic hits harder.";
  if (weak === "attack") return "The attack bar is the weak spot: magic resist only guards against magic, so with more magic resist than armor, attacks hit harder.";
  return count("armor") > 0 && count("magicResist") > 0
    ? `Both bars are close: armor covers attacks and magic resist covers magic${count("health") > 0 ? ", and health counts against both" : ""}, so no kind of damage finds a soft spot.`
    : "Both bars are close, so no kind of damage finds a soft spot.";
}

/** The item's saved value for one stat key, or 0. */
function statValue(item: ItemView, key: string): number {
  return item.stats?.find((s) => s.key === key)?.value ?? 0;
}

/** The kind's stat is the item's main one: it gives it, and every other stat is neither defensive nor offensive (mana, omnivamp). */
function mainlyGives(item: ItemView, key: string): boolean {
  const stats = item.stats ?? [];
  return statValue(item, key) > 0 && stats.every((s) => s.key === key || STAT_WORDS[s.key]?.kind === null);
}

/**
 * Pick one pictured finished item per kind, by data (never by name): the
 * finished item made from two of the part that gives only that kind's stat,
 * when that item mainly gives the same stat; otherwise the finished item that
 * gives the most of it. Null when a kind has no item.
 */
export function toughItems(parts: readonly ItemView[], items: readonly ItemView[]): Record<ToughKind, ItemView> | null {
  const finished = items.filter((i) => i.category === "finished" && i.imageUrl);
  const pick = (kind: ToughKind): ItemView | undefined => {
    const key = TOUGH_STAT[kind];
    const part = parts.find((p) => p.stats?.length === 1 && p.stats[0].key === key);
    const doubled = part
      ? finished.find((i) => i.recipe?.[0].id === part.id && i.recipe[1].id === part.id && mainlyGives(i, key))
      : undefined;
    return (
      doubled ??
      finished
        .filter((i) => statValue(i, key) > 0)
        .sort((a, b) => statValue(b, key) - statValue(a, key) || a.name.localeCompare(b.name))[0]
    );
  };
  const health = pick("health");
  const armor = pick("armor");
  const magicResist = pick("magicResist");
  return health && armor && magicResist ? { health, armor, magicResist } : null;
}

/** An item's max-health bonus from its text numbers, read by row name (raw 1.18 = +18%), or 0. */
export function maxHealthBonus(textNumbers: readonly ItemTextNumber[] | undefined): number {
  const rows = (textNumbers ?? []).filter((n) => MAX_HEALTH_ROWS.includes(n.row) && n.raw > 1);
  return rows.reduce((total, n) => total + Math.round((n.raw - 1) * 1000) / 1000, 0);
}

/** What each chosen item adds: its kind's saved stat and its max-health bonus. */
export function itemAdds(items: Record<ToughKind, ItemView>, textNumbers: (id: string) => readonly ItemTextNumber[] | undefined): ItemAdds {
  const add = (kind: ToughKind): ItemAdd => ({ stat: statValue(items[kind], TOUGH_STAT[kind]), maxHealth: maxHealthBonus(textNumbers(items[kind].id)) });
  return { health: add("health"), armor: add("armor"), magicResist: add("magicResist") };
}

// ---------------------------------------------------------------------------
// The checklists

export type CheckKind = "yes-no" | "scale";

export type ChecklistItem = {
  id: string;
  group: "damage" | "tank";
  label: string;
  /** One plain line saying what it means. */
  hint: string;
  kind: CheckKind;
  /** Can be skipped on some boards (the hint says when). */
  optional?: boolean;
};

export const CHECKLIST: readonly ChecklistItem[] = [
  { id: "damage-stat", group: "damage", label: "Damage stat", hint: "Attack damage or ability power on the carry.", kind: "scale" },
  { id: "speed", group: "damage", label: "Attack speed or mana", hint: "So the carry attacks or casts more often.", kind: "scale" },
  { id: "crit", group: "damage", label: "Critical strike", hint: "Some hits do extra damage. Not every board can get it.", kind: "scale", optional: true },
  { id: "shred", group: "damage", label: "Lower enemy resistances", hint: "Cuts the armor or magic resist of the enemies you hit.", kind: "yes-no" },
  { id: "anti-heal", group: "damage", label: "Anti-heal", hint: "Cuts enemy healing. Skip it if the enemies barely heal.", kind: "yes-no", optional: true },
  { id: "amp", group: "damage", label: "Damage amplification", hint: "A bonus that makes all of a unit's damage bigger.", kind: "scale" },
  { id: "able", group: "damage", label: "Able to deal damage", hint: "Range, or protection so a melee carry keeps hitting.", kind: "yes-no" },
  { id: "health", group: "tank", label: "Health", hint: "More hits before your front line falls.", kind: "scale" },
  { id: "resists", group: "tank", label: "Resistances", hint: "Armor and magic resist, both.", kind: "scale" },
  { id: "healing", group: "tank", label: "Healing on the damage dealer", hint: "Keeps the carry alive while it works.", kind: "yes-no" },
  { id: "stop-damage", group: "tank", label: "Stop enemy damage", hint: "Stuns, effects that cut enemy damage, or reaching their back line.", kind: "yes-no" },
];

/** What the made-up board already has when the picture opens. */
export const EXAMPLE_BOARD_TICKS: readonly string[] = ["damage-stat", "speed", "able", "health"];

export type Baseline = { met: boolean; ticked: number; needed: number; missing: ChecklistItem[] };

export function baseline(ticks: ReadonlySet<string>): Baseline {
  const needed = CHECKLIST.filter((c) => !c.optional);
  const missing = needed.filter((c) => !ticks.has(c.id));
  return { met: missing.length === 0, ticked: needed.length - missing.length, needed: needed.length, missing };
}
