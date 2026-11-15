import type { UnitView } from "@/lib/sets/catalog";
import { jobRules, ROLE_JOBS, type RoleDamage, type RoleJob, type RoleRule } from "@/lib/sets/roles";

/**
 * The role chart picture: one row per job with its rule from the game files
 * and the set's units of that job, split by damage type and ordered by cost
 * then name. Units without a known role are left out (counted in `unknown`).
 * A role from the game files counts in `game`; our estimate (marked on the
 * unit as `role.estimated`) counts in `estimated`.
 */
export type RoleChartRow = {
  job: RoleJob;
  /** The game's rule lines (mana, then extra effect), or null when not downloaded. */
  rule: string[] | null;
  units: Record<RoleDamage, UnitView[]>;
};

export type RoleChart = { rows: RoleChartRow[]; game: number; estimated: number; unknown: number };

export function roleChart(units: readonly UnitView[], saved: Record<string, RoleRule>): RoleChart {
  const rules = jobRules(saved);
  const sorted = [...units].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const rows = ROLE_JOBS.map((job) => {
    const mine = sorted.filter((u) => u.role?.job === job);
    return {
      job,
      rule: rules[job] ?? null,
      units: {
        attack: mine.filter((u) => u.role?.damage === "attack"),
        magic: mine.filter((u) => u.role?.damage === "magic"),
        hybrid: mine.filter((u) => u.role?.damage === "hybrid"),
      },
    };
  });
  const estimated = units.filter((u) => u.role?.estimated).length;
  const game = units.filter((u) => u.role && !u.role.estimated).length;
  return { rows, game, estimated, unknown: units.length - game - estimated };
}

/**
 * Where a job normally stands on your half of the board (row 0 is the front,
 * 3 the back; 7 spaces a row). Casters stand in the back row (owner,
 * 2026-11-12). Assassins and specialists vary by unit, so they have no fixed
 * spaces: an assassin's spot depends on where its ability leaps or rushes
 * (owner, 2026-11-15).
 */
export const JOB_PLACE: Record<RoleJob, { spaces: [number, number][]; words: string }> = {
  tank: { spaces: row(0), words: "in the front row, where enemies reach it first" },
  fighter: { spaces: [...row(0), ...row(1)], words: "in the front rows, beside or just behind the tanks" },
  marksman: { spaces: row(3), words: "in the back row, hitting from a distance" },
  caster: { spaces: row(3), words: "in the back row, safe while its mana fills" },
  assassin: { spaces: [], words: "wherever suits its ability, so read where it leaps or rushes" },
  specialist: { spaces: [], words: "wherever its ability works best, so read its card" },
};

function row(r: number): [number, number][] {
  return Array.from({ length: 7 }, (_, c) => [r, c]);
}
