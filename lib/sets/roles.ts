/**
 * A unit's role has two halves: how it deals damage (attack, magic or both)
 * and its job on the board. The game files store both in one raw value such
 * as "ADTank" or "APCaster" (CommunityDragon's `role` on each unit, saved by
 * the fetch script). Older names live on in that value: "Carry" is the
 * marksman and "Reaper" the assassin. Variants add a word after the job
 * ("APCasterHighMana") and keep the same two halves.
 */
export type RoleDamage = "attack" | "magic" | "hybrid";
export type RoleJob = "tank" | "fighter" | "marksman" | "caster" | "assassin" | "specialist";
export type UnitRole = {
  damage: RoleDamage;
  job: RoleJob;
  /** Set only by downloads made before 2026-11-12, when roles the game files lacked were estimated. */
  estimated?: boolean;
};

/** Jobs in teaching order: front line, back line, then the unusual ones. */
export const ROLE_JOBS: readonly RoleJob[] = ["tank", "fighter", "marksman", "caster", "assassin", "specialist"];

/** Whether a unit's game role is a tank (from the game files or a site that lists it, never an old estimate). */
export function isTankRole(unit: { role?: UnitRole }): boolean {
  return unit.role?.job === "tank" && !unit.role.estimated;
}

/** The words shown for each half of a role. */
export const ROLE_DAMAGE_NAME: Record<RoleDamage, string> = { attack: "Attack", magic: "Magic", hybrid: "Hybrid" };
export const ROLE_JOB_NAME: Record<RoleJob, string> = {
  tank: "Tank",
  fighter: "Fighter",
  marksman: "Marksman",
  caster: "Caster",
  assassin: "Assassin",
  specialist: "Specialist",
};

/** A role as the game words it: "Magic Tank". */
export function roleName(role: Pick<UnitRole, "damage" | "job">): string {
  return `${ROLE_DAMAGE_NAME[role.damage]} ${ROLE_JOB_NAME[role.job]}`;
}

const DAMAGE: Record<string, RoleDamage> = { AD: "attack", AP: "magic", H: "hybrid" };
const JOB: Record<string, RoleJob> = {
  Tank: "tank",
  Fighter: "fighter",
  Carry: "marksman",
  Marksman: "marksman",
  Caster: "caster",
  Reaper: "assassin",
  Assassin: "assassin",
  Specialist: "specialist",
};
const RAW_ROLE = /^(AD|AP|H)(Tank|Fighter|Carry|Marksman|Caster|Reaper|Assassin|Specialist)/;

/** The two halves of a raw role value, or "unknown" when it is missing or not understood. */
export function parseRole(raw: string | null | undefined): UnitRole | "unknown" {
  const match = typeof raw === "string" ? RAW_ROLE.exec(raw) : null;
  if (!match) return "unknown";
  return { damage: DAMAGE[match[1]], job: JOB[match[2]] };
}

/** A role's built-in rule as the game words it: how it gains mana, then its extra effect. */
export type RoleRule = { name: string; rule: string[] };

/**
 * One rule per job from the saved role rules (keyed by raw role value). The
 * rule is the same for every damage type in the game files; the plain
 * attack, magic or hybrid version (no variant words) is preferred.
 */
export function jobRules(saved: Record<string, RoleRule>): Partial<Record<RoleJob, string[]>> {
  const rules: Partial<Record<RoleJob, string[]>> = {};
  const entries = Object.entries(saved).sort(([a], [b]) => a.length - b.length || a.localeCompare(b));
  for (const [raw, { rule }] of entries) {
    const role = parseRole(raw);
    if (role === "unknown" || rules[role.job] || rule.length === 0) continue;
    rules[role.job] = rule;
  }
  return rules;
}

/**
 * The game's role rule lines capitalise stat names mid-sentence ("Gain 2 Mana
 * Regen."). For display, lower-case every capitalised word that does not
 * start a sentence ("Gain 2 mana regen."). The saved text is not changed.
 */
export function tidyRuleCase(line: string): string {
  return line
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/(?<=\S.*)\b[A-Z][a-z]+\b/g, (word) => word.toLowerCase()))
    .join(" ");
}
