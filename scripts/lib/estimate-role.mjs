/**
 * Estimates a unit's role when the game files name none, from the unit's own
 * CommunityDragon entry (`stats` and `ability.desc`). Returns a raw role
 * value in the game's own form ("ADTank", "APCaster") so the app reads it like
 * a real one, or null when the entry lacks what the rule needs (no mana, no
 * range: summons and props). Never estimates assassin, specialist or hybrid.
 *
 * The rule (tuned on sets 15 and 16, checked on set 17 on 2026-11-12; see
 * config/roles.ts for the measured accuracy):
 * - Damage type: the ability text marks what makes it stronger with
 *   %i:scaleAD% and %i:scaleAP%. Any attack-damage marker means attack,
 *   else any ability-power marker means magic, else attack.
 * - Units that attack from 1 or 2 spaces stand in front: tank when they
 *   attack slowly (attack speed at most 0.7, as tanks do in the game files),
 *   else fighter.
 * - Units that attack from further away: marksman when the damage type is
 *   attack and the ability talks about attacks or attack speed, else caster.
 */
export const FRONT_RANGE = 2;
export const TANK_ATTACK_SPEED = 0.705;

export function estimateRole(unit) {
  const stats = unit?.stats;
  const desc = typeof unit?.ability?.desc === "string" ? unit.ability.desc : "";
  if (!stats || !Number.isFinite(stats.range) || !Number.isFinite(stats.attackSpeed) || !(stats.mana > 0)) return null;
  const markers = (key) => (desc.match(new RegExp(`%i:${key}%`, "g")) ?? []).length;
  const attack = markers("scaleAD") > 0 || markers("scaleAP") === 0;
  const damage = attack ? "AD" : "AP";
  if (stats.range <= FRONT_RANGE) return damage + (stats.attackSpeed <= TANK_ATTACK_SPEED ? "Tank" : "Fighter");
  return damage + (attack && /attacks|attack speed/i.test(desc) ? "Marksman" : "Caster");
}
