/**
 * A unit's ability description with its numbers filled in for each star
 * level, the way the game's own tooltip reads ("deal 100/150/225 magic
 * damage"). Input is a CommunityDragon `ability`: `desc` holds @Placeholders@
 * (optionally "@Name*100@" to scale a share into a percentage), scaling icons
 * such as %i:scaleAP% and markup; `variables` lists { name, value[] } where
 * value[1], value[2] and value[3] are the 1, 2 and 3 star numbers.
 *
 * A placeholder is filled from the variable of the same name, or else from its
 * base variable: community tools read "ModifiedDamage", "TotalDamage" and
 * "DamageTotal" as the "Damage" variable (the amount at the unit's base
 * ability power or attack damage). Anything else, and any variable that is
 * zero at every star level, is a gap: its number is dropped and the sentence is
 * written around it (same rules as the plain text), never guessed.
 *
 * `fallback(name)` may supply numbers the files lack (another source of the
 * same game facts, see site-ability.mjs): it returns { values: [one, two,
 * three], format? } or null (see fallbackValues), and is asked only after the
 * game files' variables, so a value from the files always wins.
 *
 * Output: { name, lines, placeholders, resolved, fromFallback } (fromFallback:
 * how many of the shown numbers came from the fallback), where each line is a list of
 * segments, a segment being plain text or a number { n, pct?, scale? }: `n` the
 * values for 1, 2 and 3 stars (one value when they are all equal), `pct` that
 * a "%" follows, `scale` what makes it stronger ("AP", "AD", "Health"...).
 */
import { GAP, finishText, stripMarkup, variableValue } from "./tft-text.mjs";

/** The game's scaling icons and the short tag shown for each. Others are dropped. */
export const SCALE_TAGS = {
  scaleAP: "AP",
  scaleAD: "AD",
  scaleHealth: "Health",
  scaleArmor: "Armour",
  scaleMR: "MR",
  scaleAS: "AS",
  scaleMana: "Mana",
};

const OPEN = "\u0001";
const CLOSE = "\u0002";
const TOKEN = new RegExp(`${OPEN}(\\d+)${CLOSE}`, "g");

/** Rounds for reading: whole numbers from 10 up, else at most two decimals. */
export function roundValue(value) {
  return Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 100) / 100;
}

/** The base variable name community tools read a computed placeholder as, or null. */
export function baseName(name) {
  const base = name.replace(/^(?:Modified|Total)(?=[A-Z])/, "").replace(/(?<=[a-z])Total$/, "");
  return base !== name && base.length > 0 ? base : null;
}

/** The 1, 2 and 3 star values for a placeholder, or null when they cannot be read with certainty. */
export function starValues(variables, raw) {
  const [rawName, rawFactor] = raw.split("*");
  const name = rawName.trim();
  if (!/^[A-Za-z_]\w*$/.test(name)) return null;
  const factor = rawFactor === undefined ? 1 : Number(rawFactor);
  if (!Number.isFinite(factor)) return null;
  const base = baseName(name);
  const found = variableValue(variables, name) ?? (base ? variableValue(variables, base) : undefined);
  if (!Array.isArray(found) || found.length < 4) return null;
  const values = found.slice(1, 4);
  if (!values.every((v) => typeof v === "number" && Number.isFinite(v)) || values.every((v) => v === 0)) return null;
  return shownValues(values.map((v) => v * factor));
}

/** The variables as { name: values[] }, skipping malformed entries. */
function variableMap(list) {
  return Object.fromEntries(
    (Array.isArray(list) ? list : [])
      .filter((v) => v && typeof v.name === "string" && Array.isArray(v.value))
      .map((v) => [v.name, v.value]),
  );
}

/** The 1, 2 and 3 star numbers as shown: rounded, one value when all equal. */
export function shownValues(values) {
  const rounded = values.map(roundValue);
  return rounded.every((v) => v === rounded[0]) ? [rounded[0]] : rounded;
}

/**
 * Numbers from the fallback for one placeholder, or null. The fallback gives
 * raw values and how the game formats them: none (as is), "percent" (x100,
 * with %) or "percentMinusOne" ((v - 1) x 100, with %). Any other format, or a
 * placeholder multiplier on top of a percent format, is not read.
 */
export function fallbackValues(found, factor) {
  if (!found || !Array.isArray(found.values) || found.values.length !== 3) return null;
  if (!found.values.every((v) => typeof v === "number" && Number.isFinite(v))) return null;
  const format = found.format ? String(found.format).toLowerCase() : null;
  if (format && factor !== 1) return null;
  if (format === "percent") return { n: shownValues(found.values.map((v) => v * 100)), pct: true };
  if (format === "percentminusone") return { n: shownValues(found.values.map((v) => (v - 1) * 100)), pct: true };
  if (format) return null;
  return { n: shownValues(found.values.map((v) => v * factor)) };
}

/** The ability with its numbers, or null when the file has no named ability. */
/** @param {(name: string) => ({ values: number[], format?: string } | null)} [fallback] */
export function resolveAbility(ability, fallback = () => null) {
  if (!ability || typeof ability.name !== "string" || !ability.name.trim()) return null;
  const variables = variableMap(ability.variables);
  const numbers = [];
  let placeholders = 0;

  // A placeholder, an optional "%" (not the start of an icon), then any scaling icons, bare or in brackets.
  const PLACEHOLDER = /@([^@\n]+)@(%(?!i:))?(?:[ \t]*\([ \t]*((?:%i:\w+%)+)[ \t]*\)|[ \t]*((?:%i:\w+%)+))?/g;
  let text = stripMarkup(ability.desc).replace(PLACEHOLDER, (_m, raw, pct, iconsInBrackets, icons) => {
    placeholders++;
    let n = starValues(variables, raw);
    let percent = Boolean(pct);
    let other = false;
    if (!n) {
      const [name, rawFactor] = raw.split("*");
      const factor = rawFactor === undefined ? 1 : Number(rawFactor);
      const found = /^[A-Za-z_]\w*$/.test(name.trim()) && Number.isFinite(factor) ? fallbackValues(fallback(name.trim()), factor) : null;
      if (found) {
        n = found.n;
        percent = percent || Boolean(found.pct);
        other = true;
      }
    }
    if (!n) return GAP + (pct ?? "");
    const scale = [...String(iconsInBrackets ?? icons ?? "").matchAll(/%i:(\w+)%/g)]
      .map((m) => SCALE_TAGS[m[1]])
      .filter(Boolean);
    numbers.push({ n, ...(percent ? { pct: true } : {}), ...(scale.length > 0 ? { scale: [...new Set(scale)] } : {}), other });
    return `${OPEN}${numbers.length - 1}${CLOSE}`;
  });
  text = text.replace(/%i:[^%\s]+%/g, "").replace(/[ \t]{2,}/g, " ");

  const lines = finishText(text)
    .split("\n")
    .map((line) => {
      const segments = [];
      let last = 0;
      for (const match of line.matchAll(TOKEN)) {
        if (match.index > last) segments.push(line.slice(last, match.index));
        const number = { ...numbers[Number(match[1])] };
        delete number.other;
        segments.push(number);
        last = match.index + match[0].length;
      }
      if (last < line.length) segments.push(line.slice(last));
      return segments;
    })
    .filter((segments) => segments.length > 0);
  if (lines.length === 0) return null;
  // Count the numbers that survived the gap rules (a counter bracket can take one with it).
  const kept = [...finishText(text).matchAll(TOKEN)].map((m) => numbers[Number(m[1])]);
  return {
    name: ability.name.trim(),
    lines,
    placeholders,
    resolved: kept.length,
    fromFallback: kept.filter((number) => number.other).length,
  };
}
