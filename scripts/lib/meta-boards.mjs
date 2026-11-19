/**
 * Pure helpers for `npm run fetch-meta-boards`: read each site's own data
 * into one plain board shape, then merge the boards the sites agree on.
 * No network and no files here, so tests can feed small made-up fixtures.
 *
 * A source board: { units: [{ unit, stars?, items }], carry, order }.
 * `unit`, `carry` and item ids are the game's api names, the same ids the
 * set catalogue (data/sets/<set>) uses. Only facts are read: which units,
 * which items on which unit, the parsed play style and reroll level. No
 * positions (owner, 2026-11-16: where units stand is worked out by our own
 * rules, lib/boards/positioning), and no text, names, style words or tier
 * labels.
 */

import { readMetaTft, readTacticsTools, readTftAcademy, METATFT_MIN_SHARE } from "./sources/fetched.mjs";
import { DIFFICULTIES, parseStyle, rerollLevelOf, unique } from "./sources/record.mjs";

export { METATFT_MIN_SHARE, parseStyle, rerollLevelOf };

/** @typedef {{ unit: string, stars?: number, items: string[] }} SourceUnit */
/**
 * A guide's structured facts (TFT Academy only), as the source gives them (read in memory; only
 * `resolveGuide`'s parsed result is saved): style string, difficulty word, early units (with the items they hold),
 * late upgrades (unit and what it replaces), carousel items, augment kinds, example augments (api ids, the main one first).
 * @typedef {{ style: string, difficulty: string, early: { unit: string, holdsItems: boolean, items?: string[] }[], late: { unit: string, predecessors: string[] }[], carousel: string[], augmentKinds: string[], augments?: string[] }} RawGuide
 */
/**
 * How a comp did on a stats site over the current patch, as the site reports it: games, average place
 * (1 to 8) and, where the site gives them, the share of games that finished 1st (`winRate`) and top 4 (`top4Rate`), 0..1.
 * @typedef {{ games: number, avgPlace: number, winRate?: number, top4Rate?: number }} SourceStats
 */
/**
 * `comp`: the site's own id for the comp (MetaTFT cluster, tactics.tools group code), saved with its numbers;
 * `within`: the comp whose games include this one's (a tactics.tools sub-group's group; a group's first
 * sub-group can carry the group's own code, so `comp` alone does not always tell them apart).
 * `rerollLevel`: the level a stats site says the comp rerolls at (MetaTFT's "lvl 7" as 7).
 * @typedef {{ order: number, carry: string, units: SourceUnit[], guide?: RawGuide, rerollLevel?: number, stats?: SourceStats, comp?: string, within?: string }} SourceBoard
 */
/**
 * `boards`: the comps the site lists (they decide which boards are kept); `comps`: every comp with
 * numbers, listed or not (where a saved board's numbers are looked up; `boards` when absent).
 * `since`: the first day the site's numbers cover; `ranks`: the rank filter they use, as the site names it.
 * @typedef {{ sets: (string | number)[], patch: string | null, boards: SourceBoard[], comps?: SourceBoard[], totalGames?: number, since?: string | null, ranks?: string | null }} SourceRead
 */
/** @typedef {{ kind: "fast-level" | "reroll" | "slow-roll" | "other", level?: number, carryCost?: number }} ParsedStyle */
/**
 * A kept board's guide facts, every unit and item resolved in the catalogue.
 * @typedef {{ from: string, style: ParsedStyle | null, difficulty: "EASY" | "MEDIUM" | "HARD" | null, early: { unit: string, holdsItems?: true, items?: string[] }[], lateUpgrades: ({ unit: string, replaces: string } | { unit: string, atLevel: number })[], carousel: string[], augmentKinds: string[], augments?: string[], leftOut: string[] }} SavedGuide
 */
/**
 * A saved board's play numbers from one stats site over the current patch: the site's comp they belong to
 * (`comp`) and how much its units overlap the board's (`overlap`, Jaccard, two decimals), games, that site's
 * share of all its games (0..1, four decimals), average place (two decimals) and, where the site gives them,
 * 1st-place and top-4 rates (0..1, four decimals). Plain facts; the page's labels are worked out from them.
 * `within`: for a tactics.tools sub-group, the code of the group holding it.
 * @typedef {{ from: string, comp?: string, within?: string, overlap: number, games: number, share: number, avgPlace: number, winRate?: number, top4Rate?: number }} SavedStats
 */
/** @typedef {{ id: string, units: SourceUnit[], carry: string, seenOn: string[], popularity: number, guide?: SavedGuide, rollLevel?: { level: number, from: string }, variantOf?: string, stats?: SavedStats[] }} MergedBoard */
/**
 * A heavily played comp to save a board for (scripts/lib/meta-comps.mjs `playedComps`): the meta database's comp id,
 * its record ids on the fetched sites (`sourceId` of a TFT Academy guide, `comp` of a MetaTFT cluster or tactics.tools
 * group), its voted play style and difficulty and the sites that gave them.
 * @typedef {{ comp: string, ids: string[], style?: { family: "fast" | "reroll", level?: number } | null, difficulty?: "EASY" | "MEDIUM" | "HARD" | null, styleFrom?: string[], difficultyFrom?: string[] }} PlayedComp
 */
/** Where a reroll level comes from when no source tags one: the level guide's level for the carry's cost. */
export const LEVEL_GUIDE_SOURCE = "data/levelling.json";
/** @typedef {{ unit: (id: string) => ({ key: string, cost: number, melee: boolean } | undefined), item: (id: string) => boolean }} BoardCatalog */

/** Two boards are the same when this share of their units (by unit name) overlap (Jaccard). */
export const SAME_BOARD_OVERLAP = 0.6;
/** A board is kept when at least this many sources show it. */
export const MIN_SOURCES = 2;
/**
 * At most this many boards are saved: a safety cap above what the sites
 * usually agree on (about 25 boards a patch) plus the fill and the promotions
 * below, so every board seen on MIN_SOURCES sites is kept and the page groups
 * them by play style. Raised from 40 to 50 on 2026-11-15, when heavily played
 * comps were promoted too (set 18: 32 boards before them, 12 comps over the
 * play-share line, so 40 would have cut the last few without a word).
 */
export const MAX_BOARDS = 50;
/**
 * A play style shown on at least one board from MIN_SOURCES sites is filled
 * up to this many distinct boards (variants not counted) with boards only
 * one site lists that carry a guide (TFT Academy), in that site's order.
 */
export const MIN_PER_STYLE = 5;
/**
 * A board is a variant of an earlier kept one (saved with `variantOf`) when
 * both have the same carry (by name) and play style, and share at least this
 * many units by name, the carry included.
 */
export const VARIANT_MIN_SHARED = 3;
/** Example augments saved per board. */
export const MAX_AUGMENTS = 5;


const FLEX = /^TFT_Flex_Lv(\d+)$/;

/** The old per-site board shape (`SourceRead`) from a reader's records (scripts/lib/sources), for `mergeBoards`. */
const toBoard = (r, keys) => Object.fromEntries(keys.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));

/**
 * A reader's result (scripts/lib/sources) in the shape `mergeBoards` reads, by reader id:
 * - TFT Academy: every public guide; { sets, patch, boards }.
 * - MetaTFT: `boards` are the clusters the site lists (played in at least METATFT_MIN_SHARE of its comps page's
 *   games), ordered by the site's average place; `comps` every cluster with numbers, in the site's order;
 *   `totalGames` their games, for a board's share.
 * - tactics.tools: each group and sub-group's most played exact team with its numbers; { sets, patch, boards, totalGames, since }.
 * @type {Record<string, (read: import("./sources/record.mjs").SourceResult) => SourceRead>}
 */
export const TO_SOURCE_READ = {
  tftacademy: (read) => ({ sets: read.sets, patch: read.patch, boards: read.records.map((r) => toBoard(r, ["order", "sourceId", "carry", "units", "guide"])) }),
  metatft: (read) => {
    const keys = ["comp", "carry", "units", "rerollLevel", "stats"];
    const asBoard = (r, order) => ({ order, ...toBoard({ ...r, comp: r.sourceId }, keys) });
    const byCluster = (a, b) => (/^\d+$/.test(a.sourceId) && /^\d+$/.test(b.sourceId) ? Number(a.sourceId) - Number(b.sourceId) : 0);
    return {
      sets: read.sets,
      patch: null,
      boards: read.records.filter((r) => r.listed).map(asBoard),
      comps: read.records.filter((r) => r.stats).sort(byCluster).map(asBoard),
      ...(read.totalGames ? { totalGames: read.totalGames } : {}),
      ranks: read.ranks ?? null,
    };
  },
  tactics: (read) => ({
    sets: read.sets,
    patch: read.patch,
    boards: read.records.map((r) => ({ order: r.order, ...toBoard({ ...r, comp: r.sourceId.startsWith("group-") ? undefined : r.sourceId }, ["carry", "units", "comp", "within", "stats"]) })),
    ...(read.totalGames ? { totalGames: read.totalGames } : {}),
    since: read.since ?? null,
  }),
};

/**
 * A source's patch label as the saved files write it: set-style ("18.6") as is;
 * the game client's number ("16.22", as tactics.tools gives it) kept as
 * `clientVersion`, with `patch` the current set-style patch when that number is
 * the saved set files' client version (`clientNow`, from manifest.json), else no
 * `patch`. A missing label stays missing.
 * @param {string | null | undefined} raw
 * @param {{ setNumber: number, currentPatch: string, clientNow: string }} context
 * @returns {{ patch?: string, clientVersion?: string }}
 */
export function savedPatch(raw, { setNumber, currentPatch, clientNow }) {
  if (typeof raw !== "string" || raw === "") return {};
  if (raw.startsWith(`${setNumber}.`)) return { patch: raw };
  return raw === clientNow ? { patch: currentPatch, clientVersion: raw } : { clientVersion: raw };
}

/** The set number in a site's set label ("TFTSet18", "18", "Set 18"), or null. */
export const setOfLabel = (label) => {
  const match = /(\d+)\s*$/.exec(String(label ?? ""));
  return match ? Number(match[1]) : null;
};

/**
 * Why a site's data cannot be used for the asked set, in plain words, or null when it is that
 * set. A set newer than the site's is a coming set (on the test server or not out yet): the
 * stats sites' public lookups this script reads carry only live games (checked 2026-11-18, PBE
 * already on Set 19: MetaTFT's patch answer has no test-server entry, its comps and unit items
 * name TFTSet18, TFT Academy's comps page lists only set-18 guides, tactics.tools only TFTSet18),
 * so it says there is no data for it on that site yet.
 * @param {string} site
 * @param {number} setNumber the asked set
 * @param {string | number | null | undefined} siteSet the site's set label or a patch like "18.7"
 */
export function setMismatch(site, setNumber, siteSet) {
  const label = String(siteSet ?? "");
  const found = /^\d+\.\d+$/.test(label) ? Number(label.split(".")[0]) : setOfLabel(label);
  if (found === setNumber) return null;
  if (found === null) return `${site} does not say which set its data is for. Nothing saved.`;
  if (setNumber > found) return `no Set ${setNumber} data on ${site} yet (it is on Set ${found}). Try again once Set ${setNumber} is live and the site shows it. Nothing saved.`;
  return `${site} is on Set ${found}, not Set ${setNumber}. Nothing saved.`;
}

/** TFT Academy's comps page as `mergeBoards` reads it. @returns {SourceRead} */
export const fromTftAcademy = (html) => TO_SOURCE_READ.tftacademy(readTftAcademy(html));
/** MetaTFT's comps and their numbers as `mergeBoards` reads them. @returns {SourceRead} */
export const fromMetaTft = (json, statsJson) => TO_SOURCE_READ.metatft(readMetaTft(json, statsJson));
/** tactics.tools' team compositions page as `mergeBoards` reads it. @returns {SourceRead} */
export const fromTacticsTools = (nextData) => TO_SOURCE_READ.tactics(readTacticsTools(nextData));

/** Share of two sets that overlap: |A and B| / |A or B|. */
export function jaccard(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 && right.size === 0) return 0;
  let both = 0;
  for (const x of left) if (right.has(x)) both++;
  return both / (left.size + right.size - both);
}

/**
 * A guide's facts with every unit and item checked against the catalogue
 * and the shown board: early units that exist; late upgrades whose unit
 * exists and that replace a unit on the board (or fill a spot from a level,
 * "TFT_Flex_Lv9"); carousel items that exist. Unknown values are dropped.
 * @param {RawGuide} raw
 * @param {string[]} boardUnits ids on the shown board
 * @param {string[]} leftOut ids left off the board (not in the catalogue)
 * @param {string} from source name
 * @param {BoardCatalog} catalog
 * @param {(id: string) => void} [onDroppedAugment] called with each augment id the set data does not know
 * @returns {SavedGuide}
 */
export function resolveGuide(raw, boardUnits, leftOut, from, catalog, onDroppedAugment = () => {}) {
  const seen = new Set();
  const early = raw.early
    .filter((u) => catalog.unit(u.unit) && !seen.has(u.unit) && seen.add(u.unit))
    .map((u) => {
      // The items the guide's early board puts on this unit, those the catalogue knows.
      const items = (u.items ?? []).filter((id) => catalog.item(id));
      return { unit: u.unit, ...(u.holdsItems ? { holdsItems: /** @type {true} */ (true) } : {}), ...(items.length > 0 ? { items } : {}) };
    });
  const lateUpgrades = raw.late.flatMap((u) => {
    if (!catalog.unit(u.unit) || boardUnits.includes(u.unit)) return [];
    const [first] = u.predecessors;
    if (u.predecessors.length !== 1 || !first) return [];
    const flex = FLEX.exec(first);
    if (flex) return [{ unit: u.unit, atLevel: Number(flex[1]) }];
    return boardUnits.includes(first) ? [{ unit: u.unit, replaces: first }] : [];
  });
  // Augments the set data knows, the first MAX_AUGMENTS; an unknown id is dropped and reported. A set's own
  // copy ("DA_18_BigGrabBag") counts as the shared id ("DA_BigGrabBag") when only that one is known
  // (the game files renamed some on 18.7 while the stats sites kept the old id).
  const knows = (id) => typeof catalog.augment === "function" && Boolean(catalog.augment(id));
  const augments = (raw.augments ?? [])
    .map((id) => (knows(id) ? id : knows(String(id).replace(/^(DA|TFT)_\d+_/, "$1_")) ? String(id).replace(/^(DA|TFT)_\d+_/, "$1_") : id))
    .filter((id) => {
      if (!knows(id)) onDroppedAugment(id);
      return knows(id);
    })
    .filter((id, i, all) => all.indexOf(id) === i)
    .slice(0, MAX_AUGMENTS);
  const difficulty = DIFFICULTIES.includes(raw.difficulty) ? /** @type {"EASY" | "MEDIUM" | "HARD"} */ (raw.difficulty) : null;
  return {
    from,
    style: parseStyle(raw.style),
    difficulty,
    early,
    lateUpgrades,
    carousel: raw.carousel.filter((id) => catalog.item(id)),
    augmentKinds: unique(raw.augmentKinds),
    ...(augments.length > 0 ? { augments } : {}),
    leftOut,
  };
}

/**
 * The play-style key a board is grouped under on the page, from its parsed
 * guide style and reroll level: the same ids as `styleGroup` in
 * lib/boards/styles.ts ("fast-8", "reroll-7-3", "slow-roll-7", "other");
 * tests/boards-styles.test.ts checks the two agree.
 * @param {ParsedStyle | null | undefined} style
 * @param {number | null | undefined} rollLevel
 */
export function styleKey(style, rollLevel) {
  if (style?.kind === "fast-level" && style.level) return `fast-${style.level}`;
  if (style?.kind === "reroll") return ["reroll", rollLevel, style.carryCost].filter(Boolean).join("-");
  if (style?.kind === "slow-roll") return style.level ? `slow-roll-${style.level}` : "slow-roll";
  return "other";
}

/**
 * Groups the boards the sources agree on. `sources` is a list of
 * { name, boards, totalGames? } in priority order (the first source's version of a board
 * is preferred: it carries the guide's structured facts). `catalog` answers
 * `unit(id)` -> { key, cost, melee } | undefined (key: the unit's name, so
 * two forms of one unit match) and `item(id)` -> boolean.
 *
 * Rules: a board joins the group it overlaps most (SAME_BOARD_OVERLAP or
 * more, against the group's first board), one board per source per group.
 * Groups seen on MIN_SOURCES or more are kept, most sources first, then by
 * the best position any source gives them, then by the sum of positions,
 * MAX_BOARDS at most. Then each play style that has a saved board from
 * MIN_SOURCES sites is filled up to MIN_PER_STYLE distinct boards with
 * groups only one site lists whose version carries a guide, in the same
 * order; such a board is not added when it would be a variant or a second
 * take of a kept board. Each kept group uses the first version (by source
 * priority) whose carry resolves in the catalogue; units not in the
 * catalogue (summons) are left off and listed in the guide's `leftOut`,
 * unknown items are dropped. A group with no usable version is dropped and
 * reported in `dropped`. A version with a guide (TFT Academy) keeps every
 * unit's items, so the picture matches the guide, and saves the guide's
 * facts (resolveGuide); another version keeps items only on the carry and
 * one tank (the dearest melee unit with items). The reroll level comes from
 * the group's MetaTFT version when it gives one ("lvl 7"), else, for a
 * reroll guide that names its carry's cost, from `rollLevelFor(cost)` (the
 * level guide in data/levelling.json). Each saved board's play numbers are
 * then taken from the meta database comp it links to (scripts/lib/meta-comps.mjs
 * `boardStatsFromComp`), so both files agree. A board with the same carry and play style as an earlier
 * saved board that is not itself a variant, sharing VARIANT_MIN_SHARED
 * units or more, is saved with `variantOf` = that board's id. A kept group
 * that overlaps an earlier kept one as much (two takes on one board) and is
 * not a variant is skipped and counted in `duplicates`. A board whose id
 * is in `skip` (id -> reason: a card that fails the page's checks, kept by
 * hand in data/sets/<set>/meta-boards-skip.json) is left out and listed in
 * `skipped`; it keeps its id, so the others' ids do not move. Last,
 * `promote` (one list of guide ids, `sourceId`, per comp) adds, for each
 * comp none of whose guides is saved yet, the group holding its first guide,
 * by the same rules as a kept group (a variant of a saved board joins it as
 * a version; a second take is skipped): the comps the meta database shows
 * wide agreement on (scripts/lib/meta-comps.mjs `promotedGuides`). Coming
 * last, they never move another board's id.
 *
 * A `promote` entry may instead be a comp the meta database shows heavily
 * played but with no saved board (scripts/lib/meta-comps.mjs `playedComps`):
 * { ids, style, difficulty, styleFrom, difficultyFrom }, `ids` being the comp's
 * own records on the fetched sites (TFT Academy guide ids, then MetaTFT
 * clusters, most played first; MetaTFT's unlisted clusters are found in its
 * `comps`). Its board is built straight from those records (one per source,
 * the first source's usable one chosen, as for a kept group), never from a
 * group another comp's record sits in. A version with no guide saves the
 * comp's voted style and difficulty as its guide facts (`styleFrom`,
 * `difficultyFrom` name the sites), so it is grouped, folded and planned by
 * style like every other board. It joins an earlier main board as a variant
 * by the usual rule; it is skipped as a second take only when it overlaps a
 * saved board as much with the same play style (one with another style is
 * another plan: Morgana at level 9 on Elise's reroll units).
 */
/**
 * @param {{ name: string, boards: SourceBoard[], comps?: SourceBoard[], totalGames?: number }[]} sources
 * @param {BoardCatalog} catalog
 * @param {{ overlap?: number, minSources?: number, max?: number, perStyle?: number, rollLevelFor?: (carryCost: number) => number | null, skip?: Record<string, string>, promote?: (string[] | PlayedComp)[] }} [options]
 * @returns {{ boards: MergedBoard[], dropped: { carry: string, seenOn: string[], reason: string }[], skipped: { id: string, reason: string }[], duplicates: number, filled: number, promoted: number, played: { comp: string, id: string | null, variantOf?: string, reason?: string }[], groups: number, seenOnEnough: number, droppedAugments: string[] }}
 */
export function mergeBoards(
  sources,
  catalog,
  { overlap = SAME_BOARD_OVERLAP, minSources = MIN_SOURCES, max = MAX_BOARDS, perStyle = MIN_PER_STYLE, rollLevelFor = () => null, skip = {}, promote = [] } = {},
) {
  const keyOf = (id) => catalog.unit(id)?.key ?? id;
  const groups = [];
  /** Guide augment ids the set data does not know (dropped). */
  const droppedAugments = [];
  for (const source of sources) {
    for (const board of source.boards) {
      const keys = unique(board.units.map((u) => keyOf(u.unit)));
      let best = null;
      let bestScore = 0;
      for (const group of groups) {
        if (group.versions.some((v) => v.source === source.name)) continue;
        const score = jaccard(keys, group.keys);
        if (score >= overlap && score > bestScore) {
          best = group;
          bestScore = score;
        }
      }
      const version = { source: source.name, board };
      if (best) best.versions.push(version);
      else groups.push({ keys, versions: [version] });
    }
  }

  const positions = (g) => g.versions.map((v) => v.board.order);
  const sourceCount = (g) => unique(g.versions.map((v) => v.source)).length;
  const byRank = (a, b) =>
    b.versions.length - a.versions.length ||
    Math.min(...positions(a)) - Math.min(...positions(b)) ||
    positions(a).reduce((s, n) => s + n, 0) - positions(b).reduce((s, n) => s + n, 0);
  const kept = groups.filter((g) => sourceCount(g) >= minSources).sort(byRank);
  const fill = groups.filter((g) => sourceCount(g) < minSources && g.versions.some((v) => v.board.guide)).sort(byRank);

  const usable = (board) => Boolean(catalog.unit(board.carry)) && board.units.some((u) => u.unit === board.carry);
  const boards = [];
  const dropped = [];
  const skipped = [];
  const usedIds = new Set();
  /** Every saved (or skip-listed) board's group units and play style, for the second-take test. */
  const keptKeys = [];
  /** Saved boards that are not variants: { id, style, carry key, unit keys }. */
  const mains = [];
  /** Play styles with a saved board from MIN_SOURCES sites. */
  const sharedStyles = new Set();
  let duplicates = 0;
  let filled = 0;
  let promoted = 0;
  /** What became of each heavily played comp (`PlayedComp` entries in `promote`). */
  const played = [];
  /** Groups saved as a board or left out by the skip list (a promotion never takes them again). */
  const settled = new Set();
  /** Guide ids whose board is saved or left out by the skip list. */
  const settledGuides = new Set();

  const consider = (group, filling, promoting = false, playedComp = null) => {
    const seenOn = sources.map((s) => s.name).filter((name) => group.versions.some((v) => v.source === name));
    const chosen = sources
      .map((s) => group.versions.find((v) => v.source === s.name))
      .find((v) => v && usable(v.board) && (!filling || v.board.guide) && (!promoting || v.board.sourceId === promoting));
    const outcome = (fields) => playedComp && played.push({ comp: playedComp.comp, ...fields });
    if (!chosen) {
      if (!filling) dropped.push({ carry: group.versions[0].board.carry, seenOn, reason: "the carry is not in the set catalogue" });
      outcome({ id: null, reason: "the carry is not in the set catalogue" });
      return;
    }
    const source = chosen.board;
    const leftOut = unique(source.units.filter((u) => !catalog.unit(u.unit)).map((u) => u.unit));
    const board = {
      ...source,
      units: source.units.filter((u) => catalog.unit(u.unit)).map((u) => ({ ...u, items: u.items.filter((id) => catalog.item(id)) })),
    };
    const tagged = group.versions.map((v) => ({ source: v.source, level: v.board.rerollLevel ?? null })).find((v) => v.level !== null);
    // A heavily played comp's version with no guide takes the comp's voted play style.
    const voted = !board.guide && playedComp?.style ? votedStyle(playedComp.style, catalog.unit(board.carry)?.cost) : null;
    const style = board.guide ? parseStyle(board.guide.style) : voted;
    const votedLevel = !tagged && voted?.kind === "reroll" && playedComp.style.level ? { source: (playedComp.styleFrom ?? []).join(", "), level: playedComp.style.level } : null;
    const guideLevel = !tagged && !votedLevel && style?.kind === "reroll" && style.carryCost ? rollLevelFor(style.carryCost) : null;
    const rollLevel = tagged ?? votedLevel ?? (guideLevel ? { source: LEVEL_GUIDE_SOURCE, level: guideLevel } : null);
    const key = styleKey(style, rollLevel?.level);
    const carryKey = keyOf(board.carry);
    const unitKeys = unique(board.units.map((u) => keyOf(u.unit)));
    const main = mains.find((m) => m.style === key && m.carry === carryKey && unitKeys.filter((k) => m.units.includes(k)).length >= VARIANT_MIN_SHARED);
    // A heavily played comp is a second take only on a board with its own play style (the same units levelled
    // another way are another plan), compared by the units the boards save (a group's keys can hold summons).
    const overlapOf = (k) => (playedComp ? jaccard(k.units, unitKeys) : jaccard(k.keys, group.keys));
    const take = keptKeys.find((k) => (!playedComp || k.style === key) && overlapOf(k) >= overlap);
    const secondTake = Boolean(take);
    if (filling) {
      // Only new distinct boards, in styles boards from several sites already show, up to the per-style count.
      if (main || secondTake || !sharedStyles.has(key) || mains.filter((m) => m.style === key).length >= perStyle) return;
    } else if (secondTake && !main) {
      // A source can list two takes on one board; a later take that is no variant is the same board, so skip it.
      duplicates++;
      outcome({ id: null, reason: `another take on the saved ${take.id} board (same play style, units overlap ${overlapOf(take).toFixed(2)})` });
      return;
    }
    const tank = board.units
      .filter((u) => u.unit !== board.carry && catalog.unit(u.unit)?.melee && u.items.length > 0)
      .sort((a, b) => (catalog.unit(b.unit)?.cost ?? 0) - (catalog.unit(a.unit)?.cost ?? 0))[0]?.unit;
    const keepItems = (unit) => Boolean(board.guide) || unit === board.carry || unit === tank;
    let id = board.carry.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    for (let n = 2; usedIds.has(id); n++) id = `${board.carry.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${n}`;
    usedIds.add(id);
    keptKeys.push({ id, keys: group.keys, units: unitKeys, style: key });
    settled.add(group);
    for (const v of group.versions) if (v.board.sourceId) settledGuides.add(v.board.sourceId);
    if (Object.hasOwn(skip, id)) {
      skipped.push({ id, reason: skip[id] });
      outcome({ id: null, reason: `left out by the skip list as ${id}` });
      return;
    }
    if (!main) {
      mains.push({ id, style: key, carry: carryKey, units: unitKeys });
      if (!filling) sharedStyles.add(key);
    }
    if (filling) filled++;
    if (promoting) promoted++;
    outcome({ id, ...(main ? { variantOf: main.id } : {}) });
    boards.push({
      id,
      units: board.units.map((u) => ({
        unit: u.unit,
        ...(u.stars ? { stars: u.stars } : {}),
        items: keepItems(u.unit) ? u.items : [],
      })),
      carry: board.carry,
      seenOn,
      popularity: boards.length + 1,
      ...(board.guide
        ? { guide: withVotedDifficulty(resolveGuide(board.guide, board.units.map((u) => u.unit), leftOut, chosen.source, catalog, (aug) => droppedAugments.push(aug)), playedComp) }
        : voted || playedComp?.difficulty
          ? { guide: votedGuide(voted, playedComp, leftOut, chosen.source) }
          : {}),
      ...(rollLevel ? { rollLevel: { level: rollLevel.level, from: rollLevel.source } } : {}),
      ...(main ? { variantOf: main.id } : {}),
    });
  };
  for (const group of kept) if (boards.length < max) consider(group, false);
  for (const group of fill) if (boards.length < max) consider(group, true);
  for (const entry of promote) {
    if (!Array.isArray(entry)) {
      // A heavily played comp: its board from its own records, never from a group another comp's record sits in.
      if (boards.length >= max) played.push({ comp: entry.comp, id: null, reason: `over the cap of ${max} boards` });
      else {
        const group = playedGroup(sources, entry, keyOf);
        if (group) consider(group, false, false, entry);
        else played.push({ comp: entry.comp, id: null, reason: "none of its records is on a fetched site" });
      }
      continue;
    }
    const guides = entry;
    if (boards.length >= max || guides.some((id) => settledGuides.has(id))) continue;
    const group = groups.find((g) => !settled.has(g) && g.versions.some((v) => v.board.sourceId === guides[0]));
    if (group) consider(group, false, guides[0]);
  }
  return { boards, dropped, skipped, duplicates, filled, promoted, played, groups: groups.length, seenOnEnough: kept.length, droppedAugments };
}

/**
 * Keeps board ids stable across runs. Ids are the carry plus a number in popularity order, so two boards with
 * the same carry swap ids when their popularity swaps, and hand-made files keyed by id (board-notes.json,
 * formation-intents.json, lessons) would then describe the other board. Each new board takes the id of the
 * previous run's board with the same carry and the most units in common (at least `minOverlap`), best matches
 * first; the rest keep their own id, or the next free number when a matched board took it. `variantOf` follows.
 * Returns the renames (old id to new id) made.
 * @param {MergedBoard[]} boards changed in place
 * @param {{ id: string, carry: string, units: { unit: string }[] }[]} previous the saved boards before this run
 */
export function keepBoardIds(boards, previous, minOverlap = 0.5) {
  const unitsOf = (b) => b.units.map((u) => u.unit);
  const pairs = [];
  for (const board of boards) {
    for (const old of previous) {
      if (old.carry !== board.carry) continue;
      const share = jaccard(unitsOf(board), unitsOf(old));
      if (share >= minOverlap) pairs.push({ board, old, share });
    }
  }
  pairs.sort((a, b) => b.share - a.share || (a.board.id === a.old.id ? -1 : 0) - (b.board.id === b.old.id ? -1 : 0));
  const chosen = new Map();
  const taken = new Set();
  for (const { board, old } of pairs) {
    if (chosen.has(board) || taken.has(old.id)) continue;
    chosen.set(board, old.id);
    taken.add(old.id);
  }
  const renames = {};
  // An unmatched board never takes an id the last run gave a different board.
  const used = new Set(previous.map((b) => b.id));
  for (const board of boards) {
    let id = chosen.get(board);
    if (!id) {
      const base = board.id.replace(/-\d+$/, "");
      id = board.id;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    }
    used.add(id);
    if (id !== board.id) renames[board.id] = id;
  }
  for (const board of boards) if (renames[board.id]) board.id = renames[board.id];
  for (const board of boards) if (board.variantOf && renames[board.variantOf]) board.variantOf = renames[board.variantOf];
  return renames;
}

/**
 * Drops a board whose units are exactly another saved board's (a heavily played comp whose play style no site
 * names, such as MetaTFT's "other" cluster, can repeat a board saved under its real style). The board with a
 * guide stays, else the earlier one; `variantOf` pointing at a dropped board moves to the kept one. Returns the
 * dropped ids, each with the id it repeated.
 * @param {MergedBoard[]} boards changed in place
 */
export function dropSameUnitBoards(boards) {
  const unitsKey = (b) => b.units.map((u) => u.unit).sort().join(",");
  const dropped = {};
  for (const board of [...boards]) {
    const twin = boards.find((b) => b !== board && unitsKey(b) === unitsKey(board) && !dropped[b.id]);
    if (!twin || dropped[board.id]) continue;
    const [keep, drop] = !board.guide && twin.guide ? [twin, board] : board.guide && !twin.guide ? [board, twin] : boards.indexOf(board) < boards.indexOf(twin) ? [board, twin] : [twin, board];
    dropped[drop.id] = keep.id;
  }
  for (let i = boards.length - 1; i >= 0; i--) if (dropped[boards[i].id]) boards.splice(i, 1);
  for (const board of boards) {
    if (board.variantOf && dropped[board.variantOf]) board.variantOf = dropped[board.variantOf];
    if (board.variantOf === board.id) delete board.variantOf;
  }
  return dropped;
}

/**
 * Applies the owner's rulings (data/sets/<set>/meta-boards-owner.json `boards`, keyed by saved board id) once ids
 * are settled (after keepBoardIds): `variantOf` makes a board a version of that main board even with another
 * carry, when the target is a saved board that is not itself a version and the board has no versions of its own;
 * `difficulty` fills a board's guide difficulty only while no source gives one, naming "owner" in
 * `difficultyFrom`. `emblemRequired` is read by scripts/lib/meta-comps.mjs `ownerEmblemFlags`. `name` (the
 * owner's nickname) is not written into the boards: lib/boards/index.ts `loadNicknames` reads it at load time,
 * so here it is only checked (a blank one is refused). Returns what was applied, what was refused (with why)
 * and the ruled ids no saved board has (`stale`, nicknamed ones included).
 * @param {MergedBoard[]} boards changed in place
 * @param {Record<string, { variantOf?: string, difficulty?: "EASY" | "MEDIUM" | "HARD", emblemRequired?: string[], name?: string }>} rulings
 */
export function applyOwnerRulings(boards, rulings = {}) {
  const byId = new Map(boards.map((b) => [b.id, b]));
  const applied = [];
  const refused = [];
  const stale = [];
  for (const [id, rule] of Object.entries(rulings)) {
    const board = byId.get(id);
    if (!board) {
      stale.push(id);
      continue;
    }
    if (rule.variantOf && board.variantOf !== rule.variantOf) {
      const main = byId.get(rule.variantOf);
      if (!main) refused.push({ id, reason: `variantOf ${rule.variantOf} is not a saved board` });
      else if (main.variantOf || main.id === id) refused.push({ id, reason: `variantOf ${rule.variantOf} is itself a version` });
      else if (boards.some((b) => b.variantOf === id)) refused.push({ id, reason: "it has versions of its own" });
      else {
        board.variantOf = main.id;
        applied.push(`${id} is a version of ${main.id}`);
      }
    }
    if (rule.difficulty && DIFFICULTIES.includes(rule.difficulty)) {
      if (!board.guide) refused.push({ id, reason: "difficulty: the board has no guide facts" });
      else if (!board.guide.difficulty) {
        board.guide.difficulty = rule.difficulty;
        board.guide.difficultyFrom = ["owner"];
        applied.push(`${id} difficulty ${rule.difficulty}`);
      }
    }
    if (rule.name !== undefined && (typeof rule.name !== "string" || !rule.name.trim())) refused.push({ id, reason: "name: the nickname is blank" });
  }
  return { applied, refused, stale };
}

/** A source board's own id: a TFT Academy guide's `sourceId`, a MetaTFT cluster's or tactics.tools group's `comp`. */
const refOf = (board) => board.sourceId ?? board.comp;

/**
 * A heavily played comp's versions, one per source: the source's first board (listed, then any with numbers, as
 * MetaTFT's unlisted clusters are) whose own id is one of the comp's record ids, in the comp's order. Null when no
 * fetched source has one.
 * @param {{ name: string, boards: SourceBoard[], comps?: SourceBoard[] }[]} sources
 * @param {PlayedComp} entry
 * @param {(id: string) => string} keyOf
 */
function playedGroup(sources, entry, keyOf) {
  const versions = sources.flatMap((source) => {
    const pool = [...source.boards, ...(source.comps ?? [])];
    for (const id of entry.ids) {
      const board = pool.find((b) => refOf(b) === id);
      if (board) return [{ source: source.name, board }];
    }
    return [];
  });
  return versions.length ? { keys: unique(versions[0].board.units.map((u) => keyOf(u.unit))), versions } : null;
}

/**
 * A comp's voted play style (meta database `style`) in the parsed guide-style shape, the way the fetch script
 * writes a tactic guide's replacement style: fast-level with the voted level, or reroll with the carry's cost.
 * @param {{ family: "fast" | "reroll", level?: number }} style
 * @param {number | undefined} carryCost
 * @returns {ParsedStyle}
 */
function votedStyle(style, carryCost) {
  if (style.family === "fast") return { kind: "fast-level", ...(style.level ? { level: style.level } : {}) };
  return { kind: "reroll", ...(carryCost ? { carryCost } : {}) };
}

/**
 * A heavily played comp's guide with no difficulty takes the comp's voted one (the one its tile shows), naming the
 * sites that gave it; any other guide is kept as it is.
 * @param {SavedGuide} guide
 * @param {PlayedComp | null} comp
 */
function withVotedDifficulty(guide, comp) {
  if (guide.difficulty || !comp?.difficulty) return guide;
  return { ...guide, difficulty: comp.difficulty, ...(comp.difficultyFrom?.length ? { difficultyFrom: comp.difficultyFrom } : {}) };
}

/**
 * The guide facts a heavily played comp's board with no guide saves: the comp's voted style and difficulty, with
 * the sites that gave them, and nothing a guide alone gives (no early board, upgrades, carousel or augments).
 * @param {ParsedStyle | null} style
 * @param {PlayedComp} comp
 * @param {string[]} leftOut
 * @param {string} from the source whose board is saved
 */
function votedGuide(style, comp, leftOut, from) {
  return {
    from,
    style,
    difficulty: comp.difficulty ?? null,
    early: [],
    lateUpgrades: [],
    carousel: [],
    augmentKinds: [],
    leftOut,
    ...(style && comp.styleFrom?.length ? { styleFrom: comp.styleFrom } : {}),
    ...(comp.difficulty && comp.difficultyFrom?.length ? { difficultyFrom: comp.difficultyFrom } : {}),
  };
}
