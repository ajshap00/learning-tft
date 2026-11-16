import type { BuildKind } from "@/lib/sets/builds";
import { BOARD_COLS } from "@/lib/game/sandbox";
import type { Layout } from "./positioning";

/**
 * data/sets/<set>/unit-profiles.json: where a unit tends to stand when it is
 * not the board's carry, in zone words only (owner, 2026-11-16). A profile is a
 * generalisation across many strong boards, never one board's spot: rows
 * (front, second, third, back), sides relative to the carry (carry, middle,
 * far), the edge columns and the far back corner. It never holds a hex, a row
 * number or a column.
 *
 * Profiles never move a unit: the engine (lib/boards/positioning) places every
 * unit by its own rules. `checkProfiles` only flags a placement outside a
 * profile, so a drift after a patch or an engine change is visible; a flag is a
 * question for a person, not an error (docs/rules/positioning.md, "Unit profiles").
 */

export const PROFILE_ROWS = ["front", "second", "third", "back"] as const;
export const PROFILE_SIDES = ["carry", "middle", "far"] as const;
export const PROFILE_CONFIDENCE = ["high", "medium", "low"] as const;
export type ProfileRow = (typeof PROFILE_ROWS)[number];
export type ProfileSide = (typeof PROFILE_SIDES)[number];
export type ProfileConfidence = (typeof PROFILE_CONFIDENCE)[number];

/** A zone: rows and sides the unit stands in (either left out: any), whether it stands on an edge column, whether it takes the far back corner. */
export type Zone = { rows?: ProfileRow[]; sides?: ProfileSide[]; edge?: boolean; farCorner?: boolean };

export type UnitProfile = {
  /** Where it stands on most strong boards. A placement outside it is a soft flag. */
  preferred: Zone;
  /** Where it stands at all on those boards. A placement outside it is a strong flag. */
  allowed: Zone;
  /** For a unit whose ability works differently by build: a preferred zone per build, read when the unit plays that build. */
  byBuild?: Partial<Record<BuildKind, { preferred: Zone; confidence: ProfileConfidence; evidence: string }>>;
  confidence: ProfileConfidence;
  /** Why, in our own words, from the unit's ability (optional). */
  why?: string;
  /** Counts behind the profile, in words ("front row 13 of 16"). Required. */
  evidence: string;
};

export type UnitProfilesFile = { patch: string; profiles: Record<string, UnitProfile> };

const ZONE_KEYS = new Set(["rows", "sides", "edge", "farCorner"]);
const PROFILE_KEYS = new Set(["preferred", "allowed", "byBuild", "confidence", "why", "evidence"]);
const BUILD_KEYS = new Set(["preferred", "confidence", "evidence"]);

function zoneProblems(at: string, zone: unknown): string[] {
  if (!zone || typeof zone !== "object" || Array.isArray(zone)) return [`${at}: must be a zone object`];
  const z = zone as Record<string, unknown>;
  const out: string[] = [];
  for (const k of Object.keys(z)) if (!ZONE_KEYS.has(k)) out.push(`${at}: unknown field "${k}" (a position never belongs here)`);
  const words = (k: string, vocab: readonly string[]) => {
    const v = z[k];
    if (v === undefined) return;
    if (!Array.isArray(v) || v.length === 0 || v.some((w) => typeof w !== "string" || !vocab.includes(w))) out.push(`${at}.${k}: a list of ${vocab.join(", ")}`);
  };
  words("rows", PROFILE_ROWS);
  words("sides", PROFILE_SIDES);
  for (const k of ["edge", "farCorner"]) if (z[k] !== undefined && typeof z[k] !== "boolean") out.push(`${at}.${k}: true or false`);
  return out;
}

/** Problems with the file: unknown units, words outside the vocabulary, a missing confidence or evidence, any other field. */
export function validateProfiles(file: UnitProfilesFile, unitIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const [id, p] of Object.entries(file.profiles ?? {})) {
    if (!unitIds.has(id)) problems.push(`${id}: no unit in the set has this id`);
    for (const k of Object.keys(p)) if (!PROFILE_KEYS.has(k)) problems.push(`${id}: unknown field "${k}"`);
    problems.push(...zoneProblems(`${id}.preferred`, p.preferred), ...zoneProblems(`${id}.allowed`, p.allowed));
    if (!PROFILE_CONFIDENCE.includes(p.confidence)) problems.push(`${id}: confidence must be one of ${PROFILE_CONFIDENCE.join(", ")}`);
    if (typeof p.evidence !== "string" || p.evidence.trim().length < 10) problems.push(`${id}: needs its evidence in words`);
    if (p.why !== undefined && (typeof p.why !== "string" || p.why.trim().length < 20)) problems.push(`${id}: why must be a sentence`);
    for (const [kind, b] of Object.entries(p.byBuild ?? {})) {
      if (kind !== "AD" && kind !== "AP") problems.push(`${id}.byBuild: unknown build "${kind}"`);
      for (const k of Object.keys(b ?? {})) if (!BUILD_KEYS.has(k)) problems.push(`${id}.byBuild.${kind}: unknown field "${k}"`);
      problems.push(...zoneProblems(`${id}.byBuild.${kind}.preferred`, b?.preferred));
      if (!b || !PROFILE_CONFIDENCE.includes(b.confidence)) problems.push(`${id}.byBuild.${kind}: confidence must be one of ${PROFILE_CONFIDENCE.join(", ")}`);
      if (!b || typeof b.evidence !== "string" || b.evidence.trim().length < 10) problems.push(`${id}.byBuild.${kind}: needs its evidence in words`);
    }
  }
  return problems;
}

/** A placement outside a unit's profile. "allowed": outside where it stands at all (strong); "preferred": outside where it stands most (soft). */
export type ProfileFlag = { unitId: string; level: "allowed" | "preferred"; rule: "rows" | "sides" | "edge" | "farCorner"; confidence: ProfileConfidence; note: string };

/** The zone words for a hex, relative to the layout's carry side. */
export function zoneOf(hex: { row: number; col: number }, side: Layout["side"]): { row: ProfileRow; side: ProfileSide; edge: boolean; farCorner: boolean } {
  const d = side === "left" ? hex.col : BOARD_COLS - 1 - hex.col;
  const mid = (BOARD_COLS - 1) / 2;
  return {
    row: PROFILE_ROWS[hex.row],
    side: d < mid ? "carry" : d > mid ? "far" : "middle",
    edge: hex.col === 0 || hex.col === BOARD_COLS - 1,
    farCorner: hex.row === PROFILE_ROWS.length - 1 && d === BOARD_COLS - 1,
  };
}

function zoneBreaks(zone: Zone, z: ReturnType<typeof zoneOf>): ProfileFlag["rule"][] {
  const out: ProfileFlag["rule"][] = [];
  if (zone.rows && !zone.rows.includes(z.row)) out.push("rows");
  if (zone.sides && !zone.sides.includes(z.side)) out.push("sides");
  if (zone.edge !== undefined && zone.edge !== z.edge) out.push("edge");
  if (zone.farCorner !== undefined && zone.farCorner !== z.farCorner) out.push("farCorner");
  return out;
}

const describe = (z: ReturnType<typeof zoneOf>) => `${z.row} row, ${z.side === "middle" ? "middle" : `${z.side} side`}${z.farCorner ? ", far back corner" : z.edge ? ", edge" : ""}`;

/**
 * Flags for every non-carry unit standing outside its profile (`builds`: the build each placed unit plays, by its
 * index, for profiles that differ by build). Never changes the layout.
 */
export function checkProfiles(layout: Pick<Layout, "placements" | "carryId" | "side">, profiles: UnitProfilesFile["profiles"], builds: readonly (BuildKind | null)[] = []): ProfileFlag[] {
  const flags: ProfileFlag[] = [];
  for (const p of layout.placements) {
    const profile = profiles[p.unitId];
    if (!profile || p.unitId === layout.carryId) continue;
    const z = zoneOf(p, layout.side);
    for (const rule of zoneBreaks(profile.allowed, z)) flags.push({ unitId: p.unitId, level: "allowed", rule, confidence: profile.confidence, note: `stands ${describe(z)}, outside where it stands at all` });
    const kind = builds[p.index] ?? null;
    const build = kind ? profile.byBuild?.[kind] : undefined;
    const preferred = build?.preferred ?? profile.preferred;
    for (const rule of zoneBreaks(preferred, z)) {
      if (flags.some((f) => f.unitId === p.unitId && f.rule === rule)) continue;
      flags.push({ unitId: p.unitId, level: "preferred", rule, confidence: build?.confidence ?? profile.confidence, note: `stands ${describe(z)}, not where it stands most${build ? ` in its ${kind} build` : ""}` });
    }
  }
  return flags;
}
