/**
 * Build profiles: a unit whose ability works differently by what it is built
 * with (set-details.json `builds`, read by scripts/lib/unit-builds.mjs from the
 * ability's per-build lines). The trait text says the ability follows
 * whichever of attack damage or ability power is higher; a board's items
 * decide that here: the build whose stat more of the held items give wins,
 * and a tie (or no items) keeps the build the data marks as the default.
 * Rules read data only: no unit is named.
 */

export type BuildKind = "AD" | "AP";
export const BUILD_KINDS: readonly BuildKind[] = ["AD", "AP"];

/** One build's facts: its ability line, and the range and raw role that line states (null: the unit's own). */
export type UnitBuild = { text: string; range: number | null; role: string | null };
export type UnitBuilds = { default: BuildKind; AD: UnitBuild; AP: UnitBuild };

/** The stat each build follows, in words. */
export const BUILD_STAT_WORD: Record<BuildKind, string> = { AD: "attack damage", AP: "ability power" };

/** The build's name as the site words it. */
export const BUILD_NAME: Record<BuildKind, string> = { AD: "attack damage build", AP: "ability power build" };

/** Stat keys (set data) and stat words (item views) that count toward each build. */
const BUILD_STAT: Record<string, BuildKind> = { AD: "AD", "attack damage": "AD", AP: "AP", "ability power": "AP" };

/** Which builds an item's stats feed: attack damage, ability power, both or neither. */
export function itemBuilds(stats: readonly string[] | undefined): Set<BuildKind> {
  return new Set((stats ?? []).map((s) => BUILD_STAT[s]).filter((k): k is BuildKind => Boolean(k)));
}

/**
 * The build a unit plays with these items: the one whose stat more items give (an item giving both counts for both);
 * a tie, or no such items, keeps the default. Each entry is one item's stat keys or stat words.
 */
export function buildFromItems(builds: Pick<UnitBuilds, "default">, items: readonly (readonly string[] | undefined)[]): BuildKind {
  let ad = 0;
  let ap = 0;
  for (const stats of items) {
    const kinds = itemBuilds(stats);
    if (kinds.has("AD")) ad++;
    if (kinds.has("AP")) ap++;
  }
  return ad > ap ? "AD" : ap > ad ? "AP" : builds.default;
}

/** Whether an item suits a build: it gives that build's stat, or neither build's stat (it helps either way). */
export function itemSuitsBuild(stats: readonly string[] | undefined, kind: BuildKind): boolean {
  const kinds = itemBuilds(stats);
  return kinds.size === 0 || kinds.has(kind);
}

/** A build line marker in the plain ability text: "Adaptor: ..." (any word, a colon). */
const LINE_WORD = /^([A-Za-z' ]+):\s*/;

/**
 * The ability text for one build: every line that is not a build line, plus that build's own line
 * (the build lines are the ones whose text matches a saved build's text).
 */
export function abilityForBuild(text: string | null, builds: Record<BuildKind, { text: string }>, kind: BuildKind): string | null {
  if (!text) return text;
  const other = builds[kind === "AD" ? "AP" : "AD"].text;
  return text
    .split("\n")
    .filter((line) => line.replace(LINE_WORD, "").trim() !== other)
    .join("\n");
}
