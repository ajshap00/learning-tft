/**
 * Item facts for set-details.json: each item's kind (part, finished item,
 * emblem, radiant, artifact...), the stats it gives with their values, what
 * it does with its numbers filled in, the trait an emblem adds and the item a
 * radiant item upgrades.
 *
 * Sources, in order (CLAUDE.md, "Game references"):
 *  1. the item's own entry in CommunityDragon's TFT file (`desc`, `effects`);
 *  2. MetaTFT's public set lookup for the same item (its `itemTags`, `from`,
 *     `associatedTraits` and `curveTable` numbers), for facts the game files
 *     leave out (a set's own copies of items often carry no text or numbers);
 *  3. the standard item of the same name (and recipe) in the game files, for
 *     the wording of what it does, and for any number the set's own item
 *     gives nowhere.
 * A number is never guessed: when no source gives it, it is left out and the
 * sentence written around it (scripts/lib/tft-text.mjs).
 */
import { fillTemplate, variableValue } from "./tft-text.mjs";

/** Plain stats, in the order the game lists them. Values: AD, AS, CritChance, Omnivamp and DamageAmp in percent; the rest as numbers. */
export const STAT_KEYS = ["AD", "AP", "AS", "CritChance", "Armor", "MagicResist", "Health", "ManaRegen", "Omnivamp", "DamageAmp"];

/**
 * Stat keys in the game files' `effects` and how each value reads: AD is a
 * share (0.35 = 35%), the rest are already in shown units (checked
 * 2026-11-12: B.F. Sword {"AD":0.1}, Recurve Bow {"AS":10}, Rod {"AP":10}).
 */
const EFFECT_STATS = {
  AD: (v) => v * 100,
  AP: (v) => v,
  AS: (v) => v,
  CritChance: (v) => v,
  Armor: (v) => v,
  MagicResist: (v) => v,
  Health: (v) => v,
  ManaRegen: (v) => v,
  Omnivamp: (v) => v,
};

/**
 * MetaTFT curve rows that are plain stats, by row name with letter case,
 * "_" and "%" ignored, and how each value reads. Checked 2026-11-12 against
 * the standard items' values: shares (0.35 = 35%) for attack damage, crit,
 * omnivamp and damage amp; ability power also as a share of 100 (0.1 = 10);
 * attack speed as a multiplier (1.1 = +10%); the rest as numbers. "ArmorMR"
 * gives both resists.
 */
const share = (v) => v * 100;
const multiplier = (v) => (v >= 1 ? (v - 1) * 100 : v * 100);
const raw = (v) => v;
const SITE_STATS = {
  attackdamage: ["AD", share], basead: ["AD", share], adbase: ["AD", share], ad: ["AD", share],
  abilitypower: ["AP", share], baseap: ["AP", share], apbase: ["AP", share], ap: ["AP", share], abilitypowerbase: ["AP", share],
  attackspeed: ["AS", multiplier], baseattackspeed: ["AS", multiplier], baseas: ["AS", multiplier], attackspeedbase: ["AS", multiplier],
  criticalstrikechance: ["CritChance", share], critchance: ["CritChance", share], basecritchance: ["CritChance", share], critchancebase: ["CritChance", share],
  armor: ["Armor", raw], basearmor: ["Armor", raw], armorbase: ["Armor", raw],
  magicresist: ["MagicResist", raw], mr: ["MagicResist", raw], basemr: ["MagicResist", raw], basemagicresist: ["MagicResist", raw], magicresistbase: ["MagicResist", raw],
  health: ["Health", raw], basehealth: ["Health", raw], healthbase: ["Health", raw], hp: ["Health", raw],
  manaregen: ["ManaRegen", raw], basemanaregen: ["ManaRegen", raw], manaregenbase: ["ManaRegen", raw], basemanapersecond: ["ManaRegen", raw],
  omnivamp: ["Omnivamp", share], baseomnivamp: ["Omnivamp", share], omnivampbase: ["Omnivamp", share],
  damageamp: ["DamageAmp", multiplier], basedamageamp: ["DamageAmp", share],
};
const rowKey = (name) => String(name).toLowerCase().replace(/[_%\s]/g, "");

/** A curve row's value at level 1 (the last step at or below it), or null. */
function rowValue(rows) {
  if (!Array.isArray(rows)) return null;
  let value = null;
  for (const row of rows) {
    if (!Array.isArray(row) || typeof row[1] !== "number" || !Number.isFinite(row[1])) return null;
    if (row[0] <= 1) value = row[1];
  }
  return value;
}

const round = (v) => Math.round(v * 100) / 100;

/** Stats as [{ key, value }] in STAT_KEYS order, zeroes dropped. */
function ordered(map) {
  return STAT_KEYS.filter((key) => typeof map[key] === "number" && Math.abs(map[key]) > 1e-9).map((key) => ({ key, value: round(map[key]) }));
}

/** The plain stats in a game-file `effects` object. */
export function statsFromEffects(effects) {
  const map = {};
  for (const [key, read] of Object.entries(EFFECT_STATS)) {
    const value = effects?.[key];
    if (typeof value === "number" && Number.isFinite(value)) map[key] = read(value);
  }
  return ordered(map);
}

/** The plain stats in a MetaTFT item's curve rows. */
export function statsFromSite(siteItem) {
  const map = {};
  for (const [name, rows] of Object.entries(siteItem?.curveTable ?? {})) {
    const value = rowValue(rows);
    if (value === null) continue;
    if (rowKey(name) === "armormr") {
      map.Armor = value;
      map.MagicResist = value;
      continue;
    }
    const known = SITE_STATS[rowKey(name)];
    if (known && map[known[0]] === undefined) map[known[0]] = known[1](value);
  }
  return ordered(map);
}

/** Effect names with letter case, "_", "NotStatBar", "Stat" and "Base" ignored, and short stat names spelled out, for matching a standard item's numbers to the set item's rows. */
function matchKey(name) {
  const key = String(name)
    .toLowerCase()
    .replace(/_?notstatbar|^stat|^base_?|_?base$|percent|[^a-z0-9]/g, "");
  return { ad: "attackdamage", ap: "abilitypower", as: "attackspeed", mr: "magicresist", hp: "health", critchance: "criticalstrikechance" }[key] ?? key;
}

/**
 * The set item's own number for a placeholder of the standard item's text,
 * from MetaTFT's rows, written the way the standard item writes it. The row
 * is found by name; its scale is read from the standard value (the same
 * number as a share, a percentage or a multiplier) and accepted only when it
 * is within four times the standard value. Otherwise null.
 */
export function siteNumberFor(siteItem, name, standardValue) {
  if (!siteItem?.curveTable || typeof standardValue !== "number" || standardValue === 0) return null;
  const wanted = matchKey(name);
  const rows = Object.entries(siteItem.curveTable);
  const entry =
    rows.find(([row]) => row.toLowerCase() === String(name).toLowerCase()) ?? rows.find(([row]) => matchKey(row) === wanted);
  const value = entry ? rowValue(entry[1]) : null;
  if (value === null) return null;
  const candidates = [value, value * 100, value / 100, ...(value > 1 ? [(value - 1) * 100] : [])].filter(
    (c) => c !== 0 && Math.sign(c) === Math.sign(standardValue),
  );
  let best = null;
  for (const c of candidates) {
    const ratio = Math.abs(Math.log(c / standardValue));
    if (best === null || ratio < best.ratio) best = { c, ratio };
  }
  return best && best.ratio <= Math.log(4) ? best.c : null;
}

/**
 * The item's kind, from MetaTFT's item tags (verified 2026-11-12: every set
 * 18 item carries exactly one of these), else from the game files: a part
 * when tagged "component", a finished item when made from two parts.
 */
export function itemCategory(siteItem, cdItem) {
  const tags = (siteItem?.itemTags ?? siteItem?.tags ?? []).join(" ");
  if (/\.Component\.SpatOrPan\b/.test(tags)) return "special-part";
  if (/\.Item\.Component\b/.test(tags)) return "part";
  if (/\.Item\.Emblem\b/.test(tags)) return "emblem";
  if (/\.Item\.Radiant\b/.test(tags)) return "radiant";
  if (/\.Item\.Artifact\b/.test(tags)) return "artifact";
  if (/\.Item\.Support\b/.test(tags)) return "support";
  if (/\.Item\.Tacticians\b/.test(tags)) return "tactician";
  if (/\.Consumable\b|\.Potion\b/.test(tags)) return "consumable";
  if (/\.Item\.Craftable\b/.test(tags)) return "finished";
  if ((cdItem?.tags ?? []).includes("component")) return "part";
  if ((cdItem?.composition ?? []).length === 2) return "finished";
  return "other";
}

/** A line that only restates a stat ("+10% Attack Damage"); the stats list shows those. */
const STAT_LINE = /^\+\d+(?:\.\d+)?%?\s+(?:max\s+)?(?:attack damage|ability power|attack speed|armor|magic resist|health|mana regen|critical strike chance|omnivamp)\.?$/i;

/**
 * Keyword definitions in the TFT string table, by keyword: the lines that
 * read "<rules>Precision: ...</rules>". A keyword hook whose own key is
 * missing from the table (it is stored under a hashed key) is found here by
 * its last word. Keywords defined twice with different text are left out.
 */
export function keywordLines(strings = {}) {
  const found = new Map();
  for (const value of Object.values(strings)) {
    if (typeof value !== "string" || value.length > 300) continue;
    const match = /^<(rules|tftitemrules)>(?:<tftbold>)?([A-Z][\w ]{1,30}?):/.exec(value.trim());
    if (!match) continue;
    const key = match[2].trim().toLowerCase();
    found.set(key, found.has(key) && found.get(key) !== value ? null : value);
  }
  return new Map([...found].filter(([, v]) => v));
}

/**
 * Game terms written the way the game's own tooltips (and the unit cards'
 * ability text) write them, since older item text mixes "max health" and
 * "max Health". American "Armor", as the game spells it.
 */
const GAME_TERMS = [
  "Critical Strike Chance",
  "Critical Strike Damage",
  "Attack Damage",
  "Ability Power",
  "Attack Speed",
  "Magic Resist",
  "Damage Amp",
  "Durability",
  "Omnivamp",
  "Health",
  "Armor",
  "Mana",
];
export function gameTermCase(text) {
  let out = String(text).replace(/\barmour\b/gi, "Armor");
  for (const term of GAME_TERMS) out = out.replace(new RegExp(`\\b${term.replace(/ /g, "\\s+")}\\b`, "gi"), term);
  return out;
}

/** "[Unique - only 1 per champion]": the item's one-per-unit rule, written in its text. */
const UNIQUE_LINE = /\[\s*unique\b[^\]]*\]/i;

/**
 * What an item does, from a template (its own, or the standard item's), each
 * number from `valueOf(name)`. Keyword hooks ("{{TFT_Keyword_Burn}}") become
 * the game's own definition line from the string table (by key, else by the
 * keyword's name), and are dropped when it has none. Live counters (a tracker
 * label and its value) go; a number the game works out while playing
 * ("@TFTUnitProperty...@" inside a sentence) counts as missing. Flavour lines
 * (grey rules text in quotes or ending in "..."), bracketed notes and lines
 * that only restate a stat are left out; the "[Unique ...]" note becomes
 * `unique`. Returns { text, placeholders, gaps, unique }, text null when
 * nothing is left.
 */
export function itemEffectText(template, valueOf, strings = {}, keywords = keywordLines(strings)) {
  const unique = UNIQUE_LINE.test(String(template ?? ""));
  let source = String(template ?? "")
    .replace(/<li>/gi, "<br>")
    .replace(/<TFTTrackerLabel>[\s\S]*?<\/TFTTrackerLabel>\s*(?:<TFTHighlight>[\s\S]*?<\/TFTHighlight>)?/gi, "")
    // A hook on a line of its own (an augment's add-on text) goes; one inside a sentence is a number worked out in play.
    .replace(/(^|<br\s*\/?>)\s*@TFTUnitProperty[^@]*@\s*(?=<br|$)/gi, "$1")
    .replace(/@TFTUnitProperty[^@]*@/g, "@TFTUnitProperty@")
    .replace(/\{\{([^{}]+)\}\}/g, (_m, key) => {
      const name = String(key).trim();
      const line = strings[name.toLowerCase()] ?? keywords.get(name.replace(/^.*_Keyword_/i, "").toLowerCase());
      return typeof line === "string" ? `<br>${line}<br>` : "";
    });
  // Grey rules lines that are flavour, not rules: quotes, or teasers such as "It must do something...".
  source = source.replace(/<tftitemrules>([\s\S]*?)<\/tftitemrules>/gi, (whole, inner) =>
    /^\s*["“]|\.\.\.\s*["”]?\s*$|^\s*\.\.\./.test(inner.replace(/<[^>]+>/g, "")) ? "" : whole,
  );
  const filled = fillTemplate(source, (name) => (name === "TFTUnitProperty" ? null : valueOf(name)));
  const lines = filled.text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !STAT_LINE.test(line) && !/^\[[^\]]*\]$/.test(line));
  const text = gameTermCase(lines.join("\n").trim());
  return { text: text || null, placeholders: filled.placeholders, gaps: filled.gaps, unique };
}

/**
 * The number for a placeholder of an item's text: the item's own game-file
 * effect, else the set item's MetaTFT row (scaled like the standard value),
 * else the standard item's game-file value. Returns { value, from } or null.
 */
/** @param {string} name @param {{ ownEffects?: object, siteItem?: object, standardEffects?: object }} sources */
export function itemNumber(name, { ownEffects, siteItem, standardEffects } = {}) {
  const own = variableValue(ownEffects ?? {}, name);
  if (typeof own === "number" && Number.isFinite(own)) return { value: own, from: "game" };
  const standard = variableValue(standardEffects ?? {}, name);
  const site = siteNumberFor(siteItem, name, standard);
  if (site !== null) return { value: site, from: "site" };
  if (typeof standard === "number" && Number.isFinite(standard)) return { value: standard, from: "standard" };
  return null;
}
