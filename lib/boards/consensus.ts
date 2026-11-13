import { BOARD_CONSENSUS, BOARD_STRENGTH } from "@/config/boards";
import { boardStrength, playNumbers, type BoardStats, type Strength } from "./strength";

/**
 * The meta database's consensus: a rank, a Strong / Playable / Niche label,
 * an agreement label and the per-site numbers for every comp in
 * data/sets/<set>/meta-comps.json (written by `npm run fetch-meta-boards`
 * through scripts/lib/meta-comps.mjs). The rules and their numbers are in
 * config/boards.ts (`BOARD_STRENGTH`, `BOARD_CONSENSUS`). Pure: the caller
 * passes the file.
 */

export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type StyleFamily = "fast" | "reroll";

/** One source of the database (meta-comps.json `sources`). */
export type CompSource = {
  id: string;
  site: string;
  kind: "stats" | "guide" | "annotation";
  how: "fetched" | "pasted";
  completeList: boolean;
  records: number;
  totalGames?: number;
  patch?: string;
  since?: string;
  ranks?: string;
  url?: string;
  fetchedOn?: string;
};

/** One site's record of a comp (meta-comps.json `comps[].records`): facts only; `originalName` is never shown. */
export type CompRecord = {
  source: string;
  sourceId: string;
  originalName: string | null;
  listed: boolean;
  carry: string | null;
  carryInferred?: true;
  units: { unit: string; stars?: number; items: string[]; hex?: { row: number; col: number } }[];
  partial?: true;
  style: { raw: string; kind: string; level?: number; carryCost?: number } | null;
  difficulty: Difficulty | null;
  emblems: { item: string; share?: number; required?: true }[];
  tags?: { itemsDependent?: boolean; emblemsDependent?: boolean };
  stats?: { games: number; share?: number; avgPlace: number; winRate?: number; top4Rate?: number };
  emblemShare?: number;
  within?: string;
  levelling?: string;
  matchedBy: "units" | "named";
  overlap?: number;
};

/** A comp's numbers on one stats site, its records there joined (meta-comps.json `comps[].numbers`, the shape of meta-boards.json `stats`). */
export type SiteNumbers = BoardStats & { from: string; comp: string; overlap: number; top4Rate?: number };

export type MetaComp = {
  id: string;
  boardId: string | null;
  alsoBoards?: string[];
  carry: string;
  carries: string[];
  board: { from: string; units: { unit: string; stars?: number; items: string[]; hex?: { row: number; col: number } }[] };
  /** Unit names (forms joined) on most of its boards, and on some. */
  core: string[];
  flex: string[];
  style: { family: StyleFamily; level?: number } | null;
  sites: string[];
  numbers?: SiteNumbers[];
  records: CompRecord[];
};

export type MetaCompsFile = { checkedOn: string; patch: string; sources: CompSource[]; comps: MetaComp[]; unresolved: string[] };

export type Agreement = "wide" | "partial" | "limited" | "differ";
export type EmblemNeed = "required" | "optional" | "none";

/** z-scores against the site's own comps (better is positive), before the reliability shrink. */
export type SiteZ = { avgPlace: number; top4Rate: number | null; winRate: number | null };

export type SiteRow = {
  site: string;
  games: number;
  share: number;
  avgPlace: number;
  top4Rate: number | null;
  winRate: number | null;
  /** Normalised against the site's whole list (a complete list with enough games); false: shown, not ranked on. */
  comparable: boolean;
  z: SiteZ | null;
};

export type Consensus = {
  id: string;
  /** 1 is best; every comp has one (unscored comps after the scored ones). */
  rank: number;
  /** 0..1, or null when no normalisable numbers. */
  score: number | null;
  parts: { consistency: number; placement: number | null; win: number | null; reliability: number | null; accessibility: number };
  strength: Strength;
  /** Games-weighted over the sites with enough games (BOARD_STRENGTH.minGames); null where none gives it. */
  numbers: { games: number; share: number | null; avgPlace: number | null; top4Rate: number | null; winRate: number | null };
  sites: SiteRow[];
  agreement: Agreement;
  /** Sites listing it, and how many sites could have (complete lists, plus partial lists that list it). */
  coverage: { listed: string[]; of: number };
  emblem: { need: EmblemNeed; items: string[] };
  /** A site tagged it item-dependent (true), or no site says (null). */
  itemsDependent: boolean | null;
  difficulty: Difficulty | null;
};

type Rule = typeof BOARD_CONSENSUS;

/** The normal curve's share below z (Abramowitz and Stegun 7.1.26, error under 1e-7). */
export function normalShare(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

type Field = "avgPlace" | "top4Rate" | "winRate";
type Population = Record<Field, { mean: number; sd: number } | null>;

/** Games-weighted mean and standard deviation of one field over a site's comps; null with fewer than two or no spread. */
export function weightedSpread(rows: { games: number; value: number }[]): { mean: number; sd: number } | null {
  const games = rows.reduce((sum, r) => sum + r.games, 0);
  if (rows.length < 2 || games <= 0) return null;
  const mean = rows.reduce((sum, r) => sum + r.value * r.games, 0) / games;
  const sd = Math.sqrt(rows.reduce((sum, r) => sum + r.games * (r.value - mean) ** 2, 0) / games);
  return sd > 0 ? { mean, sd } : null;
}

/** Each complete-list stats site's population: its comps with enough games, per field. */
export function populations(file: MetaCompsFile, minGames: number = BOARD_STRENGTH.minGames): Map<string, Population> {
  const out = new Map<string, Population>();
  for (const source of file.sources.filter((s) => s.kind === "stats" && s.completeList)) {
    const rows = file.comps.flatMap((c) => (c.numbers ?? []).filter((n) => n.from === source.site && n.games >= minGames));
    const of = (field: Field) => weightedSpread(rows.filter((r) => typeof r[field] === "number").map((r) => ({ games: r.games, value: r[field] as number })));
    out.set(source.site, { avgPlace: of("avgPlace"), top4Rate: of("top4Rate"), winRate: of("winRate") });
  }
  return out;
}

/** A value's z-score, better positive (a lower average place is better). */
const zOf = (value: number | undefined, p: { mean: number; sd: number } | null, lowerIsBetter = false): number | null =>
  typeof value === "number" && p ? ((lowerIsBetter ? p.mean - value : value - p.mean) / p.sd) : null;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Most common value; ties go to the first seen. */
function vote<T>(values: T[]): T | null {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let most = 0;
  for (const [v, n] of counts) if (n > most) [best, most] = [v, n];
  return best;
}

/** Whether two stats sites disagree on a comp (config `differAvgPlace`, `differWinRate`). */
export function sitesDiffer(a: { avgPlace: number; winRate: number | null }, b: { avgPlace: number; winRate: number | null }, rule: Rule = BOARD_CONSENSUS): boolean {
  if (Math.abs(a.avgPlace - b.avgPlace) > rule.differAvgPlace) return true;
  return a.winRate !== null && b.winRate !== null && Math.abs(a.winRate - b.winRate) > rule.differWinRate;
}

/**
 * Emblem dependency from the records' facts: a "required" flag or an emblem-dependent tag; else an emblem a
 * stats site sees in `optionalEmblemShare` of its games, or one a guide's board holds. `isEmblem` tells emblem
 * items apart (the page passes the catalogue's test).
 */
export function emblemNeed(records: CompRecord[], isEmblem: (item: string) => boolean, rule: Rule = BOARD_CONSENSUS): { need: EmblemNeed; items: string[] } {
  const required = records.flatMap((r) => r.emblems.filter((e) => e.required).map((e) => e.item));
  if (required.length > 0 || records.some((r) => r.tags?.emblemsDependent)) return { need: "required", items: [...new Set(required)] };
  const seen = records.flatMap((r) => r.emblems.filter((e) => (e.share ?? 0) >= rule.optionalEmblemShare).map((e) => e.item));
  const held = records.filter((r) => !r.stats).flatMap((r) => r.units.flatMap((u) => u.items.filter(isEmblem)));
  const items = [...new Set([...seen, ...held])];
  return items.length ? { need: "optional", items } : { need: "none", items: [] };
}

/**
 * The consensus for every comp, ranked (rules in config/boards.ts `BOARD_CONSENSUS`). Returns them in rank
 * order. `isEmblem`: whether an item id is an emblem (default: the id names one).
 */
export function consensus(file: MetaCompsFile, { isEmblem = (id: string) => /Emblem/i.test(id), rule = BOARD_CONSENSUS }: { isEmblem?: (id: string) => boolean; rule?: Rule } = {}): Consensus[] {
  const pops = populations(file);
  const sourceOf = new Map(file.sources.map((s) => [s.id, s]));
  const completeSites = new Set(file.sources.filter((s) => s.kind !== "annotation" && s.completeList).map((s) => s.site));
  const w = rule.weights;

  const rows = file.comps.map((comp): Omit<Consensus, "rank"> => {
    const numbers = comp.numbers ?? [];
    const enough = numbers.filter((n) => n.games >= BOARD_STRENGTH.minGames);
    const sites: SiteRow[] = numbers.map((n) => {
      const pop = pops.get(n.from);
      const comparable = Boolean(pop && pop.avgPlace) && n.games >= BOARD_STRENGTH.minGames;
      const z = comparable && pop ? { avgPlace: zOf(n.avgPlace, pop.avgPlace, true) ?? 0, top4Rate: zOf(n.top4Rate, pop.top4Rate), winRate: zOf(n.winRate, pop.winRate) } : null;
      return { site: n.from, games: n.games, share: n.share, avgPlace: n.avgPlace, top4Rate: n.top4Rate ?? null, winRate: n.winRate ?? null, comparable, z };
    });

    // Placement and win potential: per normalised site, shrunk by its sample, then averaged over sites.
    const shrink = (games: number) => games / (games + rule.shrinkGames);
    const normalised = sites.filter((s) => s.z);
    const placementZ = mean(normalised.map((s) => shrink(s.games) * (mean([s.z!.avgPlace, ...(s.z!.top4Rate !== null ? [s.z!.top4Rate] : [])]) ?? 0)));
    const winRows = normalised.filter((s) => s.z!.winRate !== null);
    const winZ = mean(winRows.map((s) => shrink(s.games) * s.z!.winRate!));
    const reliability = normalised.length ? Math.max(...normalised.map((s) => shrink(s.games))) : null;

    // Coverage and agreement.
    // A site lists the comp when one of its list or stats records is on its list, or a record of its own page
    // (an annotation) matched the comp by its units; name-only rows never count, and no site counts twice.
    const listing = comp.records.filter((r) => (sourceOf.get(r.source)?.kind === "annotation" ? r.matchedBy === "units" : r.listed));
    const listed = [...new Set(listing.map((r) => sourceOf.get(r.source)?.site ?? r.source))];
    const of = new Set([...completeSites, ...listed]).size;
    const pair = enough.slice(0, 2);
    const differ = pair.length === 2 && sitesDiffer({ avgPlace: pair[0].avgPlace, winRate: pair[0].winRate ?? null }, { avgPlace: pair[1].avgPlace, winRate: pair[1].winRate ?? null }, rule);
    const agreement: Agreement = listed.length <= 1 ? "limited" : differ ? "differ" : listed.length >= rule.wideSites ? "wide" : "partial";
    const consistency = (of ? listed.length / of : 0) * (differ ? rule.differFactor : 1);

    const emblem = emblemNeed(comp.records, isEmblem, rule);
    const accessibility = emblem.need === "required" ? 0 : emblem.need === "optional" ? rule.optionalEmblem : 1;
    const tagged = comp.records.filter((r) => r.tags && typeof r.tags.itemsDependent === "boolean");
    const itemsDependent = tagged.length ? tagged.some((r) => r.tags!.itemsDependent) : null;
    const difficulty = vote(comp.records.map((r) => r.difficulty).filter((d): d is Difficulty => d !== null));

    // Score: re-weighted over the terms present; none without normalised placement numbers.
    const placement = placementZ === null ? null : normalShare(placementZ);
    const win = winZ === null ? null : normalShare(winZ);
    let score: number | null = null;
    if (placement !== null) {
      const terms: [number, number][] = [
        [w.consistency, consistency],
        [w.placement, placement],
        ...(win !== null ? ([[w.win, win]] as [number, number][]) : []),
        [w.reliability, reliability ?? 0],
        [w.accessibility, accessibility],
      ];
      const weight = terms.reduce((sum, [k]) => sum + k, 0);
      score = terms.reduce((sum, [k, v]) => sum + k * v, 0) / weight;
    }

    const combined = playNumbers(numbers);
    const top4Rows = enough.filter((n) => typeof n.top4Rate === "number");
    const top4Games = top4Rows.reduce((sum, n) => sum + n.games, 0);
    return {
      id: comp.id,
      score,
      parts: { consistency, placement, win, reliability, accessibility },
      strength: boardStrength(numbers),
      numbers: {
        games: numbers.reduce((sum, n) => sum + n.games, 0),
        share: combined.share,
        avgPlace: combined.avgPlace,
        top4Rate: top4Games ? top4Rows.reduce((sum, n) => sum + (n.top4Rate as number) * n.games, 0) / top4Games : null,
        winRate: combined.winRate,
      },
      sites,
      agreement,
      coverage: { listed, of },
      emblem,
      itemsDependent,
      difficulty,
    };
  });

  const ordered = rows.slice().sort((a, b) => {
    if (a.score !== null && b.score !== null) return b.score - a.score || b.numbers.games - a.numbers.games;
    if (a.score !== null) return -1;
    if (b.score !== null) return 1;
    return b.numbers.games - a.numbers.games || b.coverage.listed.length - a.coverage.listed.length || a.id.localeCompare(b.id);
  });
  return ordered.map((row, i) => ({ ...row, rank: i + 1 }));
}

/** A games count in short words: 940, 32k, 1.2M. */
export function shortGames(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}
const pct = (x: number) => `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
const SMALL_SAMPLE = 20_000;
const COUNT_WORDS = ["no", "one", "two", "three", "four", "five", "six"];

/**
 * One or two sentences on a comp in our own words, built only from its consensus facts: how it does
 * (average place, top 4, 1st), what kind of strength that is, how far the sources back it, and its emblem
 * need. `emblemNames`: the emblems' display names. No site is named.
 */
export function assessmentOf(c: Pick<Consensus, "numbers" | "agreement" | "coverage" | "emblem" | "strength">, emblemNames: string[] = []): string {
  const parts: string[] = [];
  const { avgPlace, top4Rate, winRate, games } = c.numbers;
  if (avgPlace === null || c.strength === "unrated") {
    parts.push("No play numbers for it this patch yet.");
  } else {
    const rates = [top4Rate !== null ? `top 4 in ${pct(top4Rate)}` : null, winRate !== null ? `1st in ${pct(winRate)}` : null].filter(Boolean).join(" and ");
    parts.push(`Averages ${avgPlace.toFixed(2)} place${rates ? `, ${rates}` : ""} over ${shortGames(games)} games this patch.`);
    if (winRate !== null && winRate >= BOARD_STRENGTH.strongWinRate && avgPlace > BOARD_STRENGTH.strongAvgPlace) parts.push("It wins lobbies often but also finishes low often: high risk, high reward.");
    else if (avgPlace <= BOARD_STRENGTH.strongAvgPlace && winRate !== null && winRate < 0.1) parts.push("It places steadily but rarely takes 1st.");
    if (games < SMALL_SAMPLE) parts.push("Few games so far, so these numbers can still swing.");
  }
  const n = c.coverage.listed.length;
  if (c.agreement === "limited") parts.push("Only one site shows it: a limited cross-source check.");
  else if (c.agreement === "differ") parts.push("The stats sites disagree on how well it does.");
  else parts.push(`${(COUNT_WORDS[n] ?? String(n)).replace(/^./, (s) => s.toUpperCase())} of ${COUNT_WORDS[c.coverage.of] ?? c.coverage.of} sites list it.`);
  const article = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
  const emblems = emblemNames.length ? emblemNames.map(article).join(" or ") : "an emblem";
  if (c.emblem.need === "required") parts.push(`Needs ${emblems}.`);
  else if (c.emblem.need === "optional") parts.push(`Stronger with ${emblems}.`);
  return parts.join(" ");
}
