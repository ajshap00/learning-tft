/**
 * Builds data/sets/<set>/meta-comps.json, the meta database: every unique
 * comp across every source (scripts/lib/comp-match.mjs), each with every
 * source's record of it (the site's own name kept for reference only, its
 * board, style, difficulty, emblem facts, dependency tags and play numbers),
 * plus each comp's numbers per stats site (`numbers`: that site's records of
 * it joined, the shape meta-boards.json's `stats` has), so the page can
 * compare a comp with the rest of the same site (lib/boards/consensus.ts).
 * Facts only: the page's judgements
 * (normalising, ranking, labels) are worked out from this file by the rules
 * in config/boards.ts. Pure.
 */
import { compIds, familyOf, linkBoards, matchComps } from "./comp-match.mjs";

const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;

/**
 * @param {{
 *   results: { reader: { id: string, site: string, kind: string, how: string }, result: import("./sources/record.mjs").SourceResult, meta?: object }[],
 *   catalog: import("./comp-match.mjs").MatchCatalog,
 *   boards: { id: string, units: { unit: string }[], seenOn: string[], guide?: { from: string } }[],
 *   patch: string, checkedOn: string,
 * }} input
 */
export function buildCompsFile({ results, catalog, boards, patch, checkedOn }) {
  const readers = Object.fromEntries(results.map(({ reader }) => [reader.id, { site: reader.site, kind: reader.kind }]));
  const totals = Object.fromEntries(results.map(({ reader, result }) => [reader.id, result.totalGames ?? null]));
  const records = results.flatMap(({ reader, result }) =>
    result.records.map((r) => ({
      ...r,
      ...(r.stats && totals[reader.id] ? { stats: { ...r.stats, share: round(r.stats.games / totals[reader.id], 4) } } : {}),
    })),
  );
  const { comps, unplaced } = matchComps(records, catalog, readers);
  const ids = compIds(comps, catalog);
  const links = linkBoards(boards, comps, catalog, readers);
  // A comp two saved boards point at keeps the first (in saved order) as `boardId`, the rest in `alsoBoards`.
  const boardsFor = new Map();
  for (const b of boards) if (links[b.id] !== undefined) boardsFor.set(links[b.id], [...(boardsFor.get(links[b.id]) ?? []), b.id]);
  const round4 = (r) =>
    r.stats
      ? {
          ...r,
          stats: {
            games: r.stats.games,
            ...(r.stats.share !== undefined ? { share: r.stats.share } : {}),
            avgPlace: round(r.stats.avgPlace, 3),
            ...(r.stats.winRate !== undefined ? { winRate: round(r.stats.winRate, 4) } : {}),
            ...(r.stats.top4Rate !== undefined ? { top4Rate: round(r.stats.top4Rate, 4) } : {}),
          },
        }
      : r;
  const sourceList = results.map(({ reader, result, meta }) => ({
      id: reader.id,
      site: reader.site,
      kind: reader.kind,
      how: reader.how,
      completeList: result.completeList,
      records: result.records.length,
      ...(result.totalGames ? { totalGames: result.totalGames } : {}),
      ...(result.patch ? { patch: result.patch } : {}),
      ...(result.clientVersion ? { clientVersion: result.clientVersion } : {}),
      ...(result.since ? { since: result.since } : {}),
      ...(result.ranks ? { ranks: result.ranks } : {}),
      ...(meta ?? {}),
    }));
  return {
    checkedOn,
    patch,
    sources: sourceList,
    comps: comps.map((c, i) => {
      const [boardId = null, ...alsoBoards] = boardsFor.get(i) ?? [];
      const records = c.records.map(round4);
      const numbers = boardStatsFromComp({ records }, sourceList);
      return { id: ids[i], boardId, ...(alsoBoards.length ? { alsoBoards } : {}), ...c, listedOn: listedOn(records, readers), ...(numbers.length ? { numbers } : {}), records };
    }),
    ...(unplaced.length ? { unplaced: unplaced.map((r) => ({ source: r.source, sourceId: r.sourceId, units: r.units.map((u) => u.unit) })) } : {}),
    unresolved: [...new Set(results.flatMap(({ reader, result }) => result.unresolved.map((u) => `${reader.id}: ${u}`)))],
  };
}

/**
 * The owner's required-emblem flags (data/sets/<set>/meta-boards-owner.json `boards[id].emblemRequired`): on the
 * comp linked to that board, each stats record that sees the emblem gets `required: true` with
 * `requiredBy: "owner"`. The Requires rule (lib/boards/requirements.ts) still needs that record's share, so a
 * flag on an emblem the stats no longer show labels nothing. Returns a line per flag set. Changes `file` in place.
 * @param {{ comps: { boardId: string | null, alsoBoards?: string[], records: { stats?: object, emblems: { item: string, share?: number, required?: true, requiredBy?: string }[] }[] }[] }} file
 * @param {Record<string, { emblemRequired?: string[] }>} [rulings]
 */
export function ownerEmblemFlags(file, rulings = {}) {
  const out = [];
  for (const [boardId, rule] of Object.entries(rulings)) {
    for (const item of rule.emblemRequired ?? []) {
      const comp = file.comps.find((c) => c.boardId === boardId || c.alsoBoards?.includes(boardId));
      const seen = (comp?.records ?? []).filter((r) => r.stats).flatMap((r) => r.emblems.filter((e) => e.item === item));
      for (const e of seen) Object.assign(e, { required: true, requiredBy: "owner" });
      out.push(seen.length ? `${boardId} requires ${item} (flagged on ${seen.length} stats record${seen.length > 1 ? "s" : ""})` : `${boardId}: no stats record of its comp sees ${item}, so it is not flagged`);
    }
  }
  return out;
}

/**
 * A saved board's play numbers (meta-boards.json `stats`, the shape lib/boards/strength.ts reads), from the
 * meta database comp it links to (`boardId`), one entry per stats site in `sites` order: that site's records
 * of the comp joined (games summed, average place and rates weighted by games), so both files tell the same
 * story. `comp`: the site's comp ids ("+" between twins); `within`: a lone tactics.tools sub-group's group;
 * `overlap`: the joined records' best unit overlap with the comp's standing board. Empty when the comp has no
 * numbers. Pure.
 * @param {{ records: { source: string, sourceId: string, within?: string, overlap?: number, stats?: { games: number, avgPlace: number, winRate?: number, top4Rate?: number } }[] }} comp
 * @param {{ id: string, site: string, kind: string, totalGames?: number }[]} sources the database's `sources`
 */
export function boardStatsFromComp(comp, sources) {
  const out = [];
  for (const source of sources.filter((s) => s.kind === "stats")) {
    const recs = comp.records.filter((r) => r.source === source.id && r.stats);
    if (recs.length === 0) continue;
    const games = recs.reduce((sum, r) => sum + r.stats.games, 0);
    const mean = (field) => {
      const withField = recs.filter((r) => typeof r.stats[field] === "number");
      const g = withField.reduce((sum, r) => sum + r.stats.games, 0);
      return withField.length === recs.length && g > 0 ? withField.reduce((sum, r) => sum + r.stats[field] * r.stats.games, 0) / g : undefined;
    };
    const winRate = mean("winRate");
    const top4Rate = mean("top4Rate");
    out.push({
      from: source.site,
      comp: recs.map((r) => r.sourceId).join("+"),
      ...(recs.length === 1 && recs[0].within ? { within: recs[0].within } : {}),
      overlap: Math.max(...recs.map((r) => r.overlap ?? 0)),
      games,
      share: source.totalGames ? round(games / source.totalGames, 4) : 0,
      avgPlace: round(mean("avgPlace"), 2),
      ...(winRate !== undefined ? { winRate: round(winRate, 4) } : {}),
      ...(top4Rate !== undefined ? { top4Rate: round(top4Rate, 4) } : {}),
    });
  }
  return out;
}

/**
 * The sites that list a comp: a site whose list or stats record of it is on the site's list, or whose own
 * page's record (an annotation) matched it by units; name-only rows never count (the same rule as
 * lib/boards/consensus.ts coverage). Each site once, in record order.
 * @param {{ source: string, listed?: boolean, matchedBy?: string }[]} records
 * @param {Record<string, { site: string, kind: string }>} readers
 */
export function listedOn(records, readers) {
  const on = records.filter((r) => (readers[r.source]?.kind === "annotation" ? r.matchedBy === "units" : r.listed));
  return [...new Set(on.map((r) => readers[r.source]?.site ?? r.source))];
}

/** Sites listing a comp from which its guide gets a full card (config/boards.ts BOARD_CONSENSUS.wideSites: "wide" agreement). */
export const PROMOTE_SITES = 3;

/**
 * The guides (TFT Academy guide ids) to save as boards because the meta database shows wide agreement on
 * their comp (listed on PROMOTE_SITES sites or more), whatever the older two-fetched-sites rule in
 * scripts/lib/meta-boards.mjs decided: per such comp, its guide ids (sorted), in the file's comp order.
 * `mergeBoards` saves the first unless one of them is saved already.
 * @param {{ comps: { listedOn: string[], records: { source: string, sourceId: string }[] }[] }} file
 * @returns {string[][]}
 */
export function promotedGuides(file, guideReader = "tftacademy", minSites = PROMOTE_SITES) {
  return file.comps
    .filter((c) => c.listedOn.length >= minSites)
    .map((c) => c.records.filter((r) => r.source === guideReader).map((r) => r.sourceId).sort())
    .filter((ids) => ids.length > 0);
}

/**
 * The comps the meta database shows heavily played that no saved board stands for: a comp with no `boardId`,
 * played in at least `minShare` (0..1) of the games of a stats site whose whole comp list we have (`completeList`:
 * a share of a partial list says nothing) over at least `minGames` games (config/boards.ts BOARD_PROMOTE). Most
 * played first. Each as a `PlayedComp` (scripts/lib/meta-boards.mjs) for `mergeBoards`' `promote`: its record ids
 * on the fetched sites (TFT Academy guide ids sorted, then the stats sites' records, most games first), its voted
 * style, and its difficulty by the vote the page's tiles use (lib/boards/consensus.ts: the most common among its
 * records, the first on a tie), each with the sites that gave it. Pure.
 * @param {{ sources: { id: string, site: string, kind: string, how: string, completeList?: boolean }[], comps: { id: string, boardId: string | null, style?: { family: "fast" | "reroll", level?: number } | null, numbers?: { from: string, games: number, share: number }[], records: { source: string, sourceId: string, difficulty?: string | null, style?: { kind?: string, level?: number } | null, stats?: { games: number } }[] }[] }} file
 * @param {{ minShare: number, minGames: number }} rule
 * @returns {import("./meta-boards.mjs").PlayedComp[]}
 */
export function playedComps(file, { minShare, minGames }) {
  const complete = new Set(file.sources.filter((s) => s.kind === "stats" && s.completeList).map((s) => s.site));
  const fetched = file.sources.filter((s) => s.how === "fetched").map((s) => s.id);
  const siteOf = Object.fromEntries(file.sources.map((s) => [s.id, s.site]));
  const shareOf = (c) => Math.max(0, ...(c.numbers ?? []).filter((n) => complete.has(n.from) && n.games >= minGames).map((n) => n.share));
  const sitesOf = (records) => [...new Set(records.map((r) => siteOf[r.source] ?? r.source))];
  return file.comps
    .filter((c) => !c.boardId && shareOf(c) >= minShare)
    .sort((a, b) => shareOf(b) - shareOf(a))
    .map((c) => {
      const ids = fetched.flatMap((source) => {
        const recs = c.records.filter((r) => r.source === source);
        return (recs.some((r) => r.stats) ? recs.slice().sort((a, b) => (b.stats?.games ?? 0) - (a.stats?.games ?? 0)) : recs.slice().sort((a, b) => a.sourceId.localeCompare(b.sourceId))).map((r) => r.sourceId);
      });
      const counts = new Map();
      for (const r of c.records) if (r.difficulty) counts.set(r.difficulty, (counts.get(r.difficulty) ?? 0) + 1);
      let difficulty = null;
      for (const [d, n] of counts) if (!difficulty || n > counts.get(difficulty)) difficulty = d;
      const family = c.style?.family;
      const styleFrom = family ? sitesOf(c.records.filter((r) => familyOf(r.style) === family && (!c.style.level || r.style?.level === c.style.level))) : [];
      return {
        comp: c.id,
        ids,
        style: c.style ?? null,
        difficulty,
        ...(styleFrom.length ? { styleFrom } : {}),
        ...(difficulty ? { difficultyFrom: sitesOf(c.records.filter((r) => r.difficulty === difficulty)) } : {}),
      };
    });
}

/**
 * When a weaker board does well: conditions under which a comp places clearly better than its own average, in
 * the same source's same window (MetaTFT's `conditional`, ./sources/fetched.mjs). Kept for every saved board
 * (meta-boards.json `lifts`) as internal data; the "Play it when" box no longer shows them (owner, 2026-11-16).
 * - an emblem on the board, seen on LIFT.minShare to LIFT.maxShare of its boards, LIFT.minCount copies or more;
 * - the carry holding a full build, in LIFT.minCount games or more;
 * - another item on the board, as for an emblem.
 * Each placing at least LIFT.minLift better on average than the comp's own average in that window. Emblems
 * first, then the carry's build, then items, each by lift; at most LIFT.max. Items are counted in copies (a
 * board holding two counts twice), which is why an item seen on most boards (over maxShare) is left out.
 */
export const LIFT = { minCount: 1000, minLift: 0.3, minShare: 0.05, maxShare: 0.7, max: 3 };

/**
 * @param {{ games: number, avgPlace: number, from?: string, to?: string, items: { item: string, count: number, avgPlace: number, share?: number }[], builds: { unit: string, items: string[], games: number, avgPlace: number }[] }} conditional
 * @param {{ carry: string, isEmblem: (id: string) => boolean, known: (id: string) => boolean }} ctx
 * @returns {{ kind: "emblem" | "item" | "build", items: string[], unit?: string, count: number, avgPlace: number, base: number }[]}
 */
export function liftsOf(conditional, { carry, isEmblem, known }) {
  const base = conditional.avgPlace;
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const good = (avg) => base - avg >= LIFT.minLift;
  const itemOk = (x) => x.count >= LIFT.minCount && (x.share ?? 0) >= LIFT.minShare && (x.share ?? 1) <= LIFT.maxShare && good(x.avgPlace) && known(x.item);
  const byLift = (a, b) => a.avgPlace - b.avgPlace;
  const emblems = conditional.items.filter((x) => itemOk(x) && isEmblem(x.item)).sort(byLift);
  const builds = conditional.builds.filter((b) => b.unit === carry && b.games >= LIFT.minCount && good(b.avgPlace) && b.items.every(known)).sort(byLift);
  const items = conditional.items.filter((x) => itemOk(x) && !isEmblem(x.item)).sort(byLift);
  return [
    ...emblems.map((x) => ({ kind: /** @type {const} */ ("emblem"), items: [x.item], count: x.count, avgPlace: r3(x.avgPlace), base: r3(base) })),
    ...builds.slice(0, 1).map((b) => ({ kind: /** @type {const} */ ("build"), items: b.items, unit: b.unit, count: b.games, avgPlace: r3(b.avgPlace), base: r3(base) })),
    ...items.map((x) => ({ kind: /** @type {const} */ ("item"), items: [x.item], count: x.count, avgPlace: r3(x.avgPlace), base: r3(base) })),
  ].slice(0, LIFT.max);
}
