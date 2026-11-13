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

/** @typedef {{ unit: string, stars?: number, items: string[], hex?: { row: number, col: number } }} SourceUnit */
/**
 * A guide's structured facts (TFT Academy only), raw as the source gives them:
 * style string, difficulty word, early units (with the items they hold),
 * late upgrades (unit and what it replaces), carousel items, augment kinds, example augments (api ids, the main one first).
 * @typedef {{ style: string, difficulty: string, early: { unit: string, holdsItems: boolean, items?: string[] }[], late: { unit: string, predecessors: string[] }[], carousel: string[], augmentKinds: string[], augments?: string[] }} RawGuide
 */
/** How often a board was played on a stats site, as the site reports it: games and average place (1 to 8). */
/** @typedef {{ games: number, avgPlace: number }} SourceStats */
/** @typedef {{ order: number, carry: string, units: SourceUnit[], guide?: RawGuide, levelling?: string, stats?: SourceStats }} SourceBoard */
/** @typedef {{ sets: (string | number)[], patch: string | null, boards: SourceBoard[], totalGames?: number }} SourceRead */
/** @typedef {{ raw: string, kind: "fast-level" | "reroll" | "slow-roll" | "other", level?: number, carryCost?: number }} ParsedStyle */
/**
 * A kept board's guide facts, every unit and item resolved in the catalogue.
 * @typedef {{ from: string, style: ParsedStyle | null, difficulty: "EASY" | "MEDIUM" | "HARD" | null, early: { unit: string, holdsItems?: true, items?: string[] }[], lateUpgrades: ({ unit: string, replaces: string } | { unit: string, atLevel: number })[], carousel: string[], augmentKinds: string[], augments?: string[], leftOut: string[] }} SavedGuide
 */
/**
 * A saved board's play numbers from one stats site: games, that site's share of all its games
 * (0..1, four decimals) and average place (two decimals). Plain facts; the page's labels are worked out from them.
 * @typedef {{ from: string, games: number, share: number, avgPlace: number }} SavedStats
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
/** MetaTFT lists many small clusters; ignore those played in under this share of games. */
export const METATFT_MIN_SHARE = 0.01;
/** Most items a unit holds. */
const MAX_ITEMS = 3;
/** Example augments saved per board. */
export const MAX_AUGMENTS = 5;
/** Board width in spaces (TFT Academy numbers spaces 0..27, row by row, front row first). */
const BOARD_COLS = 7;
const BOARD_ROWS = 4;

/**
 * SvelteKit's `__data.json` stores each page node as one flat array where
 * objects and arrays hold indexes into that array (the "devalue" format).
 * This rebuilds the plain value. Only plain JSON values are supported.
 */
export function unflattenDevalue(values) {
  if (!Array.isArray(values) || values.length === 0) return undefined;
  const done = new Map();
  const hydrate = (index) => {
    if (index === -1) return undefined;
    if (index < 0) return null;
    if (done.has(index)) return done.get(index);
    const value = values[index];
    if (value === null || typeof value !== "object") {
      done.set(index, value);
      return value;
    }
    if (Array.isArray(value)) {
      // Typed values (dates, maps) start with a type name; keep them as they are.
      if (typeof value[0] === "string") {
        done.set(index, value);
        return value;
      }
      const list = [];
      done.set(index, list);
      for (const i of value) list.push(hydrate(i));
      return list;
    }
    const object = {};
    done.set(index, object);
    for (const [key, i] of Object.entries(value)) object[key] = hydrate(i);
    return object;
  };
  return hydrate(0);
}

const unique = (list) => [...new Set(list)];
const itemsOf = (list) => (Array.isArray(list) ? list.filter((id) => typeof id === "string").slice(0, MAX_ITEMS) : []);

/**
 * Reads a TFT Academy style string into a plain form. Known shapes:
 * "4-Cost Fast 8" and "Fast 9" (save gold, level up early, reroll at that
 * level: fast-level), "2-Cost Reroll" (stay low and reroll for 3-stars:
 * reroll), "Slow Roll 7" / "3-Cost Slow Roll" (slow-roll). Anything else
 * ("Lose Streak", "") is kind "other"; null for an empty string.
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
  if ((m = /^Fast\s+(\d+)$/i.exec(rest))) return { raw: text, kind: "fast-level", level: Number(m[1]), ...carryCost };
  if (/^Reroll$/i.test(rest)) return { raw: text, kind: "reroll", ...carryCost };
  if ((m = /^Slow\s*Roll(?:\s+(\d+))?$/i.exec(rest))) return { raw: text, kind: "slow-roll", ...(m[1] ? { level: Number(m[1]) } : {}), ...carryCost };
  return { raw: text, kind: "other" };
}

/** MetaTFT's `levelling` tag: "lvl 7" is the level the comp rerolls at; "Fast 8" and "Standard" give no reroll level. */
export function rerollLevelOf(levelling) {
  const m = /^lvl\s+(\d+)$/i.exec(typeof levelling === "string" ? levelling.trim() : "");
  return m ? Number(m[1]) : null;
}

const DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
const FLEX = /^TFT_Flex_Lv(\d+)$/;

/** TFT Academy guide order: their tier letter (not kept), then their own position. */
const TIER_ORDER = ["S", "A", "B", "C", "D"];
const tierIndex = (tier) => {
  const i = TIER_ORDER.indexOf(tier);
  return i === -1 ? TIER_ORDER.length : i;
};

/**
 * TFT Academy: the comps page's `__data.json`. Each public guide has a
 * `finalComp` (units with stars, items and a `boardIndex` 0..27) and a
 * `mainChampion`. Returns { set, patch, boards }.
 */
/** @returns {SourceRead} */
export function fromTftAcademy(dataJson) {
  const nodes = (dataJson?.nodes ?? []).map((node) => (node?.type === "data" ? unflattenDevalue(node.data) : null));
  const patch = nodes.find((n) => typeof n?.patch === "string")?.patch ?? null;
  const guides = nodes.find((n) => Array.isArray(n?.guides))?.guides ?? [];
  const sets = unique(guides.map((g) => g?.set).filter((s) => typeof s === "number"));
  const boards = guides
    .filter((g) => g && g.isPublic !== false && Array.isArray(g.finalComp) && g.mainChampion?.apiName)
    .map((g, i) => ({ g, i }))
    .sort((a, b) => tierIndex(a.g.tier) - tierIndex(b.g.tier) || (a.g.displayIndex ?? a.i) - (b.g.displayIndex ?? b.i))
    .map(({ g }, order) => ({
      order,
      carry: g.mainChampion.apiName,
      units: g.finalComp
        .filter((u) => typeof u?.apiName === "string")
        .map((u) => {
          const index = Number.isInteger(u.boardIndex) ? u.boardIndex : null;
          const hex =
            index !== null && index >= 0 && index < BOARD_COLS * BOARD_ROWS
              ? { row: Math.floor(index / BOARD_COLS), col: index % BOARD_COLS }
              : undefined;
          return {
            unit: u.apiName,
            ...(typeof u.stars === "number" && u.stars > 1 ? { stars: u.stars } : {}),
            items: itemsOf(u.items),
            ...(hex ? { hex } : {}),
          };
        }),
      guide: {
        style: typeof g.style === "string" ? g.style : "",
        difficulty: typeof g.difficulty === "string" ? g.difficulty : "",
        early: (Array.isArray(g.earlyComp) ? g.earlyComp : [])
          .filter((u) => typeof u?.apiName === "string")
          .map((u) => ({ unit: u.apiName, holdsItems: Array.isArray(u.items) && u.items.length > 0, items: itemsOf(u.items) })),
        late: (Array.isArray(g.maxCap) ? g.maxCap : [])
          .filter((u) => typeof u?.apiName === "string")
          .map((u) => ({ unit: u.apiName, predecessors: Array.isArray(u.predecessors) ? u.predecessors.filter((x) => typeof x === "string") : [] })),
        carousel: (Array.isArray(g.carousel) ? g.carousel : []).map((c) => c?.apiName).filter((id) => typeof id === "string"),
        augmentKinds: (Array.isArray(g.augmentTypes) ? g.augmentTypes : []).filter((k) => typeof k === "string"),
        // Example augments: the main one first, then the guide's order, leaving out disabled ones.
        augments: unique(
          [g.mainAugment, ...(Array.isArray(g.augments) ? g.augments : [])]
            .filter((a) => a && typeof a.apiName === "string" && a.disabled !== true)
            .map((a) => a.apiName),
        ),
      },
    }));
  return { sets, patch, boards };
}

/** A source board's play numbers, when the site gives both as numbers. */
const statsOf = (games, avgPlace) =>
  typeof games === "number" && games > 0 && typeof avgPlace === "number" && avgPlace >= 1 && avgPlace <= 8 ? { stats: { games, avgPlace } } : {};

/**
 * MetaTFT: the `comps_data` JSON their comps page loads. Each cluster has
 * `units_string`, its play count and average place, and `builds` (a unit
 * with its most played items, most played first). Clusters under
 * METATFT_MIN_SHARE of games are left out; the rest are ordered by average
 * place, as the site orders them. The carry is the unit of the first build.
 * Each board keeps its games and average place (`stats`); `totalGames` is
 * the sum over every cluster, for the board's share.
 */
/** @returns {SourceRead} */
export function fromMetaTft(json) {
  const data = json?.results?.data ?? {};
  const set = String(data.tft_set ?? json?.tft_set ?? "");
  const clusters = Object.values(data.cluster_details ?? {}).filter((c) => c && typeof c.units_string === "string");
  const total = clusters.reduce((sum, c) => sum + (c.overall?.count ?? 0), 0);
  const boards = clusters
    .filter((c) => total > 0 && (c.overall?.count ?? 0) / total >= METATFT_MIN_SHARE)
    .sort((a, b) => (a.overall?.avg ?? 9) - (b.overall?.avg ?? 9))
    .flatMap((c) => {
      const units = c.units_string.split(",").map((s) => s.trim()).filter(Boolean);
      const builds = Array.isArray(c.builds) ? c.builds.filter((b) => units.includes(b?.unit)) : [];
      if (units.length === 0 || builds.length === 0) return [];
      const itemsFor = new Map();
      for (const b of builds) if (!itemsFor.has(b.unit)) itemsFor.set(b.unit, itemsOf(b.buildName));
      return [
        {
          carry: builds[0].unit,
          units: units.map((unit) => ({ unit, items: itemsFor.get(unit) ?? [] })),
          ...(typeof c.levelling === "string" ? { levelling: c.levelling } : {}),
          ...statsOf(c.overall?.count, c.overall?.avg),
        },
      ];
    })
    .map((board, order) => ({ order, ...board }));
  return { sets: set ? [set] : [], patch: null, boards, ...(total > 0 ? { totalGames: total } : {}) };
}

/**
 * tactics.tools: the team compositions page's `__NEXT_DATA__`. Each group
 * (and each of its sub-groups) has `comps` (the most played exact teams),
 * `carryUnits` (most likely carry first) and `unitItems` (unit and item
 * play counts). The board is the most played exact team, in the page's own
 * order, with the group's games and average place (`stats`); `totalGames` is
 * the page's count over all groups. Returns { sets, patch, boards, totalGames }.
 */
/** @returns {SourceRead} */
export function fromTacticsTools(nextData) {
  const props = nextData?.props?.pageProps ?? {};
  const rawPatch = props.aperture?.patch?._0;
  // The page's patch number is like 16220 for patch 16.22.
  const patch = typeof rawPatch === "number" ? `${Math.floor(rawPatch / 1000)}.${Math.floor((rawPatch % 1000) / 10)}` : null;
  const groups = [];
  for (const group of props.initialData?.groups ?? []) {
    if (group?.full) groups.push(group.full);
    for (const child of group?.children ?? []) if (child?.comps) groups.push(child);
  }
  const sets = unique(groups.map((g) => /TFTSet\d+/.exec(g.code ?? "")?.[0]).filter(Boolean));
  const boards = groups
    .flatMap((g) => {
      const team = g.comps?.[0]?.units;
      if (!Array.isArray(team) || team.length === 0) return [];
      const carry = (g.carryUnits ?? []).map((c) => c?.[0]).find((id) => team.includes(id)) ?? null;
      if (!carry) return [];
      const itemsFor = new Map();
      for (const entry of [...(g.unitItems ?? [])].sort((a, b) => (b.count ?? 0) - (a.count ?? 0))) {
        if (!team.includes(entry?.unitId) || typeof entry.itemId !== "string") continue;
        const list = itemsFor.get(entry.unitId) ?? [];
        if (list.length < MAX_ITEMS && !list.includes(entry.itemId)) list.push(entry.itemId);
        itemsFor.set(entry.unitId, list);
      }
      return [{ carry, units: team.map((unit) => ({ unit, items: itemsFor.get(unit) ?? [] })), ...statsOf(g.count, g.place) }];
    })
    .map((board, order) => ({ order, ...board }));
  const total = props.initialData?.count;
  return { sets, patch, boards, ...(typeof total === "number" && total > 0 ? { totalGames: total } : {}) };
}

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

/** Rounds to `places` decimals. */
const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;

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
 * level guide in data/levelling.json). Each board saves the play numbers of
 * the versions that give them (`stats`: games, share of that site's games,
 * average place). A board with the same carry and play style as an earlier
 * saved board that is not itself a variant, sharing VARIANT_MIN_SHARED
 * units or more, is saved with `variantOf` = that board's id. A kept group
 * that overlaps an earlier kept one as much (two takes on one board) and is
 * not a variant is skipped and counted in `duplicates`. A board whose id
 * is in `skip` (id -> reason: a card that fails the page's checks, kept by
 * hand in data/sets/<set>/meta-boards-skip.json) is left out and listed in
 * `skipped`; it keeps its id, so the others' ids do not move.
 */
/**
 * @param {{ name: string, boards: SourceBoard[], totalGames?: number }[]} sources
 * @param {BoardCatalog} catalog
 * @param {{ overlap?: number, minSources?: number, max?: number, perStyle?: number, rollLevelFor?: (carryCost: number) => number | null, skip?: Record<string, string> }} [options]
 * @returns {{ boards: MergedBoard[], dropped: { carry: string, seenOn: string[], reason: string }[], skipped: { id: string, reason: string }[], duplicates: number, filled: number, groups: number, seenOnEnough: number, droppedAugments: string[] }}
 */
export function mergeBoards(
  sources,
  catalog,
  { overlap = SAME_BOARD_OVERLAP, minSources = MIN_SOURCES, max = MAX_BOARDS, perStyle = MIN_PER_STYLE, rollLevelFor = () => null, skip = {} } = {},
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
  const totals = new Map(sources.map((s) => [s.name, s.totalGames]));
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

  const consider = (group, filling) => {
    const seenOn = sources.map((s) => s.name).filter((name) => group.versions.some((v) => v.source === name));
    const chosen = sources
      .map((s) => group.versions.find((v) => v.source === s.name))
      .find((v) => v && usable(v.board) && (!filling || v.board.guide));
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
    if (Object.hasOwn(skip, id)) {
      skipped.push({ id, reason: skip[id] });
      return;
    }
    const stats = sources.flatMap((s) => {
      const v = group.versions.find((x) => x.source === s.name);
      const total = totals.get(s.name);
      if (!v?.board.stats || !total) return [];
      const { games, avgPlace } = v.board.stats;
      return [{ from: s.name, games, share: round(games / total, 4), avgPlace: round(avgPlace, 2) }];
    });
    if (!main) {
      mains.push({ id, style: key, carry: carryKey, units: unitKeys });
      if (!filling) sharedStyles.add(key);
    }
    if (filling) filled++;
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
      ...(stats.length > 0 ? { stats } : {}),
    });
  };
  for (const group of kept) if (boards.length < max) consider(group, false);
  for (const group of fill) if (boards.length < max) consider(group, true);
  return { boards, dropped, skipped, duplicates, filled, groups: groups.length, seenOnEnough: kept.length, droppedAugments };
}
