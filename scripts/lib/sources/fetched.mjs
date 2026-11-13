/**
 * Readers for the three sites `npm run fetch-meta-boards` reads itself: each
 * turns the data the site's own page loads into the common record shape
 * (./record.mjs). Pure: the fetch script passes the raw text or JSON in.
 */
import { DIFFICULTIES, difficultyOf, itemsOf, parseStyle, statsOf, styleOfLevelling, unique } from "./record.mjs";

/** @typedef {import("./record.mjs").SourceComp} SourceComp */
/** @typedef {import("./record.mjs").SourceResult} SourceResult */

/** Board width in spaces (TFT Academy numbers spaces 0..27, row by row, front row first). */
const BOARD_COLS = 7;
const BOARD_ROWS = 4;
/** MetaTFT lists many small clusters; its comps page shows those played in at least this share of games. */
export const METATFT_MIN_SHARE = 0.01;
/** An emblem used in at least this share of a stats comp's games is saved as an emblem fact. */
export const EMBLEM_SHARE_FLOOR = 0.05;
/** MetaTFT's per-item and per-build placements are kept for items and builds seen in at least this many games. */
export const CONDITIONAL_MIN_GAMES = 500;
/** Without a catalogue, an item counts as an emblem when its id says so. */
const defaultIsEmblem = (id) => /Emblem/i.test(String(id));

/**
 * TFT Academy guide order, as the existing card selection uses it (scripts/lib/meta-boards.mjs `mergeBoards`
 * prefers boards a site shows earlier): the site's tier letter, then its own position. The letter only orders
 * the guides; it is never saved or shown, and the consensus ranking never reads `order`.
 */
const TIER_ORDER = ["S", "A", "B", "C", "D"];
const tierIndex = (tier) => {
  const i = TIER_ORDER.indexOf(tier);
  return i === -1 ? TIER_ORDER.length : i;
};

/**
 * TFT Academy: the comps page itself. The page carries its guides inline, as
 * the answer to its own `/api/tierlist/comps` request (a SvelteKit
 * `data-sveltekit-fetched` script), and its patch in its start data. Each
 * public guide has a `finalComp` (units with stars, items and a `boardIndex`
 * 0..27) and a `mainChampion`; its style, difficulty, early board, late
 * upgrades, carousel, augment kinds and example augments are kept raw in
 * `guide`, its title in `originalName`. No numbers.
 * @returns {SourceResult}
 */
export function readTftAcademy(html) {
  const text = String(html ?? "");
  const fetched = [...text.matchAll(/<script\b[^>]*\bdata-sveltekit-fetched\b[^>]*\bdata-url="([^"]*)"[^>]*>([\s\S]*?)<\/script>/g)].find((m) =>
    m[1].startsWith("/api/tierlist/comps"),
  );
  if (!fetched) throw new Error("the page no longer carries its guides inline");
  const response = JSON.parse(fetched[2]);
  const body = typeof response?.body === "string" ? JSON.parse(response.body) : response?.body;
  const guides = Array.isArray(body?.guides) ? body.guides : [];
  const patch = /\bpatch"?\s*:\s*"(\d+\.\d+)"/.exec(text)?.[1] ?? null;
  const sets = unique(guides.map((g) => g?.set).filter((s) => typeof s === "number"));
  const records = guides
    .filter((g) => g && g.isPublic !== false && Array.isArray(g.finalComp) && g.mainChampion?.apiName)
    .map((g, i) => ({ g, i }))
    .sort((a, b) => tierIndex(a.g.tier) - tierIndex(b.g.tier) || (a.g.displayIndex ?? a.i) - (b.g.displayIndex ?? b.i))
    .map(({ g, i }, order) => {
      const guide = {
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
      };
      /** @type {SourceComp} */
      const record = {
        source: "tftacademy",
        sourceId: typeof g.id === "string" ? g.id : `guide-${i}`,
        originalName: typeof g.title === "string" ? g.title : null,
        order,
        listed: true,
        carry: g.mainChampion.apiName,
        units: g.finalComp
          .filter((u) => typeof u?.apiName === "string")
          .map((u) => {
            const index = Number.isInteger(u.boardIndex) ? u.boardIndex : null;
            const hex = index !== null && index >= 0 && index < BOARD_COLS * BOARD_ROWS ? { row: Math.floor(index / BOARD_COLS), col: index % BOARD_COLS } : undefined;
            return { unit: u.apiName, ...(typeof u.stars === "number" && u.stars > 1 ? { stars: u.stars } : {}), items: itemsOf(u.items), ...(hex ? { hex } : {}) };
          }),
        style: parseStyle(guide.style),
        difficulty: DIFFICULTIES.includes(guide.difficulty) ? difficultyOf(guide.difficulty) : null,
        emblems: [],
        guide,
      };
      return record;
    });
  return { sets, patch, completeList: true, records, unresolved: [] };
}

/**
 * MetaTFT's `comps_stats` (current patch): each cluster's placements, 1st to
 * 8th, then the total. Returns cluster id -> games, average place, 1st and
 * top-4 rates; a cluster whose counts do not add up is left out.
 */
function metaTftNumbers(statsJson) {
  const numbers = new Map();
  for (const row of statsJson?.results ?? []) {
    const places = row?.places;
    if (!row?.cluster || !Array.isArray(places) || places.length !== 9 || !places.every((n) => Number.isInteger(n) && n >= 0)) continue;
    const games = places[8];
    if (games <= 0 || games !== row.count || places.slice(0, 8).reduce((sum, n) => sum + n, 0) !== games) continue;
    const avgPlace = places.slice(0, 8).reduce((sum, n, i) => sum + n * (i + 1), 0) / games;
    numbers.set(String(row.cluster), statsOf(games, avgPlace, places[0], places[0] + places[1] + places[2] + places[3]).stats);
  }
  return numbers;
}

/**
 * MetaTFT's placements under a condition, over `comps_data`'s own window (its last few days, not the whole
 * patch, so they are compared only with the same window's `overall`): the cluster's games and average place
 * (`overall`), each item's (`build_items`: how many copies were on its boards, their average place, and
 * copies per game as `share`, which passes 1 when boards often hold two) and
 * each unit's full builds (`builds`: the unit holding exactly those items). Kept raw as facts, for items
 * and builds seen in CONDITIONAL_MIN_GAMES games or more; none when the cluster gives no overall numbers.
 */
function conditionalOf(c) {
  const overall = c.overall;
  if (!(typeof overall?.count === "number" && overall.count > 0 && typeof overall.avg === "number")) return {};
  const items = Object.values(c.build_items ?? {})
    .filter((x) => typeof x?.itemNames === "string" && typeof x.count === "number" && x.count >= CONDITIONAL_MIN_GAMES && typeof x.avg === "number")
    .map((x) => ({ item: x.itemNames, count: x.count, avgPlace: x.avg, ...(typeof x.pcnt === "number" ? { share: Math.round(x.pcnt * 10000) / 10000 } : {}) }));
  const builds = (Array.isArray(c.builds) ? c.builds : [])
    .filter((b) => typeof b?.unit === "string" && Array.isArray(b.buildName) && b.buildName.length > 0 && typeof b.count === "number" && b.count >= CONDITIONAL_MIN_GAMES && typeof b.avg === "number")
    .map((b) => ({ unit: b.unit, items: b.buildName.filter((id) => typeof id === "string"), games: b.count, avgPlace: b.avg }));
  const days = (Array.isArray(c.trends) ? c.trends : []).map((t) => (typeof t?.day === "string" ? t.day.slice(0, 10) : null)).filter(Boolean).sort();
  return { conditional: { games: overall.count, avgPlace: overall.avg, ...(days.length ? { from: days[0], to: days[days.length - 1] } : {}), items, builds } };
}

/**
 * MetaTFT: the `comps_data` JSON their comps page loads, and its numbers
 * from `comps_stats` for the current patch. Every cluster becomes a record:
 * `units_string` (the board), `builds` (a unit with its most played items,
 * most played first; the carry is the unit of the first build), `levelling`
 * ("lvl 7", "Fast 8": the play style), `build_items` (emblems used in at
 * least EMBLEM_SHARE_FLOOR of its games, with that share), `name_string`
 * (the site's own name, kept for reference) and its whole-patch numbers from
 * `comps_stats`. `listed`: played in at least METATFT_MIN_SHARE of
 * `comps_data`'s games (a rolling window of a few days), as the site's list;
 * listed clusters are ordered by the site's average place, then the rest.
 * The cluster's numeric `difficulty` is a score, not the page's word, and is
 * not read. The two answers must come from the same clustering run.
 * @param {{ isEmblem?: (id: string) => boolean }} [ctx]
 * @returns {SourceResult}
 */
export function readMetaTft(json, statsJson, { isEmblem = defaultIsEmblem } = {}) {
  const data = json?.results?.data ?? {};
  const set = String(data.tft_set ?? json?.tft_set ?? "");
  const run = json?.cluster_id ?? data.cluster_id;
  if (run !== undefined && statsJson?.cluster_id !== undefined && String(run) !== String(statsJson.cluster_id)) {
    throw new Error(`its comps (clustering run ${run}) and its numbers (run ${statsJson.cluster_id}) do not match`);
  }
  const numbers = metaTftNumbers(statsJson);
  const clusters = Object.entries(data.cluster_details ?? {})
    .map(([id, c]) => ({ id: String(c?.Cluster ?? id), c }))
    .filter(({ c }) => c && typeof c.units_string === "string");
  const listedTotal = clusters.reduce((sum, { c }) => sum + (c.overall?.count ?? 0), 0);
  const entries = clusters.flatMap(({ id, c }, index) => {
    const units = c.units_string.split(",").map((s) => s.trim()).filter(Boolean);
    const builds = Array.isArray(c.builds) ? c.builds.filter((b) => units.includes(b?.unit)) : [];
    if (units.length === 0 || builds.length === 0) return [];
    const itemsFor = new Map();
    for (const b of builds) if (!itemsFor.has(b.unit)) itemsFor.set(b.unit, itemsOf(b.buildName));
    const stats = numbers.get(id);
    const emblems = Object.values(c.build_items ?? {})
      .filter((x) => typeof x?.itemNames === "string" && isEmblem(x.itemNames) && typeof x.pcnt === "number" && x.pcnt >= EMBLEM_SHARE_FLOOR)
      .sort((a, b) => b.pcnt - a.pcnt)
      .map((x) => ({ item: x.itemNames, share: Math.round(x.pcnt * 100) / 100 }));
    return [
      {
        index,
        listed: listedTotal > 0 && (c.overall?.count ?? 0) / listedTotal >= METATFT_MIN_SHARE,
        siteAvg: c.overall?.avg ?? 9,
        record: {
          source: "metatft",
          sourceId: id,
          originalName: typeof c.name_string === "string" ? c.name_string : null,
          carry: builds[0].unit,
          units: units.map((unit) => ({ unit, items: itemsFor.get(unit) ?? [] })),
          style: styleOfLevelling(c.levelling),
          difficulty: null,
          emblems,
          ...(typeof c.levelling === "string" ? { levelling: c.levelling } : {}),
          ...(stats ? { stats } : {}),
          ...conditionalOf(c),
        },
      },
    ];
  });
  const listed = entries.filter((e) => e.listed).sort((a, b) => a.siteAvg - b.siteAvg);
  const rest = entries.filter((e) => !e.listed);
  /** @type {SourceComp[]} */
  const records = [...listed, ...rest].map((e, order) => ({ ...e.record, order, listed: e.listed }));
  const total = [...numbers.values()].reduce((sum, n) => sum + n.games, 0);
  return {
    sets: set ? [set] : [],
    patch: null,
    completeList: true,
    records,
    ...(total > 0 ? { totalGames: total } : {}),
    ranks: typeof statsJson?.filter_adjustment?.rank_filter === "string" ? statsJson.filter_adjustment.rank_filter : null,
    unresolved: [],
  };
}

/**
 * tactics.tools: the team compositions page's `__NEXT_DATA__`. Each group
 * (and each of its sub-groups) becomes a record: the most played exact team
 * (`comps[0]`), the likeliest carry on it (`carryUnits`), each unit's most
 * played items (`unitItems`), the group's games, average place and 1st and
 * top-4 rates, its code (`sourceId`) and, for a sub-group, the group holding
 * it (`within`). `emblemShare`: the share of its games with an emblem
 * (`countSingleSpat` / `count`). The page carries only its first few groups
 * inline (the rest of its list loads later in the browser), so the list is
 * not complete. `since`: the first day its groups have numbers for.
 * @returns {SourceResult & { records: (SourceComp & { emblemShare?: number })[] }}
 */
export function readTacticsTools(nextData) {
  const props = nextData?.props?.pageProps ?? {};
  const rawPatch = props.aperture?.patch?._0;
  // The page's patch number is like 16220 for patch 16.22.
  const patch = typeof rawPatch === "number" ? `${Math.floor(rawPatch / 1000)}.${Math.floor((rawPatch % 1000) / 10)}` : null;
  const groups = [];
  for (const group of props.initialData?.groups ?? []) {
    if (group?.full) groups.push(group.full);
    // A sub-group's games are part of its group's: remember which group holds it.
    const parent = typeof group?.full?.code === "string" ? group.full.code : null;
    for (const child of group?.children ?? []) if (child?.comps) groups.push(parent ? { ...child, within: parent } : child);
  }
  const sets = unique(groups.map((g) => /TFTSet\d+/.exec(g.code ?? "")?.[0]).filter(Boolean));
  const records = groups
    .flatMap((g, i) => {
      const team = g.comps?.[0]?.units;
      if (!Array.isArray(team) || team.length === 0) return [];
      const carry = (g.carryUnits ?? []).map((c) => c?.[0]).find((id) => team.includes(id)) ?? null;
      if (!carry) return [];
      const itemsFor = new Map();
      for (const entry of [...(g.unitItems ?? [])].sort((a, b) => (b.count ?? 0) - (a.count ?? 0))) {
        if (!team.includes(entry?.unitId) || typeof entry.itemId !== "string") continue;
        const list = itemsFor.get(entry.unitId) ?? [];
        if (list.length < 3 && !list.includes(entry.itemId)) list.push(entry.itemId);
        itemsFor.set(entry.unitId, list);
      }
      const emblemShare = typeof g.countSingleSpat === "number" && typeof g.count === "number" && g.count > 0 ? Math.round((g.countSingleSpat / g.count) * 100) / 100 : undefined;
      return [
        {
          source: "tactics",
          sourceId: typeof g.code === "string" ? g.code : `group-${i}`,
          originalName: null,
          listed: true,
          carry,
          units: team.map((unit) => ({ unit, items: itemsFor.get(unit) ?? [] })),
          style: null,
          difficulty: null,
          emblems: [],
          ...(g.within ? { within: g.within } : {}),
          ...(emblemShare !== undefined ? { emblemShare } : {}),
          ...statsOf(g.count, g.place, g.win, g.top4),
        },
      ];
    })
    .map((record, order) => ({ ...record, order }));
  const total = props.initialData?.count;
  const days = groups.flatMap((g) => (Array.isArray(g.dateStats) ? g.dateStats.map((d) => d?.[0]) : [])).filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d));
  const since = days.length > 0 ? days.sort()[0] : null;
  return { sets, patch, completeList: false, records, ...(typeof total === "number" && total > 0 ? { totalGames: total } : {}), since, unresolved: [] };
}
