/**
 * Game facts the public game files lack, read from MetaTFT's public set lookup
 * (data.metatft.com/lookups/TFTSet{n}_latest_en_us.json): each unit's role,
 * its ability numbers per star level and its attack damage per star level.
 * Only facts (role labels and numbers) are read: no text or pictures. The
 * fetch script asks for these only where the game files give nothing, so a
 * value from the game files always wins.
 *
 * The lookup lists each unit with its own ID (`apiName`), the game's character
 * name and its asset names (a set's IDs, as Data Dragon and matches use them,
 * appear among these).
 */
const DAMAGE = { Attack: "AD", Magic: "AP", Hybrid: "H" };
const SITE_ROLE = /^DA_Role_(Attack|Magic|Hybrid)(Tank|Fighter|Marksman|Caster|Assassin|Specialist)(?:_([A-Za-z]+))?$/;
const CALC_PREFIX = "TFTCalculationAttributes.";
/** Ability numbers built only from these are the same at every star level's base stats, so they read with certainty. */
const CERTAIN_SCALING = new Set(["AbilityPower", "AttackDamage"]);

/** "DA_Role_MagicTank_Manaless" -> "APTankManaless" (the game files' older form); null when not understood. */
export function rawRoleFromSite(value) {
  const match = typeof value === "string" ? SITE_ROLE.exec(value) : null;
  return match ? `${DAMAGE[match[1]]}${match[2]}${match[3] ?? ""}` : null;
}

/**
 * The lookup's unit for each of our unit IDs, matched by ID, character name or
 * asset name. An ID that two different listed units claim is left out.
 */
export function metaTftUnits(lookup, unitIds) {
  const wanted = new Set(unitIds);
  const units = new Map();
  const clashing = new Set();
  for (const unit of Array.isArray(lookup?.units) ? lookup.units : []) {
    if (!unit || typeof unit !== "object") continue;
    const names = [unit.apiName, unit.characterName, ...(Array.isArray(unit.assetNames) ? unit.assetNames : [])];
    for (const id of new Set(names.filter((n) => typeof n === "string" && wanted.has(n)))) {
      if (units.has(id) && units.get(id) !== unit) clashing.add(id);
      else units.set(id, unit);
    }
  }
  for (const id of clashing) units.delete(id);
  return units;
}

/** Raw role by unit ID; a unit the lookup gives no understood role is left out. */
export function metaTftRoles(lookup, unitIds) {
  const roles = new Map();
  for (const [id, unit] of metaTftUnits(lookup, unitIds)) {
    const role = rawRoleFromSite(unit.role);
    if (role) roles.set(id, role);
  }
  return roles;
}

/** A curve row's value at a star level: rows are [level, value] steps, the last step at or below the level counts. */
export function curveAt(rows, level) {
  if (!Array.isArray(rows)) return null;
  let value = null;
  for (const row of rows) {
    if (!Array.isArray(row) || typeof row[0] !== "number" || typeof row[1] !== "number" || !Number.isFinite(row[1])) return null;
    if (row[0] <= level) value = row[1];
  }
  return value;
}

/** How the site's description formats each number, by placeholder name ("percent", "percentMinusOne"...). */
function formats(desc) {
  const found = new Map();
  for (const tag of String(desc ?? "").matchAll(/<TFT(?:Attribute|CurveTable)\b([^>]*)>/g)) {
    const attrs = Object.fromEntries([...tag[1].matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), m[2]]));
    const name = attrs.row ?? (attrs.attributeid?.startsWith(CALC_PREFIX) ? attrs.attributeid.slice(CALC_PREFIX.length) : null);
    if (name && attrs.format) found.set(name, attrs.format);
  }
  return found;
}

/**
 * For one lookup unit: a function from a placeholder name (as in the game
 * files' description, such as "MagicDamageCalc1" or "Duration") to
 * { values: [one, two, three], format? }, or null. A computed number is read
 * only when the site marks it resolved and it is built from flat amounts,
 * ability power and attack damage alone (a number built on health, armour or
 * other stats changes with star-level stats the files do not give). A plain
 * number comes from the unit's curve rows.
 */
export function siteAbilityValues(unit) {
  const calcs = unit?.ability?.attributeCalcs ?? {};
  const rows = { ...(unit?.curveValues ?? {}), ...(unit?.curveTable ?? {}) };
  const formatOf = formats(unit?.ability?.desc);
  return (name) => {
    const format = formatOf.get(name);
    const calc = calcs[CALC_PREFIX + name];
    if (calc) {
      const certain =
        calc.resolved === true &&
        Array.isArray(calc.terms) &&
        calc.terms.length > 0 &&
        calc.terms.every(
          (t) => (t.op === "add" || t.op === "override") && (t.type === "flat" || (t.type === "scaled" && CERTAIN_SCALING.has(t.scaling))),
        );
      const values = Array.isArray(calc.values) ? calc.values.slice(0, 3) : [];
      return certain && values.length === 3 ? { values, ...(format ? { format } : {}) } : null;
    }
    if (!rows[name]) return null;
    const values = [1, 2, 3].map((level) => curveAt(rows[name], level));
    return values.every((v) => v !== null) ? { values, ...(format ? { format } : {}) } : null;
  };
}

/** Attack damage at 1, 2 and 3 stars from the unit's curve rows, or null. */
export function siteStarAttackDamage(unit) {
  const rows = unit?.curveTable?.AutoAttackDamage;
  const values = [1, 2, 3].map((level) => curveAt(rows, level));
  return values.every((v) => v !== null) ? values : null;
}
