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
import { compIds, linkBoards, matchComps } from "./comp-match.mjs";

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
    ...(unplaced.length ? { unplaced: unplaced.map((r) => ({ source: r.source, sourceId: r.sourceId, originalName: r.originalName, units: r.units.map((u) => u.unit) })) } : {}),
    unresolved: [...new Set(results.flatMap(({ reader, result }) => result.unresolved.map((u) => `${reader.id}: ${u}`)))],
  };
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
