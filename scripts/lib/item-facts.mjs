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
  as: ["AS", multiplier], attackspeed: ["AS", multiplier], baseattackspeed: ["AS", multiplier], baseas: ["AS", multiplier], attackspeedbase: ["AS", multiplier],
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
export function rowAt(rows) {
  return rowValue(rows);
}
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

/** Words that say nothing about which number a name holds. */
const NAME_STOPWORDS = new Set(["base", "bonus", "flat", "total", "amount", "the", "per", "on", "to", "of", "at", "item", "value", "not", "stat", "bar", "1star", "star", "default", "modified", "for", "and", "with", "on"]);
/** Different words for the same thing, as standard items and the set's items name their numbers. */
const NAME_SYNONYMS = {
  hp: "health", maxhp: "health", maxhealth: "health", healthmax: "health",
  mr: "magicresist", magicresist: "magicresist", magicresistance: "magicresist", ar: "armor", resists: "resist",
  da: "damageamp", damageamp: "damageamp", amp: "damageamp",
  pct: "percent", perc: "percent", percentage: "percent", ratio: "percent", multiplier: "percent", mod: "percent",
  adap: "ad ap", sp: "ap", abilitypower: "ap", spellpower: "ap", attackdamage: "ad", attackspeed: "as", atkspd: "as",
  icd: "interval", cooldown: "interval", tick: "interval", tickrate: "interval", frequency: "interval", period: "interval", cadence: "interval", rate: "interval",
  duration: "duration", timer: "duration", time: "duration", seconds: "duration",
  stacks: "stack", stacking: "stack", stacked: "stack", cap: "max", capstone: "max",
  grievous: "wound", grievouswounds: "wound", healingreduction: "wound", wounds: "wound",
  armorreduction: "sunder", arreduction: "sunder", armorbreak: "sunder", mrshred: "shred", mrreduction: "shred", shredpercent: "shred",
  hexrange: "range", hex: "range", hexes: "range", radius: "range",
  heal: "heal", healing: "heal", restore: "heal", regen: "heal", regeneration: "heal",
  dr: "reduction", damagereduction: "reduction", spellcast: "cast", casting: "cast",
};

/** The meaningful words of a number's name: "HPPercentageToProcAt" -> health, percent, proc. */
export function nameWords(name) {
  const words = String(name)
    .replace(/%/g, " percent ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const out = new Set();
  for (let i = 0; i < words.length; i++) {
    const pair = words[i] + (words[i + 1] ?? "");
    if (NAME_SYNONYMS[pair]) {
      for (const w of NAME_SYNONYMS[pair].split(" ")) out.add(w);
      i++;
      continue;
    }
    for (const word of (NAME_SYNONYMS[words[i]] ?? words[i]).split(" ")) if (!NAME_STOPWORDS.has(word)) out.add(word);
  }
  return out;
}

/**
 * The set item's row value written the way the standard item writes its
 * number: the same number as is, as a share or a percentage, or a multiplier
 * (1.08 = 8%; 0.95 = 5% less, read so only from 0.5 up), whichever is nearest the standard value,
 * accepted only within four times it. Null when none is.
 */
export function scaledLike(rowValue, standardValue) {
  if (typeof rowValue !== "number" || typeof standardValue !== "number" || standardValue === 0) return null;
  const candidates = [rowValue, rowValue * 100, rowValue / 100];
  if (rowValue > 1 && rowValue < 3) candidates.push((rowValue - 1) * 100, rowValue - 1);
  if (rowValue >= 0.5 && rowValue < 1) candidates.push((1 - rowValue) * 100, 1 - rowValue);
  let best = null;
  for (const c of candidates.filter((c) => c !== 0 && Math.sign(c) === Math.sign(standardValue))) {
    const ratio = Math.abs(Math.log(c / standardValue));
    if (best === null || ratio < best.ratio - 1e-9) best = { c, ratio };
  }
  return best && best.ratio <= Math.log(4) ? Math.round(best.c * 1e6) / 1e6 : null;
}

const sameNumber = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/**
 * Which of the set item's rows (MetaTFT `curveTable`) holds each number of
 * the standard item's text. A row is the match for a standard number when
 * their names share a meaningful word (after the synonyms above) and the
 * row's value, scaled like the standard value, is within four times it; the
 * best match has the most shared words, then the same value, then the
 * nearest value. A row may serve two standard numbers only when it is the
 * same number for both and shares two words with each (one row for attack
 * damage and ability power). Returns
 * Map(standard name -> { row, raw, value }) where `value` is in the standard
 * item's units; standard numbers with no such row are left out.
 */
export function matchStandardToSite(standardEffects, siteItem) {
  const rows = Object.entries(siteItem?.curveTable ?? {})
    .map(([row, steps]) => ({ row, raw: rowValue(steps), words: nameWords(row) }))
    .filter((r) => r.raw !== null);
  const matches = new Map();
  const used = new Map();
  const wanted = Object.entries(standardEffects ?? {}).filter(
    ([name, v]) => typeof v === "number" && Number.isFinite(v) && v !== 0 && !name.startsWith("{"),
  );
  const options = [];
  for (const [name, v] of wanted) {
    const words = nameWords(name);
    for (const r of rows) {
      const shared = [...words].filter((w) => r.words.has(w)).length;
      const exact = r.row.toLowerCase() === name.toLowerCase();
      if (shared === 0 && !exact) continue;
      const value = scaledLike(r.raw, v);
      if (value === null) continue;
      const equal = sameNumber(value, v);
      options.push({ name, row: r.row, raw: r.raw, value, exact, shared, equal, score: (exact ? 100 : 0) + shared * 10 + (equal ? 5 : 0) - Math.abs(Math.log(value / v)) });
    }
  }
  options.sort((a, b) => b.score - a.score);
  // Two rows that fit a standard number equally well (same shared words, neither the same value) leave it unknown.
  const ambiguous = new Set();
  for (const [name] of wanted) {
    const mine = options.filter((o) => o.name === name);
    const [a, b] = mine;
    if (b && !a.exact && !a.equal && a.shared === b.shared && !b.equal && !sameNumber(a.value, b.value)) ambiguous.add(name);
  }
  for (const o of options) {
    if (matches.has(o.name) || ambiguous.has(o.name)) continue;
    const standard = standardEffects[o.name];
    const taken = used.get(o.row);
    // A row serves a second standard number only when it is the same number for both and its name covers
    // both (one "AD and AP per stack" row for the AD and the AP numbers).
    if (taken !== undefined && !(taken.exact && sameNumber(o.value, standard) && o.shared >= 2)) continue;
    matches.set(o.name, { row: o.row, raw: o.raw, value: o.value });
    if (taken === undefined) used.set(o.row, { exact: sameNumber(o.value, standard) });
  }
  return matches;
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

/**
 * Plain digits written into a standard item's text ("to 4 enemies", "every
 * 3rd attack") are that standard item's balance too. Each becomes a
 * placeholder for the standard number with exactly that value, one the text
 * does not already place elsewhere, or else "@__literalN@" (N counting from
 * 0 in reading order; a hand-checked row may fill it, see the fetch script's
 * review file) (so the set
 * item's own row can replace it), or, when no single standard number has it,
 * a number the text does not know (written around). Zero stays (a rule, not
 * a balance number), and so do digits in markup, icons, hooks and bracketed
 * notes.
 */
export function markLiterals(template, standardEffects) {
  // A number the text already writes as a placeholder is not also written as digits.
  const placed = new Set([...String(template ?? "").matchAll(/@([^@*]+)/g)].map((m) => m[1].trim().toLowerCase()));
  const byValue = new Map();
  for (const [name, v] of Object.entries(standardEffects ?? {})) {
    if (typeof v !== "number" || name.startsWith("{") || placed.has(name.toLowerCase())) continue;
    byValue.set(v, byValue.has(v) ? null : name);
  }
  let literal = 0;
  return String(template ?? "")
    .replace(/(\d|@)-hex/gi, "$1 hex")
    .split(/(<[^>]*>|@[^@]*@|%i:[^%]*%|\{\{[^}]*\}\}|\[[^\]]*\])/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(/(?<![\w.])(\d+(?:\.\d+)?)(?![\d.]*\d)/g, (digits) => {
            const value = Number(digits);
            if (value === 0) return digits;
            const name = byValue.get(value);
            return name ? `@${name}@` : `@__literal${literal++}@`;
          }),
    )
    .join("");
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
  const keywordText = [];
  let source = String(template ?? "")
    .replace(/<li>/gi, "<br>")
    .replace(/<TFTTrackerLabel>[\s\S]*?<\/TFTTrackerLabel>\s*(?:<TFTHighlight>[\s\S]*?<\/TFTHighlight>)?/gi, "")
    // A hook on a line of its own (an augment's add-on text) goes; one inside a sentence is a number worked out in play.
    .replace(/(^|<br\s*\/?>)\s*@TFTUnitProperty[^@]*@\s*(?=<br|$)/gi, "$1")
    .replace(/@TFTUnitProperty[^@]*@/g, "@TFTUnitProperty@")
    .replace(/\{\{([^{}]+)\}\}/g, (_m, key) => {
      const name = String(key).trim();
      const line = strings[name.toLowerCase()] ?? keywords.get(name.replace(/^.*_Keyword_/i, "").toLowerCase());
      if (typeof line !== "string") return "";
      keywordText.push(gameTermCase(line.replace(/<[^>]+>/g, "").trim()));
      return `<br>${line}<br>`;
    });
  // Grey rules lines that are flavour, not rules: quotes, or teasers such as "It must do something...".
  source = source.replace(/<tftitemrules>([\s\S]*?)<\/tftitemrules>/gi, (whole, inner) =>
    /^\s*["“]|\.\.\.\s*["”]?\s*$|^\s*\.\.\./.test(inner.replace(/<[^>]+>/g, "")) ? "" : whole,
  );
  const fill = (template, numberOf) => fillTemplate(template, (name) => (name === "TFTUnitProperty" ? null : numberOf(name)));
  const readable = (text) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !STAT_LINE.test(line) && !/^\[[^\]]*\]$/.test(line));
  const filled = fill(source, valueOf);
  // Grey rules lines are kept only beside words that say what the item does. Alone they are
  // flavour ("Perfect peace and calm for the holder..."), and the item's stats say it all.
  // Any stand-in number will do for this check, so valueOf (which records where numbers came from) is asked only once.
  const says = readable(fill(source.replace(/<tftitemrules>[\s\S]*?<\/tftitemrules>/gi, ""), () => 1).text).length > 0;
  const text = says ? gameTermCase(readable(filled.text).join("\n").trim()) : "";
  return { text: text || null, placeholders: filled.placeholders, gaps: filled.gaps, unique, shown: filled.shown, keywordText };
}

/**
 * The number for a placeholder of an item's text: the item's own game-file
 * effect, else, when the words are the standard item's, the set item's own
 * row for that number (see matchStandardToSite). The standard item's value is
 * never shown for a set item: it may be another set's balance. Returns
 * { value, from, row?, raw? } or null (the number is left out).
 */
/** @param {string} name @param {{ ownEffects?: object, siteMatches?: Map<string, { row: string, raw: number, value: number }> }} sources */
export function itemNumber(name, { ownEffects, siteMatches } = {}) {
  const own = variableValue(ownEffects ?? {}, name);
  if (typeof own === "number" && Number.isFinite(own)) return { value: own, from: "game" };
  const key = [...(siteMatches?.keys() ?? [])].find((k) => k.toLowerCase() === name.toLowerCase());
  const site = key ? siteMatches.get(key) : undefined;
  return site ? { value: site.value, from: "site", row: site.row, raw: site.raw } : null;
}
