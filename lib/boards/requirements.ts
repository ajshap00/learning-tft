import { BOARD_REQUIRES } from "@/config/boards";
import type { ItemCategory } from "@/lib/sets/lookup";
import type { CompRecord, Consensus } from "./consensus";

/**
 * What a board truly cannot do without: the "Requires:" line on its Boards
 * page tile. Only facts the meta database saves (meta-comps.json records),
 * rules and numbers in config/boards.ts `BOARD_REQUIRES`. "Stronger with it"
 * is never a requirement (owner, 2026-11-14), so this is stricter than the
 * consensus emblem need (./consensus.ts `emblemNeed`), which also counts a
 * single site's flag. Pure: the caller passes the records and the item kinds.
 */

type Rule = typeof BOARD_REQUIRES;

/**
 * The emblems a board requires: each one a site flags required, backed by a
 * second source, either a stats site that sees it in at least
 * `emblemShare` of the board's games or another site tagging the board
 * emblem-dependent. An emblem-dependent tag that names no emblem labels nothing.
 */
export function requiredEmblems(records: CompRecord[], emblem: Consensus["emblem"], rule: Rule = BOARD_REQUIRES): string[] {
  if (emblem.need !== "required") return [];
  return emblem.items.filter((item) => {
    const flaggedBy = new Set(records.filter((r) => r.emblems.some((e) => e.item === item && e.required)).map((r) => r.source));
    if (flaggedBy.size === 0) return false;
    const share = Math.max(0, ...records.filter((r) => r.stats).flatMap((r) => r.emblems.filter((e) => e.item === item).map((e) => e.share ?? 0)));
    const tagged = records.some((r) => r.tags?.emblemsDependent && !flaggedBy.has(r.source));
    return share >= rule.emblemShare || tagged;
  });
}

/**
 * Special items (kinds in `specialKinds`: artifacts, radiant items) the carry depends on: one in at least
 * `specialItemShare` of the records that list the carry's items, over at least `specialItemBuilds` of them.
 */
export function requiredSpecialItems(records: CompRecord[], carry: string, categoryOf: (id: string) => ItemCategory | undefined, rule: Rule = BOARD_REQUIRES): string[] {
  const builds = records.flatMap((r) => r.units.filter((u) => u.unit === carry && u.items.length > 0).slice(0, 1).map((u) => new Set(u.items)));
  if (builds.length < rule.specialItemBuilds) return [];
  const kinds: readonly string[] = rule.specialKinds;
  const counts = new Map<string, number>();
  for (const build of builds) for (const item of build) if (kinds.includes(categoryOf(item) ?? "")) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].filter(([, n]) => n / builds.length >= rule.specialItemShare).map(([item]) => item);
}

/** Every requirement of a board, emblems first, as item ids (the caller names them from the set data). */
export function requirementsOf(
  comp: { records: CompRecord[]; carry: string },
  emblem: Consensus["emblem"],
  categoryOf: (id: string) => ItemCategory | undefined,
  rule: Rule = BOARD_REQUIRES,
): string[] {
  return [...new Set([...requiredEmblems(comp.records, emblem, rule), ...requiredSpecialItems(comp.records, comp.carry, categoryOf, rule)])];
}

/** The tile's line: "Requires: Elderwood Emblem + Dawncore", or null with nothing to name. */
export function requiresLine(names: readonly string[]): string | null {
  return names.length ? `Requires: ${names.join(" + ")}` : null;
}
