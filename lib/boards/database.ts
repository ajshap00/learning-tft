import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { SITE_LABELS } from "@/config/boards";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { baseName } from "@/lib/sets/catalog";
import type { SetLookup } from "@/lib/sets/lookup";
import { assessmentOf, consensus, type CompSource, type MetaComp, type MetaCompsFile } from "./consensus";
import { boardName, type BoardView } from "./derive";
import type { MasterRecord, UnitFace } from "./filters";
import { getRecommendedBoards } from "./index";
import { styleGroup } from "./styles";

/**
 * The meta database for the Boards page: data/sets/<set>/meta-comps.json
 * (saved by `npm run fetch-meta-boards`), ranked by ./consensus.ts and
 * dressed for the page from the set catalogue (names, faces, traits).
 * Server only; the result is plain data. Null when the file or the set's
 * files are missing.
 */
export type MetaDatabase = {
  checkedOn: string;
  patch: string;
  records: MasterRecord[];
  /** The sites, stats sites first, with their page labels (config/boards.ts `SITE_LABELS`). */
  sites: { site: string; label: string; kind: "stats" | "guide" }[];
};

const EMBLEM = /^(.+) Emblem$/;

/** Each source's page label (config/boards.ts `SITE_LABELS`): its site name, or a neutral "Stats A" / "Guide B" by kind in file order. */
export function siteLabels(sources: CompSource[], showNames: boolean = SITE_LABELS.showNames): Map<string, string> {
  const labels = new Map<string, string>();
  const seen = { stats: 0, guide: 0 };
  for (const s of sources) {
    if (s.kind === "annotation" || labels.has(s.site)) continue;
    labels.set(s.site, showNames ? s.site : `${s.kind === "stats" ? "Stats" : "Guide"} ${String.fromCharCode(65 + seen[s.kind]++)}`);
  }
  return labels;
}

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

/** Unique names: a comp's card name when it has one, else its leading trait and carry, then two traits, then the play style, then a number. */
function nameComps(drafts: { id: string; fixed: string | null; traits: string[]; carryName: string; styleLabel: string }[]): Map<string, string> {
  const names = new Map<string, string>();
  const taken = new Set(drafts.flatMap((d) => (d.fixed ? [d.fixed] : [])));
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
  const labels = siteLabels(file.sources);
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
    const carry = faceOf(comp.carry, lookup) ?? { id: comp.carry, name: comp.carry, cost: 0, portraitUrl: null, splashUrl: null };
    const unitIds = comp.board.units.map((u) => u.unit);
    const traits = view ? view.traits.filter((t) => t.active).sort((a, b) => Number(a.count <= 1) - Number(b.count <= 1) || b.count - a.count).map((t) => t.name) : activeTraits(unitIds, lookup);
    const style =
      view?.style ??
      styleGroup(
        comp.style?.family === "fast" ? { raw: "", kind: "fast-level", level: comp.style.level } : comp.style?.family === "reroll" ? { raw: "", kind: "reroll", carryCost: carry.cost } : null,
        comp.style?.family === "reroll" ? (comp.style.level ?? null) : null,
      );
    return { c, comp, view, carry, traits, style };
  });
  const names = nameComps(drafts.map((d) => ({ id: d.c.id, fixed: d.view?.name ?? null, traits: d.traits, carryName: d.carry.name, styleLabel: d.style.label })));

  return drafts.map(({ c, comp, view, carry, traits, style }): MasterRecord => {
    const faces = idByName(comp);
    const toFaces = (list: string[]) => list.flatMap((name) => (name === carry.name ? [] : [faceOf(faces.get(name) ?? "", lookup)].filter((f): f is UnitFace => f !== null)));
    const emblemNames = c.emblem.items.map((id) => lookup.item(id)?.name ?? "").filter(Boolean);
    const name = names.get(c.id)!;
    const core = toFaces(comp.core).sort((a, b) => b.cost - a.cost);
    const flex = toFaces(comp.flex).sort((a, b) => b.cost - a.cost);
    return {
      id: c.id,
      rank: c.rank,
      score: c.score,
      name,
      cardId: view?.id ?? null,
      carry,
      carries: comp.carries.map((id) => baseName(lookup.unit(id)?.name ?? id)).filter((n) => n !== carry.name),
      core,
      flex,
      style,
      difficulty: view?.difficulty ?? c.difficulty,
      emblem: { need: c.emblem.need, items: emblemNames },
      itemsDependent: c.itemsDependent,
      strength: c.strength,
      numbers: c.numbers,
      sites: c.sites.map((s) => ({ ...s, label: labels.get(s.site) ?? s.site })),
      agreement: c.agreement,
      coverage: { listed: c.coverage.listed.length, of: c.coverage.of, labels: c.coverage.listed.map((s) => labels.get(s) ?? s) },
      traits,
      assessment: assessmentOf(c, emblemNames),
      search: [name, carry.name, ...core.map((u) => u.name), ...flex.map((u) => u.name), ...traits, style.label].join(" ").toLowerCase(),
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
  const labels = siteLabels(data.sources);
  const sites = [...labels].map(([site, label]) => ({ site, label, kind: data.sources.find((s) => s.site === site && s.kind !== "annotation")!.kind as "stats" | "guide" }));
  sites.sort((a, b) => Number(a.kind !== "stats") - Number(b.kind !== "stats"));
  return { checkedOn: data.checkedOn, patch: data.patch, records: toMasterRecords(data, lookup, boards), sites };
}
