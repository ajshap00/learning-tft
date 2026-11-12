#!/usr/bin/env node
/**
 * Downloads the TFT files from Riot's Data Dragon into data/sets/{set}/, plus
 * set-details.json: which traits each unit has, its attack range, mana and ability text, each
 * trait's breakpoints and text, the item recipes and each item's text (where the game files
 * carry one; a set's own copy of a standard item borrows the standard text when its
 * name and recipe match, plus the plain stats that standard item gives), the shop odds per level,
 * each unit's role (estimated from its stats and ability, and marked so, when the game files name
 * none) and each role's rule (how it gains mana and its extra effect). Data Dragon does not carry those, so they come from
 * CommunityDragon (raw.communitydragon.org), the public mirror of the game's
 * own files. Only IDs and numbers are kept; names and pictures still come
 * from Data Dragon. It also saves data/companions.json (each tactician's
 * name and picture path) so the games list can show the player's own one.
 * Nothing is fetched while the app runs.
 *
 *   npm run fetch-set-data -- <setNumber> [dataDragonVersion]
 *
 * Example: npm run fetch-set-data -- 18
 *
 * The set number is given by hand: Data Dragon is versioned by patch and one
 * download holds several sets, so the set cannot be read from it reliably.
 * Without a version, the newest Data Dragon version is used. The folder gets a
 * manifest.json recording the version and date, and data/sets/current.json is
 * pointed at this set.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abilityText, itemText, traitText } from "./lib/tft-text.mjs";
import { borrowItemText } from "./lib/borrow-item-text.mjs";
import { itemStats } from "./lib/item-stats.mjs";
import { buildRoleRules } from "./lib/role-rules.mjs";
import { estimateRole } from "./lib/estimate-role.mjs";

const FILES = [
  "tft-champion.json",
  "tft-trait.json",
  "tft-item.json",
  "tft-augments.json",
  "tft-queues.json",
];

const DDRAGON = "https://ddragon.leagueoflegends.com";
const CDRAGON_TFT = "https://raw.communitydragon.org/latest/cdragon/tft/en_us.json";
const CDRAGON_GAME = "https://raw.communitydragon.org/latest/game/";
/** The TFT map's game data: each set's shop odds per level live here. */
const CDRAGON_MAP = `${CDRAGON_GAME}data/maps/shipping/map22/map22.bin.json`;
/** The TFT string table: the role names and rule text the map's role entries point to. */
const CDRAGON_STRINGS = `${CDRAGON_GAME}en_us/data/menu/en_us/tft.stringtable.json`;
/** Every Little Legend (tactician) with its name and picture, keyed by the content ID matches carry. */
const CDRAGON_COMPANIONS = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/companions.json";
/** Only pictures under this folder are kept (next.config.ts allows only this path). */
const COMPANION_ICON_PREFIX = "/lol-game-data/assets/ASSETS/Loadouts/Companions/";
/** Standard items (shared by every set) carry IDs like this; a set's own copies do not. */
const STANDARD_ITEM_ID = /^TFT_Item_/;
const DETAILS_FILE = "set-details.json";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function fail(message) {
  console.error(`fetch-set-data: ${message}`);
  process.exit(1);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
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

/**
 * Builds set-details.json from CommunityDragon: unit traits, trait
 * breakpoints, two-part item recipes and item text, limited to IDs Data
 * Dragon knows. `extraItemIds` adds items whose text should be kept even
 * when no recipe names them.
 */
/** A unit's role and where it came from, or a null role when neither the files nor the estimate give one. */
function roleFields(unit) {
  if (typeof unit.role === "string" && unit.role) return { role: unit.role, roleSource: "game" };
  const estimate = estimateRole(unit);
  return estimate ? { role: estimate, roleSource: "estimated" } : { role: null };
}

function buildSetDetails(cdragon, setNumber, saved, extraItemIds = []) {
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
    traits[trait.apiName] = { breakpoints: breakpoints.sort((a, b) => a - b), ...traitText(trait) };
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
      // The raw role value ("ADTank", "APCaster"). A role from the game files always wins;
      // without one it is estimated from the unit's range, stats and ability (marked so).
      ...roleFields(unit),
      ability: abilityText(unit.ability),
      // Replaced by true or false once the portrait is downloaded.
      icon: typeof unit.squareIcon === "string" ? unit.squareIcon : null,
    };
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

  // Text for every item a recipe names (the item and its parts) plus the extra IDs.
  // Items the game files leave undescribed get no entry rather than an empty one.
  const items = {};
  const described = new Set([...Object.keys(recipes), ...Object.values(recipes).flat(), ...extraItemIds]);
  const nameOf = (id) => byId.get(id)?.name ?? null;
  const partNames = (item) => {
    const parts = (item?.composition ?? []).map(nameOf);
    return parts.length === 2 && parts.every(Boolean) ? parts : null;
  };
  const standards = cdragon.items
    .filter((item) => STANDARD_ITEM_ID.test(item.apiName ?? ""))
    .map((item) => ({ id: item.apiName, name: item.name, parts: partNames(item), text: itemText(item) }));
  for (const id of described) {
    if (!itemIds.has(id)) continue;
    const item = byId.get(id);
    const text = itemText(item);
    if (text) {
      items[id] = { text };
      continue;
    }
    // A set's own copy without text: borrow the standard item's text when it is
    // the same item (same name and same recipe; same name for a part).
    if (!item || STANDARD_ITEM_ID.test(id)) continue;
    const parts = recipes[id] ? partNames(item) : null;
    if (recipes[id] && !parts) continue;
    const borrowed = borrowItemText({ id, name: item.name, parts }, standards);
    if (!borrowed) continue;
    // Which plain stats the standard item gives (health, armor, attack damage...),
    // so quizzes can tell a defensive item from an offensive one.
    const stats = itemStats(byId.get(borrowed.textFrom)?.effects);
    items[id] = stats.length > 0 ? { ...borrowed, stats } : borrowed;
  }

  return { setNumber, source: CDRAGON_TFT, fetchedAt: new Date().toISOString(), units, traits, recipes, items };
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
  return { source: `${CDRAGON_MAP} (TFTSet${setNumber} > DropRateTables > Shop)`, levels };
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

async function main() {
  const [setArg, versionArg] = process.argv.slice(2);
  const setNumber = Number(setArg);
  if (!Number.isInteger(setNumber) || setNumber < 1) {
    fail("give the live set number, for example: npm run fetch-set-data -- 18");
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

  const folder = path.join(root, "data", "sets", String(setNumber));
  await mkdir(folder, { recursive: true });

  const saved = {};
  for (const file of FILES) {
    const url = `${DDRAGON}/cdn/${version}/data/en_US/${file}`;
    const body = await getJson(url);
    saved[file] = body;
    if (typeof body !== "object" || body === null || typeof body.data !== "object") {
      fail(`${file} had an unexpected shape`);
    }
    await writeFile(path.join(folder, file), `${JSON.stringify(body)}\n`);
    console.log(`  saved ${file} (${Object.keys(body.data).length} entries)`);
  }

  const details = buildSetDetails(await getJson(CDRAGON_TFT), setNumber, saved, await fixtureItemIds());
  const borrowedTexts = Object.values(details.items).filter((item) => item.textFrom).length;
  const map = await getJson(CDRAGON_MAP);
  const shopOdds = buildShopOdds(map, setNumber);
  if (shopOdds) details.shopOdds = shopOdds;
  console.log(shopOdds ? `  read shop odds for ${shopOdds.levels.length} levels` : "  no shop odds found for this set");
  const roles = buildRoleRules(map, await getJson(CDRAGON_STRINGS));
  if (Object.keys(roles).length > 0) details.roles = roles;
  const fromGame = Object.values(details.units).filter((unit) => unit.roleSource === "game").length;
  const estimated = Object.values(details.units).filter((unit) => unit.roleSource === "estimated").length;
  console.log(`  read ${Object.keys(roles).length} role rules; roles for ${fromGame} units from the game files, ${estimated} estimated`);

  const companions = buildCompanions(await getJson(CDRAGON_COMPANIONS));
  await writeFile(path.join(root, "data", "companions.json"), `${JSON.stringify(companions)}
`);
  console.log(`  saved data/companions.json (${Object.keys(companions.companions).length} tacticians)`);

  // Square unit portraits (face centred) for boards. Saved into public/ so the
  // site serves them itself; Data Dragon only has wide pictures at this size.
  const portraits = path.join(root, "public", "sets", String(setNumber), "units");
  await mkdir(portraits, { recursive: true });
  let savedPortraits = 0;
  for (const [id, unit] of Object.entries(details.units)) {
    const source = unit.icon;
    unit.icon = false;
    if (!source || !/^[\w.-]+$/.test(id)) continue;
    const url = CDRAGON_GAME + source.toLowerCase().replace(/\.(tex|dds)$/, ".png");
    const response = await fetch(url);
    if (!response.ok) continue;
    await writeFile(path.join(portraits, `${id}.png`), Buffer.from(await response.arrayBuffer()));
    unit.icon = true;
    savedPortraits++;
  }
  console.log(`  saved ${savedPortraits} unit portraits into public/sets/${setNumber}/units/`);
  await writeFile(path.join(folder, DETAILS_FILE), `${JSON.stringify(details)}\n`);
  console.log(
    `  saved ${DETAILS_FILE} (${Object.keys(details.units).length} units, ${Object.keys(details.traits).length} traits, ${Object.keys(details.recipes).length} recipes, ${Object.keys(details.items).length} item texts, ${borrowedTexts} borrowed from standard items)`,
  );

  const manifest = {
    setNumber,
    dataDragonVersion: version,
    fetchedAt: new Date().toISOString(),
    files: [...FILES, DETAILS_FILE],
  };
  await writeFile(path.join(folder, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(
    path.join(root, "data", "sets", "current.json"),
    `${JSON.stringify({ setNumber }, null, 2)}\n`,
  );
  console.log(`Set ${setNumber} data saved from Data Dragon ${version} into data/sets/${setNumber}/`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
