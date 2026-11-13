import type { Agreement, Difficulty, EmblemNeed, SiteRow } from "./consensus";
import type { Strength } from "./strength";
import type { StyleGroup } from "./styles";

/**
 * The meta database as the Boards page's browser reads it (plain data, safe
 * for client components; built on the server by ./database.ts), and the
 * page's search, filters and sort over it. Pure.
 */

export type UnitFace = { id: string; name: string; cost: number; portraitUrl: string | null; splashUrl: string | null };

/** One comp of the meta database: its consensus (./consensus.ts) plus what the page shows. */
export type MasterRecord = {
  id: string;
  /** Consensus rank, 1 first. */
  rank: number;
  score: number | null;
  /** Our name: its leading trait and its carry ("Elderwood with Draven"), never a site's name. */
  name: string;
  /** The saved board with a full card (meta-boards.json id; a variation opens on its main board), or null. */
  cardId: string | null;
  carry: UnitFace;
  /** Other carries most of its sources agree on (unit names). */
  carries: string[];
  core: UnitFace[];
  flex: UnitFace[];
  style: StyleGroup;
  difficulty: Difficulty | null;
  emblem: { need: EmblemNeed; items: string[] };
  itemsDependent: boolean | null;
  strength: Strength;
  numbers: { games: number; share: number | null; avgPlace: number | null; top4Rate: number | null; winRate: number | null };
  /** Per stats site, labelled for the page (`label`). */
  sites: (SiteRow & { label: string })[];
  agreement: Agreement;
  /** How many sites list it, of how many could, and their page labels. */
  coverage: { listed: number; of: number; labels: string[] };
  /** Switched-on traits, the leading one first. */
  traits: string[];
  /** One or two sentences in our own words, from the facts above. */
  assessment: string;
  /** Lower-case words the search box matches: name, units, traits, style. */
  search: string;
};

export const SORTS = ["rank", "avgPlace", "winRate", "games", "easiest"] as const;
export type Sort = (typeof SORTS)[number];
export const SORT_WORDS: Record<Sort, string> = {
  rank: "Consensus rank",
  avgPlace: "Best average place",
  winRate: "Most 1st places",
  games: "Most played",
  easiest: "Easiest first",
};

export type Filters = {
  q: string;
  style: string[];
  trait: string[];
  carry: string[];
  difficulty: Difficulty[];
  emblem: EmblemNeed[];
};
export type FilterKey = Exclude<keyof Filters, "q">;
export const FILTER_KEYS: readonly FilterKey[] = ["style", "trait", "carry", "difficulty", "emblem"];
export const FILTER_WORDS: Record<FilterKey, string> = { style: "Play style", trait: "Main trait", carry: "Carry", difficulty: "Difficulty", emblem: "Emblem" };
export const DIFFICULTY_WORD: Record<Difficulty, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
export const EMBLEM_WORD: Record<EmblemNeed, string> = { required: "Needs an emblem", optional: "Stronger with one", none: "No emblem needed" };
export const AGREEMENT_WORD: Record<Agreement, string> = {
  wide: "Sites agree",
  partial: "Two sites",
  limited: "Limited cross-source check",
  differ: "Sites differ",
};

export const NO_FILTERS: Filters = { q: "", style: [], trait: [], carry: [], difficulty: [], emblem: [] };

/** A record's value for one filter (several for traits: only the leading one counts). */
export function facetValue(r: MasterRecord, key: FilterKey): string | null {
  if (key === "style") return r.style.id;
  if (key === "trait") return r.traits[0] ?? null;
  if (key === "carry") return r.carry.name;
  if (key === "difficulty") return r.difficulty;
  return r.emblem.need;
}

/** Words for a facet value as the chips and the Filters panel show it. */
export function facetWord(records: readonly MasterRecord[], key: FilterKey, value: string): string {
  if (key === "style") return records.find((r) => r.style.id === value)?.style.label ?? value;
  if (key === "difficulty") return DIFFICULTY_WORD[value as Difficulty] ?? value;
  if (key === "emblem") return EMBLEM_WORD[value as EmblemNeed] ?? value;
  return value;
}

/** Whether a record passes the search and every filter (values within one filter: any of them; across filters: all). */
export function matches(r: MasterRecord, f: Filters): boolean {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.some((w) => !r.search.includes(w))) return false;
  return FILTER_KEYS.every((key) => {
    const picked = f[key] as string[];
    if (picked.length === 0) return true;
    const value = facetValue(r, key);
    return value !== null && picked.includes(value);
  });
}

const DIFFICULTY_ORDER: Record<Difficulty, number> = { EASY: 0, MEDIUM: 1, HARD: 2 };

/** Records in the chosen order; anything missing (no numbers, no difficulty) last, then by rank. */
export function sortRecords<T extends MasterRecord>(records: readonly T[], sort: Sort): T[] {
  const key = (r: MasterRecord): number | null => {
    if (sort === "rank") return r.rank;
    if (sort === "avgPlace") return r.numbers.avgPlace;
    if (sort === "winRate") return r.numbers.winRate === null ? null : -r.numbers.winRate;
    if (sort === "games") return r.numbers.games > 0 ? -r.numbers.games : null;
    return r.difficulty ? DIFFICULTY_ORDER[r.difficulty] : null;
  };
  return records.slice().sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === null && kb === null) return a.rank - b.rank;
    if (ka === null) return 1;
    if (kb === null) return -1;
    return ka - kb || a.rank - b.rank;
  });
}

/** The values each filter can take over these records, with how many records have each, most first (styles and difficulty in their own order). */
export function facetOptions(records: readonly MasterRecord[]): Record<FilterKey, { value: string; count: number }[]> {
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
    trait: list("trait"),
    carry: list("carry"),
    difficulty: list("difficulty").filter((d): d is Difficulty => d === "EASY" || d === "MEDIUM" || d === "HARD"),
    emblem: list("emblem").filter((e): e is EmblemNeed => e === "required" || e === "optional" || e === "none"),
  };
}

/** The query for filters, a sort and a view (defaults left out, so a plain page has no query). */
export function queryOf(f: Filters, sort: Sort, view: "cards" | "compare"): string {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  for (const key of FILTER_KEYS) if ((f[key] as string[]).length) params.set(key, (f[key] as string[]).join(","));
  if (sort !== "rank") params.set("sort", sort);
  if (view === "compare") params.set("view", "compare");
  const s = params.toString().replace(/%2C/g, ",");
  return s ? `?${s}` : "";
}

/** How many filter values are picked (the Filters button's count). */
export const activeCount = (f: Filters) => FILTER_KEYS.reduce((n, key) => n + (f[key] as string[]).length, 0);
