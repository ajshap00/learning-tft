import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { baseName } from "@/lib/sets/catalog";
import { parseRole } from "@/lib/sets/roles";
import type { SetLookup } from "@/lib/sets/lookup";
import { assessmentOf, consensus, type MetaComp, type MetaCompsFile } from "./consensus";
import { boardName, type BoardView } from "./derive";
import type { BoardTile, MasterRecord, UnitFace } from "./filters";
import { getRecommendedBoards } from "./index";
import { requirementsOf, shownEmblemNeed } from "./requirements";
import { metaBoards } from "./meta";
import { isRated, ratedBoards, type RatedStrength } from "./strength";
import { STRENGTH_ORDER } from "./tiers";
import levelling from "@/data/levelling.json";
import { styleGroup } from "./styles";
import { bigRollLevel } from "./tips";

/**
 * The meta database for the Boards page: data/sets/<set>/meta-comps.json
 * (saved by `npm run fetch-meta-boards`), ranked by ./consensus.ts and
 * dressed for the page from the set catalogue (names, faces, traits).
 * Server only; the result is plain data. Which sites a comp's numbers and
 * listings come from stays in the data file (owner, 2026-11-13: internal
 * data only). Board statistics are internal only (owner, 2026-11-15): the
 * page gets `BoardTile`s (`toTile`) with the tier name, never the numbers. Null when the file or
 * the set's files are missing.
 */
export type MetaDatabase = {
  checkedOn: string;
  patch: string;
  records: MasterRecord[];
};

const EMBLEM = /^(.+) Emblem$/;

/** Switched-on traits of a board, the way boards are named (lib/boards/derive.ts): traits several units share first, then by count. */
export function activeTraits(unitIds: string[], lookup: SetLookup): string[] {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const id of unitIds) {
    const unit = lookup.unit(id);
    if (!unit || seen.has(baseName(unit.name))) continue;
    seen.add(baseName(unit.name));
    for (const t of unit.traits) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts]
    .flatMap(([id, count]) => {
      const t = lookup.trait(id);
      return t && t.breakpoints.length > 0 && count >= t.breakpoints[0] ? [{ name: t.name, count }] : [];
    })
    .sort((a, b) => Number(a.count <= 1) - Number(b.count <= 1) || b.count - a.count || a.name.localeCompare(b.name))
    .map((t) => t.name);
}

/** Unique names: a comp's card name (an owner nickname or the card's rule name) when it has one, else its leading trait and carry, then two traits, then the play style, then a number. */
function nameComps(drafts: { id: string; fixed: string | null; plain: string | null; traits: string[]; carryName: string; styleLabel: string }[]): Map<string, string> {
  const names = new Map<string, string>();
  // A card's rule name stays taken under its nickname, so no comp without a card reads as the nicknamed board's traits and carry.
  const taken = new Set(drafts.flatMap((d) => [d.fixed, d.plain].filter((n): n is string => n !== null)));
  for (const d of drafts) if (d.fixed) names.set(d.id, d.fixed);
  for (const d of drafts.filter((x) => !x.fixed)) {
    const options = [boardName(d.traits, d.carryName), boardName(d.traits, d.carryName, true), `${boardName(d.traits, d.carryName, true)} (${d.styleLabel})`];
    let name = options.find((o) => !taken.has(o)) ?? options[2];
    for (let n = 2; taken.has(name); n++) name = `${options[2]} ${n}`;
    taken.add(name);
    names.set(d.id, name);
  }
  return names;
}

const faceOf = (id: string, lookup: SetLookup): UnitFace | null => {
  const u = lookup.unit(id);
  return u ? { id: u.id, name: baseName(u.name), cost: u.cost, portraitUrl: u.iconUrl ?? null, splashUrl: u.imageUrl ?? null } : null;
};

/** Builds the page's records from the file, the set lookup and the saved boards' views (pure apart from its inputs). */
export function toMasterRecords(file: MetaCompsFile, lookup: SetLookup, boards: BoardView[]): MasterRecord[] {
  const ranked = consensus(file, { isEmblem: (id) => EMBLEM.test(lookup.item(id)?.name ?? "") });
  const byId = new Map(file.comps.map((c) => [c.id, c]));
  const views = new Map(boards.map((b) => [b.id, b]));
  // A comp's unit forms on its standing board, by name, to turn core and flex names into faces.
  const idByName = (comp: MetaComp) => {
    const map = new Map<string, string>();
    for (const r of [{ units: comp.board.units }, ...comp.records]) {
      for (const u of r.units) {
        const name = baseName(lookup.unit(u.unit)?.name ?? "");
        if (name && !map.has(name)) map.set(name, u.unit);
      }
    }
    return map;
  };

  const drafts = ranked.map((c) => {
    const comp = byId.get(c.id)!;
    const view = comp.boardId ? views.get(comp.boardId) : undefined;
    // A comp with a card shows the card's carry, so the tile's art and its name name one unit (a guide can carry
    // the comp with another of its units than the stats sites do: Sivir, not Nidalee).
    const carryId = view?.carry.unit.id ?? comp.carry;
    const carry = faceOf(carryId, lookup) ?? { id: carryId, name: carryId, cost: 0, portraitUrl: null, splashUrl: null };
    const unitIds = comp.board.units.map((u) => u.unit);
    const traits = view ? view.traits.filter((t) => t.active).sort((a, b) => Number(a.count <= 1) - Number(b.count <= 1) || b.count - a.count).map((t) => t.name) : activeTraits(unitIds, lookup);
    const style =
      view?.style ??
      styleGroup(
        comp.style?.family === "fast" ? { kind: "fast-level", level: comp.style.level } : comp.style?.family === "reroll" ? { kind: "reroll", carryCost: carry.cost } : null,
        comp.style?.family === "reroll" ? (comp.style.level ?? null) : null,
        // A comp with no card has no plan: its carry's big roll level (a 5-cost carry rolls at 9) names it, as a card's plan would.
        comp.style?.family === "fast" ? (bigRollLevel({ shopOdds: lookup.shopOdds() }, carry.cost, levelling.normal.map((r) => r.level)) ?? undefined) : undefined,
      );
    return { c, comp, view, carry, traits, style };
  });
  const names = nameComps(drafts.map((d) => ({ id: d.c.id, fixed: d.view?.name ?? null, plain: d.view?.plainName ?? null, traits: d.traits, carryName: d.carry.name, styleLabel: d.style.label })));

  return drafts.map(({ c, comp, view, carry, traits, style }): MasterRecord => {
    const faces = idByName(comp);
    const toFaces = (list: string[]) => list.flatMap((name) => (name === carry.name ? [] : [faceOf(faces.get(name) ?? "", lookup)].filter((f): f is UnitFace => f !== null)));
    // The emblem need follows the Requires rule (./requirements.ts), so the tile, Filters and the assessment agree.
    const emblem = shownEmblemNeed(comp.records, c.emblem);
    const emblemNames = emblem.items.map((id) => lookup.item(id)?.name ?? "").filter(Boolean);
    // What it cannot be played without, each with its item picture for the tile's badge (the emblem's art where it has one).
    const requires = requirementsOf(comp, (id) => lookup.item(id)?.category).flatMap((id) => {
      const item = lookup.item(id);
      return item ? [{ name: item.name, icon: item.imageUrl ?? null }] : [];
    });
    const name = names.get(c.id)!;
    const core = toFaces(comp.core).sort((a, b) => b.cost - a.cost);
    // How the carry deals damage, from its game role, for the tile's hover light (none for hybrid or unknown).
    const carryUnit = lookup.unit(carry.id);
    const role = carryUnit?.roleSource === "estimated" ? "unknown" : parseRole(carryUnit?.role);
    const carryDamage = role !== "unknown" && role.damage !== "hybrid" ? role.damage : null;
    const flex = toFaces(comp.flex).sort((a, b) => b.cost - a.cost);
    return {
      id: c.id,
      rank: c.rank,
      name,
      cardId: view?.id ?? null,
      carry,
      ...(carryDamage ? { carryDamage } : {}),
      carries: comp.carries.map((id) => baseName(lookup.unit(id)?.name ?? id)).filter((n) => n !== carry.name),
      core,
      flex,
      style,
      difficulty: view?.difficulty ?? c.difficulty,
      emblem: { need: emblem.need, items: emblemNames },
      itemsDependent: c.itemsDependent,
      ...(requires.length ? { requires } : {}),
      strength: c.strength,
      numbers: c.numbers,
      traits,
      assessment: assessmentOf({ ...c, emblem }, emblemNames),
      // A nicknamed board is found by its rule name's words too ("Adaptor Sivir" under "Primal Duo").
      search: [name, view && view.plainName !== name ? view.plainName : "", carry.name, ...core.map((u) => u.name), ...flex.map((u) => u.name), ...traits, style.label].join(" ").toLowerCase(),
    };
  });
}

/** The current set's meta database, or null when it has none. */
export function getMetaDatabase(setNumber = currentSetNumber()): MetaDatabase | null {
  const file = path.join(process.cwd(), "data", "sets", String(setNumber), "meta-comps.json");
  const lookup = getSetLookup(setNumber);
  if (!lookup || !existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as MetaCompsFile;
  const boards = getRecommendedBoards(setNumber)?.boards ?? [];
  return { checkedOn: data.checkedOn, patch: data.patch, records: toMasterRecords(data, lookup, boards) };
}

/** A unit face as the browser needs it: a face with its own portrait never shows its splash, so the splash stays off the page's data. */
const lean = (u: UnitFace): UnitFace => (u.portraitUrl ? { ...u, splashUrl: null } : u);

/**
 * A record as the browser may see it: an allow-list of the `BoardTile`
 * fields, so a field added to `MasterRecord` later never ships by accident.
 * Board statistics are internal only (owner, 2026-11-15): the tier name
 * (Strong, Playable, Niche) and no rank, numbers or assessment. A rated
 * record only (the page shows no other).
 */
export function toTile(r: MasterRecord & { strength: RatedStrength }): BoardTile {
  return {
    id: r.id,
    tier: r.strength,
    name: r.name,
    cardId: r.cardId,
    carry: r.carry,
    ...(r.carryDamage ? { carryDamage: r.carryDamage } : {}),
    core: r.core.map(lean),
    flex: r.flex.map(lean),
    style: r.style,
    difficulty: r.difficulty,
    emblem: r.emblem,
    ...(r.requires?.length ? { requires: r.requires } : {}),
    traits: r.traits,
    search: r.search,
  };
}

/**
 * The page order of records (owner, 2026-11-19: sort board strength by average place): tiers in page order, then
 * the games-weighted average place (./strength `playNumbers`, through the consensus), best (lowest) first, records
 * with none last, then consensus rank. Internal: only the order reaches the page, never the numbers.
 */
export function pageOrder(a: Pick<MasterRecord, "strength" | "rank" | "numbers">, b: Pick<MasterRecord, "strength" | "rank" | "numbers">): number {
  const place = (r: typeof a) => r.numbers.avgPlace ?? Infinity;
  return STRENGTH_ORDER.indexOf(a.strength as RatedStrength) - STRENGTH_ORDER.indexOf(b.strength as RatedStrength) || place(a) - place(b) || a.rank - b.rank;
}

/**
 * The Boards page's data: the saved boards it shows (for their server-drawn cards) and the browser's tiles, both in
 * page order, the main boards' ids, and the Meta row: up to five main boards' ids, best first (./meta.ts; the order
 * only, no numbers).
 */
export type BoardsPage = { boards: BoardView[]; tiles: BoardTile[]; mains: string[]; meta: string[] };

/**
 * Which boards the Boards page shows, and their tiles. Internal use of the
 * board statistics (owner, 2026-11-15: tier names are shown, the numbers are
 * internal only): only Strong, Playable and Niche boards and comps show (owner, 2026-11-14 and 2026-11-19), a
 * card shows only when its board and its comp are both rated, and the lists
 * come in tier order (Strong, Playable, Niche), then best average place first
 * within a tier (`pageOrder`), as the page draws them. The tiles carry the tier name and no
 * number. The Meta row ranks the main boards' records (the ones their tiles
 * come from) by ./meta.ts and sends only the ordered ids. Pure apart from
 * its inputs.
 */
export function boardsPage(boards: readonly BoardView[], records: readonly MasterRecord[]): BoardsPage {
  const ratedCards = new Set(records.filter(isRated).flatMap((r) => (r.cardId ? [r.cardId] : [])));
  const shownBoards = ratedBoards(boards.filter((b) => ratedCards.has(b.id)));
  const ids = new Set(shownBoards.map((b) => b.id));
  // One tile per shown card (the comp first in consensus order), then tiers in page order, best average place first within each.
  const rated = records.filter(isRated).filter((r) => r.cardId !== null && ids.has(r.cardId));
  const firsts = rated.filter((r, i, all) => all.findIndex((x) => x.cardId === r.cardId) === i);
  const tiles = firsts.slice().sort(pageOrder).map(toTile);
  const at = new Map(tiles.map((t, i) => [t.cardId, i]));
  const shown = shownBoards.slice().sort((a, b) => (at.get(a.id) ?? Infinity) - (at.get(b.id) ?? Infinity));
  // A main board's tile is found by its versions' words too (a version's name, units and traits): the grid shows
  // main boards only, so "Elderwood Ezreal" or a trait only a version has still finds its board.
  const versionWords = new Map(shown.filter((b) => b.variantOf).map((b) => [b.id, tiles.find((t) => t.cardId === b.id)?.search ?? ""]));
  const searchable = tiles.map((t) => {
    const versions = (shown.find((b) => b.id === t.cardId)?.variants ?? []).map((id) => versionWords.get(id) ?? "").filter(Boolean);
    return versions.length ? { ...t, search: [t.search, ...versions].join(" ") } : t;
  });
  const mains = shown.filter((b) => !b.variantOf).map((b) => b.id);
  const mainIds = new Set(mains);
  const meta = metaBoards(
    firsts.filter((r) => mainIds.has(r.cardId!)).map((r) => ({ id: r.cardId!, strength: r.strength, avgPlace: r.numbers.avgPlace })),
  );
  return { boards: shown, tiles: searchable, mains, meta };
}
