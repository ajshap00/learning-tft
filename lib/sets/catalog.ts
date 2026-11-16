import type { ItemCategory, ItemStat, SetItem, SetLookup, SetTrait, SetUnit, UnitAbility, UnitStats } from "./lookup";
import { sortItems, sortParts, type SpecialParts } from "./item-order";
import { textGivesManaOnAttack } from "@/lib/game/item-fit";
import { parseRole, type UnitRole } from "./roles";
import { buildFromItems, type BuildKind } from "./builds";
import type { ActiveTier } from "./tiers";

/**
 * The one catalogue of a set's units, traits and items, in the plain shapes
 * every screen shows (cheat sheet, lesson pictures, the game screen picture,
 * a game's final team, the games list). Built from a SetLookup only, so the
 * name, pictures, traits, ability and item text of a thing are worked out in
 * one place and every screen shows the same. Plain values, safe to send to
 * the browser. Screens wrap these with their own extras (board space, stars,
 * held items) instead of copying fields.
 */

/** A unit this many spaces away or more attacks from range. */
export const RANGED_FROM = 2;

export type TraitRef = { id: string; name: string; /** The trait's icon (a light glyph on transparent), when known. */ iconUrl?: string | null };

export type UnitView = {
  id: string;
  name: string;
  cost: number;
  /** Square portrait served by this site (face centred), or null when not downloaded. */
  portraitUrl: string | null;
  /** Wide Data Dragon picture, or null. */
  splashUrl: string | null;
  traits: TraitRef[];
  /** Attacks from a distance, so it belongs in the back rows. */
  ranged: boolean;
  mana: number | null;
  /** The ability: plain text, plus per-star numbers where the files give them (see UnitAbility), or null. */
  ability: UnitAbility | null;
  /** Base stats at 1 star (health, attack damage, armour...), when downloaded. */
  stats?: UnitStats;
  /** Ranged, and reaches further than most ranged units in the set (worth saying on its card). */
  longRange?: boolean;
  /** Damage type and job, when the game files give a role the app understands. */
  role?: UnitRole;
  /** Other forms of the same unit (same name before a bracket), shown on this one's card. */
  forms?: { id: string; name: string; traits: TraitRef[] }[];
  /** Items worth building on it, best first (at most five), when the set's unit-items file has them. */
  recommendedItems?: ItemView[];
  /**
   * Build profiles (lib/sets/builds), for a unit whose ability works differently with attack damage or ability power
   * items: each build's ability line, range, role and items. `unitInBuild` picks one from a board's items.
   */
  builds?: { default: BuildKind } & Record<BuildKind, UnitBuildView>;
  /** The build this view shows (set by `unitInBuild`): its range, role and items replace the unit's own. */
  build?: BuildKind;
};

/** One build of a unit, as its card shows it. */
export type UnitBuildView = { text: string; ranged: boolean; range: number | null; role?: UnitRole; recommendedItems?: ItemView[] };

const buildViews = new WeakMap<UnitView, Map<BuildKind, UnitView>>();

/**
 * A unit as it plays with these items: for a unit with build profiles, the build the items decide (lib/sets/builds
 * `buildFromItems`), with that build's range, role and items in place of the unit's own; any other unit unchanged.
 * Shared per unit and build (callers copy before changing one).
 */
export function unitInBuild(view: UnitView, items: readonly { statWords?: string[] }[]): UnitView {
  if (!view.builds || view.build) return view;
  const kind = buildFromItems(view.builds, items.map((i) => i.statWords));
  let byKind = buildViews.get(view);
  if (!byKind) buildViews.set(view, (byKind = new Map()));
  const made = byKind.get(kind);
  if (made) return made;
  const b = view.builds[kind];
  const out: UnitView = {
    ...view,
    build: kind,
    ranged: b.ranged,
    ...(view.stats ? { stats: { ...view.stats, range: b.range ?? view.stats.range } } : {}),
    ...(b.role ? { role: b.role } : {}),
    ...(b.recommendedItems && b.recommendedItems.length > 0 ? { recommendedItems: b.recommendedItems } : {}),
  };
  byKind.set(kind, out);
  return out;
}

/** Traits that only the unit's other forms carry, each once, by name. */
export function formOnlyTraits(unit: Pick<UnitView, "traits" | "forms">): TraitRef[] {
  const own = new Set(unit.traits.map((t) => t.id));
  return [...new Map((unit.forms ?? []).flatMap((f) => f.traits).filter((t) => !own.has(t.id)).map((t) => [t.id, t])).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

/** Each other form adds exactly one trait, and no two the same (a unit that comes in one form per trait). */
export function formsAddOneTraitEach(unit: Pick<UnitView, "traits" | "forms">): boolean {
  const forms = unit.forms ?? [];
  const own = new Set(unit.traits.map((t) => t.id));
  const added = forms.map((f) => f.traits.filter((t) => !own.has(t.id)));
  return forms.length > 0 && added.every((a) => a.length === 1) && new Set(added.map((a) => a[0].id)).size === forms.length;
}

/** The name to show for a unit in a trait's member list: the form that carries the trait ("Name (Form)") when the unit itself does not. */
export function memberName(unit: Pick<UnitView, "name" | "traits" | "forms">, traitId: string): string {
  if (unit.traits.some((t) => t.id === traitId)) return unit.name;
  return unit.forms?.find((f) => f.traits.some((t) => t.id === traitId))?.name ?? unit.name;
}

/** Enough of a unit to picture and name it (an item's best holders). */
export type UnitRef = Pick<UnitView, "id" | "name" | "cost" | "portraitUrl" | "splashUrl"> & {
  /** For an item's holder with build profiles: the one build the item belongs to (lib/sets/builds). */
  build?: BuildKind;
};

/** Enough of an item to picture and name it (`unframedIcon`: the picture lacks its kind's frame, so one is drawn on). */
export type ItemRef = { id: string; name: string; imageUrl: string | null; unframedIcon?: boolean };

export type ItemView = ItemRef & {
  isComponent: boolean;
  /** Its kind ("finished", "emblem", "radiant"...), when known. */
  category?: ItemCategory;
  /** The kind as a short label for the card ("Finished item", "Emblem", "Radiant item"...). */
  categoryLabel?: string;
  /** The stats it gives, each as shown: "+35% attack damage". Empty when unknown. */
  statLine?: string[];
  /** The same stats as values, for the icon row (components/game/ItemStats). */
  stats?: ItemStat[];
  /** For an emblem: the trait the holder also counts as. */
  trait?: TraitRef;
  /** What it does beyond that trait (an emblem), as a sentence, when known. */
  effect?: string;
  /** For a radiant item: the ordinary item it is the upgraded form of. */
  radiantOf?: ItemRef;
  /** Only one per unit. */
  unique?: boolean;
    /** For a special part: the kinds of item it combines into ("emblems", "tactician's items"). */
  combinesInto?: string[];
  /** The units it is best on, best first (at most five), when the set's unit-items file has them. */
  bestOn?: UnitRef[];
  /** The two parts that make it, or null (a part, or not made from parts). */
  recipe: [ItemRef, ItemRef] | null;
  /** "Part + Part", or null without a recipe. */
  madeFromText: string | null;
  /** What it does, in the game's own words, or null when the game files carry none. */
  description: string | null;
  /** The description is the standard version's text (same name and recipe). */
  descriptionFromStandard: boolean;
  /** Defensive or offensive by the plain stats it gives; absent when mixed or unknown. */
  statKind?: ItemStatKind;
  /** The plain stats it gives, in words ("health", "armor"), when known. */
  statWords?: string[];
  /** Its text gives mana on every attack, which its stats leave out (kept on quiz items, whose text is dropped). */
  manaOnAttack?: boolean;
};

export type ItemStatKind = "defensive" | "offensive";

/** Stat keys saved by the fetch script (scripts/lib/item-facts.mjs), with plain words. */
export const STAT_WORDS: Record<string, { word: string; kind: ItemStatKind | null }> = {
  Health: { word: "health", kind: "defensive" },
  Armor: { word: "armor", kind: "defensive" },
  MagicResist: { word: "magic resist", kind: "defensive" },
  AD: { word: "attack damage", kind: "offensive" },
  AP: { word: "ability power", kind: "offensive" },
  AS: { word: "attack speed", kind: "offensive" },
  CritChance: { word: "critical strike chance", kind: "offensive" },
  DamageAmp: { word: "damage amp", kind: "offensive" },
  ManaRegen: { word: "mana", kind: null },
  Omnivamp: { word: "omnivamp", kind: null },
};

/** How each stat reads with its value: a percentage or a plain number, and its words. */
const STAT_LABELS: Record<string, { pct: boolean; word: string }> = {
  AD: { pct: true, word: "attack damage" },
  AP: { pct: false, word: "ability power" },
  AS: { pct: true, word: "attack speed" },
  CritChance: { pct: true, word: "critical strike chance" },
  Armor: { pct: false, word: "armor" },
  MagicResist: { pct: false, word: "magic resist" },
  Health: { pct: false, word: "health" },
  ManaRegen: { pct: false, word: "mana regen" },
  Omnivamp: { pct: true, word: "omnivamp" },
  DamageAmp: { pct: true, word: "damage amp" },
};

/** A stat's words ("attack damage"), or null for a key the app does not know. */
export function statWord(key: string): string | null {
  return STAT_LABELS[key]?.word ?? null;
}

/** Stat keys with words (and so a glyph in components/game/ItemStats), for the data test. */
export const KNOWN_STAT_KEYS = Object.keys(STAT_LABELS);

/** One stat as shown: "+35% attack damage", "+150 health". Null for a key the app does not know. */
export function statText(stat: ItemStat): string | null {
  const label = STAT_LABELS[stat.key];
  if (!label) return null;
  const value = Math.round(stat.value * 100) / 100;
  return `${value >= 0 ? "+" : ""}${value}${label.pct ? "%" : ""} ${label.word}`;
}

/** Each kind's label on a card. */
export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  part: "Component",
  "special-part": "Special component",
  finished: "Finished item",
  emblem: "Emblem",
  tactician: "Tactician's item",
  radiant: "Radiant item",
  artifact: "Artifact",
  support: "Support item",
  other: "Item",
};

/** What a special part's recipes make, in words, plural. */
const MAKES_WORD: Partial<Record<ItemCategory, string>> = {
  emblem: "emblems",
  tactician: "tactician's items",
  finished: "finished items",
};

/**
 * All defensive or all offensive stats: that kind. Mana is neither and does
 * not count. Mixed, unknown or none (mana alone included): undefined.
 */
export function itemStatKind(stats: readonly string[]): ItemStatKind | undefined {
  if (stats.length === 0 || stats.some((key) => !STAT_WORDS[key])) return undefined;
  const kinds = new Set(stats.map((key) => STAT_WORDS[key].kind).filter((kind) => kind !== null));
  return kinds.size === 1 ? [...kinds][0] : undefined;
}

export type TraitView = {
  id: string;
  name: string;
  iconUrl: string | null;
  /** Unit counts at which the trait switches on or grows stronger, smallest first. */
  breakpoints: number[];
  /** The colour of each breakpoint's badge, when downloaded (read with lib/sets/tiers). */
  tiers?: ActiveTier[];
  summary: string;
  steps: { units: number; text: string }[];
  /** Units (one per name, see `getCatalog`) that carry the trait. */
  unitIds: string[];
};

export type Catalog = {
  setNumber: number;
  /** The set's special parts by job, for the shared item order (lib/sets/item-order). */
  specialParts: SpecialParts;
  /** The set's radiant items, by name. */
  radiants: ItemView[];
  /** The set's artifacts, by name. */
  artifacts: ItemView[];
  /** This set's units, one per name, cheapest first. */
  units: UnitView[];
  /** This set's traits that have breakpoints, by name. */
  traits: TraitView[];
  /** Item parts used in this set's recipes, A to Z with the frying pan and the spatula last. */
  components: ItemView[];
  /** Items made from two of this set's parts, in the shared item order. */
  recipes: ItemView[];
};

/** A unit's name without a bracketed form, as in "Name (Form)". */
export function baseName(name: string): string {
  return name.replace(/\s*\([^()]*\)\s*$/, "").trim() || name;
}

/**
 * A component's short name, the way the site's boards label it under its icon ("Rod", "Tear", "Gloves"):
 * the first word of an "X of Y" name, else its last word, without abbreviation dots. General for any set.
 */
export function componentShortName(name: string): string {
  const words = baseName(name).split(/\s+/).filter(Boolean);
  const of = words.findIndex((w, i) => i > 0 && w.toLowerCase() === "of");
  const word = (of > 0 ? words[0] : words[words.length - 1]) ?? name;
  return word.replace(/[^\p{L}\p{N}'-]/gu, "") || name;
}

/** A short component name in the plural ("Tears", "Rods"); a name already ending in s stays ("Gloves"). */
export const pluralShortName = (short: string) => (/s$/i.test(short) ? short : `${short}s`);

/**
 * One shared object per set and ID for each view below. A page's server
 * payload sends an object it meets again as a reference instead of a fresh
 * copy, so a unit's recommended items, an item's best holders and every
 * trait chip cost their bytes once per page, not once per mention. Views
 * are shared, so callers copy before changing one ({ ...view, extra }).
 */
function memo<V>(store: WeakMap<SetLookup, Map<string, V>>, lookup: SetLookup, id: string, make: () => V): V {
  let views = store.get(lookup);
  if (!views) store.set(lookup, (views = new Map()));
  if (!views.has(id)) views.set(id, make());
  return views.get(id) as V;
}

const traitRefMemo = new WeakMap<SetLookup, Map<string, TraitRef | null>>();
const itemRefMemo = new WeakMap<SetLookup, Map<string, ItemRef>>();
const unitRefMemo = new WeakMap<SetLookup, Map<string, UnitRef>>();
const itemViewMemo = new WeakMap<SetLookup, Map<string, ItemView>>();
const unitViewMemo = new WeakMap<SetLookup, Map<string, UnitView>>();

function traitRefs(ids: string[], lookup: SetLookup): TraitRef[] {
  return ids.flatMap((id) => {
    const ref = memo(traitRefMemo, lookup, id, () => {
      const trait = lookup.trait(id);
      return trait?.name ? { id, name: trait.name, iconUrl: trait.imageUrl } : null;
    });
    return ref ? [ref] : [];
  });
}

const usualRanges = new WeakMap<SetLookup, number | null>();

/** The range most of the set's ranged units share (the most common value), or null without ranged units. */
export function usualRangedRange(lookup: SetLookup): number | null {
  if (usualRanges.has(lookup)) return usualRanges.get(lookup) ?? null;
  const counts = new Map<number, number>();
  for (const u of lookup.setUnits()) {
    if (u.range !== null && u.range >= RANGED_FROM) counts.set(u.range, (counts.get(u.range) ?? 0) + 1);
  }
  const usual = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
  usualRanges.set(lookup, usual);
  return usual;
}

/** A unit's recommended item ids: its own list, else the list of another form of the same unit. */
function recommendedIds(unit: SetUnit, lookup: SetLookup): string[] {
  const own = lookup.recommendedItems(unit.id);
  if (own.length > 0) return own;
  const base = baseName(unit.name);
  for (const form of lookup.setUnits()) {
    if (form.id !== unit.id && baseName(form.name) === base) {
      const list = lookup.recommendedItems(form.id);
      if (list.length > 0) return list;
    }
  }
  return [];
}

export function toUnitView(unit: SetUnit, lookup: SetLookup): UnitView {
  return memo(unitViewMemo, lookup, unit.id, () => buildUnitView(unit, lookup));
}

function buildUnitView(unit: SetUnit, lookup: SetLookup): UnitView {
  const usual = usualRangedRange(lookup);
  const recommended = recommendedIds(unit, lookup)
    .map((id) => lookup.item(id))
    .filter((item): item is SetItem => Boolean(item))
    .map((item) => toItemView(item, lookup));
  return {
    id: unit.id,
    name: unit.name,
    cost: unit.cost,
    portraitUrl: unit.iconUrl,
    splashUrl: unit.imageUrl,
    traits: traitRefs(unit.traits, lookup),
    ranged: (unit.range ?? 1) >= RANGED_FROM,
    mana: unit.mana,
    ability: unit.ability,
    ...(unit.stats ? { stats: unit.stats } : {}),
    ...(usual !== null && unit.range !== null && unit.range > usual ? { longRange: true } : {}),
    ...roleOf(unit),
    ...(recommended.length > 0 ? { recommendedItems: recommended } : {}),
    ...buildsOf(unit, lookup),
  };
}

/** A unit's build profiles for its card: each build's line, range (its own when the build states none), role and items. */
function buildsOf(unit: SetUnit, lookup: SetLookup): Pick<UnitView, "builds"> {
  const builds = unit.builds;
  if (!builds) return {};
  const own = roleOf(unit).role;
  const view = (kind: BuildKind): UnitBuildView => {
    const b = builds[kind];
    const range = b.range ?? unit.range;
    const role = b.role ? parseRole(b.role) : "unknown";
    const items = lookup
      .buildItems(unit.id, kind)
      .map((id) => lookup.item(id))
      .filter((item): item is SetItem => Boolean(item))
      .map((item) => toItemView(item, lookup));
    return {
      text: b.text,
      ranged: (range ?? 1) >= RANGED_FROM,
      range,
      ...(role !== "unknown" ? { role } : own ? { role: own } : {}),
      ...(items.length > 0 ? { recommendedItems: items } : {}),
    };
  };
  return { builds: { default: builds.default, AD: view("AD"), AP: view("AP") } };
}

/** The unit's role for its card. Where a role came from (`roleSource`, `roleSite`) stays in the set data, never sent to the page (owner, 2026-11-12: no source credits). */
function roleOf(unit: SetUnit): { role?: UnitRole } {
  const role = parseRole(unit.role);
  if (role === "unknown") return {};
  return { role: unit.roleSource === "estimated" ? { ...role, estimated: true } : role };
}

/** Stand-in for a unit the set files do not know (an older set, or a missing file). */
export function unknownUnit(id: string): UnitView {
  return {
    id,
    name: "Unknown unit",
    cost: 0,
    portraitUrl: null,
    splashUrl: null,
    traits: [],
    ranged: false,
    mana: null,
    ability: null,
  };
}

function itemRef(item: SetItem, lookup: SetLookup): ItemRef {
  return memo(itemRefMemo, lookup, item.id, () => ({
    id: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    ...(item.unframedIcon ? { unframedIcon: true } : {}),
  }));
}

function unitRef(unit: SetUnit, lookup: SetLookup): UnitRef {
  return memo(unitRefMemo, lookup, unit.id, () => ({
    id: unit.id,
    name: unit.name,
    cost: unit.cost,
    portraitUrl: unit.iconUrl,
    splashUrl: unit.imageUrl,
  }));
}

export function toItemView(item: SetItem, lookup: SetLookup): ItemView {
  return memo(itemViewMemo, lookup, item.id, () => buildItemView(item, lookup));
}

function buildItemView(item: SetItem, lookup: SetLookup): ItemView {
  const first = item.recipe ? lookup.item(item.recipe[0]) : undefined;
  const second = item.recipe ? lookup.item(item.recipe[1]) : undefined;
  // Parts in the one part order used everywhere: plain parts A to Z, then the frying pan, then the spatula.
  const parts = first && second ? sortParts([itemRef(first, lookup), itemRef(second, lookup)], lookup.specialParts()) : null;
  const recipe: [ItemRef, ItemRef] | null = parts ? [parts[0], parts[1]] : null;
  const trait = item.trait ? traitRefs([item.trait], lookup)[0] : undefined;
  const base = item.radiantOf ? lookup.item(item.radiantOf) : undefined;
  const statLine = (item.statValues ?? []).map(statText).filter((t): t is string => t !== null);
  const bestOn = lookup
    .itemUsers(item.id)
    .map((id) => lookup.unit(id))
    .filter((u): u is SetUnit => Boolean(u))
    .map((u) => {
      const build = lookup.itemBuild(u.id, item.id);
      return build ? { ...unitRef(u, lookup), build } : unitRef(u, lookup);
    });
  const makes =
    item.category === "special-part"
      ? [
          ...new Set(
            lookup
              .recipes()
              .filter((r) => r.parts.some((p) => p.id === item.id))
              .map((r) => (r.item.category ? MAKES_WORD[r.item.category] : undefined))
              .filter((w): w is string => Boolean(w)),
          ),
        ]
      : [];
  return {
    ...itemRef(item, lookup),
    isComponent: item.isComponent,
    ...(item.category ? { category: item.category, categoryLabel: CATEGORY_LABEL[item.category] } : {}),
    ...(statLine.length > 0 ? { statLine } : {}),
    ...(trait ? { trait } : {}),
    ...(item.effect ? { effect: item.effect } : {}),
    ...(base ? { radiantOf: itemRef(base, lookup) } : {}),
    ...(item.unique ? { unique: true } : {}),
    ...(makes.length > 0 ? { combinesInto: makes } : {}),
    ...(bestOn.length > 0 ? { bestOn } : {}),
    ...(item.statValues?.length ? { stats: item.statValues } : {}),
    recipe,
    madeFromText: recipe ? `${recipe[0].name} + ${recipe[1].name}` : null,
    description: item.description,
    descriptionFromStandard: Boolean(item.description && item.descriptionFrom),
    ...(textGivesManaOnAttack(item.description) ? { manaOnAttack: true } : {}),
    ...statFields(item.stats ?? []),
  };
}

function statFields(stats: readonly string[]): Pick<ItemView, "statKind" | "statWords"> {
  if (stats.length === 0 || stats.some((key) => !STAT_WORDS[key])) return {};
  const statKind = itemStatKind(stats);
  return { ...(statKind ? { statKind } : {}), statWords: stats.map((key) => STAT_WORDS[key].word) };
}

/** Stand-in for an item the set files do not know. */
export function unknownItem(id: string, isComponent: boolean): ItemView {
  return {
    id,
    name: "Unknown item",
    imageUrl: null,
    isComponent,
    recipe: null,
    madeFromText: null,
    description: null,
    descriptionFromStandard: false,
  };
}

/** A trait with every unit in the set that carries it (each form counted on its own). */
export function toTraitView(trait: SetTrait, lookup: SetLookup): TraitView {
  return {
    id: trait.id,
    name: trait.name,
    iconUrl: trait.imageUrl,
    breakpoints: trait.breakpoints,
    ...(trait.tiers ? { tiers: trait.tiers } : {}),
    summary: trait.summary,
    steps: trait.steps,
    unitIds: lookup
      .setUnits()
      .filter((u) => u.traits.includes(trait.id))
      .map((u) => u.id),
  };
}

const catalogs = new WeakMap<SetLookup, Catalog>();

/**
 * The whole set. Units that share a name before a bracket ("Name" and
 * "Name (Form)") are forms of one unit and show once: the form named plainly,
 * or else the first by ID, with the others listed in `forms`. A trait counts
 * that unit when any of its forms carries the trait.
 */
export function getCatalog(lookup: SetLookup): Catalog {
  const cached = catalogs.get(lookup);
  if (cached) return cached;

  const groups = new Map<string, SetUnit[]>();
  for (const unit of [...lookup.setUnits()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const key = baseName(unit.name);
    groups.set(key, [...(groups.get(key) ?? []), unit]);
  }
  const shown = new Map<string, SetUnit[]>();
  for (const [key, members] of groups) {
    const main = members.find((u) => u.name === key) ?? members[0];
    shown.set(main.id, [main, ...members.filter((u) => u !== main)]);
  }

  const units = lookup
    .setUnits()
    .filter((u) => shown.has(u.id))
    .map((unit) => {
      const [, ...others] = shown.get(unit.id) ?? [];
      const view = toUnitView(unit, lookup);
      return others.length > 0 ? { ...view, forms: others.map((f) => ({ id: f.id, name: f.name, traits: traitRefs(f.traits, lookup) })) } : view;
    });

  const traits = lookup.setTraits().map((trait) => ({
    ...toTraitView(trait, lookup),
    unitIds: units
      .filter((u) => (shown.get(u.id) ?? []).some((form) => form.traits.includes(trait.id)))
      .map((u) => u.id),
  }));

  const recipes = lookup.recipes();
  const usedParts = new Set(recipes.flatMap((r) => r.parts.map((p) => p.id)));
  const special = lookup.specialParts();
  const components = sortParts(
    lookup
      .componentIds()
      .filter((id) => usedParts.has(id))
      .map((id) => lookup.item(id))
      .filter((item): item is SetItem => Boolean(item))
      .map((item) => toItemView(item, lookup)),
    special,
  );

  const catalog: Catalog = {
    setNumber: lookup.setNumber,
    specialParts: special,
    radiants: sortItems(lookup.setItems("radiant").map((item) => toItemView(item, lookup)), special),
    artifacts: sortItems(lookup.setItems("artifact").map((item) => toItemView(item, lookup)), special),
    units,
    traits,
    components,
    recipes: sortItems(recipes.map((r) => toItemView(r.item, lookup)), special),
  };
  catalogs.set(lookup, catalog);
  return catalog;
}
