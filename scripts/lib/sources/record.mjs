/**
 * The one record shape every source reader returns (scripts/lib/sources/*),
 * so the matcher (scripts/lib/comp-match.mjs) and the page never need to know
 * which site a comp came from. Pure helpers only: no network, no files.
 *
 * Adding a site: write one reader that turns that site's raw input (a fetched
 * page, an API answer or a pasted text file) into a `SourceResult`, and add
 * one entry to `SOURCE_READERS` in ./index.mjs. Nothing else changes.
 *
 * Only facts are kept: unit and item api ids, stars (never board spaces), the
 * parsed play style (kind, level, carry cost: never the site's own style
 * words), MetaTFT's reroll level as a number, difficulty, emblem facts,
 * dependency tags and play numbers. A site's own comp name or guide title is
 * never kept (a reader may read it only to find units, as the tactics.tools
 * tags reader does), and tier letters are never read (owner, 2026-11-16).
 */

/** @typedef {{ unit: string, stars?: number, items: string[] }} SourceUnit */
/** @typedef {{ kind: "fast-level" | "reroll" | "slow-roll" | "other", level?: number, carryCost?: number }} ParsedStyle */
/**
 * How a comp did on a stats site over the current patch: games, average place (1 to 8) and, where the
 * site gives them, the share of games that finished 1st (`winRate`) and top 4 (`top4Rate`), 0..1.
 * @typedef {{ games: number, avgPlace: number, winRate?: number, top4Rate?: number }} SourceStats
 */
/**
 * An emblem fact: the emblem item, and either the share of the comp's games that used it (`share`, 0..1,
 * from a stats site's item counts) or the site's own "required" flag (`required`).
 * @typedef {{ item: string, share?: number, required?: true }} EmblemFact
 */
/**
 * One comp as one source shows it.
 * - `source`: the reader id (./index.mjs); `sourceId`: the site's own id for it (cluster id, group code, guide id, paste line).
 * - `order`: the site's own position, 0 first; `listed`: the site shows it on its comps list.
 * - `carry`: the main carry; `carryInferred`: the source did not mark it, it was worked out (see the reader).
 * - `units`: the board, catalogue ids; `partial`: only some units are known (a name-only paste row).
 * - `style`, `difficulty`: as the source gives them, parsed; null when it gives none.
 * - `emblems`: emblem facts; `tags`: dependency tags the site shows.
 * - `stats`: play numbers over the current patch; `within`: the comp whose games include this one's (a sub-group's group).
 * - `rerollLevel`: the level MetaTFT's levelling tag says the comp rerolls at ("lvl 7" is 7; `rerollLevelOf`);
 *   absent when the tag gives none. The tag's own words are not kept.
 * - `guide`: a guide's structured facts (TFT Academy), as read; never saved as is (the board merge keeps only
 *   the parsed, catalogue-checked facts, scripts/lib/meta-boards.mjs `resolveGuide`).
 * - `conditional`: MetaTFT's placements under a condition over its comps page's window (games and average
 *   place overall, per item on the board, per unit build), raw (./fetched.mjs `conditionalOf`).
 * @typedef {{
 *   source: string, sourceId: string, order: number, listed: boolean,
 *   carry: string | null, carryInferred?: true, units: SourceUnit[], partial?: true,
 *   style: ParsedStyle | null, difficulty: "EASY" | "MEDIUM" | "HARD" | null,
 *   emblems: EmblemFact[], tags?: { itemsDependent?: boolean, emblemsDependent?: boolean },
 *   stats?: SourceStats, within?: string, rerollLevel?: number, guide?: object
 * }} SourceComp
 */
/**
 * What a reader returns: the sets and patch the source is on, what its numbers cover (`since`, `ranks`,
 * `window`), its total games (for a comp's share), whether its list is complete (`completeList`: false when
 * only part of the site's list is in the input, so a comp missing from it says nothing), the records, and
 * the names or slugs it could not resolve in the set catalogue (`unresolved`).
 * @typedef {{ sets: (string | number)[], patch: string | null, since?: string | null, ranks?: string | null, window?: string | null,
 *   totalGames?: number, completeList: boolean, records: SourceComp[], unresolved: string[] }} SourceResult
 */

export const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
/** Most items a unit holds. */
export const MAX_ITEMS = 3;

export const unique = (list) => [...new Set(list)];
export const itemsOf = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === "string").slice(0, MAX_ITEMS) : []);

/** A difficulty word ("Easy", "MEDIUM") as EASY, MEDIUM or HARD; null for anything else ("CONDITIONAL", ""). */
export function difficultyOf(word) {
  const up = typeof word === "string" ? word.trim().toUpperCase() : "";
  return DIFFICULTIES.includes(up) ? /** @type {"EASY" | "MEDIUM" | "HARD"} */ (up) : null;
}

/**
 * Reads a play-style string into a plain form. Known shapes:
 * "4-Cost Fast 8" and "Fast 9" (save gold, level up early, reroll at that
 * level: fast-level), "2-Cost Reroll" (stay low and reroll for 3-stars:
 * reroll), "Slow Roll 7" / "3-Cost Slow Roll" (slow-roll). Anything else
 * ("Lose Streak", "") is kind "other"; null for an empty string. Only the
 * parsed facts are returned: the style words themselves are not kept.
 * @param {unknown} raw
 * @returns {ParsedStyle | null}
 */
export function parseStyle(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const text = raw.trim();
  const cost = /^(\d)-Cost\s+/i.exec(text);
  const rest = cost ? text.slice(cost[0].length) : text;
  const carryCost = cost ? { carryCost: Number(cost[1]) } : {};
  let m;
  if ((m = /^Fast\s+(\d+)$/i.exec(rest))) return { kind: "fast-level", level: Number(m[1]), ...carryCost };
  if (/^Reroll$/i.test(rest)) return { kind: "reroll", ...carryCost };
  if ((m = /^Slow\s*Roll(?:\s+(\d+))?$/i.exec(rest))) return { kind: "slow-roll", ...(m[1] ? { level: Number(m[1]) } : {}), ...carryCost };
  return { kind: "other" };
}

/** MetaTFT's `levelling` tag: "lvl 7" is the level the comp rerolls at; "Fast 8" and "Standard" give no reroll level. */
export function rerollLevelOf(levelling) {
  const m = /^lvl\s+(\d+)$/i.exec(typeof levelling === "string" ? levelling.trim() : "");
  return m ? Number(m[1]) : null;
}

/**
 * A levelling tag as a play style: MetaTFT's "lvl 7" and tactics.tools' "Level 7 Reroll" are a reroll at
 * that level; "Fast 8", "Fast Level 8" and "Fast Level 8+" are fast-level 8; Mobalytics' "Level 7 Slow Roll"
 * is a reroll at 7 (Mobalytics calls rolling down at a low level for 3-stars a slow roll: its "Level 7 Slow
 * Roll" boards are TFT Academy's "3-Cost Reroll" ones). Anything else ("Standard") is null. The tag's
 * words are not kept.
 * @returns {ParsedStyle | null}
 */
export function styleOfLevelling(tag) {
  const text = typeof tag === "string" ? tag.trim() : "";
  let m;
  if ((m = /^(?:lvl|level)\s+(\d+)(?:\s+(?:reroll|slow\s*roll))?$/i.exec(text))) return { kind: "reroll", level: Number(m[1]) };
  if ((m = /^fast\s+(?:level\s+)?(\d+)\+?$/i.exec(text))) return { kind: "fast-level", level: Number(m[1]) };
  return null;
}

/** A comp's play numbers, when the site gives games and average place as numbers; 1st and top-4 counts are added when given. */
export function statsOf(games, avgPlace, wins, top4s) {
  if (!(typeof games === "number" && games > 0 && typeof avgPlace === "number" && avgPlace >= 1 && avgPlace <= 8)) return {};
  const rate = (n) => (typeof n === "number" && n >= 0 && n <= games ? n / games : undefined);
  const winRate = rate(wins);
  const top4Rate = rate(top4s);
  return { stats: { games, avgPlace, ...(winRate !== undefined ? { winRate } : {}), ...(top4Rate !== undefined ? { top4Rate } : {}) } };
}

/** Lower-case letters and digits only: how names and slugs are compared ("Kog'Maw" = "kogmaw", "archangels-staff" = "archangelsstaff"). */
export const nameKey = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Turns names into catalogue ids for the paste readers: units by display name (the catalogue's own,
 * "Lux (Lunar)", "Mama Beak"), items by name or slug ("archangels-staff"). `aliases` (data/sets/<set>/source-aliases.json)
 * holds the few names a site spells its own way ("The Elder Dragon"); nothing is guessed. Where two items
 * share a name (an older set's copy), `preferItems` (ids the other sources use) decides. Every name that
 * does not resolve is collected in `unresolved`.
 * @param {{ units: { id: string, name: string }[], items: { id: string, name: string }[], traits?: { id: string, name: string }[],
 *   aliases?: { units?: Record<string, string>, items?: Record<string, string> }, preferItems?: Set<string> }} input
 */
export function makeResolver({ units, items, traits = [], aliases = {}, preferItems = new Set() }) {
  const unitIds = new Map();
  for (const u of units) if (!unitIds.has(nameKey(u.name))) unitIds.set(nameKey(u.name), u.id);
  const itemIds = new Map();
  for (const it of items) {
    const key = nameKey(it.name);
    if (!key) continue;
    const had = itemIds.get(key);
    if (!had || (!preferItems.has(had) && preferItems.has(it.id))) itemIds.set(key, it.id);
  }
  const traitIds = new Map(traits.map((t) => [nameKey(t.name), t.id]));
  const unitAliases = new Map(Object.entries(aliases.units ?? {}).map(([k, v]) => [nameKey(k), v]));
  const itemAliases = new Map(Object.entries(aliases.items ?? {}).map(([k, v]) => [nameKey(k), v]));
  const unresolved = new Set();
  return {
    unresolved,
    unit(name) {
      const key = nameKey(name);
      const id = unitAliases.get(key) ?? unitIds.get(key) ?? null;
      if (!id) unresolved.add(`unit "${String(name).trim()}"`);
      return id;
    },
    item(slug) {
      const key = nameKey(slug);
      const id = itemAliases.get(key) ?? itemIds.get(key) ?? null;
      if (!id) unresolved.add(`item "${String(slug).trim()}"`);
      return id;
    },
    /** A trait id by name, or null (not recorded as unresolved: callers try words that may not be traits). */
    trait: (name) => traitIds.get(nameKey(name)) ?? null,
    /** Every unit display name the catalogue knows, longest first (for finding unit names inside a comp name). */
    unitNames: () => [...unitIds.keys(), ...unitAliases.keys()].sort((a, b) => b.length - a.length),
    unitByKey: (key) => unitAliases.get(key) ?? unitIds.get(key) ?? null,
  };
}

/** The lines of a pasted file that are data: not blank, not a `#` comment. */
export const dataLines = (text) =>
  String(text ?? "")
    .split(/\r?\n/)
    .map((line, i) => ({ line: line.trim(), number: i + 1 }))
    .filter(({ line }) => line && !line.startsWith("#"));
