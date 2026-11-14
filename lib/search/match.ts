// Cheat sheet search: the shape of one entry and the matching rules. Pure, with
// type-only imports, so the browser bundle gets this file and nothing else from
// the server side. The entries are built on the server (lib/search/build.ts).

export type SearchCategory = "unit" | "item" | "trait" | "augment" | "term";

/** The filter chips, in order, with their labels. "all" shows every category. */
export const SEARCH_FILTERS = [
  { id: "all", label: "All" },
  { id: "unit", label: "Units" },
  { id: "item", label: "Items" },
  { id: "trait", label: "Traits" },
  { id: "augment", label: "Augments" },
  { id: "term", label: "Game terms" },
] as const;

export type SearchFilter = (typeof SEARCH_FILTERS)[number]["id"];

/** The picture shown beside a result, as the page's own game-picture components take it. */
export type SearchIcon =
  | { kind: "unit"; url: string | null; cost: number }
  | { kind: "item"; url: string | null; category?: string; unframed?: boolean }
  | { kind: "trait"; url: string | null }
  | { kind: "augment"; url: string | null; tier: "silver" | "gold" | "prismatic" | null };

export type SearchEntry = {
  c: SearchCategory;
  /** Unique within its category. */
  id: string;
  /** The official name, as the game data or the glossary writes it. */
  name: string;
  /** Other names that find it (a glossary word's other names). */
  also?: string[];
  /** Words that find it at a lower weight (a unit's traits, an item's parts). */
  tags?: string[];
  /** The identifier under the name: "3-cost", "Finished item", "2 · 4 · 6". */
  meta: string;
  /**
   * Its identifying text, from existing text: an item's recipe or stats, a
   * trait's summary, a word's meaning. For an augment, its whole game text
   * (the result shows the first sentence until it is opened; augments have no
   * section). A unit has none: its traits (`tags`) are its line.
   */
  text?: string;
  /** Its picture. A url starting with "~" is relative to the payload's `imageBase`. */
  icon?: SearchIcon;
  /** The lesson that teaches it, when one clearly does. */
  lesson?: { title: string; href: string };
};

/**
 * Lower case, accents and apostrophes gone, every other run of punctuation a
 * single space: "Guinsoo's Rageblade" and "guinsoos rage-blade" compare alike.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();
}

/**
 * The first sentence of the first line of a text, cut at a word near `max`
 * characters with "…" when longer. Undefined for empty text.
 */
export function shortLine(text: string | null | undefined, max = 140): string | undefined {
  if (!text) return undefined;
  const line = text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  const sentence = (line.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? line).trim();
  if (sentence.length <= max) return sentence || undefined;
  return `${sentence.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** One entry's text, normalized once (see `prepare`). */
export type PreparedEntry = {
  entry: SearchEntry;
  name: string;
  nameWords: string[];
  also: string[];
  tags: string[];
  text: string;
};

export function prepare(entries: SearchEntry[]): PreparedEntry[] {
  return entries.map((entry) => {
    const name = normalize(entry.name);
    return {
      entry,
      name,
      nameWords: name.split(" "),
      also: (entry.also ?? []).map(normalize),
      tags: (entry.tags ?? []).map(normalize),
      text: normalize(entry.text ?? ""),
    };
  });
}

/** How well `q` (normalized) matches one name: exact, prefix, word prefix, inside, or 0. */
function nameScore(name: string, q: string): number {
  if (name === q) return 100;
  if (name.startsWith(q)) return 90;
  if (name.includes(` ${q}`)) return 80;
  if (name.includes(q)) return 60;
  return 0;
}

/** Levenshtein distance, stopping early once it is past `max`. */
export function editDistance(a: string, b: string, max = 1): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/**
 * A direct match score for one entry (0 = no match). The name counts most,
 * then other names, then tags (a unit's traits), then the short line. A query
 * of several words matches when every word is found somewhere in the entry.
 */
export function scoreEntry(p: PreparedEntry, q: string): number {
  if (q === "") return 0;
  const name = nameScore(p.name, q);
  if (name > 0) return name * 10;
  const also = Math.max(0, ...p.also.map((a) => nameScore(a, q)));
  if (also > 0) return also * 8;
  const tag = Math.max(0, ...p.tags.map((t) => nameScore(t, q)));
  if (tag >= 80) return tag * 4;
  if (q.length >= 3 && p.text.includes(q)) return 200;
  const words = q.split(" ");
  if (words.length > 1) {
    const hay = [p.name, ...p.also, ...p.tags, p.text].join(" ");
    if (words.every((w) => hay.includes(w))) return 150;
  }
  return 0;
}

/**
 * Small typo tolerance, used only when nothing matches directly: a query of 4
 * or more letters one edit away from a word of the name (or from the start of
 * a longer word, so "ragblade" still finds "rageblade").
 */
export function fuzzyScore(p: PreparedEntry, q: string): number {
  if (q.length < 4 || q.includes(" ")) return 0;
  const words = [...p.nameWords, ...p.also.flatMap((a) => a.split(" "))];
  for (const word of words) {
    if (editDistance(word, q) <= 1) return 100;
    if (word.length > q.length && editDistance(word.slice(0, q.length), q) <= 1) return 90;
  }
  return 0;
}

const CATEGORY_ORDER: Record<SearchCategory, number> = { unit: 0, item: 1, trait: 2, augment: 3, term: 4 };

export type SearchResult = {
  /** Matching entries, best first. With an empty query and a category, every entry of that category in index order. */
  hits: SearchEntry[];
  /** Matches per category for the query, ignoring the filter (for the chips). */
  counts: Record<SearchCategory, number>;
  /** True when nothing matched directly and the hits are near spellings. */
  fuzzy: boolean;
};

/**
 * Search the prepared index. The filter and the query combine: an empty
 * query lists a category (nothing for "all"); a query is matched against
 * every category, counted per category, then narrowed to the filter.
 */
export function search(index: PreparedEntry[], query: string, filter: SearchFilter): SearchResult {
  const q = normalize(query);
  const counts: Record<SearchCategory, number> = { unit: 0, item: 0, trait: 0, augment: 0, term: 0 };
  if (q === "") {
    for (const p of index) counts[p.entry.c] += 1;
    return { hits: filter === "all" ? [] : index.filter((p) => p.entry.c === filter).map((p) => p.entry), counts, fuzzy: false };
  }
  let scored = index.map((p) => ({ p, score: scoreEntry(p, q) })).filter((s) => s.score > 0);
  let fuzzy = false;
  if (scored.length === 0) {
    scored = index.map((p) => ({ p, score: fuzzyScore(p, q) })).filter((s) => s.score > 0);
    fuzzy = scored.length > 0;
  }
  for (const s of scored) counts[s.p.entry.c] += 1;
  const hits = scored
    .filter((s) => filter === "all" || s.p.entry.c === filter)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.p.name.length - b.p.name.length ||
        CATEGORY_ORDER[a.p.entry.c] - CATEGORY_ORDER[b.p.entry.c] ||
        a.p.name.localeCompare(b.p.name),
    )
    .map((s) => s.p.entry);
  return { hits, counts, fuzzy };
}

/** Page anchors of the cheat sheet's own entries (ids from the set data are safe in an anchor). */
export const unitAnchor = (id: string) => `unit-${id}`;
export const traitAnchor = (id: string) => `trait-${id}`;
export const itemAnchor = (id: string) => `item-${id}`;

/** Where an entry's own card or row sits on the page (no `#`); augments have no section. A word's id is its anchor. */
export function entryAnchor(entry: Pick<SearchEntry, "c" | "id">): string | null {
  switch (entry.c) {
    case "unit":
      return unitAnchor(entry.id);
    case "trait":
      return traitAnchor(entry.id);
    case "item":
      return itemAnchor(entry.id);
    case "term":
      return entry.id;
    default:
      return null;
  }
}

/** What the page sends: the entries, with the picture host's shared start written once. */
export type SearchPayload = { imageBase: string; entries: SearchEntry[] };

/** A picture's full url from the payload's short form. */
export function iconUrl(url: string | null, imageBase: string): string | null {
  return url && url.startsWith("~") ? `${imageBase}${url.slice(1)}` : url;
}

/**
 * The payload for a list of entries: picture urls that start with the most
 * common folder are shortened to "~" plus the rest.
 */
export function toPayload(entries: SearchEntry[]): SearchPayload {
  const folders = new Map<string, number>();
  for (const e of entries) {
    const folder = e.icon?.url?.match(/^https:\/\/[^/]+\/(?:[^/]+\/)*?img\//)?.[0];
    if (folder) folders.set(folder, (folders.get(folder) ?? 0) + 1);
  }
  const imageBase = [...folders.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  if (!imageBase) return { imageBase, entries };
  return {
    imageBase,
    entries: entries.map((e) =>
      e.icon?.url?.startsWith(imageBase) ? { ...e, icon: { ...e.icon, url: `~${e.icon.url.slice(imageBase.length)}` } } : e,
    ),
  };
}
