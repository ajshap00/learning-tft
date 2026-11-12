import { ITEM_COMPONENT_ID_PATTERN } from "@/config/rating";
import gameRules from "@/data/rules.json";
import { DATA_DRAGON_BASE_URL } from "@/config/riot";
import type { RoleRule } from "./roles";
import type { ActiveTier } from "./tiers";

/**
 * Turns Riot IDs (like a unit's character_id) into names, costs and picture
 * addresses from the saved Data Dragon files, plus each unit's traits, each
 * trait's breakpoints and the item recipes from set-details.json when that
 * file was downloaded. Pure: the caller passes the file contents in, so tests
 * can use the real files or small fakes.
 */

type DataDragonImage = { full: string; group: string };
type DataDragonEntry = { id: string; name: string; image?: DataDragonImage };

/** Shape of tft-champion.json, tft-item.json and tft-trait.json (fields the app reads). */
export type DataDragonFile<Extra = object> = {
  data: Record<string, DataDragonEntry & Extra>;
};

/** One piece of an ability line: plain words, or a number for 1, 2 and 3 stars (one value when equal). */
export type AbilitySegment = string | { n: number[]; pct?: boolean; scale?: string[] };

/**
 * A unit's ability: plain text (numbers the files lack left out; lessons use
 * this), and, when the fetch script saved them, the same lines with each
 * star level's numbers (`lines`) and how many numbers it could not fill (`gaps`).
 */
export type UnitAbility = { name: string; text: string; lines?: AbilitySegment[][]; gaps?: number };

/** A unit's base stats at 1 star, as the game shows them (range in hexes). Null where the files lack one. */
export type UnitStats = {
  health: number | null;
  attackDamage: number | null;
  armor: number | null;
  magicResist: number | null;
  attackSpeed: number | null;
  range: number | null;
  startMana: number | null;
  maxMana: number | null;
  /** Attack damage at 1, 2 and 3 stars, when known (from the fact site, see `statsSource`). */
  attackDamageByStar?: number[];
};

/** Where a fact came from: the game files, or the site named in SetDetails.factSite. */
export type FactSource = "game" | "site";

/** Where a unit's role came from: the game files, a site that lists it (named in `roleSite`), or, in downloads made before 2026-11-12, our estimate. */
export type RoleSource = "game" | "site" | "estimated";

export type SetUnit = {
  id: string;
  name: string;
  cost: number;
  imageUrl: string | null;
  /** Trait IDs this unit has. Empty without set details. */
  traits: string[];
  /** Spaces away it attacks from (1 = melee), or null when unknown. */
  range: number | null;
  /** Mana needed to cast, or null when unknown. */
  mana: number | null;
  /** The unit's ability, or null. */
  ability: UnitAbility | null;
  /** Base stats at 1 star, or null when not downloaded. */
  stats?: UnitStats | null;
  /** "site" when some ability numbers came from the fact site. */
  abilitySource?: FactSource;
  /** "site" when some stats (attack damage per star) came from the fact site. */
  statsSource?: FactSource;
  /** Square portrait served by this site (face centred), or null when not downloaded. */
  iconUrl: string | null;
  /** Raw role value from the game files ("ADTank"), or null when they give none. Read with lib/sets/roles. */
  role?: string | null;
  /** Where the role came from; "estimated" when the fetch script guessed it. */
  roleSource?: RoleSource;
  /** The site's name when `roleSource` is "site". */
  roleSite?: string;
};
export type SetItem = {
  id: string;
  name: string;
  isComponent: boolean;
  imageUrl: string | null;
  /** The two parts that combine into this item, or null (a part, or not craftable). */
  recipe: [string, string] | null;
  /** What the item does in plain words, or null when the game files carry no text for it. */
  description: string | null;
  /** ID of the standard item the description was borrowed from (same name and recipe), or null. */
  descriptionFrom: string | null;
  /** Plain stat keys the borrowed standard item gives ("Health", "AD"...), or empty when unknown. */
  stats: string[];
};
export type SetTrait = {
  id: string;
  name: string;
  imageUrl: string | null;
  /** Unit counts at which the trait switches on or grows stronger, smallest first. Empty without set details. */
  breakpoints: number[];
  /** The colour of each breakpoint's badge (same order), when downloaded. Read with lib/sets/tiers. */
  tiers?: ActiveTier[];
  /** What the trait does, in one or two sentences. Empty without set details. */
  summary: string;
  /** What each breakpoint gives. */
  steps: { units: number; text: string }[];
};

/** Shape of set-details.json, written by `npm run fetch-set-data`. */
export type SetDetails = {
  units: Record<
    string,
    {
      traits: string[];
      range?: number | null;
      mana?: number | null;
      ability?: UnitAbility | null;
      stats?: UnitStats | null;
      abilitySource?: FactSource;
      statsSource?: FactSource;
      icon?: boolean;
      role?: string | null;
      roleSource?: RoleSource;
      roleSite?: string;
    }
  >;
  traits: Record<string, { breakpoints: number[]; tiers?: ActiveTier[]; summary?: string; steps?: { units: number; text: string }[] }>;
  recipes: Record<string, string[]>;
  /** Item text by item ID, for items the game files describe. Optional: older downloads lack it. */
  items?: Record<string, { text: string; textFrom?: string; stats?: string[] }>;
  /** Shop odds per player level (level 1 first): chance of a unit costing 1 to 5. Optional. */
  shopOdds?: { source: string; levels: number[][] };
  /** The site game facts the files lack (roles, ability numbers, attack damage per star) came from. Optional. */
  factSite?: { name: string; url: string };
  /** Each role's name and rule (how it gains mana, its extra effect), keyed by raw role value. Optional. */
  roles?: Record<string, RoleRule>;
  /** The set's augments (scripts/lib/augments.mjs): name, icon path, tier (1 silver, 2 gold, 3 prismatic) and text. Optional. */
  augments?: Record<string, { name: string; icon: string | null; tier?: 1 | 2 | 3; text?: string }>;
};

/** An augment: name, Data Dragon picture, tier when known, and what it does. */
export type SetAugment = {
  id: string;
  name: string;
  imageUrl: string | null;
  tier: "silver" | "gold" | "prismatic" | null;
  description: string | null;
};
const AUGMENT_TIERS = { 1: "silver", 2: "gold", 3: "prismatic" } as const;

export type SetRecipe = { item: SetItem; parts: [SetItem, SetItem] };

export type SetLookup = {
  setNumber: number;
  unit(id: string): SetUnit | undefined;
  item(id: string): SetItem | undefined;
  trait(id: string): SetTrait | undefined;
  /** Whether an item ID is a component (an unbuilt part). Works for IDs missing from the files too. */
  isComponent(id: string): boolean;
  /** Every component in the item file. */
  componentIds(): string[];
  /** Every unit in the champion file (all sets the file covers). */
  allUnits(): SetUnit[];
  /** This set's own units (those with traits in the set details), cheapest first. */
  setUnits(): SetUnit[];
  /** This set's traits that have breakpoints, by name. */
  setTraits(): SetTrait[];
  /** Every recipe whose two parts are components of this set. */
  recipes(): SetRecipe[];
  /** Shop odds per level from the game files (level 1 first, costs 1 to 5), or null. */
  shopOdds(): number[][] | null;
  /** Saved role names and rules keyed by raw role value ("ADTank"); empty when not downloaded. */
  roleRules(): Record<string, RoleRule>;
  /** Name of the site that supplied facts the game files lack, or null. */
  factSite(): string | null;
  /** An augment saved in the set details, or undefined (an id that does not resolve). */
  augment(id: string): SetAugment | undefined;
};

export type SetFiles = {
  setNumber: number;
  dataDragonVersion: string;
  champions: DataDragonFile<{ cost?: number }>;
  items: DataDragonFile;
  traits: DataDragonFile;
  /** Optional: sets downloaded before set-details.json existed work without it. */
  details?: SetDetails;
  /** tft-augments.json (pictures and resolved descriptions). Optional. */
  augments?: DataDragonFile<{ description?: string }>;
};

/** Short words English titles keep in lower case unless they start the name (or follow a colon). */
const MINOR_WORDS = new Set(["a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);

/**
 * A name as titles are written: Riot's files sometimes capitalise every word
 * ("Tear Of The Goddess", "Hand Of Justice") where the game's own standard
 * items read "Tear of the Goddess". Short joining words go to lower case
 * except at the start, after a colon or at the end ("Unit A"); every other
 * letter is left as is.
 */
export function tidyName(name: string): string {
  return name.replace(/(^|:\s*|\s)([A-Z][a-z]*)(?=\s+\S)/g, (whole, lead: string, word: string) => {
    const starts = lead === "" || lead.startsWith(":");
    return !starts && MINOR_WORDS.has(word.toLowerCase()) ? lead + word.toLowerCase() : whole;
  });
}

/** Address of a Data Dragon picture, like …/cdn/16.22.1/img/tft-item/X.png. */
export function dataDragonImageUrl(version: string, image: DataDragonImage | undefined): string | null {
  if (!image?.full || !image.group) return null;
  return `${DATA_DRAGON_BASE_URL}/cdn/${version}/img/${image.group}/${image.full}`;
}

export function isComponentId(id: string): boolean {
  return ITEM_COMPONENT_ID_PATTERN.test(id);
}

/** Data Dragon files are keyed by a path, not the ID used in matches, so index by `id`. */
function byId<Extra, R>(file: DataDragonFile<Extra>, map: (entry: DataDragonEntry & Extra) => R) {
  const index = new Map<string, R>();
  for (const entry of Object.values(file.data)) {
    if (!index.has(entry.id)) index.set(entry.id, map(entry));
  }
  return index;
}

export function createSetLookup(files: SetFiles): SetLookup {
  const version = files.dataDragonVersion;
  const details = files.details;
  /** A recipe counts only when both parts are this set's components. */
  const recipeFor = (id: string): [string, string] | null => {
    const parts = details?.recipes[id];
    if (!parts || parts.length !== 2 || !parts.every(isComponentId)) return null;
    return [parts[0], parts[1]];
  };
  const units = byId(files.champions, (entry): SetUnit => {
    const saved = details?.units[entry.id];
    return {
      id: entry.id,
      name: tidyName(entry.name),
      cost: typeof entry.cost === "number" ? entry.cost : 0,
      imageUrl: dataDragonImageUrl(version, entry.image),
      traits: saved?.traits ?? [],
      range: saved?.range ?? null,
      mana: saved?.mana ?? null,
      ability: saved?.ability ?? null,
      ...(saved?.stats ? { stats: saved.stats } : {}),
      ...(saved?.abilitySource ? { abilitySource: saved.abilitySource } : {}),
      ...(saved?.statsSource ? { statsSource: saved.statsSource } : {}),
      iconUrl: saved?.icon ? `/sets/${files.setNumber}/units/${entry.id}.png` : null,
      role: saved?.role ?? null,
      ...(saved?.roleSource ? { roleSource: saved.roleSource } : {}),
      ...(saved?.roleSite ? { roleSite: saved.roleSite } : {}),
    };
  });
  const items = byId(files.items, (entry) => ({
    id: entry.id,
    name: tidyName(entry.name),
    isComponent: isComponentId(entry.id),
    imageUrl: dataDragonImageUrl(version, entry.image),
    recipe: recipeFor(entry.id),
    description: details?.items?.[entry.id]?.text || null,
    descriptionFrom: (details?.items?.[entry.id]?.text && details.items[entry.id].textFrom) || null,
    stats: details?.items?.[entry.id]?.stats ?? [],
  }));
  const traits = byId(files.traits, (entry) => ({
    id: entry.id,
    name: tidyName(entry.name),
    imageUrl: dataDragonImageUrl(version, entry.image),
    breakpoints: details?.traits[entry.id]?.breakpoints ?? [],
    ...(details?.traits[entry.id]?.tiers ? { tiers: details.traits[entry.id].tiers } : {}),
    summary: details?.traits[entry.id]?.summary ?? "",
    steps: details?.traits[entry.id]?.steps ?? [],
  }));

  const augmentFiles = files.augments ? byId(files.augments, (entry) => entry) : new Map<string, DataDragonEntry & { description?: string }>();
  const augments = new Map<string, SetAugment>();
  for (const [id, saved] of Object.entries(details?.augments ?? {})) {
    const entry = augmentFiles.get(id);
    augments.set(id, {
      id,
      name: tidyName(entry?.name ?? saved.name),
      imageUrl: dataDragonImageUrl(version, entry?.image),
      tier: saved.tier ? AUGMENT_TIERS[saved.tier] : null,
      // Data Dragon's text has its numbers filled in; the saved text is the fallback.
      description: entry?.description?.trim() || saved.text || null,
    });
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

  return {
    setNumber: files.setNumber,
    unit: (id) => units.get(id),
    item: (id) => items.get(id),
    trait: (id) => traits.get(id),
    isComponent: isComponentId,
    componentIds: () => [...items.values()].filter((item) => item.isComponent).map((item) => item.id),
    allUnits: () => [...units.values()],
    setUnits: () => [...units.values()].filter((u) => u.traits.length > 0).sort((a, b) => a.cost - b.cost || byName(a, b)),
    setTraits: () => [...traits.values()].filter((t) => t.breakpoints.length > 0).sort(byName),
    // Levels 1 to maxLevel only: the game files carry an unused 11th row.
    shopOdds: () => details?.shopOdds?.levels.slice(0, gameRules.maxLevel) ?? null,
    roleRules: () => details?.roles ?? {},
    factSite: () => details?.factSite?.name ?? null,
    augment: (id) => augments.get(id),
    recipes: () =>
      [...items.values()]
        .flatMap((item): SetRecipe[] => {
          if (!item.recipe) return [];
          const first = items.get(item.recipe[0]);
          const second = items.get(item.recipe[1]);
          return first && second ? [{ item, parts: [first, second] }] : [];
        })
        .sort((a, b) => byName(a.item, b.item)),
  };
}
