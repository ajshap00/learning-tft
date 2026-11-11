#!/usr/bin/env node
/**
 * Downloads the TFT files from Riot's Data Dragon into data/sets/{set}/.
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

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FILES = [
  "tft-champion.json",
  "tft-trait.json",
  "tft-item.json",
  "tft-augments.json",
  "tft-queues.json",
];

const DDRAGON = "https://ddragon.leagueoflegends.com";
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

  for (const file of FILES) {
    const url = `${DDRAGON}/cdn/${version}/data/en_US/${file}`;
    const body = await getJson(url);
    if (typeof body !== "object" || body === null || typeof body.data !== "object") {
      fail(`${file} had an unexpected shape`);
    }
    await writeFile(path.join(folder, file), `${JSON.stringify(body)}\n`);
    console.log(`  saved ${file} (${Object.keys(body.data).length} entries)`);
  }

  const manifest = {
    setNumber,
    dataDragonVersion: version,
    fetchedAt: new Date().toISOString(),
    files: FILES,
  };
  await writeFile(path.join(folder, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(
    path.join(root, "data", "sets", "current.json"),
    `${JSON.stringify({ setNumber }, null, 2)}\n`,
  );
  console.log(`Set ${setNumber} data saved from Data Dragon ${version} into data/sets/${setNumber}/`);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
