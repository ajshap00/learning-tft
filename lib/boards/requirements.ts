import { BOARD_REQUIRES } from "@/config/boards";
import type { ItemCategory } from "@/lib/sets/lookup";
import type { CompRecord, Consensus } from "./consensus";

/**
 * What a board truly cannot do without: the "Requires:" line on its Boards
 * page tile, and the one truth for whether a board needs an emblem. Only
 * facts the meta database saves (meta-comps.json records), rules and numbers
 * in config/boards.ts `BOARD_REQUIRES`. "Stronger with it" is never a
 * requirement (owner, 2026-11-14), so a consensus "required" (./consensus.ts
 * `emblemNeed`, which also counts a single site's flag or a tag, and still
 * feeds the ranking) that this rule does not back is shown as "stronger with
 * one" (`shownEmblemNeed`). The When box's emblem lines read the same rule
 * through board-notes.json `emblemRequired`, which a test keeps equal to
 * `requiredEmblems`. Pure: the caller passes the records and the item kinds.
 */

type Rule = typeof BOARD_REQUIRES;

/**
 * The emblems a board requires: each one a site flags required that a stats
 * site also sees in at least `emblemShare` of the board's games. A flag alone,
 * or an emblem-dependent tag (it names no emblem and matches by name only),
 * labels nothing.
 */
export function requiredEmblems(records: CompRecord[], rule: Rule = BOARD_REQUIRES): string[] {
  const flagged = [...new Set(records.flatMap((r) => r.emblems.filter((e) => e.required).map((e) => e.item)))];
  return flagged.filter((item) => {
    const share = Math.max(0, ...records.filter((r) => r.stats).flatMap((r) => r.emblems.filter((e) => e.item === item).map((e) => e.share ?? 0)));
    return share >= rule.emblemShare;
  });
}

/**
 * The emblem need the page shows (the Filters and the internal assessment): "required" only for the emblems
 * `requiredEmblems` backs; a consensus "required" it does not back reads "optional" ("Stronger with one").
 */
export function shownEmblemNeed(records: CompRecord[], emblem: Consensus["emblem"], rule: Rule = BOARD_REQUIRES): Consensus["emblem"] {
  const required = requiredEmblems(records, rule);
  if (required.length > 0) return { need: "required", items: required };
  return emblem.need === "required" ? { need: "optional", items: emblem.items } : emblem;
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
export function requirementsOf(comp: { records: CompRecord[]; carry: string }, categoryOf: (id: string) => ItemCategory | undefined, rule: Rule = BOARD_REQUIRES): string[] {
  return [...new Set([...requiredEmblems(comp.records, rule), ...requiredSpecialItems(comp.records, comp.carry, categoryOf, rule)])];
}

/** The tile's line: "Requires: Elderwood Emblem + Dawncore", or null with nothing to name. */
export function requiresLine(names: readonly string[]): string | null {
  return names.length ? `Requires: ${names.join(" + ")}` : null;
}
