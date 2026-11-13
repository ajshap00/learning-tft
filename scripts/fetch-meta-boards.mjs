#!/usr/bin/env node
/**
 * Saves the boards that are popular right now into
 * data/sets/{set}/meta-boards.json, for the Recommended boards page, and
 * each unit's recommended items and each item's best holders into
 * data/sets/{set}/unit-items.json, for the unit and item cards (MetaTFT's
 * per-unit item data, scripts/lib/unit-items.mjs).
 *
 *   npm run fetch-meta-boards -- <setNumber> [--unit-items-only] [--cache-day=YYYY-MM-DD]
 *
 * --unit-items-only refreshes unit-items.json and leaves the boards alone.
 * --cache-day rebuilds the boards from that day's cached responses only (no
 * network, unit-items.json left alone), dated that day: for changing the
 * keep rules without fetching again.
 *
 * Run by hand when a patch lands; never on a schedule, at build time or
 * while the app runs. It reads three public sites (TFT Academy, MetaTFT,
 * tactics.tools), using the data each page itself loads, and keeps only
 * facts: which units, which items on which unit, board positions, patch,
 * and for a TFT Academy board the guide's structured fields (style,
 * difficulty, early units with the items the guide gives them, late upgrades, carousel items, augment kinds,
 * up to five example augments that resolve in the set data)
 * plus MetaTFT's reroll level, and each board's play numbers where MetaTFT
 * and tactics.tools give them (games, share of games, average place). No
 * text (tips, titles, guide names), pictures or tier labels are copied.
 * Every board shown on at least two of the three sites is kept, thin play
 * styles are filled with boards one site lists, and slight variations of a
 * board are linked to it (`variantOf`), up to a safety cap (rules in
 * scripts/lib/meta-boards.mjs); the page groups them by play style.
 *
 * Politeness: each site's robots.txt is read first and disallowed paths are
 * skipped; one request at a time with a pause between them; a plain
 * User-Agent; raw responses are cached under .cache/meta-boards/ (gitignored),
 * so a re-run the same day does not fetch again. Delete that folder to fetch
 * fresh copies.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MAX_BOARDS, MIN_PER_STYLE, fromMetaTft, fromTacticsTools, fromTftAcademy, mergeBoards } from "./lib/meta-boards.mjs";
import { buildUnitItems } from "./lib/unit-items.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = path.join(root, ".cache", "meta-boards");
const USER_AGENT = "Mozilla/5.0 (compatible; meta-boards-fetch/1.0)";
/** Pause between requests, in milliseconds. */
const PAUSE_MS = 2500;
/** A unit this many spaces away or more attacks from range (same rule as lib/sets/catalog.ts). */
const RANGED_FROM = 2;

/** Each site: the page people visit (linked from our page), and the data that page loads. */
const SOURCES = [
  {
    name: "TFT Academy",
    origin: "https://tftacademy.com",
    page: "/tierlist/comps",
    data: "/tierlist/comps/__data.json",
    read: (text) => fromTftAcademy(JSON.parse(text)),
  },
  {
    name: "MetaTFT",
    origin: "https://www.metatft.com",
    page: "/comps",
    dataOrigin: "https://api-hc.metatft.com",
    data: "/tft-comps-api/comps_data?queue=1100",
    read: (text) => fromMetaTft(JSON.parse(text)),
  },
  {
    name: "tactics.tools",
    origin: "https://tactics.tools",
    page: "/team-compositions",
    data: "/team-compositions",
    read: (text) => {
      const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(text);
      if (!match) throw new Error("the page no longer carries its data inline");
      return fromTacticsTools(JSON.parse(match[1]));
    },
  },
];

function fail(message) {
  console.error(`fetch-meta-boards: ${message}`);
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** `--cache-day=YYYY-MM-DD`: read only that day's cache, never the network. */
const CACHE_DAY = process.argv.find((a) => a.startsWith("--cache-day="))?.slice("--cache-day=".length) ?? null;
if (CACHE_DAY !== null && !/^\d{4}-\d{2}-\d{2}$/.test(CACHE_DAY)) {
  console.error("fetch-meta-boards: give the day as --cache-day=YYYY-MM-DD");
  process.exit(1);
}
let lastRequest = 0;

async function politeGet(url) {
  const wait = lastRequest + PAUSE_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  return { status: response.status, text: await response.text() };
}

/** Today's cached copy of a URL, or a fresh fetch saved to the cache. */
async function cachedGet(url) {
  const day = CACHE_DAY ?? new Date().toISOString().slice(0, 10);
  const file = path.join(CACHE_DIR, `${day}-${url.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.-]+/g, "_")}`);
  if (existsSync(file)) return { status: 200, text: await readFile(file, "utf8"), cached: true };
  // A cache-only run treats a missing copy as no answer (a missing robots.txt as no rules).
  if (CACHE_DAY) return { status: 404, text: "", cached: true };
  const result = await politeGet(url);
  if (result.status === 200) {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, result.text);
  }
  return { ...result, cached: false };
}

/** Disallow rules for all user agents (`User-agent: *`) in a robots.txt. */
function disallowedPaths(robots) {
  const rules = [];
  let applies = false;
  let inAgents = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const [field, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (!field) continue;
    const key = field.toLowerCase();
    if (key === "user-agent") {
      if (!inAgents) applies = false;
      inAgents = true;
      if (value === "*") applies = true;
    } else {
      inAgents = false;
      if (applies && key === "disallow" && value) rules.push(value);
    }
  }
  return rules;
}

async function allowedBy(origin, pathname) {
  const robots = await cachedGet(`${origin}/robots.txt`);
  // No robots.txt (404) means no rules.
  if (robots.status !== 200) return { allowed: true, note: `no robots.txt (${robots.status})` };
  const blocked = disallowedPaths(robots.text).find((rule) => pathname.startsWith(rule.replace(/\*.*$/, "")));
  return blocked ? { allowed: false, note: `robots.txt disallows ${blocked}` } : { allowed: true, note: "robots.txt allows it" };
}

async function readSource(source) {
  const dataOrigin = source.dataOrigin ?? source.origin;
  for (const [origin, pathname] of [
    [source.origin, source.page],
    [dataOrigin, source.data.split("?")[0]],
  ]) {
    const check = await allowedBy(origin, pathname);
    console.log(`  ${origin}${pathname}: ${check.note}`);
    if (!check.allowed) return { ...source, error: check.note };
  }
  const response = await cachedGet(`${dataOrigin}${source.data}`);
  if (response.status !== 200) return { ...source, error: `the site answered ${response.status}` };
  try {
    return { ...source, ...source.read(response.text), cached: response.cached };
  } catch (error) {
    return { ...source, error: error.message };
  }
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function loadCatalog(setDir) {
  const champions = await readJson(path.join(setDir, "tft-champion.json"));
  const items = await readJson(path.join(setDir, "tft-item.json"));
  const details = await readJson(path.join(setDir, "set-details.json"));
  const units = new Map();
  for (const entry of Object.values(champions.data)) {
    const info = details.units[entry.id];
    // Only this set's own units (those with traits) count.
    if (!info || !info.traits?.length || units.has(entry.id)) continue;
    units.set(entry.id, {
      key: entry.name.replace(/\s*\([^()]*\)\s*$/, "").trim() || entry.name,
      cost: typeof entry.cost === "number" ? entry.cost : 0,
      melee: (info.range ?? 1) < RANGED_FROM,
    });
  }
  const itemIds = new Set(Object.values(items.data).map((entry) => entry.id));
  const augmentIds = new Set(Object.keys(details.augments ?? {}));
  return { unit: (id) => units.get(id), item: (id) => itemIds.has(id), augment: (id) => augmentIds.has(id) };
}

/** The per-unit item data: where people read it, and the data that page loads. */
const UNIT_ITEMS_SOURCE = {
  name: "MetaTFT",
  origin: "https://www.metatft.com",
  page: "/units",
  dataOrigin: "https://api-hc.metatft.com",
  data: "/tft-comps-api/unit_items_processed",
};

/** Saves data/sets/{set}/unit-items.json from MetaTFT's per-unit item data. */
async function saveUnitItems(setNumber, setDir) {
  const source = UNIT_ITEMS_SOURCE;
  console.log(`${source.name} (unit items):`);
  for (const [origin, pathname] of [
    [source.origin, source.page],
    [source.dataOrigin, source.data],
  ]) {
    const check = await allowedBy(origin, pathname);
    console.log(`  ${origin}${pathname}: ${check.note}`);
    if (!check.allowed) return console.log(`  skipped: ${check.note}; unit-items.json not changed`);
  }
  const response = await cachedGet(`${source.dataOrigin}${source.data}`);
  if (response.status !== 200) return console.log(`  skipped: the site answered ${response.status}; unit-items.json not changed`);
  const raw = JSON.parse(response.text);
  if (raw.tft_set !== `TFTSet${setNumber}`) fail(`${source.name}'s unit items are for ${raw.tft_set}, not set ${setNumber}. Nothing saved.`);
  const details = await readJson(path.join(setDir, "set-details.json"));
  const unitIds = new Set(Object.entries(details.units).filter(([, u]) => u.traits?.length).map(([id]) => id));
  const items = new Map(Object.entries(details.items ?? {}));
  const { units, itemUsers, dropped } = buildUnitItems(raw, { unitIds, items });
  const out = {
    checkedOn: new Date().toISOString().slice(0, 10),
    source: {
      name: source.name,
      url: `${source.dataOrigin}${source.data}`,
      page: `${source.origin}${source.page}`,
      updated: typeof raw.updated === "number" ? new Date(raw.updated).toISOString() : null,
      fields: "units[unit].items (each unit's items, in order); itemNames[item].units (each item's holders, in order)",
    },
    units,
    itemUsers,
  };
  const file = path.join(setDir, "unit-items.json");
  await writeFile(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(
    `  ${Object.keys(units).length} units with items, ${Object.keys(itemUsers).length} items with holders (${Object.values(itemUsers).filter((u) => u.fromBase).length} radiant items from their base item); dropped ids not in the set: ${[...dropped.units, ...dropped.items].join(", ") || "none"}`,
  );
  console.log(`Saved ${path.relative(root, file)}`);
}

async function main() {
  const setNumber = Number(process.argv[2]);
  if (!Number.isInteger(setNumber) || setNumber < 1) fail("give the set number, like: npm run fetch-meta-boards -- 18");
  const setDir = path.join(root, "data", "sets", String(setNumber));
  if (!existsSync(path.join(setDir, "set-details.json"))) fail(`no set files in data/sets/${setNumber}; run npm run fetch-set-data -- ${setNumber} first`);
  if (!CACHE_DAY) await saveUnitItems(setNumber, setDir);
  if (process.argv.includes("--unit-items-only")) return;
  const catalog = await loadCatalog(setDir);
  const manifest = await readJson(path.join(setDir, "manifest.json"));

  const read = [];
  for (const source of SOURCES) {
    console.log(`${source.name}:`);
    const result = await readSource(source);
    if (result.error) {
      console.log(`  skipped: ${result.error}`);
      continue;
    }
    const wrongSet = result.sets.find((s) => !new RegExp(`(^|\\D)${setNumber}$`).test(String(s)));
    if (result.sets.length === 0 || wrongSet !== undefined) {
      fail(`${source.name} is on set ${wrongSet ?? "unknown"}, not set ${setNumber}. Stopping so no boards from another set are saved.`);
    }
    console.log(`  ${result.boards.length} boards${result.cached ? " (from the cache)" : ""}`);
    read.push(result);
  }
  if (read.length < 2) fail(`only ${read.length} source(s) could be read; at least 2 are needed. Nothing saved.`);

  // A reroll board no source tags with a level stays at the level guide's level for its carry's cost.
  const levelling = await readJson(path.join(root, "data", "levelling.json"));
  const rollLevelFor = (cost) => levelling.reroll?.find((r) => r.cost === cost)?.stayAt ?? null;
  // Boards whose cards fail the page's checks, left out by hand (id -> reason); see the file's note.
  const skipFile = path.join(setDir, "meta-boards-skip.json");
  const skip = existsSync(skipFile) ? (await readJson(skipFile)).boards ?? {} : {};
  const { boards, dropped, skipped, duplicates, filled, groups, seenOnEnough, droppedAugments } = mergeBoards(
    read.map(({ name, boards, totalGames }) => ({ name, boards, ...(totalGames ? { totalGames } : {}) })),
    catalog,
    { rollLevelFor, skip },
  );
  console.log(
    `${groups} distinct boards across the sources; ${seenOnEnough} seen on 2 or more; ${duplicates} skipped as another take on a kept board; ${filled} added from one site to fill a play style to ${MIN_PER_STYLE}; ${skipped.length} left out by meta-boards-skip.json; ${boards.length} saved (cap ${MAX_BOARDS}), ${boards.filter((b) => b.variantOf).length} of them variants.`,
  );
  for (const d of dropped) console.log(`  dropped the ${d.carry} board (seen on ${d.seenOn.join(", ")}): ${d.reason}`);
  for (const s of skipped) console.log(`  left out ${s.id}: ${s.reason}`);
  const stale = Object.keys(skip).filter((id) => !skipped.some((s) => s.id === id));
  if (stale.length) console.log(`  meta-boards-skip.json names boards no longer found (remove them): ${stale.join(", ")}`);
  console.log(`  example augments: ${boards.filter((b) => b.guide?.augments?.length).length} of ${boards.length} boards have some; ${droppedAugments.length} augment ids not in the set data dropped${droppedAugments.length ? ` (${[...new Set(droppedAugments)].join(", ")})` : ""}`);
  for (const b of boards) {
    const g = b.guide;
    console.log(`  ${b.id}: ${g ? `guide from ${g.from}, style "${g.style?.raw ?? ""}", ${g.difficulty ?? "no difficulty"}${g.leftOut.length ? `, left out ${g.leftOut.join(", ")}` : ""}` : "no guide"}${b.rollLevel ? `, reroll level ${b.rollLevel.level} (${b.rollLevel.from})` : ""}${b.variantOf ? `, variant of ${b.variantOf}` : ""}${b.stats ? `, ${b.stats.map((x) => `${x.from} ${(x.share * 100).toFixed(1)}% avg ${x.avgPlace}`).join(", ")}` : ""}`);
  }

  const patch = read.find((r) => /^\d+\.\d+$/.test(r.patch ?? "") && !r.patch.startsWith(`${setNumber}.`))?.patch
    ?? manifest.dataDragonVersion.split(".").slice(0, 2).join(".");
  const out = {
    checkedOn: CACHE_DAY ?? new Date().toISOString().slice(0, 10),
    patch,
    sources: read.map((r) => ({ name: r.name, url: `${r.origin}${r.page}`, how: "fetched" })),
    boards,
    ...(skipped.length ? { skipped } : {}),
  };
  const file = path.join(setDir, "meta-boards.json");
  await writeFile(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Saved ${boards.length} boards to ${path.relative(root, file)}`);
}

main().catch((error) => fail(error.stack ?? String(error)));
