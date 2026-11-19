/**
 * A patch where the public game files lag the live game (owner, 2026-11-19).
 *
 * Normally a value from the game files (CommunityDragon) always wins and
 * MetaTFT's public set lookup only fills facts the files lack. On patch 18.7
 * CommunityDragon's set 18 data still held 18.6 values (Kennen without Sprykin,
 * Sprykin at 55%, Advanced Loan at 20 gold), while MetaTFT's lookup was built
 * from the 18.7 release and matched Riot's 18.7 notes. For such a patch, a
 * checked-in file `data/sets/<set>/site-override.json` ({ patch, decidedBy, why,
 * scope: { traits, units, augments } }) lets the lookup's numbers replace the
 * files' ones, only for the ids in `scope` (the ones the patch notes name), for:
 *   - each unit's traits (by trait name),
 *   - each unit's 1-star stats and the numbers in its ability variables,
 *   - each trait's numbers (its effect variables),
 *   - each augment's numbers (its effect values).
 * Text, names and pictures still come from the game files; only numbers and
 * trait lists move. Every value replaced is listed in set-details.json
 * (`siteOverride.changes`), so the data says what came from MetaTFT and why.
 * Differences outside the scope are left as the files have them and listed
 * (`siteOverride.outOfScope`) for a person to look at: the two sources model
 * some things differently (Lux's forms, Summoner's 3-unit step), so a
 * difference is not always a change.
 *
 * It turns itself off: it applies only while data/sets/current.json names
 * that set and patch AND the lookup says it was built from that patch's
 * release (`_metadata.release` "rls-18.7..."). The next patch (or set) ignores
 * the file. When the game files have caught up, nothing differs, the run says
 * so, and the file can be deleted. `tests/sets-patch-notes.test.ts` checks the
 * result against the patch notes (data/sets/<set>/patch-notes-<patch>.json).
 */

import { fnv1a } from "./tft-text.mjs";
import { curveAt, metaTftUnits } from "./site-facts.mjs";

/** The patch ("18.7") the lookup was built from, or null. */
export function lookupPatch(lookup) {
  const match = /^rls-(\d+)\.(\d+)\./.exec(String(lookup?._metadata?.release ?? ""));
  return match ? `${Number(match[1])}.${Number(match[2])}` : null;
}

/** Whether the override file applies to this run, with the reason when it does not. */
export function overrideActive(override, current, setNumber, lookup) {
  if (!override || typeof override.patch !== "string") return { active: false, reason: "no override file" };
  if (current?.setNumber !== setNumber || current?.patch !== override.patch) {
    return { active: false, reason: `current.json names ${current?.setNumber}/${current?.patch}, the override is for ${setNumber}/${override.patch}` };
  }
  const built = lookupPatch(lookup);
  if (built !== override.patch) return { active: false, reason: `MetaTFT's lookup is from ${built ?? "an unknown"} release, not ${override.patch}` };
  return { active: true, reason: "" };
}

const close = (a, b) => Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a), Math.abs(b));
/** A changed number this far from the old one is more likely a different format than a balance change. */
const plausible = (from, to) => from === 0 || to === 0 ? close(from, to) : to / from >= 0.4 && to / from <= 2.5;

/**
 * The lookup row's values in the files' format: as is, or minus 1 (the site keeps
 * "percentMinusOne" multipliers such as 1.45 where the files keep 0.45; only shares
 * below 1 in the files can be such). The form that agrees with an unchanged value
 * wins; else the plausible one; else null.
 */
function inFileFormat(pairs) {
  if (pairs.length === 0) return null;
  const shifts = pairs.every(([file, site]) => Math.abs(file) < 1 && site >= 0.5 && site <= 2.5) ? [0, 1] : [0];
  for (const shift of shifts) if (pairs.some(([file, site]) => close(file, site - shift))) return shift;
  for (const shift of shifts) if (pairs.every(([file, site]) => plausible(file, site - shift))) return shift;
  return null;
}

/** The highest column a curve row has (the files' "<row>_<n>" names the row's top value). */
const lastColumn = (steps) => Math.max(...steps.filter(Array.isArray).map((r) => r[0]));

/** The files' key for a lookup row name: the same name in any case, or its hash. */
function fileKey(variables, name) {
  const lower = name.toLowerCase();
  const plain = Object.keys(variables).find((k) => k.toLowerCase() === lower);
  if (plain) return plain;
  const hashed = fnv1a(name);
  return hashed in variables ? hashed : null;
}

/** Rows by name, curve values and curve table merged. */
const rowsOf = (entry) => ({ ...(entry?.curveValues ?? {}), ...(entry?.curveTable ?? {}) });

/**
 * Replaces stale numbers in a copy of CommunityDragon's data. Returns the copy and the list of changes.
 * @param {any} cdragon CommunityDragon's cdragon/tft/en_us.json, shaped as the fetch script reads it
 * @param {number} setNumber
 * @param {any} lookup MetaTFT's set lookup
 * @param {Set<string>} unitIds the set's unit ids
 */
export function applySiteOverride(cdragon, setNumber, lookup, unitIds, scope = {}) {
  const data = structuredClone(cdragon);
  const set = data.sets[String(setNumber)];
  const changes = [];
  const outOfScope = [];
  const inScope = { trait: new Set(scope.traits ?? []), unitTraits: new Set(scope.units ?? []), unitStat: new Set(scope.units ?? []), unitAbility: new Set(scope.units ?? []), augment: new Set(scope.augments ?? []) };
  /** Records a difference; true when it is in scope and the value should be replaced. */
  const note = (kind, id, field, from, to) => {
    const entry = { kind, id, field, from, to };
    if (!inScope[kind].has(id)) {
      outOfScope.push(entry);
      return false;
    }
    changes.push(entry);
    return true;
  };

  // Traits: each effect (breakpoint) i reads the lookup row at column i + 1.
  const siteTraits = new Map((lookup.traits ?? []).map((t) => [t.apiName, t]));
  for (const trait of set.traits) {
    const site = siteTraits.get(trait.apiName);
    if (!site) continue;
    const effects = trait.effects ?? [];
    for (const [row, steps] of Object.entries(rowsOf(site))) {
      const keyed = effects.map((e, i) => ({ e, i, key: e.variables ? fileKey(e.variables, row) : null })).filter((x) => x.key);
      if (keyed.length === 0) continue;
      const pairs = keyed.map(({ e, i, key }) => [e.variables[key], curveAt(steps, i + 1)]).filter(([a, b]) => typeof a === "number" && typeof b === "number");
      const shift = inFileFormat(pairs);
      if (shift === null) continue;
      for (const { e, i, key } of keyed) {
        const site = curveAt(steps, i + 1);
        if (typeof site !== "number" || typeof e.variables[key] !== "number") continue;
        const to = Math.round((site - shift) * 1e6) / 1e6;
        if (close(e.variables[key], to)) continue;
        if (note("trait", trait.apiName, `${row}@${e.minUnits ?? i}`, e.variables[key], to)) e.variables[key] = to;
      }
    }
  }

  // Units: traits by name, 1-star stats, ability variables (index 1..4 = star levels 1..4).
  const traitNames = new Set(set.traits.map((t) => t.name));
  const siteUnits = metaTftUnits(lookup, unitIds);
  for (const unit of set.champions) {
    const site = siteUnits.get(unit.apiName);
    if (!site) continue;
    if (Array.isArray(site.traits) && site.traits.length > 0 && site.traits.every((t) => traitNames.has(t))) {
      const before = unit.traits ?? [];
      if (before.length !== site.traits.length || before.some((t) => !site.traits.includes(t))) {
        if (note("unitTraits", unit.apiName, "traits", before, site.traits)) unit.traits = [...site.traits];
      }
    }
    for (const [key, value] of Object.entries(site.stats ?? {})) {
      const from = unit.stats?.[key];
      if (typeof value !== "number" || typeof from !== "number" || close(from, value) || !plausible(from, value)) continue;
      if (note("unitStat", unit.apiName, key, from, value)) unit.stats[key] = value;
    }
    const rows = rowsOf(site);
    for (const variable of unit.ability?.variables ?? []) {
      const name = Object.keys(rows).find((r) => r.toLowerCase() === String(variable.name).toLowerCase());
      if (!name || !Array.isArray(variable.value)) continue;
      const from = variable.value.slice(1, 5);
      const to = [1, 2, 3, 4].map((level) => curveAt(rows[name], level));
      if (to.some((v) => typeof v !== "number") || from.some((v) => typeof v !== "number")) continue;
      if (from.every((v, i) => close(v, to[i])) || !from.every((v, i) => plausible(v, to[i]))) continue;
      if (note("unitAbility", unit.apiName, variable.name, from, to)) variable.value.splice(1, 4, ...to);
    }
  }

  // Augments: a file value keyed by a row's name (or hash) reads column 1; "<row>_<n>" reads the row's top value
  // (Electrocharge's "@DamageII@-@DamageII_4@" is its lowest to highest damage).
  const siteAugments = new Map((lookup.augments ?? []).filter((a) => typeof a?.apiName === "string").map((a) => [a.apiName, a]));
  for (const item of data.items) {
    if (!item?.isAugment || !item.effects || typeof item.apiName !== "string") continue;
    const site = siteAugments.get(item.apiName) ?? siteAugments.get(item.apiName.replace(`_${setNumber}_`, "_"));
    if (!site) continue;
    const rows = rowsOf(site);
    const keyed = [];
    for (const [row, steps] of Object.entries(rows)) {
      if (!Array.isArray(steps) || steps.length === 0) continue;
      const top = lastColumn(steps);
      for (const column of [1, 2, 3, 4, 5]) {
        const name = column === 1 ? row : `${row}_${column}`;
        const key = fileKey(item.effects, name);
        if (key) keyed.push({ row, key, column, site: curveAt(steps, column === 1 ? 1 : top) });
      }
    }
    for (const row of new Set(keyed.map((k) => k.row))) {
      const mine = keyed.filter((k) => k.row === row && typeof k.site === "number" && typeof item.effects[k.key] === "number");
      const shift = inFileFormat(mine.map((k) => [item.effects[k.key], k.site]));
      if (shift === null) continue;
      for (const k of mine) {
        const to = Math.round((k.site - shift) * 1e6) / 1e6;
        if (close(item.effects[k.key], to)) continue;
        if (note("augment", item.apiName, k.column === 1 ? row : `${row}_${k.column}`, item.effects[k.key], to)) item.effects[k.key] = to;
      }
    }
  }
  return { cdragon: data, changes, outOfScope };
}
