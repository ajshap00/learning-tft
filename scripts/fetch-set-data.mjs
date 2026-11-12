#!/usr/bin/env node
/**
 * Downloads the TFT files from Riot's Data Dragon into data/sets/{set}/, plus
 * set-details.json: which traits each unit has, its attack range, mana and ability text, each
 * trait's breakpoints and text, the item recipes and each item's text (where the game files
 * carry one). Data Dragon does not carry those, so they come from
 * CommunityDragon (raw.communitydragon.org), the public mirror of the game's
 * own files. Only IDs and numbers are kept; names and pictures still come
 * from Data Dragon. Nothing is fetched while the app runs.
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
  for (const id of described) {
    if (!itemIds.has(id)) continue;
    const text = itemText(byId.get(id));
    if (text) items[id] = { text };
  }

  return { setNumber, source: CDRAGON_TFT, fetchedAt: new Date().toISOString(), units, traits, recipes, items };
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
    `  saved ${DETAILS_FILE} (${Object.keys(details.units).length} units, ${Object.keys(details.traits).length} traits, ${Object.keys(details.recipes).length} recipes, ${Object.keys(details.items).length} item texts)`,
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
