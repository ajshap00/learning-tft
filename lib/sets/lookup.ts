import { buildFromItems, itemSuitsBuild, type BuildKind, type UnitBuilds } from "./builds";
import { ITEM_COMPONENT_ID_PATTERN } from "@/config/rating";
import gameRules from "@/data/rules.json";
import { DATA_DRAGON_BASE_URL } from "@/config/riot";
import type { RoleRule } from "./roles";
import type { ActiveTier } from "./tiers";
import { tidyTraitSteps, tidyTraitSummary } from "./trait-steps";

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
  /** Build profiles (lib/sets/builds): an ability that works differently with attack damage or ability power items. */
  builds?: UnitBuilds;
};
/**
 * An item's kind, saved by the fetch script (scripts/lib/item-facts.mjs):
 * a plain part, a special part (makes emblems and tactician's items), a
 * finished item, an emblem, a tactician's item (adds team size), a radiant
 * item, an artifact, a support item, or other.
 */
export type ItemCategory =
  | "part"
  | "special-part"
  | "finished"
  | "emblem"
  | "tactician"
  | "radiant"
  | "artifact"
  | "support"
  | "other";

/** A stat an item gives: key ("AD", "Armor"... see STAT_LABELS in lib/sets/catalog) and value in shown units. */
export type ItemStat = { key: string; value: number };

/** A number in an item's text with the game-file row it comes from ("MaxHealthMultiplier", raw 1.06, shown "6"). */
export type ItemTextNumber = { name: string; row: string; raw: number; shown?: string };

export type SetItem = {
  id: string;
  name: string;
  isComponent: boolean;
  /** Its kind, when downloaded. */
  category?: ItemCategory;
  /** The stats it gives with their values, when known. */
  statValues?: ItemStat[];
  /** The numbers in its text with their game-file rows, when saved. */
  textNumbers?: ItemTextNumber[];
  /** For an emblem: the trait the holder also counts as. */
  trait?: string;
  /** For a radiant item: the ordinary item it is the upgraded form of. */
  radiantOf?: string;
  /** Only one per unit. */
  unique?: boolean;
  /** How many numbers in its text no source gives (written around). */
  gaps?: number;
  /** One of the set's own items (radiant items, artifacts...), as listed for the set. */
  inSet?: boolean;
  /** Its picture is the plain item's, without the frame its kind wears in the game (drawn on instead). */
  unframedIcon?: boolean;
  /** What it does beyond the trait it adds (an emblem), from item-effects.json, as a sentence. */
  effect?: string;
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
      /** Build profiles (scripts/lib/unit-builds.mjs), with where they came from. */
      builds?: UnitBuilds & { source?: FactSource; site?: string };
      /** The unit's Team Planner code (CommunityDragon tftchampions-teamplanner.json); a team code is built from these. Optional. */
      teamPlannerCode?: number;
    }
  >;
  /** The set's key in the Team Planner ("TFTSet18"), the end of every team code. Optional. */
  teamPlannerSet?: string;
  /** Where the Team Planner codes came from. Optional. */
  teamPlannerSource?: string;
  traits: Record<string, { breakpoints: number[]; tiers?: ActiveTier[]; summary?: string; steps?: { units: number; text: string }[] }>;
  recipes: Record<string, string[]>;
  /** Item facts by item ID (scripts/lib/item-facts.mjs). Optional: older downloads lack it. */
  items?: Record<
    string,
    {
      /** The standard item's spelling of the name, when Data Dragon's differs ("Tacticians" for "Tactician's"). */
      name?: string;
      text?: string;
      textFrom?: string;
      stats?: string[];
      category?: ItemCategory;
      statValues?: ItemStat[];
      textNumbers?: ItemTextNumber[];
      statsSource?: "game" | "site" | "standard";
      numbersFrom?: Partial<Record<"game" | "site" | "standard", number>>;
      gaps?: number;
      trait?: string;
      radiantOf?: string;
      unique?: boolean;
      inSet?: boolean;
      unframedIcon?: boolean;
    }
  >;
  /** Shop odds per player level (level 1 first): chance of a unit costing 1 to 5. Optional. */
  shopOdds?: { source: string; levels: number[][] };
  /** The site game facts the files lack (roles, ability numbers, attack damage per star) came from. Optional. */
  factSite?: { name: string; url: string };
  /** The set's special parts by job (item ids): the frying pan and the spatula. Optional. */
  specialParts?: { pan?: string; spatula?: string };
  /** Each role's name and rule (how it gains mana, its extra effect), keyed by raw role value. Optional. */
  roles?: Record<string, RoleRule>;
  /** The set's augments (scripts/lib/augments.mjs): name, icon path, tier (1 silver, 2 gold, 3 prismatic) and text. Optional. */
  augments?: Record<string, { name: string; icon: string | null; tier?: 1 | 2 | 3; text?: string }>;
  /**
   * Ids of the saved augments in the set's pool (scripts/lib/augments.mjs augmentPool), the site that listed them, and the
   * augment rounds ("2-1", "3-2", "4-2") each can be offered at, from that site's lookup (the game files carry no round): an
   * empty list is offered at no augment round, a missing one is unknown. Optional.
   */
  augmentPool?: { from: string; ids: string[]; rounds?: Record<string, string[]> };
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

/** The game's stand-in picture for an augment with no icon of its own ("Missing-T2.png"): treated as no picture. */
export const PLACEHOLDER_AUGMENT_ICON = /missing-t\d/i;

/** A tournament credit line ("Fates Championship, 2021"): not what the augment does. */
const EVENT_LINE = /(Championship|Open|Crown),? \d{4}\.?$/;
/** A counter left with no live number ("Champion: 0", "Fame: /"). */
const COUNTER_LINE = /^[^.!?]*:[\d\s/%]*$/;

/**
 * Data Dragon's augment text as plain lines for the cards: <br> becomes a line
 * break; live counters ("(Velocity: <placeholder>)", "Reward: <placeholder>"),
 * tournament credits and empty counters go, since they mean nothing outside a
 * game; other tags and icon codes go with their words kept, and spaces are tidied.
 */
export function augmentText(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .split("\n")
    .map((line) => line.replace(/\s*\([^()]*<placeholder>[^()]*\)/gi, ""))
    // A line still holding a live number is a counter ("Reward: …") unless it also holds a sentence.
    .filter((line) => !/<placeholder>/i.test(line) || /[.!?]/.test(line.replace(/<[^>]+>/g, "")))
    .map((line) =>
      line
        .replace(/<[^>]+>/g, "")
        .replace(/%i:\w+%/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .replace(/\s+([,.;])/g, "$1")
        .trim(),
    )
    .filter((line) => line && !EVENT_LINE.test(line) && !COUNTER_LINE.test(line))
    .join("\n");
}

export type SetRecipe = { item: SetItem; parts: [SetItem, SetItem] };

/**
 * data/sets/<set>/unit-items.json, saved by `npm run fetch-meta-boards`
 * (scripts/lib/unit-items.mjs): each unit's recommended items and each item's
 * best holders, ids in order. The source and date stay in the file.
 */
export type UnitItemsFile = {
  checkedOn?: string;
  source?: unknown;
  units?: Record<string, string[]>;
  itemUsers?: Record<string, { units: string[]; fromBase?: string }>;
};

/**
 * data/sets/<set>/item-effects.json, entered by hand: what an item does that
 * the game files do not say (an emblem's effect beyond its trait, a team size
 * item's whole text), with each number and the row that confirms it. Source
 * and date stay in the file.
 */
export type ItemEffectsFile = {
  source?: string;
  checkedOn?: string;
  items?: Record<
    string,
    {
      recipe?: string[];
      numbers?: Record<string, { value: number; row: string | null; raw: number | null }>;
      /** An extra sentence after what the item already says (for an emblem, after the trait it adds). */
      effect?: string;
      /** The item's whole text, in place of what the fetch saved. */
      text?: string;
    }
  >;
};

/** Units shown in "Best on" before the item's own holder list tops it up. */
export const MIN_BEST_ON = 3;

/** Longest recommended-items or best-holders list kept. */
export const MAX_UNIT_ITEMS = 5;

/** Ids that pass `keep`, in order, without repeats, at most MAX_UNIT_ITEMS. */
function cleanIds(ids: unknown, keep: (id: string) => boolean): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const id of ids) {
    if (typeof id === "string" && keep(id) && !out.includes(id)) out.push(id);
    if (out.length === MAX_UNIT_ITEMS) break;
  }
  return out;
}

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
  /** The set's own items of one kind (radiant items, artifacts...), by name. */
  setItems(category: ItemCategory): SetItem[];
  /** A unit's recommended items (item ids that resolve, in order, at most five), or empty. */
  recommendedItems(unitId: string): string[];
  /**
   * For a unit with build profiles: the items for one build (at most five), the items it holds in that build on the
   * saved boards (most held first), then its recommended items that suit the build. Empty for other units.
   */
  buildItems(unitId: string, kind: BuildKind): string[];
  /** For a unit with build profiles: the one build an item belongs to (its items list for one build only), or null. */
  itemBuild(unitId: string, itemId: string): BuildKind | null;
  /** The units an item is best on (this set's unit ids, in order, at most five), or empty. Parts have none. */
  itemUsers(itemId: string): string[];
  /** The set's special parts by job (the frying pan and the spatula), for item list order. */
  specialParts(): { pan?: string; spatula?: string };
  /** Shop odds per level from the game files (level 1 first, costs 1 to 5), or null. */
  shopOdds(): number[][] | null;
  /** Saved role names and rules keyed by raw role value ("ADTank"); empty when not downloaded. */
  roleRules(): Record<string, RoleRule>;
  /** An augment saved in the set details, or undefined (an id that does not resolve). */
  augment(id: string): SetAugment | undefined;
  /** The set's Team Planner key and each unit's planner code (lib/boards/team-code), or null when not downloaded. Server only: kept off SetUnit so it never reaches the browser. */
  teamPlanner(): TeamPlanner | null;
};

/** The set's Team Planner key ("TFTSet18") and each unit's planner code by unit id. */
export type TeamPlanner = { setKey: string; codes: Record<string, number> };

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
  /** unit-items.json (recommended items, best holders). Optional. */
  unitItems?: UnitItemsFile;
  /** item-effects.json (hand-entered effects the game files lack). Optional. */
  itemEffects?: ItemEffectsFile;
  /** Each unit's held items on the saved boards (meta-boards.json), for build items. Optional. */
  heldItems?: { unit: string; items: string[] }[];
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
      ...(saved?.builds ? { builds: { default: saved.builds.default, AD: saved.builds.AD, AP: saved.builds.AP } } : {}),
    };
  });
  const items = byId(files.items, (entry): SetItem => {
    const saved = details?.items?.[entry.id];
    const extra = files.itemEffects?.items?.[entry.id];
    const text = extra?.text ?? saved?.text;
    return {
      id: entry.id,
      name: tidyName(saved?.name ?? entry.name),
      isComponent: isComponentId(entry.id),
      imageUrl: dataDragonImageUrl(version, entry.image),
      recipe: recipeFor(entry.id),
      description: text || null,
      descriptionFrom: (!extra?.text && saved?.text && saved.textFrom) || null,
      ...(extra?.effect ? { effect: extra.effect } : {}),
      stats: saved?.stats ?? [],
      ...(saved?.category ? { category: saved.category } : {}),
      ...(saved?.statValues?.length ? { statValues: saved.statValues } : {}),
      ...(saved?.textNumbers?.length ? { textNumbers: saved.textNumbers } : {}),
      ...(saved?.trait ? { trait: saved.trait } : {}),
      ...(saved?.radiantOf ? { radiantOf: saved.radiantOf } : {}),
      ...(saved?.unique ? { unique: true } : {}),
      ...(saved?.gaps && !extra?.text ? { gaps: saved.gaps } : {}),
      ...(saved?.inSet ? { inSet: true } : {}),
      ...(saved?.unframedIcon ? { unframedIcon: true } : {}),
    };
  });
  const unitNames = [...units.values()].map((u) => u.name);
  const traits = byId(files.traits, (entry) => ({
    id: entry.id,
    name: tidyName(entry.name),
    imageUrl: dataDragonImageUrl(version, entry.image),
    breakpoints: details?.traits[entry.id]?.breakpoints ?? [],
    ...(details?.traits[entry.id]?.tiers ? { tiers: details.traits[entry.id].tiers } : {}),
    // Labelled parts that run together once flattened ("... Health Azir: ...") are set apart (lib/sets/trait-steps.ts).
    summary: tidyTraitSummary(details?.traits[entry.id]?.summary ?? "", unitNames),
    // The fetched step text, tidied for reading (lib/sets/trait-steps.ts).
    steps: tidyTraitSteps(details?.traits[entry.id]?.summary ?? "", details?.traits[entry.id]?.steps ?? []),
  }));

  const augmentFiles = files.augments ? byId(files.augments, (entry) => entry) : new Map<string, DataDragonEntry & { description?: string }>();
  const augments = new Map<string, SetAugment>();
  for (const [id, saved] of Object.entries(details?.augments ?? {})) {
    const entry = augmentFiles.get(id);
    augments.set(id, {
      id,
      name: tidyName(entry?.name ?? saved.name),
      imageUrl: PLACEHOLDER_AUGMENT_ICON.test(entry?.image?.full ?? "") ? null : dataDragonImageUrl(version, entry?.image),
      tier: saved.tier ? AUGMENT_TIERS[saved.tier] : null,
      // Data Dragon's text has its numbers filled in; the saved text is the fallback.
      description: augmentText(entry?.description ?? "") || saved.text || null,
    });
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

  /**
   * The units an item is best on, agreeing with each unit's recommended items:
   * the units whose list holds the item, by its rank there (first first), then
   * cost (dearest first), then name; topped up to MIN_BEST_ON from the item's
   * own holder list in the file; five at most. A radiant item with no units of
   * its own takes its base item's.
   */
  const setUnit = (id: string) => Boolean(units.get(id)?.traits.length);
  /** An item's rank in a unit's list; for a unit with build profiles, its best rank over the build lists (-1 when in none). */
  const rankFor = (unitId: string, ids: readonly string[], itemId: string): number => {
    if (!units.get(unitId)?.builds) return cleanIds(ids, (id) => items.has(id)).indexOf(itemId);
    const ranks = (["AD", "AP"] as const).map((k) => buildItems(unitId, k).indexOf(itemId)).filter((r) => r >= 0);
    return ranks.length > 0 ? Math.min(...ranks) : -1;
  };
  /** For a unit with build profiles: the one build whose items list holds this item, or null (in both, in neither, or no builds). */
  const itemBuild = (unitId: string, itemId: string): BuildKind | null => {
    if (!units.get(unitId)?.builds) return null;
    const kinds = (["AD", "AP"] as const).filter((k) => buildItems(unitId, k).includes(itemId));
    return kinds.length === 1 ? kinds[0] : null;
  };
  const bestOn = (itemId: string, depth = 0): string[] => {
    const item = items.get(itemId);
    if (!item || item.isComponent) return [];
    const ranked = Object.entries(files.unitItems?.units ?? {})
      .filter(([unitId]) => setUnit(unitId))
      .map(([unitId, ids]) => ({ unitId, rank: rankFor(unitId, ids, itemId) }))
      .filter((u) => u.rank >= 0)
      .sort((a, b) => {
        const ua = units.get(a.unitId)!;
        const ub = units.get(b.unitId)!;
        return a.rank - b.rank || ub.cost - ua.cost || byName(ua, ub);
      })
      .map((u) => u.unitId);
    const own = cleanIds(files.unitItems?.itemUsers?.[itemId]?.units, setUnit);
    const list = ranked.length >= MIN_BEST_ON ? ranked : [...ranked, ...own.filter((u) => !ranked.includes(u))];
    const kept = list.slice(0, MAX_UNIT_ITEMS);
    if (kept.length === 0 && item.radiantOf && depth === 0) return bestOn(item.radiantOf, 1);
    return kept;
  };

  /** A build unit's items for one build: held in that build on saved boards (most often first, then first seen), then recommended items that suit it. */
  const buildItems = (unitId: string, kind: BuildKind): string[] => {
    const builds = units.get(unitId)?.builds;
    if (!builds) return [];
    const statsOf = (id: string) => (items.get(id)?.statValues ?? []).map((st) => st.key);
    const whole = (id: string) => items.has(id) && !items.get(id)?.isComponent;
    const counts = new Map<string, number>();
    for (const board of files.heldItems ?? []) {
      if (board.unit !== unitId) continue;
      const ids = board.items.filter(whole);
      if (ids.length === 0 || buildFromItems(builds, ids.map(statsOf)) !== kind) continue;
      for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const seen = [...counts.keys()];
    const held = seen.sort((a, b) => counts.get(b)! - counts.get(a)! || seen.indexOf(a) - seen.indexOf(b));
    const recommended = cleanIds(files.unitItems?.units?.[unitId], whole).filter((id) => itemSuitsBuild(statsOf(id), kind));
    return [...new Set([...held, ...recommended])].slice(0, MAX_UNIT_ITEMS);
  };

  const plannerCodes = Object.fromEntries(
    Object.entries(details?.units ?? {}).flatMap(([id, u]) => (typeof u.teamPlannerCode === "number" ? [[id, u.teamPlannerCode]] : [])),
  );
  const teamPlanner: TeamPlanner | null = details?.teamPlannerSet ? { setKey: details.teamPlannerSet, codes: plannerCodes } : null;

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
    augment: (id) => augments.get(id),
    teamPlanner: () => teamPlanner,
    recommendedItems: (unitId) => cleanIds(files.unitItems?.units?.[unitId], (id) => items.has(id) && !items.get(id)?.isComponent),
    buildItems: (unitId, kind) => buildItems(unitId, kind),
    itemBuild: (unitId, itemId) => itemBuild(unitId, itemId),
    itemUsers: (itemId) => bestOn(itemId),
    specialParts: () => details?.specialParts ?? {},
    setItems: (category) => [...items.values()].filter((item) => item.inSet && item.category === category).sort(byName),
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
