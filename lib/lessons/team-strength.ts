import type { ItemView } from "@/lib/sets/catalog";

/**
 * The "What makes a team strong" picture's logic.
 *
 * (a) Mix beats stack: a tank with three item slots, each filled with one of
 * three kinds (health, armour, magic resist). Toughness against each damage
 * type uses the game's damage-reduction rule: damage taken is multiplied by
 * 100 / (100 + resistance), so a unit survives health x (100 + resistance) / 100
 * worth of raw damage. The base numbers and what each item adds are made-up
 * EXAMPLE numbers (the picture says so), chosen so the idea shows clearly.
 *
 * (b) The damage and tank checklists as tick lists for a made-up board, with
 * "baseline met" when every condition that is not optional is ticked.
 */

export type ToughKind = "health" | "armor" | "magicResist";
export const TOUGH_KINDS: readonly ToughKind[] = ["health", "armor", "magicResist"];
export const TOUGH_WORDS: Record<ToughKind, string> = { health: "Health", armor: "Armour", magicResist: "Magic resist" };

/** Made-up example numbers for the tank and what one item of each kind adds. */
export const EXAMPLE_TANK = { health: 800, armor: 20, magicResist: 20 } as const;
export const EXAMPLE_ITEM_ADDS: Record<ToughKind, number> = { health: 150, armor: 50, magicResist: 50 };
export const SLOTS = 3;

export type Slots = readonly (ToughKind | null)[];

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

/** Damage taken is multiplied by this, for a given resistance (armour or magic resist). */
export function damageTakenMultiplier(resistance: number): number {
  return 100 / (100 + resistance);
}

/** Raw damage a unit with this health and resistance can take before it falls. */
export function effectiveHealth(health: number, resistance: number): number {
  return Math.round(health / damageTakenMultiplier(resistance));
}

export function toughness(slots: Slots): Toughness {
  const count = (kind: ToughKind) => slots.filter((s) => s === kind).length;
  const health = EXAMPLE_TANK.health + count("health") * EXAMPLE_ITEM_ADDS.health;
  const armor = EXAMPLE_TANK.armor + count("armor") * EXAMPLE_ITEM_ADDS.armor;
  const magicResist = EXAMPLE_TANK.magicResist + count("magicResist") * EXAMPLE_ITEM_ADDS.magicResist;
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
export function barScale(): number {
  return Math.max(...allBuilds().map((b) => Math.max(toughness(b).vsAttack, toughness(b).vsMagic)));
}

/** A short verdict on the build, for the live caption. */
export function buildVerdict(slots: Slots): string {
  const filled = slots.filter((s): s is ToughKind => s !== null);
  if (filled.length < SLOTS) return `Fill all ${SLOTS} slots and compare the two bars.`;
  const t = toughness(slots);
  const kinds = new Set(filled);
  const best = Math.max(...allBuilds().map((b) => toughness(b).worst));
  if (kinds.size === 1) {
    const only = filled[0];
    return only === "health"
      ? "Three health items: even, but with low resistances each point of health counts for little. Health and resistances multiply each other, so try one of each."
      : `Three ${TOUGH_WORDS[only].toLowerCase()} items: very tough against one damage type, weak against the other. A smart enemy just hits it with the other kind.`;
  }
  if (t.worst === best) return "A mix: neither bar is the highest it can go, but the weaker one is as high as it gets, so no kind of damage finds a soft spot.";
  return "A partial mix: one bar is lower than it needs to be, and that's where the enemy will hit. Try one of each kind.";
}

/** Pick one pictured item part per kind by its saved stats (never by name); null when a kind is missing. */
export function toughParts(components: readonly ItemView[]): Record<ToughKind, ItemView> | null {
  const word: Record<ToughKind, string> = { health: "health", armor: "armor", magicResist: "magic resist" };
  const pick = (kind: ToughKind) =>
    components
      .filter((c) => c.imageUrl && c.statWords?.length === 1 && c.statWords[0] === word[kind])
      .sort((a, b) => a.name.localeCompare(b.name))[0];
  const health = pick("health");
  const armor = pick("armor");
  const magicResist = pick("magicResist");
  return health && armor && magicResist ? { health, armor, magicResist } : null;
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
  { id: "shred", group: "damage", label: "Lower enemy resistances", hint: "Cuts the armour or magic resist of the enemies you hit.", kind: "yes-no" },
  { id: "anti-heal", group: "damage", label: "Anti-heal", hint: "Cuts enemy healing. Skip it if the enemies barely heal.", kind: "yes-no", optional: true },
  { id: "amp", group: "damage", label: "Damage amplification", hint: "A bonus that makes all of a unit's damage bigger.", kind: "scale" },
  { id: "able", group: "damage", label: "Able to deal damage", hint: "Range, or protection so a melee carry keeps hitting.", kind: "yes-no" },
  { id: "health", group: "tank", label: "Health", hint: "More hits before your front line falls.", kind: "scale" },
  { id: "resists", group: "tank", label: "Resistances", hint: "Armour and magic resist, both.", kind: "scale" },
  { id: "healing", group: "tank", label: "Healing on the damage dealer", hint: "Keeps the carry alive while it works.", kind: "yes-no" },
  { id: "stop-damage", group: "tank", label: "Stop enemy damage", hint: "Stuns, weakening effects, or reaching their back line.", kind: "yes-no" },
];

/** What the made-up board already has when the picture opens. */
export const EXAMPLE_BOARD_TICKS: readonly string[] = ["damage-stat", "speed", "able", "health"];

export type Baseline = { met: boolean; ticked: number; needed: number; missing: ChecklistItem[] };

export function baseline(ticks: ReadonlySet<string>): Baseline {
  const needed = CHECKLIST.filter((c) => !c.optional);
  const missing = needed.filter((c) => !ticks.has(c.id));
  return { met: missing.length === 0, ticked: needed.length - missing.length, needed: needed.length, missing };
}
