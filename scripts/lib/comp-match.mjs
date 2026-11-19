/**
 * The meta database's matcher: groups the records every source reader gives
 * (scripts/lib/sources) into unique comps, by what the boards are (units,
 * carry, play style), never by the sites' names for them. Pure: no network,
 * no files, so tests can feed made-up records.
 *
 * Rules (documented in docs/technical-spec.md, "Meta database"):
 * 1. Units count by name, so two forms of one unit match ("Lux (Lunar)" and
 *    "Lux (Elderwood)"); units outside the set catalogue (summons) are ignored.
 * 2. tactics.tools' sub-groups split their group's games between distinct
 *    comps (an Ahri board and an Alune board can share one group), so a group
 *    with sub-groups is replaced by its sub-groups.
 * 3. Twins: two records from one source with the same carry and play style
 *    whose units overlap by TWIN_OVERLAP or more are one comp the site split
 *    (MetaTFT clusters some boards twice by their items); they stay together.
 * 4. Two records from different sources are the same comp when ALL hold:
 *    - their units overlap (Jaccard, by name) by SAME_COMP_OVERLAP or more;
 *    - each one's carry is on the other's board (a shared carry alone is never
 *      enough, and a shared trait never counts); a carry a reader only guessed
 *      (`carryInferred`, a paste that does not mark it) is not held against
 *      the pair: then only the other record's carry must be on its board;
 *    - their play styles do not contradict: fast-level against reroll never
 *      matches, two reroll levels more than REROLL_LEVEL_SLACK apart never
 *      match, and two fast levels that differ count against the pair (a
 *      "Fast 8" and a "Fast 9" board need more shared units, see `pairScore`).
 *    Pairs join most-alike first; a comp holds at most one record (or twin
 *    set) per reader, and two groups join only when every cross pair passes
 *    the carry and style checks and their average overlap passes.
 * 5. A partial record (a name-only paste row: only the units its comp name
 *    names) joins the comp whose board holds every named unit, whose style
 *    does not contradict, and that no record of that reader is on yet;
 *    among those, the comp holding a record from the same site first (a
 *    site's tags describe its own list), then the same play-style level,
 *    then the most units with the named trait, then the most games.
 * 6. Annotation records (facts a site shows about comps, `kind:
 *    "annotation"`) attach like any record but never vote for the carry, the
 *    core units or the board, never count as a site, and a comp made only of
 *    them is not a comp (it goes to `unplaced`). Guessed carries do not vote.
 * Each comp keeps every record (with the site's original name, for
 * reference), its carry by vote, its core units (on most of its full boards)
 * and flex units (on some), and its play style by vote. A site's own list
 * position (`order`) is never used or saved: TFT Academy's follows its tier
 * letters.
 */
import { unique } from "./sources/record.mjs";

/** @typedef {import("./sources/record.mjs").SourceComp & { emblemShare?: number, traits?: string[] }} Rec */
/** @typedef {{ unit: (id: string) => ({ key: string, cost: number, melee: boolean, tank?: boolean, traits?: string[] } | undefined), item?: (id: string) => boolean }} MatchCatalog */

/** Two boards from different sources are one comp at this unit overlap (Jaccard, by name) or more. */
export const SAME_COMP_OVERLAP = 0.6;
/** Two boards from one source with the same carry and style are one comp the site split at this overlap or more. */
export const TWIN_OVERLAP = 0.85;
/** Two reroll levels further apart than this are different comps. */
export const REROLL_LEVEL_SLACK = 1;
/** A pair of fast boards with different levels needs this much more overlap. */
export const FAST_LEVEL_PENALTY = 0.1;
/** A unit on at least this share of a comp's full boards is a core unit; on fewer, a flex unit. */
export const CORE_SHARE = 0.6;
/** Which source's board stands for a comp, first found: the guide with board spaces, then other guides, then the stats sites. */
export const BOARD_PREFERENCE = ["tftacademy", "mobalytics", "metatft", "tactics", "metatft-page"];

const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;

/** Share of two sets that overlap: |A and B| / |A or B|. */
export function overlap(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 && right.size === 0) return 0;
  let both = 0;
  for (const x of left) if (right.has(x)) both++;
  return both / (left.size + right.size - both);
}

/** "fast", "reroll" or null (unknown, slow roll, other). */
export const familyOf = (style) => (style?.kind === "fast-level" ? "fast" : style?.kind === "reroll" ? "reroll" : null);

/**
 * Whether two play styles can be the same comp, and what a differing level costs:
 * `{ ok: false }` when they contradict, else `{ ok: true, penalty }`.
 */
export function styleFit(a, b) {
  const fa = familyOf(a);
  const fb = familyOf(b);
  if (!fa || !fb) return { ok: true, penalty: 0 };
  if (fa !== fb) return { ok: false };
  if (!a.level || !b.level || a.level === b.level) return { ok: true, penalty: 0 };
  if (fa === "reroll") return Math.abs(a.level - b.level) <= REROLL_LEVEL_SLACK ? { ok: true, penalty: 0 } : { ok: false };
  return { ok: true, penalty: FAST_LEVEL_PENALTY };
}

/** Rule 4's carry check: each carry on the other's board, a guessed carry excused (but two guesses never pair). */
export function carriesFit(a, b) {
  if (!a.carryKey || !b.carryKey) return false;
  const aGuess = Boolean(a.rec?.carryInferred);
  const bGuess = Boolean(b.rec?.carryInferred);
  if (aGuess && bGuess) return a.keys.includes(b.carryKey) && b.keys.includes(a.carryKey);
  return (bGuess || a.keys.includes(b.carryKey)) && (aGuess || b.keys.includes(a.carryKey));
}

/**
 * How alike two full boards are, or null when they cannot be one comp (rule 4): the unit overlap less any
 * fast-level penalty, which must still reach SAME_COMP_OVERLAP; a shared carry and a shared level break ties.
 */
export function pairScore(a, b) {
  if (!carriesFit(a, b)) return null;
  const fit = styleFit(a.style, b.style);
  if (!fit.ok) return null;
  const j = overlap(a.keys, b.keys) - fit.penalty;
  if (j < SAME_COMP_OVERLAP) return null;
  return j + (a.carryKey === b.carryKey ? 0.01 : 0) + (a.style?.level && a.style.level === b.style?.level ? 0.005 : 0);
}

/**
 * Groups records into comps (rules above). `readers`: reader id -> { site, kind }. Returns the comps, most
 * games first, then most sites; and the partial records no comp could take (`unplaced`).
 * @param {Rec[]} records
 * @param {MatchCatalog} catalog
 * @param {Record<string, { site: string, kind: string }>} readers
 */
export function matchComps(records, catalog, readers) {
  const keyOf = (id) => catalog.unit(id)?.key ?? null;
  // Rule 2: a tactics.tools-style group with sub-groups gives way to them.
  const parents = new Set(records.filter((r) => r.within).map((r) => `${r.source}\u0000${r.within}`));
  const kept = records.filter((r) => r.within || !parents.has(`${r.source}\u0000${r.sourceId}`));
  const entries = kept
    .filter((r) => r.carry && keyOf(r.carry))
    .map((r) => ({ rec: r, keys: unique(r.units.map((u) => keyOf(u.unit)).filter(Boolean)), carryKey: keyOf(r.carry), style: r.style }));
  const full = entries.filter((e) => !e.rec.partial);
  const partial = entries.filter((e) => e.rec.partial);

  // Rule 3: twins inside one source.
  /** @type {{ members: typeof full, source: string }[]} */
  const units = [];
  for (const e of full) {
    const twin = units.find(
      (u) => u.source === e.rec.source && u.members.every((m) => m.carryKey === e.carryKey && familyOf(m.style) === familyOf(e.style) && (m.style?.level ?? null) === (e.style?.level ?? null) && overlap(m.keys, e.keys) >= TWIN_OVERLAP),
    );
    if (twin) twin.members.push(e);
    else units.push({ members: [e], source: e.rec.source });
  }

  // Rule 4: cross-source pairs, most alike first, complete on carry and style, average on overlap.
  const groups = units.map((u, i) => ({ id: i, parts: [u] }));
  const groupOf = new Map(units.map((u, i) => [u, groups[i]]));
  const pairs = [];
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      if (units[i].source === units[j].source) continue;
      const s = pairScore(units[i].members[0], units[j].members[0]);
      if (s !== null) pairs.push({ a: units[i], b: units[j], s });
    }
  }
  pairs.sort((x, y) => y.s - x.s);
  for (const { a, b } of pairs) {
    const ga = groupOf.get(a);
    const gb = groupOf.get(b);
    if (ga === gb) continue;
    const sources = new Set(ga.parts.map((p) => p.source));
    if (gb.parts.some((p) => sources.has(p.source))) continue;
    let sum = 0;
    let n = 0;
    let ok = true;
    for (const x of ga.parts) {
      for (const y of gb.parts) {
        const mx = x.members[0];
        const my = y.members[0];
        if (!carriesFit(mx, my) || !styleFit(mx.style, my.style).ok) ok = false;
        sum += overlap(mx.keys, my.keys) - (styleFit(mx.style, my.style).penalty ?? 0);
        n++;
      }
    }
    if (!ok || sum / n < SAME_COMP_OVERLAP) continue;
    ga.parts.push(...gb.parts);
    for (const p of gb.parts) groupOf.set(p, ga);
    groups.splice(groups.indexOf(gb), 1);
  }

  const comps = groups.map((g) => ({ entries: g.parts.flatMap((p) => p.members) }));
  // Rule 5: name-only rows.
  const unplaced = [];
  const traitCount = (comp, trait) => comp.unitIds.filter((id) => catalog.unit(id)?.traits?.includes(trait)).length;
  const games = (comp) => comp.entries.reduce((sum, e) => sum + (e.rec.stats?.games ?? 0), 0);
  for (const c of comps) c.unitIds = unique(c.entries.flatMap((e) => e.rec.units.map((u) => u.unit)));
  for (const p of partial) {
    const fits = comps.filter((c) => {
      const keys = unique(c.entries.flatMap((e) => e.keys));
      return p.keys.every((k) => keys.includes(k)) && c.entries.every((e) => e.rec.source !== p.rec.source && styleFit(e.style, p.style).ok);
    });
    const trait = p.rec.traits?.[0];
    const site = readers[p.rec.source]?.site;
    const sameSite = (c) => Number(c.entries.some((e) => readers[e.rec.source]?.site === site && readers[e.rec.source]?.kind !== "annotation"));
    const sameLevel = (c) => Number(Boolean(p.style?.level) && c.entries.some((e) => familyOf(e.style) === familyOf(p.style) && e.style?.level === p.style.level));
    fits.sort(
      (a, b) =>
        sameSite(b) - sameSite(a) || sameLevel(b) - sameLevel(a) || (trait ? traitCount(b, trait) - traitCount(a, trait) : 0) || games(b) - games(a),
    );
    if (fits[0]) fits[0].entries.push({ ...p, named: true });
    else unplaced.push(p.rec);
  }

  // Rule 6: a comp only annotations describe is no comp.
  const isNote = (e) => readers[e.rec.source]?.kind === "annotation";
  const real = comps.filter((c) => !c.entries.every(isNote));
  for (const c of comps) if (c.entries.every(isNote)) unplaced.push(...c.entries.map((e) => e.rec));
  return { comps: real.map((c) => describeComp(c.entries, catalog, readers)).sort(compOrder), unplaced };
}

const sitesOf = (comp) => comp.sites.length;
const gamesOf = (comp) => comp.records.reduce((sum, r) => sum + (r.stats?.games ?? 0), 0);
const compOrder = (a, b) => gamesOf(b) - gamesOf(a) || sitesOf(b) - sitesOf(a) || a.carry.localeCompare(b.carry);

/** Most common value (ties: the first seen). */
function vote(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = null;
  let most = 0;
  for (const [v, n] of counts) if (n > most) [best, most] = [v, n];
  return { value: best, votes: most, counts };
}

/** Games a record's numbers stand on (0 without numbers). */
const gamesOfRec = (r) => r.stats?.games ?? 0;
/** Units on a record's board (a fuller board stands for a comp better than a partial one). */
const unitsOfRec = (r) => r.units.length;

/**
 * A comp's summary from its records: carry by vote, the board that stands for it, core and flex units, play
 * style by vote. Only records from list or stats sites vote (rule 6), and only their own carries (not guessed).
 * The standing board: the most preferred source (BOARD_PREFERENCE), then the record with the most units, then
 * the most games, then the site's id: never the site's list order. No board positions are read or kept
 * (owner, 2026-11-16: positioning is our own, lib/boards/positioning).
 */
function describeComp(entries, catalog, readers) {
  const keyOf = (id) => catalog.unit(id)?.key ?? id;
  const isNote = (e) => readers[e.rec.source]?.kind === "annotation";
  const byPreference = entries
    .slice()
    .sort(
      (a, b) =>
        Number(isNote(a)) - Number(isNote(b)) ||
        rank(a.rec.source) - rank(b.rec.source) ||
        unitsOfRec(b.rec) - unitsOfRec(a.rec) ||
        gamesOfRec(b.rec) - gamesOfRec(a.rec) ||
        String(a.rec.sourceId).localeCompare(String(b.rec.sourceId)),
    );
  const voters = byPreference.filter((e) => !e.rec.partial && !isNote(e));
  const lead = voters[0] ?? byPreference[0];
  // Carry by vote over voting boards whose carry the source marked, the leading board's carry breaking ties.
  const carryVoters = voters.filter((e) => !e.rec.carryInferred);
  const firstVoter = carryVoters[0] ?? lead;
  const carryVote = vote([firstVoter.carryKey, ...carryVoters.filter((e) => e !== firstVoter).map((e) => e.carryKey)]);
  const carryId =
    lead.rec.units.find((u) => keyOf(u.unit) === carryVote.value)?.unit ?? voters.find((e) => e.carryKey === carryVote.value)?.rec.carry ?? lead.rec.carry;
  const carries = unique([carryVote.value, ...[...carryVote.counts].filter(([k, n]) => k !== carryVote.value && n >= 2).map(([k]) => k)]);
  // Core: on CORE_SHARE of the voting boards; flex: on some.
  const boards = voters.length ? voters : [lead];
  const onBoards = new Map();
  for (const e of boards) for (const k of e.keys) onBoards.set(k, (onBoards.get(k) ?? 0) + 1);
  const need = Math.max(1, Math.ceil(boards.length * CORE_SHARE));
  const core = [...onBoards].filter(([, n]) => n >= need).map(([k]) => k);
  const flex = [...onBoards].filter(([, n]) => n < need).map(([k]) => k);
  // Style: the family most boards give, then the level most of those give.
  const styled = byPreference.filter((e) => familyOf(e.style));
  const family = vote(styled.map((e) => familyOf(e.style))).value;
  const levels = styled.filter((e) => familyOf(e.style) === family && e.style.level).map((e) => e.style.level);
  const level = levels.length ? vote(levels).value : null;
  const leadUnits = lead.rec.units.filter((u) => catalog.unit(u.unit));
  const records = byPreference.map((e) => ({
    ...strip(e.rec),
    ...(e.named ? { matchedBy: "named" } : { matchedBy: "units", overlap: round(overlap(e.keys, lead.keys), 2) }),
  }));
  const sites = unique(records.filter((r) => readers[r.source]?.kind !== "annotation").map((r) => readers[r.source]?.site ?? r.source));
  return {
    carry: carryId,
    carries: carries.map((k) => boards.flatMap((e) => e.rec.units).find((u) => keyOf(u.unit) === k)?.unit ?? k),
    board: { from: lead.rec.source, units: leadUnits.map((u) => ({ unit: u.unit, ...(u.stars ? { stars: u.stars } : {}), items: u.items })) },
    core,
    flex,
    style: family ? { family, ...(level ? { level } : {}) } : null,
    sites,
    records,
  };
}

const rank = (source) => {
  const i = BOARD_PREFERENCE.indexOf(source);
  return i === -1 ? BOARD_PREFERENCE.length : i;
};

/**
 * A record as the data file keeps it: facts only. Left out: the guide's fields (its parsed facts live on the saved
 * board), the site's list order, and any site comp name a reader passed along (`originalName`: no reader sets it
 * any more; dropped here too so an old record never writes one).
 */
function strip(r) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out on purpose: guide fields, the site's list order, site names
  const { guide, units, order, originalName, ...rest } = r;
  return { ...rest, units: units.map((u) => ({ unit: u.unit, ...(u.stars ? { stars: u.stars } : {}), items: u.items })) };
}

/** Lower-case id from a name: "Master Yi" -> "master-yi". */
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Stable ids for comps, in their order: the carry's name and play style ("draven-fast-9", "azir-reroll-7"),
 * with "-2", "-3" for a second comp with both the same.
 */
export function compIds(comps, catalog) {
  const used = new Set();
  return comps.map((c) => {
    const style = c.style ? (c.style.family === "fast" ? `fast-${c.style.level ?? "x"}` : `reroll-${c.style.level ?? "x"}`) : "other";
    const base = `${slug(catalog.unit(c.carry)?.key ?? c.carry)}-${style}`;
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  });
}

/**
 * Which comp each saved board (meta-boards.json) is: the comp holding a record from the source the board was
 * built from (its guide's source, else the first site listing it) whose units match the board's best, at
 * LINK_OVERLAP or more. Returns board id -> comp index; boards with no such comp are left out.
 * @param {{ id: string, units: { unit: string }[], seenOn: string[], guide?: { from: string } }[]} boards
 * @param {{ records: { source: string, units: { unit: string }[] }[] }[]} comps
 * @param {Record<string, { site: string, kind: string }>} readers
 */
export const LINK_OVERLAP = 0.85;
export function linkBoards(boards, comps, catalog, readers) {
  const keysOf = (units) => unique(units.map((u) => catalog.unit(u.unit)?.key).filter(Boolean));
  const readerIds = (site) => Object.entries(readers).filter(([, r]) => r.site === site && r.kind !== "annotation").map(([id]) => id);
  const links = {};
  for (const b of boards) {
    const from = readerIds(b.guide?.from ?? b.seenOn[0]);
    const keys = keysOf(b.units);
    const carry = catalog.unit(b.carry)?.key ?? b.carry;
    let best = -1;
    let bestScore = LINK_OVERLAP;
    let bestCarry = false;
    let bestStyle = false;
    comps.forEach((c, i) => {
      for (const r of c.records) {
        if (!from.includes(r.source)) continue;
        const s = overlap(keys, keysOf(r.units));
        // On a tie, a record with the board's carry wins: the same units carried by another unit are another comp
        // (Morgana at level 9 on Elise's reroll units). Then one with the board's play style: the same units
        // levelled another way (or in a cluster no style names, MetaTFT's "other") are another comp's numbers.
        const sameCarry = Boolean(r.carry) && (catalog.unit(r.carry)?.key ?? r.carry) === carry;
        const style = b.guide?.style;
        const sameStyle = Boolean(style?.kind) && r.style?.kind === style.kind && (r.style?.level ?? null) === (style.level ?? null);
        const better = s > bestScore || (sameCarry && !bestCarry) || (sameCarry === bestCarry && sameStyle && !bestStyle);
        if (s >= bestScore && (best === -1 || better)) {
          best = i;
          bestScore = s;
          bestCarry = sameCarry;
          bestStyle = sameStyle;
        }
      }
    });
    if (best !== -1) links[b.id] = best;
  }
  return links;
}
