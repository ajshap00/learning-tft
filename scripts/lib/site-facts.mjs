/**
 * Unit roles from MetaTFT's public set lookup (data.metatft.com/lookups/
 * TFTSet{n}_latest_en_us.json), for sets whose public game files leave most
 * roles out. Only the role, a game fact, is read: no text, numbers or pictures.
 *
 * The lookup lists each unit with its own ID (`apiName`), the game's character
 * name and its asset names (a set's IDs, as Data Dragon and matches use them,
 * appear among these), and a role such as "DA_Role_MagicTank" or
 * "DA_Role_AttackSpecialist_Ammo". The role is rewritten in the game files'
 * older form ("APTank", "ADSpecialistAmmo") so lib/sets/roles reads it like
 * any other.
 */
const DAMAGE = { Attack: "AD", Magic: "AP", Hybrid: "H" };
const SITE_ROLE = /^DA_Role_(Attack|Magic|Hybrid)(Tank|Fighter|Marksman|Caster|Assassin|Specialist)(?:_([A-Za-z]+))?$/;

/** "DA_Role_MagicTank_Manaless" -> "APTankManaless"; null when not understood. */
export function rawRoleFromSite(value) {
  const match = typeof value === "string" ? SITE_ROLE.exec(value) : null;
  return match ? `${DAMAGE[match[1]]}${match[2]}${match[3] ?? ""}` : null;
}

/**
 * Raw role by unit ID for the IDs asked for, from a MetaTFT lookup. An ID that
 * two listed units claim with different roles is left out.
 */
export function metaTftRoles(lookup, unitIds) {
  const wanted = new Set(unitIds);
  const roles = new Map();
  const clashing = new Set();
  for (const unit of Array.isArray(lookup?.units) ? lookup.units : []) {
    const role = rawRoleFromSite(unit?.role);
    if (!role) continue;
    const names = [unit.apiName, unit.characterName, ...(Array.isArray(unit.assetNames) ? unit.assetNames : [])];
    for (const id of new Set(names.filter((n) => typeof n === "string" && wanted.has(n)))) {
      if (roles.has(id) && roles.get(id) !== role) clashing.add(id);
      else roles.set(id, role);
    }
  }
  for (const id of clashing) roles.delete(id);
  return roles;
}
