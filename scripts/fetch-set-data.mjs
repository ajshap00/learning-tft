#!/usr/bin/env node
/**
 * Downloads the TFT files from Riot's Data Dragon into data/sets/{set}/, plus
 * set-details.json: which traits each unit has, its attack range, mana, 1 star stats and
 * ability (text, and per-star numbers where the files carry them), each
 * trait's breakpoints, the colour (tier) of each step and its text, the item recipes and each item's text (where the game files
 * carry one; a set's own copy of a standard item borrows the standard text when its
 * name and recipe match, plus the plain stats that standard item gives), the shop odds per level,
 * each unit's role and each role's rule (how it gains mana and its extra effect), and the set's augments (name, icon path, silver /
 * gold / prismatic tier and text; scripts/lib/augments.mjs; which are in the set's pool and the augment rounds each can appear
 * at come from MetaTFT's set lookup, since the game files carry no round). Data Dragon does not carry those, so they come from
 * CommunityDragon (raw.communitydragon.org), the public mirror of the game's
 * own files. Only IDs and numbers are kept; names and pictures still come
 * from Data Dragon. Where the public game files lack a fact the game shows (a
 * unit's role, its ability numbers, its attack damage per star level), it is
 * taken from MetaTFT's public set lookup and marked with that source; a value
 * from the game files always wins, except on a patch named in data/sets/<set>/site-override.json
 * (owner, 2026-11-19; scripts/lib/site-override.mjs), where the files lag the live game. It also saves data/companions.json (each tactician's
 * name and picture path) and small copies of the tactician pictures in public/companions/
 * so the games list and the game pictures can show them. It also saves each unit's Team Planner
 * code (`teamPlannerCode`) and the set's planner key (`teamPlannerSet`, "TFTSet18") into
 * set-details.json, from CommunityDragon's tftchampions-teamplanner.json, so the Boards page can
 * build a team code a player pastes into the game's Team Planner. Nothing is fetched while the app runs.
 *
 *   npm run fetch-set-data -- <setNumber> [dataDragonVersion] [--portraits] [--companions] [--planner]
 *
 * Unit portraits already in public/sets/<set>/units are kept; --portraits
 * downloads them all again. Tactician pictures already saved are kept too;
 * --companions downloads only the missing ones (for the saved companions list).
 * --planner fetches only the Team Planner codes and adds them to the saved set-details.json.
 * --no-current never writes data/sets/current.json (build a coming set beside the live one).
 * --pbe reads CommunityDragon's PBE copy (pbe/ instead of latest/) and builds the Data Dragon
 * set files from it, for a set not live yet (docs/new-set-runbook.md); it implies --no-current.
 * --out <dir> writes everything into <dir> (same layout) instead of the repo, to try a run.
 *
 * Example: npm run fetch-set-data -- 18
 *
 * The set number is given by hand: Data Dragon is versioned by patch and one
 * download holds several sets, so the set cannot be read from it reliably.
 * Without a version, the newest Data Dragon version is used. The folder gets a
 * manifest.json recording the version and date, and data/sets/current.json is
 * pointed at this set.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abilityText, traitText } from "./lib/tft-text.mjs";
import { augmentPool, buildAugments } from "./lib/augments.mjs";
import { borrowItemText, standardSpelling } from "./lib/borrow-item-text.mjs";
import {
  itemCategory,
  itemEffectText,
  itemNumber,
  keywordLines,
  markLiterals,
  matchStandardToSite,
  rowAt,
  scaledLike,
  statsFromEffects,
  statsFromSite,
} from "./lib/item-facts.mjs";
import { traitTiers } from "./lib/trait-tiers.mjs";
import { FRAME_COLOURS, frameOverlay, hasBakedFrame } from "./lib/icon-frame.mjs";
import { buildRoleRules } from "./lib/role-rules.mjs";
import { fallbackValues, resolveAbility, starValues } from "./lib/ability-numbers.mjs";
import { unitStats } from "./lib/unit-stats.mjs";
import { unitBuilds } from "./lib/unit-builds.mjs";
import gameRules from "../data/rules.json" with { type: "json" };
import { metaTftUnits, rawRoleFromSite, siteAbilityValues, siteStarAttackDamage } from "./lib/site-facts.mjs";
import { applySiteOverride, overrideActive } from "./lib/site-override.mjs";

const FILES = [
  "tft-champion.json",
  "tft-trait.json",
  "tft-item.json",
  "tft-augments.json",
  "tft-queues.json",
];

const DDRAGON = "https://ddragon.leagueoflegends.com";
/**
 * --pbe: read CommunityDragon's PBE copy (pbe/) instead of the live one (latest/), for a
 * set that is on the test server but not live yet. Data Dragon gets a new set only at
 * launch, so the Data Dragon files are built from CommunityDragon (buildPbeFiles).
 */
const PBE = process.argv.includes("--pbe");
const CDRAGON = `https://raw.communitydragon.org/${PBE ? "pbe" : "latest"}/`;
const CDRAGON_TFT = `${CDRAGON}cdragon/tft/en_us.json`;
const CDRAGON_GAME = `${CDRAGON}game/`;
/** The CommunityDragon build the files come from ({ version }), recorded in a --pbe manifest. */
const CDRAGON_METADATA = `${CDRAGON}content-metadata.json`;
/** The TFT map's game data: each set's shop odds per level live here. */
const CDRAGON_MAP = `${CDRAGON_GAME}data/maps/shipping/map22/map22.bin.json`;
/** The TFT string table: the role names and rule text the map's role entries point to. */
const CDRAGON_STRINGS = `${CDRAGON_GAME}en_us/data/menu/en_us/tft.stringtable.json`;
/** Every Little Legend (tactician) with its name and picture, keyed by the content ID matches carry. */
const CDRAGON_COMPANIONS = `${CDRAGON}plugins/rcp-be-lol-game-data/global/default/v1/companions.json`;
/** Every unit's Team Planner code (the number a team code is built from), keyed by set ("TFTSet18"). */
const CDRAGON_TEAM_PLANNER = `${CDRAGON}plugins/rcp-be-lol-game-data/global/default/v1/tftchampions-teamplanner.json`;
/** Only pictures under this folder are kept (next.config.ts allows only this path). */
const COMPANION_ICON_PREFIX = "/lol-game-data/assets/ASSETS/Loadouts/Companions/";
/** Saved tactician pictures are this many pixels square: sharp in the 144px student card, small in round frames. */
const COMPANION_PICTURE_SIZE = 144;
/** Standard items (shared by sets, including radiant and artifact versions) carry IDs like this; a set's own copies do not. */
const STANDARD_ITEM_ID = /^TFT\d*_Item_/;
/** The two standard special parts (shared by every set), by the job they do in item lists. */
const STANDARD_SPECIAL_PARTS = { TFT_Item_FryingPan: "pan", TFT_Item_Spatula: "spatula" };
/** A name compared ignoring letter case and apostrophes. */
const plainName = (name) => String(name ?? "").trim().toLowerCase().replace(/['’]/g, "");
const DETAILS_FILE = "set-details.json";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/**
 * Where files are written: the repo, or `--out <dir>` (also `--out=<dir>`) to try a run
 * into a scratch folder with the same layout (data/sets/<set>/, data/companions.json,
 * public/...). Hand-made inputs (item-number-review.json, data/rules.json, the test
 * fixture, current.json) and the site cache are always read from the repo.
 */
const OUT_ARG = (() => {
  const args = process.argv.slice(2);
  const eq = args.find((a) => a.startsWith("--out="));
  if (eq) return eq.slice("--out=".length);
  const at = args.indexOf("--out");
  return at >= 0 ? (args[at + 1] ?? "") : null;
})();
if (OUT_ARG !== null && (OUT_ARG === "" || OUT_ARG.startsWith("--"))) {
  console.error("fetch-set-data: give a folder after --out, for example --out /tmp/set-try");
  process.exit(1);
}
const writeRoot = OUT_ARG ? path.resolve(OUT_ARG) : root;
/**
 * Where game facts the public game files lack come from: MetaTFT's public set
 * lookup (roles and numbers only, no text or pictures). Fetched politely: its
 * robots.txt is read first, one request each, a generic User-Agent, and a copy
 * cached for the day.
 */
const FACT_SITE = {
  name: "MetaTFT",
  origin: "https://www.metatft.com",
  data: (setNumber) => `https://data.metatft.com/lookups/TFTSet${setNumber}_latest_en_us.json`,
};
const SITE_CACHE = path.join(root, ".cache", "set-data");
const SITE_USER_AGENT = "Mozilla/5.0 (compatible; set-data-fetch/1.0)";

function fail(message) {
  console.error(`fetch-set-data: ${message}`);
  process.exit(1);
}

/**
 * Last-checked metadata (lib/sets/verified.ts) for the files a run saves: the
 * day, and the patch data/sets/current.json names when it is this set (a new
 * set's files stay unverified until current.json's patch is checked by hand).
 */
function fetchedVerified(currentFile, setNumber, day) {
  return currentFile.setNumber === setNumber && typeof currentFile.patch === "string"
    ? { patch: currentFile.patch, checkedOn: day, scope: "patch", notes: "Fetched by npm run fetch-set-data." }
    : { patch: null, checkedOn: null, scope: "unverified", notes: "Fetched by npm run fetch-set-data for a set data/sets/current.json did not name yet." };
}

/** A JSON download, tried up to three times (the mirrors sometimes answer 5xx for a moment). */
async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response.json();
    if (attempt === 3 || response.status < 500) throw new Error(`${url} answered ${response.status}`);
    await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
  }
}

/** IDs present in a saved Data Dragon file (it is keyed by path, so read each entry's id). */
function idsOf(file) {
  return new Set(Object.values(file.data).map((entry) => entry.id));
}

/** Item IDs in the sample match the tests use, so their text is saved too. */
async function fixtureItemIds() {
  try {
    const match = JSON.parse(await readFile(path.join(root, "tests", "fixtures", "match.json"), "utf8"));
    return (match?.info?.participants ?? []).flatMap((p) => (p.units ?? []).flatMap((u) => u.itemNames ?? []));
  } catch {
    return [];
  }
}

/** Today's cached copy of a site URL, or a fresh fetch saved to the cache. Null when it fails. */
async function cachedSiteGet(url) {
  const day = new Date().toISOString().slice(0, 10);
  const file = path.join(SITE_CACHE, `${day}-${url.replace(/^https?:\/\//, "").replace(/[^\w.-]+/g, "_")}`);
  if (existsSync(file)) return readFile(file, "utf8");
  const response = await fetch(url, { headers: { "User-Agent": SITE_USER_AGENT } });
  if (!response.ok) return null;
  const text = await response.text();
  await mkdir(SITE_CACHE, { recursive: true });
  await writeFile(file, text);
  return text;
}

/** Whether robots.txt (for all user agents) lets us read `pathname` on `origin`. No robots.txt means no rules. */
async function robotsAllow(origin, pathname) {
  const robots = await cachedSiteGet(`${origin}/robots.txt`);
  if (!robots) return true;
  let applies = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const [field, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (/^user-agent$/i.test(field)) applies = value === "*";
    else if (applies && /^disallow$/i.test(field) && value && pathname.startsWith(value.replace(/\*.*$/, ""))) return false;
  }
  return true;
}

/**
 * The fact site's unit for each of our unit IDs and its item entries by item
 * ID, or empty maps (with a note) when it cannot be read.
 */
async function siteFacts(setNumber, unitIds) {
  const url = FACT_SITE.data(setNumber);
  const none = { units: new Map(), items: new Map(), augments: [], url, lookup: null };
  try {
    if (!(await robotsAllow(FACT_SITE.origin, "/")) || !(await robotsAllow(new URL(url).origin, new URL(url).pathname))) {
      console.log(`  ${FACT_SITE.name}: robots.txt disallows reading its data; nothing taken from it`);
      return none;
    }
    const text = await cachedSiteGet(url);
    if (!text) throw new Error("no answer");
    const lookup = JSON.parse(text);
    const items = new Map((Array.isArray(lookup.items) ? lookup.items : []).filter((i) => typeof i?.apiName === "string").map((i) => [i.apiName, i]));
    return { units: metaTftUnits(lookup, unitIds), items, augments: Array.isArray(lookup.augments) ? lookup.augments : [], url, lookup };
  } catch (error) {
    console.log(`  ${FACT_SITE.name}: could not be read (${error instanceof Error ? error.message : error}); only the game files are used`);
    return none;
  }
}

/** A unit's role and where it came from: the game files win, then the fact site. A null role when neither gives one. */
function roleFields(unit, siteUnit) {
  if (typeof unit.role === "string" && unit.role) return { role: unit.role, roleSource: "game" };
  const fromSite = rawRoleFromSite(siteUnit?.role);
  return fromSite ? { role: fromSite, roleSource: "site", roleSite: FACT_SITE.name } : { role: null };
}

/**
 * The ability's plain text (numbers it cannot fill left out) plus the per-star
 * numbers: from the game files' variables first, then the fact site's numbers
 * for the same placeholders. `abilitySource` says whether any came from the site.
 */
function abilityFields(ability, siteUnit) {
  const text = abilityText(ability);
  if (!text) return null;
  const numbers = resolveAbility(ability, siteUnit ? siteAbilityValues(siteUnit) : undefined);
  if (!numbers) return text;
  return {
    ...text,
    lines: numbers.lines,
    placeholders: numbers.placeholders,
    gaps: numbers.placeholders - numbers.resolved,
    source: numbers.fromFallback > 0 ? "site" : "game",
  };
}

/** The ability without its source field, plus `abilitySource` beside it on the unit. */
function abilityWithSource(fields) {
  if (!fields?.source) return { ability: fields };
  const { source, ...ability } = fields;
  return { ability, abilitySource: source };
}

/** 1 star stats from the game files, plus attack damage per star from the fact site when its 1 star value agrees. */
function statFields(unit, siteUnit) {
  const stats = unitStats(unit.stats);
  const byStar = siteUnit ? siteStarAttackDamage(siteUnit) : null;
  if (!stats || !byStar || stats.attackDamage === null || Math.round(byStar[0]) !== stats.attackDamage) return { stats };
  return { stats: { ...stats, attackDamageByStar: byStar.map((v) => Math.round(v * 10) / 10) }, statsSource: "site" };
}

/**
 * Builds set-details.json from CommunityDragon: unit traits, stats, roles and
 * abilities, trait breakpoints, two-part item recipes and item text, limited
 * to IDs Data Dragon knows. `extraItemIds` adds items whose text should be
 * kept even when no recipe names them. `fromSite` maps unit ID to the fact
 * site's entry and `siteItems` item ID to its item entry, read only for facts
 * the game files lack. `strings` is the TFT string table (keyword lines).
 */
function buildSetDetails(cdragon, setNumber, saved, extraItemIds = [], fromSite = new Map(), siteItems = new Map(), strings = {}, review = {}) {
  const set = cdragon?.sets?.[String(setNumber)];
  if (!set || !Array.isArray(set.champions) || !Array.isArray(set.traits) || !Array.isArray(cdragon.items)) {
    throw new Error(`CommunityDragon has no usable data for set ${setNumber}`);
  }
  const unitIds = idsOf(saved["tft-champion.json"]);
  const traitIds = idsOf(saved["tft-trait.json"]);
  const itemIds = idsOf(saved["tft-item.json"]);

  const traitIdByName = new Map();
  const traits = {};
  for (const trait of set.traits) {
    if (!traitIds.has(trait.apiName)) continue;
    traitIdByName.set(trait.name, trait.apiName);
    const breakpoints = [...new Set((trait.effects ?? []).map((e) => e.minUnits).filter((n) => Number.isInteger(n) && n > 0))];
    breakpoints.sort((a, b) => a - b);
    // The colour of each step (bronze, silver, gold, prismatic, or unique), see scripts/lib/trait-tiers.mjs.
    const tiers = traitTiers(trait.effects, breakpoints);
    if (!tiers && breakpoints.length > 0) console.log(`  check: ${trait.apiName} has a step style this script does not know; no tiers saved`);
    traits[trait.apiName] = { breakpoints, ...(tiers ? { tiers } : {}), ...traitText(trait) };
  }

  const units = {};
  for (const unit of set.champions) {
    if (!unitIds.has(unit.apiName) || !Array.isArray(unit.traits) || unit.traits.length === 0) continue;
    const ids = unit.traits.map((name) => traitIdByName.get(name)).filter(Boolean);
    // range: how many spaces away the unit attacks from (1 = melee).
    const range = Number.isFinite(unit.stats?.range) ? unit.stats.range : null;
    if (ids.length === 0) continue;
    units[unit.apiName] = {
      traits: ids,
      range,
      mana: Number.isFinite(unit.stats?.mana) ? unit.stats.mana : null,
      // Health, attack damage, armour, magic resist, attack speed, range and mana, at 1 star
      // (plus attack damage per star level from the fact site, marked by statsSource).
      ...statFields(unit, fromSite.get(unit.apiName)),
      // The raw role value ("ADTank", "APCaster"). A role from the game files always wins, then the fact site's.
      ...roleFields(unit, fromSite.get(unit.apiName)),
      ...abilityWithSource(abilityFields(unit.ability, fromSite.get(unit.apiName))),
      // Replaced by true or false once the portrait is downloaded.
      icon: typeof unit.squareIcon === "string" ? unit.squareIcon : null,
    };
    // Build profiles (scripts/lib/unit-builds.mjs): an ability with one line per build (attack damage or ability power),
    // read from the fact site's tooltip markers, with the range and role each build line states. Marked with its source.
    const builds = unitBuilds(fromSite.get(unit.apiName), units[unit.apiName]);
    if (builds) units[unit.apiName].builds = { ...builds, source: "site", site: FACT_SITE.name };
  }

  const byId = new Map(cdragon.items.map((item) => [item.apiName, item]));
  const recipes = {};
  for (const item of cdragon.items) {
    const parts = item.composition;
    if (!itemIds.has(item.apiName) || !Array.isArray(parts) || parts.length !== 2) continue;
    // A recipe is two plain parts: both known, neither itself built from parts.
    const plain = parts.every((p) => itemIds.has(p) && (byId.get(p)?.composition ?? []).length === 0);
    if (plain) recipes[item.apiName] = parts;
  }

  // Every item a recipe names (the item and its parts), every set item the fact site lists,
  // plus the extra IDs: its kind, stats with values, what it does, and for an emblem its trait,
  // for a radiant item the item it upgrades (scripts/lib/item-facts.mjs).
  const items = {};
  const skipped = [];
  const described = new Set([
    ...Object.keys(recipes),
    ...Object.values(recipes).flat(),
    ...[...siteItems.keys()].filter((id) => byId.has(id)),
    ...extraItemIds,
  ]);
  const nameOf = (id) => byId.get(id)?.name ?? null;
  const partNames = (item) => {
    const parts = (item?.composition ?? []).map(nameOf);
    return parts.length === 2 && parts.every(Boolean) ? parts : null;
  };
  const standards = cdragon.items
    .filter((item) => STANDARD_ITEM_ID.test(item.apiName ?? "") && typeof item.desc === "string" && item.desc.trim())
    .map((item) => ({ id: item.apiName, name: item.name, parts: partNames(item), text: item.desc }));
  const traitIdByItemName = new Map(Object.keys(traits).map((id) => [`${set.traits.find((t) => t.apiName === id)?.name} emblem`.toLowerCase(), id]));
  const keywords = keywordLines(strings);
  const itemIdByName = new Map([...described].filter((id) => itemIds.has(id)).map((id) => [String(nameOf(id) ?? "").toLowerCase(), id]));
  for (const id of described) {
    if (!itemIds.has(id)) continue;
    const item = byId.get(id);
    const site = siteItems.get(id);
    let category = itemCategory(site, item);
    if (category === "other" && recipes[id]) category = "finished";
    // The words: the item's own text, else the standard item of the same name (and recipe).
    // Not for emblems: an older set's emblem of the same name gives that set's trait bonus.
    const parts = recipes[id] ? partNames(item) : null;
    const ownTemplate = typeof item?.desc === "string" && item.desc.trim() ? item.desc : null;
    const borrowed = !ownTemplate && item && category !== "emblem" && !STANDARD_ITEM_ID.test(id) && (!recipes[id] || parts)
      ? borrowItemText({ id, name: item.name, parts }, standards)
      : null;
    const standard = borrowed ? byId.get(borrowed.textFrom) : null;
    // Borrowed words keep none of the standard item's numbers: each number (placeholder or plain
    // digits) is matched to the set item's own row for it, or left out (scripts/lib/item-facts.mjs).
    const siteMatches = standard ? matchStandardToSite(standard.effects, site) : new Map();
    for (const name of review.deny?.[id] ?? []) siteMatches.delete(name);
    // A match checked by hand where the names share too little for the automatic one.
    for (const [name, row] of Object.entries(review.map?.[id] ?? {})) {
      const raw = site?.curveTable?.[row] ? rowAt(site.curveTable[row]) : null;
      const value = raw === null ? null : scaledLike(raw, standard?.effects?.[name]);
      if (value !== null) siteMatches.set(name, { row, raw, value });
      else console.log(`  check: review map ${id} ${name} -> ${row} does not fit; left out`);
    }
    const from = { game: 0, site: 0 };
    const textNumbers = [];
    const effect = itemEffectText(
      ownTemplate ?? markLiterals(standard?.desc ?? "", standard?.effects),
      (name) => {
        // Plain digits of the standard text that a hand-checked row fills (review "literals", in reading order).
        const literal = /^__literal(\d+)$/.exec(name);
        if (literal) {
          const row = review.literals?.[id]?.[Number(literal[1])];
          const raw = row && site?.curveTable?.[row] ? rowAt(site.curveTable[row]) : null;
          if (raw === null) return null;
          from.site++;
          textNumbers.push({ name, row, raw });
          return raw;
        }
        const found = itemNumber(name, { ownEffects: item?.effects, siteMatches });
        if (!found) return null;
        from[found.from]++;
        if (found.row) textNumbers.push({ name, row: found.row, raw: found.raw });
        return found.value;
      },
      strings,
      keywords,
    );
    if (standard) {
      // The shown digits of each matched number, so the item test can check every number in the text.
      for (const shown of effect.shown) {
        const entry = textNumbers.find((n) => n.name.toLowerCase() === shown.name.toLowerCase() && !n.shown);
        if (entry) entry.shown = shown.text;
      }
    }
    // The stats: the item's own, else the set item's numbers on the fact site (never the standard item's).
    let statValues = statsFromEffects(item?.effects);
    let statsSource = "game";
    if (statValues.length === 0 && site) [statValues, statsSource] = [statsFromSite(site), "site"];
    const traitId =
      category === "emblem"
        ? [...(site?.associatedTraits ?? []), ...(item?.associatedTraits ?? [])].find((t) => traits[t]) ??
          traitIdByItemName.get(String(item?.name ?? "").toLowerCase())
        : undefined;
    const radiantOf =
      category === "radiant"
        ? [site?.from].find((f) => typeof f === "string" && itemIds.has(f)) ??
          itemIdByName.get(String(item?.name ?? "").replace(/^Radiant\s+/i, "").toLowerCase())
        : undefined;
    const numbers = Object.fromEntries(Object.entries(from).filter(([, n]) => n > 0));
    // Nothing any source says about it (no words, stats or trait) and in no recipe: nothing to show.
    if (!effect.text && statValues.length === 0 && !traitId && !recipes[id] && !Object.values(recipes).flat().includes(id)) {
      skipped.push(id);
      continue;
    }
    // The standard item's spelling of the name when Data Dragon writes the same name differently.
    const spelling = item && !STANDARD_ITEM_ID.test(id) ? standardSpelling(item.name, standards) : null;
    items[id] = {
      ...(spelling ? { name: spelling } : {}),
      category,
      ...(effect.text ? { text: effect.text } : {}),
      ...(effect.text && borrowed ? { textFrom: borrowed.textFrom } : {}),
      ...(effect.gaps > 0 ? { gaps: effect.gaps } : {}),
      ...(Object.keys(numbers).length > 0 ? { numbersFrom: numbers } : {}),
      ...(textNumbers.length > 0 ? { textNumbers: textNumbers.filter((n) => n.shown) } : {}),
      ...(effect.text && effect.keywordText.length > 0 ? { keywordText: effect.keywordText } : {}),
      // Stat keys (as quizzes read them) and their values.
      stats: statValues.map((s) => s.key),
      ...(statValues.length > 0 ? { statValues, statsSource } : {}),
      ...(traitId ? { trait: traitId } : {}),
      ...(radiantOf && radiantOf !== id ? { radiantOf } : {}),
      ...(site?.unique || item?.unique || (effect.text && effect.unique) ? { unique: true } : {}),
      // Listed for this set by the fact site (the set's own radiant items, artifacts and so on).
      ...(site ? { inSet: true } : {}),
    };
  }

  if (skipped.length > 0) console.log(`  no source describes ${skipped.length} items, left out: ${skipped.join(", ")}`);
  // Which special part is the frying pan and which the spatula: the standard item of the same name says so.
  const specialParts = {};
  for (const [id, entry] of Object.entries(items)) {
    if (entry.category !== "special-part") continue;
    const kind = standards.filter((s) => plainName(s.name) === plainName(nameOf(id))).map((s) => STANDARD_SPECIAL_PARTS[s.id]).find(Boolean);
    if (kind && !specialParts[kind]) specialParts[kind] = id;
  }
  return { setNumber, source: CDRAGON_TFT, fetchedAt: new Date().toISOString(), units, traits, recipes, items, specialParts };
}

/**
 * The shop's odds per player level for this set: for each level (1 first),
 * the chance that a shop slot offers a unit of cost 1 to 5. Read from the
 * set's own entry in the TFT map data (TFTSet{n} > DropRateTables > Shop).
 * Null when the file does not have it in the expected shape.
 */
function buildShopOdds(map, setNumber) {
  const set = map?.[`Maps/Shipping/Map22/Sets/TFTSet${setNumber}`];
  const tableId = set?.DropRateTables?.Shop;
  const rows = tableId ? map?.[tableId]?.mDropRatesByLevel : null;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const levels = rows.map((row) => {
    const odds = Object.values(row ?? {}).find((v) => Array.isArray(v));
    return Array.isArray(odds) && odds.length === 5 && odds.every((n) => typeof n === "number")
      ? odds.map((n) => Math.round(n * 100) / 100)
      : null;
  });
  if (levels.some((odds) => !odds || Math.abs(odds.reduce((a, b) => a + b, 0) - 1) > 0.02)) return null;
  // The game files carry one more row than the highest level a player can reach
  // (an unused level 11), so keep only levels 1 to data/rules.json maxLevel.
  return { source: `${CDRAGON_MAP} (TFTSet${setNumber} > DropRateTables > Shop)`, levels: levels.slice(0, gameRules.maxLevel) };
}

/**
 * A slim list of Little Legends (tacticians): content ID (as in a match's
 * participant.companion.content_ID) to name and picture path. Only the
 * picture path under Loadouts/Companions is kept, lower-cased, relative to
 * CommunityDragon's plugins/rcp-be-lol-game-data/global/default/ folder
 * (so it starts with "assets/loadouts/companions/").
 */
function buildCompanions(list) {
  if (!Array.isArray(list)) throw new Error("companions.json had an unexpected shape");
  const companions = {};
  for (const entry of list) {
    const icon = typeof entry?.loadoutsIcon === "string" ? entry.loadoutsIcon : "";
    if (typeof entry?.contentId !== "string" || typeof entry.name !== "string") continue;
    if (!icon.toLowerCase().startsWith(COMPANION_ICON_PREFIX.toLowerCase())) continue;
    companions[entry.contentId] = {
      name: entry.name,
      icon: icon.slice("/lol-game-data/assets/".length).toLowerCase(),
    };
  }
  return { source: CDRAGON_COMPANIONS, fetchedAt: new Date().toISOString(), companions };
}

/** A download's bytes, retried with growing waits (slow or failing mirrors); null when it never works. */
async function getBytes(url, tries = 4) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (response.ok) return Buffer.from(await response.arrayBuffer());
      if (response.status < 500 && response.status !== 429) return null;
    } catch {
      // Timed out or the connection dropped: wait and try again.
    }
    if (attempt < tries) await new Promise((resolve) => setTimeout(resolve, 3000 * 2 ** (attempt - 1)));
  }
  return null;
}

/**
 * Small square tactician pictures saved into public/companions/ (<icon file name>.webp,
 * COMPANION_PICTURE_SIZE px, centred like the round frames crop them), so the site serves
 * them itself. The same pictures as CommunityDragon's, from Data Dragon (Riot's own CDN,
 * by the file name with its original capitals). Pictures saved by an earlier run are kept,
 * so a cut-off run picks up where it stopped. Each companion whose picture is on disk is
 * marked `local: true` (lib/player/companion.ts then uses /companions/<name>.webp).
 * Resized with sharp, which comes with Next.js (its image optimizer uses it).
 */
async function saveCompanionPictures(file, version) {
  const folder = path.join(writeRoot, "public", "companions");
  await mkdir(folder, { recursive: true });
  const tacticians = await getJson(`${DDRAGON}/cdn/${version}/data/en_US/tft-tactician.json`);
  const spelled = new Map(
    Object.values(tacticians?.data ?? {})
      .map((t) => t?.image?.full)
      .filter((full) => typeof full === "string")
      .map((full) => [full.toLowerCase(), full]),
  );
  const { default: sharp } = await import("sharp");
  const count = { saved: 0, kept: 0, missing: [] };
  const queue = Object.values(file.companions);
  const worker = async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      delete entry.local;
      const name = entry.icon.split("/").pop();
      if (!/^[a-z0-9_.-]+\.png$/.test(name)) continue;
      const target = path.join(folder, name.replace(/\.png$/, ".webp"));
      if (existsSync(target)) {
        entry.local = true;
        count.kept++;
        continue;
      }
      const bytes = spelled.has(name) ? await getBytes(`${DDRAGON}/cdn/${version}/img/tft-tactician/${spelled.get(name)}`) : null;
      if (!bytes) {
        count.missing.push(name);
        continue;
      }
      const small = await sharp(bytes).resize(COMPANION_PICTURE_SIZE, COMPANION_PICTURE_SIZE, { fit: "cover" }).webp({ quality: 80 }).toBuffer();
      await writeFile(target, small);
      entry.local = true;
      count.saved++;
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(
    `  saved ${count.saved} tactician pictures into public/companions/ (kept ${count.kept} already there; ${count.missing.length} not found${count.missing.length ? `: ${count.missing.slice(0, 5).join(", ")}${count.missing.length > 5 ? ", ..." : ""}` : ""})`,
  );
}

/**
 * Adds each unit's Team Planner code (`teamPlannerCode`) and the set's planner key
 * (`teamPlannerSet`) to set details, from CommunityDragon's tftchampions-teamplanner.json.
 * Returns the units that have no code. Throws when the file has no entry for the set or
 * none of its units match, so nothing half-filled is saved.
 */
function addTeamPlannerCodes(details, planner, setNumber) {
  const setKey = `TFTSet${setNumber}`;
  const entries = planner?.[setKey];
  if (!Array.isArray(entries)) throw new Error(`tftchampions-teamplanner.json has no ${setKey} entry`);
  const codes = new Map();
  for (const entry of entries) {
    const code = entry?.team_planner_code;
    if (typeof entry?.character_id === "string" && Number.isInteger(code) && code > 0 && code <= 0xfff) codes.set(entry.character_id, code);
  }
  const unitIds = Object.keys(details.units);
  const matched = unitIds.filter((id) => codes.has(id));
  if (matched.length === 0) throw new Error(`no ${setKey} unit in set-details.json has a Team Planner code`);
  for (const id of unitIds) {
    if (codes.has(id)) details.units[id].teamPlannerCode = codes.get(id);
    else delete details.units[id].teamPlannerCode;
  }
  details.teamPlannerSet = setKey;
  details.teamPlannerSource = CDRAGON_TEAM_PLANNER;
  const missing = unitIds.filter((id) => !codes.has(id));
  console.log(`  Team Planner codes for ${matched.length} of ${unitIds.length} units${missing.length ? ` (none for ${missing.join(", ")})` : ""}`);
  return missing;
}

/** Writes data/companions.json. */
async function writeCompanions(companions) {
  await mkdir(path.join(writeRoot, "data"), { recursive: true });
  await writeFile(path.join(writeRoot, "data", "companions.json"), `${JSON.stringify(companions)}\n`);
  console.log(`  saved data/companions.json (${Object.keys(companions.companions).length} tacticians)`);
}

/** A picture entry shaped like Data Dragon's (the app reads `full` and `group`). */
const pictureEntry = (full, group) => ({ full, group });
/** The file name of a CommunityDragon asset path, without folder or .tex/.dds ending. */
const assetName = (assetPath) => String(assetPath ?? "").split("/").pop().replace(/\.(tex|dds|png)$/i, "");
/** Data Dragon's capitals in a trait icon name ("trait_icon_18_elderwood" to "Trait_Icon_18_Elderwood"); a guess for joined words. */
const capitalParts = (name) => name.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("_");

/**
 * --pbe: the four set files Data Dragon would give (tft-champion, tft-trait, tft-item,
 * tft-augments), built from CommunityDragon for this set only, in Data Dragon's shape
 * (entries with id, name, picture; units also cost). Units are the set's units with traits
 * (Data Dragon lists the same ones for a live set); items and augments are the set's own
 * lists (setData, TFTSet<n>), which include the shared standard items. Picture names follow
 * Data Dragon's patterns but those pictures exist only once the set is live, and augment
 * text is left to set-details (Data Dragon's resolved text has no PBE copy).
 */
function buildPbeFiles(cdragon, setNumber, cdragonVersion) {
  const set = cdragon?.sets?.[String(setNumber)];
  const setData = (cdragon?.setData ?? []).find((d) => d?.mutator === `TFTSet${setNumber}`);
  if (!set || !Array.isArray(set.champions) || !Array.isArray(set.traits) || !setData || !Array.isArray(setData.items)) {
    throw new Error(`CommunityDragon PBE has no set ${setNumber} yet (checked ${CDRAGON_TFT})`);
  }
  const byId = new Map((cdragon.items ?? []).filter((i) => typeof i?.apiName === "string").map((i) => [i.apiName, i]));
  const file = (type, entries) => ({ type, version: cdragonVersion, data: Object.fromEntries(entries) });
  const champions = set.champions
    .filter((c) => typeof c?.apiName === "string" && Array.isArray(c.traits) && c.traits.length > 0 && Number.isFinite(c.cost))
    .map((c) => [
      `Maps/Shipping/Map22/Sets/TFTSet${setNumber}/Shop/${c.apiName}`,
      { id: c.apiName, name: c.name, tier: c.cost, cost: c.cost, image: pictureEntry(`${c.apiName}.TFT_Set${setNumber}.png`, "tft-champion") },
    ]);
  const traits = set.traits
    .filter((t) => typeof t?.apiName === "string")
    .map((t) => [t.apiName, { id: t.apiName, name: t.name, image: pictureEntry(`${capitalParts(assetName(t.icon))}.TFT_Set${setNumber}.png`, "tft-trait") }]);
  const listed = (ids) => [...new Set(ids)].map((id) => byId.get(id)).filter((i) => i && typeof i.name === "string" && i.name);
  const items = listed(setData.items).map((i) => [i.apiName, { id: i.apiName, name: i.name, image: pictureEntry(`${i.apiName}.png`, "tft-item") }]);
  const augments = listed(setData.augments ?? []).map((a) => [a.apiName, { id: a.apiName, name: a.name, image: pictureEntry(`${assetName(a.icon)}.png`, "tft-augment") }]);
  return {
    "tft-champion.json": file("tft-champion", champions),
    "tft-trait.json": file("tft-trait", traits),
    "tft-item.json": file("tft-item", items),
    "tft-augments.json": file("tft-augment", augments),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const refreshPortraits = args.includes("--portraits");
  // --pbe never moves the live site: a push is a release, so a PBE set is never made current.
  const noCurrent = args.includes("--no-current") || PBE;
  const [setArg, versionArg] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
  const setNumber = Number(setArg);
  if (!Number.isInteger(setNumber) || setNumber < 1) {
    fail("give the live set number, for example: npm run fetch-set-data -- 18");
  }

  // --companions: only the tactician pictures, for the saved companions list and the set's saved Data Dragon version.
  if (args.includes("--companions")) {
    const file = path.join(root, "data", "companions.json");
    const companions = JSON.parse(await readFile(file, "utf8"));
    const saved = JSON.parse(await readFile(path.join(root, "data", "sets", String(setNumber), "manifest.json"), "utf8"));
    await saveCompanionPictures(companions, versionArg ?? saved.dataDragonVersion);
    await writeCompanions(companions);
    return;
  }

  // --planner: only the Team Planner codes, added to the saved set-details.json (nothing else in it changes).
  if (args.includes("--planner")) {
    const file = path.join(root, "data", "sets", String(setNumber), DETAILS_FILE);
    if (!existsSync(file)) fail(`${file} is missing: run a full fetch-set-data first`);
    const details = JSON.parse(await readFile(file, "utf8"));
    addTeamPlannerCodes(details, await getJson(CDRAGON_TEAM_PLANNER), setNumber);
    await mkdir(path.join(writeRoot, "data", "sets", String(setNumber)), { recursive: true });
    await writeFile(path.join(writeRoot, "data", "sets", String(setNumber), DETAILS_FILE), `${JSON.stringify(details)}\n`);
    console.log(`  saved Team Planner codes into data/sets/${setNumber}/${DETAILS_FILE}`);
    return;
  }

  let version = versionArg;
  if (!version) {
    const versions = await getJson(`${DDRAGON}/api/versions.json`);
    if (!Array.isArray(versions) || typeof versions[0] !== "string") {
      fail("the Data Dragon version list had an unexpected shape");
    }
    version = versions[0];
  }
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`"${version}" does not look like a Data Dragon version`);

  const folder = path.join(writeRoot, "data", "sets", String(setNumber));
  const currentFile = path.join(root, "data", "sets", "current.json");
  const before = existsSync(currentFile) ? JSON.parse(await readFile(currentFile, "utf8")) : {};
  const verified = fetchedVerified(before, setNumber, new Date().toISOString().slice(0, 10));
  if (PBE) console.log(`Reading CommunityDragon PBE (${CDRAGON}); data/sets/current.json is left as it is`);

  const cdragon = await getJson(CDRAGON_TFT);
  const cdragonVersion = PBE ? String((await getJson(CDRAGON_METADATA))?.version ?? "unknown") : null;
  const pbeFiles = PBE ? buildPbeFiles(cdragon, setNumber, cdragonVersion) : null;
  await mkdir(folder, { recursive: true });
  const saved = {};
  for (const file of FILES) {
    // --pbe: Data Dragon has no PBE copy. The set files are built from CommunityDragon; the queue
    // list (not in CommunityDragon) is the live Data Dragon one, since queues do not change per set.
    const body = pbeFiles?.[file] ?? (await getJson(`${DDRAGON}/cdn/${version}/data/en_US/${file}`));
    saved[file] = body;
    if (typeof body !== "object" || body === null || typeof body.data !== "object") {
      fail(`${file} had an unexpected shape`);
    }
    await writeFile(path.join(folder, file), `${JSON.stringify({ _verified: verified, ...body })}\n`);
    const from = !PBE ? "" : pbeFiles[file] ? ", built from CommunityDragon PBE" : `, copied from live Data Dragon ${version} (CommunityDragon has no queue list)`;
    console.log(`  saved ${file} (${Object.keys(body.data).length} entries${from})`);
  }

  const site = await siteFacts(setNumber, [...idsOf(saved["tft-champion.json"])]);
  // A patch where the game files lag the live game: data/sets/<set>/site-override.json lets MetaTFT's
  // numbers and trait lists replace the files' stale ones, for that patch only (scripts/lib/site-override.mjs).
  let gameData = cdragon;
  let siteOverride = null;
  const overrideFile = path.join(root, "data", "sets", String(setNumber), "site-override.json");
  if (!PBE && existsSync(overrideFile)) {
    const override = JSON.parse(await readFile(overrideFile, "utf8"));
    const { active, reason } = overrideActive(override, before, setNumber, site.lookup);
    if (!active) console.log(`  site override (${path.relative(root, overrideFile)}): not applied, ${reason}; delete the file once its patch is over`);
    else {
      const result = applySiteOverride(cdragon, setNumber, site.lookup, idsOf(saved["tft-champion.json"]), override.scope);
      gameData = result.cdragon;
      siteOverride = { patch: override.patch, source: FACT_SITE.name, decidedBy: override.decidedBy, why: override.why, release: site.lookup._metadata?.release ?? null, changes: result.changes, outOfScope: result.outOfScope };
      console.log(
        result.changes.length === 0
          ? `  site override: the game files already agree with ${FACT_SITE.name} for ${override.patch}; delete ${path.relative(root, overrideFile)}`
          : `  site override for ${override.patch}: ${result.changes.length} values from ${FACT_SITE.name} replace stale game-file values (${[...new Set(result.changes.map((c) => c.kind))].join(", ")}); ${result.outOfScope.length} other differences left as the files have them (siteOverride.outOfScope)`,
      );
    }
  }
  const strings = (await getJson(CDRAGON_STRINGS)).entries ?? {};
  // Hand-checked corrections to the automatic matching of item numbers (data/sets/<set>/item-number-review.json).
  let review = {};
  try {
    review = JSON.parse(await readFile(path.join(root, "data", "sets", String(setNumber), "item-number-review.json"), "utf8"));
  } catch {
    review = {};
  }
  const details = buildSetDetails(gameData, setNumber, saved, await fixtureItemIds(), site.units, site.items, strings, review);
  if (site.units.size > 0) details.factSite = { name: FACT_SITE.name, url: site.url };
  if (siteOverride) details.siteOverride = siteOverride;
  try {
    addTeamPlannerCodes(details, await getJson(CDRAGON_TEAM_PLANNER), setNumber);
  } catch (error) {
    // A PBE set may reach the Team Planner list later: save the rest and add codes with --planner then.
    if (!PBE) throw error;
    console.log(`  no Team Planner codes yet (${error instanceof Error ? error.message : error}); run --planner --pbe later`);
  }
  // Where the game files and the site both give a fact, they should agree; say so when they do not.
  for (const unit of gameData.sets[String(setNumber)].champions) {
    const fromSite = site.units.get(unit.apiName);
    if (!details.units[unit.apiName] || !fromSite) continue;
    const siteRole = rawRoleFromSite(fromSite.role);
    if (unit.role && siteRole && unit.role !== siteRole) {
      console.log(`  check: ${unit.apiName} is ${unit.role} in the game files but ${siteRole} on ${FACT_SITE.name}`);
    }
    const siteValue = siteAbilityValues(fromSite);
    for (const match of String(unit.ability?.desc ?? "").matchAll(/@([A-Za-z_]\w*)@/g)) {
      const game = starValues(Object.fromEntries((unit.ability.variables ?? []).map((v) => [v.name, v.value])), match[1]);
      const other = fallbackValues(siteValue(match[1]), 1);
      if (game && other) {
        const same = JSON.stringify(game) === JSON.stringify(other.n);
        console.log(`  check: ${unit.apiName} ${match[1]} is ${game.join("/")} in the game files, ${other.n.join("/")} on ${FACT_SITE.name}${same ? " (same)" : " (DIFFERENT)"}`);
      }
    }
  }
  const abilities = Object.values(details.units).map((unit) => unit.ability).filter((a) => a?.placeholders !== undefined);
  const placeholders = abilities.reduce((sum, a) => sum + a.placeholders, 0);
  const gaps = abilities.reduce((sum, a) => sum + a.gaps, 0);
  console.log(
    `  ability numbers: ${placeholders - gaps} of ${placeholders} filled (${placeholders ? Math.round(((placeholders - gaps) / placeholders) * 100) : 0}%), ${Object.values(details.units).filter((u) => u.abilitySource === "site").length} units using ${FACT_SITE.name}; gaps: ${
      Object.entries(details.units)
        .filter(([, u]) => u.ability?.gaps > 0)
        .map(([id, u]) => `${id} (${u.ability.gaps})`)
        .join(", ") || "none"
    }`,
  );
  console.log(`  attack damage per star from ${FACT_SITE.name} for ${Object.values(details.units).filter((u) => u.statsSource === "site").length} units`);
  const borrowedTexts = Object.values(details.items).filter((item) => item.textFrom).length;
  const itemList = Object.values(details.items);
  const byKind = {};
  for (const item of itemList) byKind[item.category] = (byKind[item.category] ?? 0) + 1;
  console.log(
    `  items: ${itemList.length} (${Object.entries(byKind).map(([k, n]) => `${n} ${k}`).join(", ")}); ${itemList.filter((i) => i.gaps).length} with a number no source gives: ${
      Object.entries(details.items).filter(([, i]) => i.gaps).map(([id]) => id).join(", ") || "none"
    }`,
  );
  // Augments Data Dragon lists for the set, with name, icon, tier and text from CommunityDragon (scripts/lib/augments.mjs).
  const { augments, missing } = buildAugments(gameData.items, idsOf(saved["tft-augments.json"]));
  details.augments = augments;
  const tiered = Object.values(augments).filter((a) => a.tier).length;
  console.log(`  saved ${Object.keys(augments).length} augments (${tiered} with a tier); ${missing.length} Data Dragon augments not in CommunityDragon${missing.length ? `: ${missing.slice(0, 10).join(", ")}${missing.length > 10 ? ", ..." : ""}` : ""}`);
  // Which of them the set's augment pool holds (the cheat sheet search shows only those), and the augment rounds each can be
  // offered at (the augment quiz checks its cards against them), from the fact site's set lookup: the game files carry no round.
  if (site.augments.length > 0) {
    const pool = augmentPool(site.augments, augments, setNumber);
    details.augmentPool = { from: FACT_SITE.name, ids: pool.ids, rounds: pool.rounds };
    console.log(`  augment pool: ${pool.ids.length} saved augments from ${FACT_SITE.name}'s ${site.augments.length}; not in the saved augments: ${pool.unmatched.join(", ") || "none"}`);
    const noRounds = pool.ids.filter((id) => !pool.rounds[id]?.length);
    console.log(`  augment rounds: ${pool.ids.length - noRounds.length} pool augments with rounds; offered at no round or unknown: ${noRounds.join(", ") || "none"}`);
  } else {
    console.log(`  augment pool: ${FACT_SITE.name} gave none, so the cheat sheet search shows no augments`);
  }
  const map = await getJson(CDRAGON_MAP);
  const shopOdds = buildShopOdds(map, setNumber);
  if (shopOdds) details.shopOdds = shopOdds;
  console.log(shopOdds ? `  read shop odds for ${shopOdds.levels.length} levels` : "  no shop odds found for this set");
  const roles = buildRoleRules(map, { entries: strings });
  if (Object.keys(roles).length > 0) details.roles = roles;
  const count = (source) => Object.values(details.units).filter((unit) => unit.roleSource === source).length;
  console.log(
    `  read ${Object.keys(roles).length} role rules; roles for ${count("game")} units from the game files, ${count("site")} from ${FACT_SITE.name}, ${Object.values(details.units).filter((u) => !u.role).length} unknown`,
  );

  const companions = buildCompanions(await getJson(CDRAGON_COMPANIONS));
  await saveCompanionPictures(companions, version);
  await writeCompanions(companions);

  // Artifact and radiant icons: most have their kind's frame baked in, some are bare art the game
  // frames on top. Each bare one is marked unframedIcon, and the frame itself (the pixels every framed
  // icon shares) is saved as public/item-frames/<kind>.png for the site to lay over the bare ones.
  // --pbe: the icons are on Data Dragon only once the set is live, so this waits for the launch-day run.
  const imageOf = new Map(Object.values(saved["tft-item.json"]?.data ?? {}).map((entry) => [entry.id, entry.image]));
  const frames = path.join(writeRoot, "public", "item-frames");
  await mkdir(frames, { recursive: true });
  if (PBE) console.log("  item frames: skipped for PBE (Data Dragon has no icons for the set yet)");
  for (const kind of PBE ? [] : Object.keys(FRAME_COLOURS)) {
    const framed = [];
    const bare = [];
    for (const [id, item] of Object.entries(details.items)) {
      const image = imageOf.get(id);
      if (item.category !== kind || !image?.full) continue;
      const response = await fetch(`${DDRAGON}/cdn/${version}/img/${image.group}/${image.full}`);
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (hasBakedFrame(bytes, FRAME_COLOURS[kind])) framed.push(bytes);
      else {
        item.unframedIcon = true;
        bare.push(id);
      }
    }
    const overlay = frameOverlay(framed);
    if (overlay) await writeFile(path.join(frames, `${kind}.png`), overlay.png);
    console.log(`  ${kind} icons: ${framed.length} framed, ${bare.length} bare${bare.length ? ` (${bare.join(", ")})` : ""}; ${overlay ? `saved public/item-frames/${kind}.png` : "too few framed icons to recover the frame, kept the saved one"}`);
  }

  // Square unit portraits (face centred) for boards. Saved into public/ so the
  // site serves them itself; Data Dragon only has wide pictures at this size.
  const portraits = path.join(writeRoot, "public", "sets", String(setNumber), "units");
  await mkdir(portraits, { recursive: true });
  let savedPortraits = 0;
  let keptPortraits = 0;
  for (const [id, unit] of Object.entries(details.units)) {
    const source = unit.icon;
    unit.icon = false;
    if (!source || !/^[\w.-]+$/.test(id)) continue;
    // A portrait saved by an earlier run is kept (pass --portraits to download them all again).
    const file = path.join(portraits, `${id}.png`);
    if (!refreshPortraits && existsSync(file)) {
      unit.icon = true;
      keptPortraits++;
      continue;
    }
    const url = CDRAGON_GAME + source.toLowerCase().replace(/\.(tex|dds)$/, ".png");
    const response = await fetch(url);
    if (!response.ok) continue;
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
    unit.icon = true;
    savedPortraits++;
  }
  console.log(`  saved ${savedPortraits} unit portraits into public/sets/${setNumber}/units/ (kept ${keptPortraits} already there)`);
  await writeFile(path.join(folder, DETAILS_FILE), `${JSON.stringify({ _verified: verified, ...details })}\n`);
  console.log(
    `  saved ${DETAILS_FILE} (${Object.keys(details.units).length} units, ${Object.keys(details.traits).length} traits, ${Object.keys(details.recipes).length} recipes, ${Object.keys(details.items).length} item texts, ${borrowedTexts} borrowed from standard items)`,
  );

  const manifest = {
    setNumber,
    // --pbe: picture addresses use this live Data Dragon version; the set's own pictures appear there only at launch.
    dataDragonVersion: version,
    ...(PBE ? { source: "communitydragon-pbe", communityDragonVersion: cdragonVersion } : {}),
    fetchedAt: new Date().toISOString(),
    files: [...FILES, DETAILS_FILE],
  };
  await writeFile(path.join(folder, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  const where = writeRoot === root ? path.relative(root, folder) : folder;
  if (noCurrent) {
    console.log(`Set ${setNumber} data saved from ${PBE ? `CommunityDragon PBE ${cdragonVersion}` : `Data Dragon ${version}`} into ${where}/ (data/sets/current.json not changed)`);
    return;
  }
  // current.json also holds the current patch, edited by hand (lib/sets currentPatch): keep it for the same set.
  const sameSet = before.setNumber === setNumber && typeof before.patch === "string";
  const current = { ...(sameSet ? before : {}), setNumber, patch: sameSet ? before.patch : `${setNumber}.1` };
  await writeFile(path.join(writeRoot, "data", "sets", "current.json"), `${JSON.stringify(current, null, 2)}\n`);
  if (!sameSet) console.log(`  data/sets/current.json now says patch ${current.patch}: check it against the live game, and list the patch in config/patches.ts`);
  console.log(`Set ${setNumber} data saved from Data Dragon ${version} into ${where}/`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
