/**
 * Pure helpers for `npm run fetch-meta-boards`: read each site's own data
 * into one plain board shape, then merge the boards the sites agree on.
 * No network and no files here, so tests can feed small made-up fixtures.
 *
 * A source board: { units: [{ unit, stars?, items, hex? }], carry, order }.
 * `unit`, `carry` and item ids are the game's api names, the same ids the
 * set catalogue (data/sets/<set>) uses. Only facts are read: which units,
 * which items on which unit, board positions. No text, names or tier labels.
 */

import { readMetaTft, readTacticsTools, readTftAcademy, METATFT_MIN_SHARE } from "./sources/fetched.mjs";
import { DIFFICULTIES, parseStyle, rerollLevelOf } from "./sources/record.mjs";

export { METATFT_MIN_SHARE, parseStyle, rerollLevelOf };

/** @typedef {{ unit: string, stars?: number, items: string[], hex?: { row: number, col: number } }} SourceUnit */
/**
 * A guide's structured facts (TFT Academy only), raw as the source gives them:
 * style string, difficulty word, early units (with the items they hold),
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
 * @typedef {{ order: number, carry: string, units: SourceUnit[], guide?: RawGuide, levelling?: string, stats?: SourceStats, comp?: string, within?: string }} SourceBoard
 */
/**
 * `boards`: the comps the site lists (they decide which boards are kept); `comps`: every comp with
 * numbers, listed or not (where a saved board's numbers are looked up; `boards` when absent).
 * `since`: the first day the site's numbers cover; `ranks`: the rank filter they use, as the site names it.
 * @typedef {{ sets: (string | number)[], patch: string | null, boards: SourceBoard[], comps?: SourceBoard[], totalGames?: number, since?: string | null, ranks?: string | null }} SourceRead
 */
/** @typedef {{ raw: string, kind: "fast-level" | "reroll" | "slow-roll" | "other", level?: number, carryCost?: number }} ParsedStyle */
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
/** Where a reroll level comes from when no source tags one: the level guide's level for the carry's cost. */
export const LEVEL_GUIDE_SOURCE = "data/levelling.json";
/** @typedef {{ unit: (id: string) => ({ key: string, cost: number, melee: boolean } | undefined), item: (id: string) => boolean }} BoardCatalog */

/** Two boards are the same when this share of their units (by unit name) overlap (Jaccard). */
export const SAME_BOARD_OVERLAP = 0.6;
/** A board is kept when at least this many sources show it. */
export const MIN_SOURCES = 2;
/**
 * At most this many boards are saved: a safety cap above what the sites
 * usually agree on (about 25 boards a patch) plus the fill below, so every
 * board seen on MIN_SOURCES sites is kept and the page groups them by play style.
 */
export const MAX_BOARDS = 40;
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

const unique = (list) => [...new Set(list)];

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
    const keys = ["comp", "carry", "units", "levelling", "stats"];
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
  // Augments the set data knows, the first MAX_AUGMENTS; an unknown id is dropped and reported.
  const augments = (raw.augments ?? []).filter((id) => {
    const known = typeof catalog.augment === "function" && catalog.augment(id);
    if (!known) onDroppedAugment(id);
    return known;
  }).slice(0, MAX_AUGMENTS);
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
 * is preferred: it carries board positions). `catalog` answers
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
 */
/**
 * @param {{ name: string, boards: SourceBoard[], comps?: SourceBoard[], totalGames?: number }[]} sources
 * @param {BoardCatalog} catalog
 * @param {{ overlap?: number, minSources?: number, max?: number, perStyle?: number, rollLevelFor?: (carryCost: number) => number | null, skip?: Record<string, string>, promote?: string[][] }} [options]
 * @returns {{ boards: MergedBoard[], dropped: { carry: string, seenOn: string[], reason: string }[], skipped: { id: string, reason: string }[], duplicates: number, filled: number, promoted: number, groups: number, seenOnEnough: number, droppedAugments: string[] }}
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
  const keptKeys = [];
  /** Saved boards that are not variants: { id, style, carry key, unit keys }. */
  const mains = [];
  /** Play styles with a saved board from MIN_SOURCES sites. */
  const sharedStyles = new Set();
  let duplicates = 0;
  let filled = 0;
  let promoted = 0;
  /** Groups saved as a board or left out by the skip list (a promotion never takes them again). */
  const settled = new Set();
  /** Guide ids whose board is saved or left out by the skip list. */
  const settledGuides = new Set();

  const consider = (group, filling, promoting = false) => {
    const seenOn = sources.map((s) => s.name).filter((name) => group.versions.some((v) => v.source === name));
    const chosen = sources
      .map((s) => group.versions.find((v) => v.source === s.name))
      .find((v) => v && usable(v.board) && (!filling || v.board.guide) && (!promoting || v.board.sourceId === promoting));
    if (!chosen) {
      if (!filling) dropped.push({ carry: group.versions[0].board.carry, seenOn, reason: "the carry is not in the set catalogue" });
      return;
    }
    const source = chosen.board;
    const leftOut = unique(source.units.filter((u) => !catalog.unit(u.unit)).map((u) => u.unit));
    const board = {
      ...source,
      units: source.units.filter((u) => catalog.unit(u.unit)).map((u) => ({ ...u, items: u.items.filter((id) => catalog.item(id)) })),
    };
    const tagged = group.versions.map((v) => ({ source: v.source, level: rerollLevelOf(v.board.levelling) })).find((v) => v.level !== null);
    const style = board.guide ? parseStyle(board.guide.style) : null;
    const guideLevel = !tagged && style?.kind === "reroll" && style.carryCost ? rollLevelFor(style.carryCost) : null;
    const rollLevel = tagged ?? (guideLevel ? { source: LEVEL_GUIDE_SOURCE, level: guideLevel } : null);
    const key = styleKey(style, rollLevel?.level);
    const carryKey = keyOf(board.carry);
    const unitKeys = unique(board.units.map((u) => keyOf(u.unit)));
    const main = mains.find((m) => m.style === key && m.carry === carryKey && unitKeys.filter((k) => m.units.includes(k)).length >= VARIANT_MIN_SHARED);
    const secondTake = keptKeys.some((keys) => jaccard(keys, group.keys) >= overlap);
    if (filling) {
      // Only new distinct boards, in styles boards from several sites already show, up to the per-style count.
      if (main || secondTake || !sharedStyles.has(key) || mains.filter((m) => m.style === key).length >= perStyle) return;
    } else if (secondTake && !main) {
      // A source can list two takes on one board; a later take that is no variant is the same board, so skip it.
      duplicates++;
      return;
    }
    const tank = board.units
      .filter((u) => u.unit !== board.carry && catalog.unit(u.unit)?.melee && u.items.length > 0)
      .sort((a, b) => (catalog.unit(b.unit)?.cost ?? 0) - (catalog.unit(a.unit)?.cost ?? 0))[0]?.unit;
    const keepItems = (unit) => Boolean(board.guide) || unit === board.carry || unit === tank;
    let id = board.carry.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    for (let n = 2; usedIds.has(id); n++) id = `${board.carry.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${n}`;
    usedIds.add(id);
    keptKeys.push(group.keys);
    settled.add(group);
    for (const v of group.versions) if (v.board.sourceId) settledGuides.add(v.board.sourceId);
    if (Object.hasOwn(skip, id)) {
      skipped.push({ id, reason: skip[id] });
      return;
    }
    if (!main) {
      mains.push({ id, style: key, carry: carryKey, units: unitKeys });
      if (!filling) sharedStyles.add(key);
    }
    if (filling) filled++;
    if (promoting) promoted++;
    boards.push({
      id,
      units: board.units.map((u) => ({
        unit: u.unit,
        ...(u.stars ? { stars: u.stars } : {}),
        items: keepItems(u.unit) ? u.items : [],
        ...(u.hex ? { hex: u.hex } : {}),
      })),
      carry: board.carry,
      seenOn,
      popularity: boards.length + 1,
      ...(board.guide ? { guide: resolveGuide(board.guide, board.units.map((u) => u.unit), leftOut, chosen.source, catalog, (aug) => droppedAugments.push(aug)) } : {}),
      ...(rollLevel ? { rollLevel: { level: rollLevel.level, from: rollLevel.source } } : {}),
      ...(main ? { variantOf: main.id } : {}),
    });
  };
  for (const group of kept) if (boards.length < max) consider(group, false);
  for (const group of fill) if (boards.length < max) consider(group, true);
  for (const guides of promote) {
    if (boards.length >= max || guides.some((id) => settledGuides.has(id))) continue;
    const group = groups.find((g) => !settled.has(g) && g.versions.some((v) => v.board.sourceId === guides[0]));
    if (group) consider(group, false, guides[0]);
  }
  return { boards, dropped, skipped, duplicates, filled, promoted, groups: groups.length, seenOnEnough: kept.length, droppedAugments };
}
