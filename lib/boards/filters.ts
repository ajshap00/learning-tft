import { normalize } from "@/lib/search/match";
import type { Difficulty, EmblemNeed } from "./consensus";
import type { RatedStrength, Strength } from "./strength";
import { STRENGTH_ORDER } from "./tiers";
import type { StyleGroup } from "./styles";

/**
 * The Boards page's tiles as its browser reads them (plain data, safe for
 * client components; built on the server by ./database.ts), and the page's
 * search, filters and strength-tier sections over them. Pure.
 *
 * Board statistics are internal only (owner, 2026-11-15): a tile carries its
 * tier name (Strong, Playable, Niche) and nothing behind it: no placement,
 * rate, games count or rank. (The Meta row's order comes as a separate list
 * of ids, lib/boards/meta.ts; never on a tile.) The full record with those numbers
 * (`MasterRecord`) stays on the server.
 */

export type UnitFace = { id: string; name: string; cost: number; portraitUrl: string | null; splashUrl: string | null };

/** One board as the page's browser gets it: what it is, how it is played and its tier, never its numbers. */
export type BoardTile = {
  id: string;
  /** Its strength tier this patch (./strength): the name only. */
  tier: RatedStrength;
  /** Our name: the owner's nickname for its board ("Bounty Draven"), else its leading trait and its carry ("Fae Xayah"), never a site's name. */
  name: string;
  /** The saved board with a full card (meta-boards.json id; a variation opens on its main board). */
  cardId: string | null;
  carry: UnitFace;
  /** How the carry deals damage (its game role), for the tile's hover light; absent for hybrid or unknown. */
  carryDamage?: "attack" | "magic";
  core: UnitFace[];
  flex: UnitFace[];
  style: StyleGroup;
  difficulty: Difficulty | null;
  emblem: { need: EmblemNeed; items: string[] };
  /** What it cannot be played without (./requirements.ts), each with its item picture, for the tile's badges; absent or empty: nothing. */
  requires?: { name: string; icon: string | null }[];
  /** Switched-on traits, the leading one first. */
  traits: string[];
  /** Lower-case words the search box matches: name, units, traits, style. */
  search: string;
};

/** A board's facts without its tier: what the search and filters read (a tile and a server record both have them). */
export type BoardFacts = Omit<BoardTile, "tier">;

/**
 * One comp of the meta database with its consensus (./consensus.ts): server
 * side only. Its rank, strength label, numbers and assessment are internal
 * (owner, 2026-11-15): they choose which boards the page shows (rated only)
 * and keep the tips current, and are never sent to the browser
 * (./database.ts `toTile` keeps only the `BoardTile` fields; the tier is
 * its strength label).
 */
export type MasterRecord = BoardFacts & {
  /** Consensus rank, 1 first. */
  rank: number;
  /** Other carries most of its sources agree on (unit names). */
  carries: string[];
  itemsDependent: boolean | null;
  strength: Strength;
  /** Our consensus numbers (lib/boards/consensus.ts); which sites they come from stays in the data files. */
  numbers: { games: number; share: number | null; avgPlace: number | null; top4Rate: number | null; winRate: number | null };
  /** One or two sentences from the numbers above, in our own words. */
  assessment: string;
};

export type Filters = {
  q: string;
  style: string[];
  difficulty: Difficulty[];
  emblem: EmblemNeed[];
  /** Units picked from the search box's suggestions (names): each must be on the board. */
  unit: string[];
  /** Traits picked from the search box's suggestions (names): each must be switched on. */
  trait: string[];
};
/** The Filters dialog's facets: values within one, any of them; across them, all. */
export type FilterKey = "style" | "difficulty" | "emblem";
export const FILTER_KEYS: readonly FilterKey[] = ["style", "difficulty", "emblem"];
/** The search box's facets (picked from its suggestions, shown as chips, not in the dialog): every picked value must be in the board. */
export type PickKey = "unit" | "trait";
export const PICK_KEYS: readonly PickKey[] = ["unit", "trait"];
export const PICK_WORDS: Record<PickKey, string> = { unit: "Unit", trait: "Trait" };
export const FILTER_WORDS: Record<FilterKey, string> = { style: "Play style", difficulty: "Difficulty", emblem: "Emblem" };
export const DIFFICULTY_WORD: Record<Difficulty, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
export const EMBLEM_WORD: Record<EmblemNeed, string> = { required: "Needs an emblem", optional: "Stronger with one", none: "No emblem needed" };

export const NO_FILTERS: Filters = { q: "", style: [], difficulty: [], emblem: [], unit: [], trait: [] };

/** Every unit on a record's board (carry, core and flex), one per name, the carry first. */
export function boardUnits(r: BoardFacts): UnitFace[] {
  const seen = new Set<string>();
  return [r.carry, ...r.core, ...r.flex].filter((u) => !seen.has(u.name) && Boolean(seen.add(u.name)));
}

/** The names a record offers for one search facet: its board's units, or its switched-on traits. */
const pickNames = (r: BoardFacts, key: PickKey): string[] => (key === "unit" ? boardUnits(r).map((u) => u.name) : r.traits);

/** A record's value for one filter. */
export function facetValue(r: BoardFacts, key: FilterKey): string | null {
  if (key === "style") return r.style.id;
  if (key === "difficulty") return r.difficulty;
  return r.emblem.need;
}

/** Words for a facet value as the chips and the Filters panel show it. */
export function facetWord(records: readonly BoardFacts[], key: FilterKey, value: string): string {
  if (key === "style") return records.find((r) => r.style.id === value)?.style.label ?? value;
  if (key === "difficulty") return DIFFICULTY_WORD[value as Difficulty] ?? value;
  if (key === "emblem") return EMBLEM_WORD[value as EmblemNeed] ?? value;
  return value;
}

/**
 * Whether a record passes the search and every filter: each picked unit and
 * trait must be in the board (all of them, compared case- and
 * accent-insensitively); values within one dialog filter, any of them;
 * across filters, all.
 */
export function matches(r: BoardFacts, f: Filters): boolean {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.some((w) => !r.search.includes(w))) return false;
  for (const key of PICK_KEYS) {
    if (f[key].length === 0) continue;
    const has = new Set(pickNames(r, key).map(normalize));
    if (!f[key].every((name) => has.has(normalize(name)))) return false;
  }
  return FILTER_KEYS.every((key) => {
    const picked = f[key] as string[];
    if (picked.length === 0) return true;
    const value = facetValue(r, key);
    return value !== null && picked.includes(value);
  });
}

/**
 * Boards in strength-tier sections (owner, 2026-11-15): Strong, Playable,
 * Niche, each keeping the order it is given (the server sends tiles in
 * best average place first within each tier, lib/boards/database `boardsPage`).
 * Empty tiers are left out.
 */
export function tierSections<T extends { tier: RatedStrength }>(boards: readonly T[]): { tier: RatedStrength; boards: T[] }[] {
  return STRENGTH_ORDER.map((tier) => ({ tier, boards: boards.filter((b) => b.tier === tier) })).filter((s) => s.boards.length > 0);
}

/** The values each filter can take over these records, with how many records have each, most first (styles and difficulty in their own order). */
export function facetOptions(records: readonly BoardFacts[]): Record<FilterKey, { value: string; count: number }[]> {
  const out = {} as Record<FilterKey, { value: string; count: number }[]>;
  for (const key of FILTER_KEYS) {
    const counts = new Map<string, number>();
    for (const r of records) {
      const v = facetValue(r, key);
      if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const list = [...counts].map(([value, count]) => ({ value, count }));
    const fixed = key === "difficulty" ? ["EASY", "MEDIUM", "HARD"] : key === "emblem" ? ["none", "optional", "required"] : null;
    out[key] = fixed
      ? fixed.flatMap((v) => list.filter((o) => o.value === v))
      : key === "style"
        ? list.sort((a, b) => a.value.localeCompare(b.value, "en", { numeric: true }))
        : list.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  }
  return out;
}

/** Filters from the address's query (`?style=fast-8,fast-9&q=draven`); unknown keys ignored. */
export function filtersFromQuery(params: URLSearchParams): Filters {
  const list = (key: string) => (params.get(key) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    q: params.get("q") ?? "",
    style: list("style"),
    difficulty: list("difficulty").filter((d): d is Difficulty => d === "EASY" || d === "MEDIUM" || d === "HARD"),
    emblem: list("emblem").filter((e): e is EmblemNeed => e === "required" || e === "optional" || e === "none"),
    unit: list("unit"),
    trait: list("trait"),
  };
}

/** The query for filters (empty ones left out, so a plain page has no query). Old `sort=` and `view=` links are simply ignored. */
export function queryOf(f: Filters): string {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  for (const key of [...FILTER_KEYS, ...PICK_KEYS]) if ((f[key] as string[]).length) params.set(key, (f[key] as string[]).join(","));
  const s = params.toString().replace(/%2C/g, ",");
  return s ? `?${s}` : "";
}

/** How many Filters-dialog values are picked (the Filters button's count; picked units and traits are not counted there). */
export const activeCount = (f: Filters) => FILTER_KEYS.reduce((n, key) => n + (f[key] as string[]).length, 0);

/** The filters with every dialog value and every picked unit and trait cleared (the search text kept). */
export const clearPicks = (f: Filters): Filters => ({ ...NO_FILTERS, q: f.q });

/* ---------- the search box's suggestions ---------- */

/** One unit or trait the search box can offer: its name, how many of the records have it, and (a unit) its face. */
export type Suggestion = { kind: PickKey; name: string; count: number; face?: UnitFace };

/** Every unit and trait in these records' boards, each with how many records have it (most first, then by name). */
export function suggestionPool(records: readonly BoardFacts[]): Suggestion[] {
  const out: Suggestion[] = [];
  for (const kind of PICK_KEYS) {
    const found = new Map<string, Suggestion>();
    for (const r of records) {
      const faces = kind === "unit" ? new Map(boardUnits(r).map((u) => [u.name, u])) : null;
      for (const name of new Set(pickNames(r, kind))) {
        const s = found.get(name) ?? { kind, name, count: 0, ...(faces ? { face: faces.get(name) } : {}) };
        s.count++;
        found.set(name, s);
      }
    }
    out.push(...[...found.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)));
  }
  return out;
}

/**
 * How well a name matches typed text (both normalized: case, accents and
 * punctuation ignored): 0 the name starts with it, 1 a later word does, 2 it
 * is inside a word, null no match.
 */
export function suggestionRank(name: string, query: string): 0 | 1 | 2 | null {
  const n = normalize(name);
  const q = normalize(query);
  if (!q) return null;
  // Spaces count for nothing at the start, so "dark star" and "darkstar" both start a name written either way.
  const [n0, q0] = [n.replace(/ /g, ""), q.replace(/ /g, "")];
  if (n0.startsWith(q0)) return 0;
  if (n.includes(` ${q}`)) return 1;
  return n0.includes(q0) ? 2 : null;
}

/**
 * The suggestions for typed text: units and traits whose names match, not
 * already picked, best match first, then the most boards, then by name; at
 * most `limit` of each kind.
 */
export function suggest(pool: readonly Suggestion[], query: string, picked: Pick<Filters, PickKey>, limit = 6): Record<PickKey, Suggestion[]> {
  const out = { unit: [], trait: [] } as Record<PickKey, Suggestion[]>;
  for (const kind of PICK_KEYS) {
    const taken = new Set(picked[kind].map(normalize));
    out[kind] = pool
      .filter((s) => s.kind === kind && !taken.has(normalize(s.name)))
      .flatMap((s) => {
        const rank = suggestionRank(s.name, query);
        return rank === null ? [] : [{ s, rank }];
      })
      .sort((a, b) => a.rank - b.rank || b.s.count - a.s.count || a.s.name.localeCompare(b.s.name))
      .slice(0, limit)
      .map(({ s }) => s);
  }
  return out;
}
