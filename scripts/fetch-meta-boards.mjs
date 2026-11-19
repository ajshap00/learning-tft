#!/usr/bin/env node
/**
 * Saves the boards that are popular right now into
 * data/sets/{set}/meta-boards.json, for the Recommended boards page, and
 * each unit's recommended items and each item's best holders into
 * data/sets/{set}/unit-items.json, for the unit and item cards (MetaTFT's
 * per-unit item data, scripts/lib/unit-items.mjs).
 *
 *   npm run fetch-meta-boards -- <setNumber> [--unit-items-only] [--refresh] [--cache-patch=<patch>]
 *
 * --unit-items-only refreshes unit-items.json and leaves the boards alone.
 * --refresh fetches every page again even when this patch's copies are saved.
 * --cache-patch rebuilds the boards from that patch's saved copies only (no
 * network, unit-items.json left alone): for changing the keep rules without
 * fetching again.
 *
 * Run by hand when a patch lands, or by the weekly patch-update routine
 * with --refresh (owner, 2026-11-19; docs/patch-update-routine.md); never on
 * any other schedule, at build time or while the app runs. It reads three public sites (TFT Academy, MetaTFT,
 * tactics.tools), using the data each page itself loads, and keeps only
 * facts: which units, which items on which unit, patch (no board
 * positions: where units stand is worked out by our own rules,
 * lib/boards/positioning, owner 2026-11-16), and for a TFT Academy board the guide's structured fields (play
 * style parsed into kind, level and carry cost; difficulty; early units with the items the guide gives them,
 * late upgrades, carousel items, augment kinds, up to five example augments that resolve in the set data)
 * plus MetaTFT's reroll level as a number, and each board's play numbers over the whole
 * current patch where MetaTFT and tactics.tools give them (games, share of
 * games, average place, 1st-place and top-4 rates; which patch, from which
 * day and which ranks they cover is saved with each source). No
 * text is copied: no tips, comp names, guide titles or style words (only
 * the parsed style is kept), no pictures, no tier labels, and tier letters
 * are not used to order anything. TFT Academy's guides keep the site's own
 * display order.
 * Every board shown on at least two of the three sites is kept, thin play
 * styles are filled with boards one site lists, comps the meta database shows
 * wide agreement on and comps it shows heavily played (config/boards.ts
 * BOARD_PROMOTE) get a board too, and slight variations of a board are linked
 * to it (`variantOf`), up to a safety cap (rules in
 * scripts/lib/meta-boards.mjs); the page groups them by play style.
 *
 * Politeness: each site's robots.txt is read first and disallowed paths are
 * skipped; one request at a time with a pause between them; a plain
 * User-Agent. Every run first asks MetaTFT which patch is current (one small
 * request); raw responses are cached per patch under
 * .cache/meta-boards/<set>-<patch>/ (gitignored), so a re-run on any day of
 * the same patch does not fetch again (--refresh does). Numbers from any day
 * of the patch are equally valid; numbers from two patches are never mixed:
 * the run stops when the stats sites' patches start more than
 * PATCH_START_SLACK_DAYS apart.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readdir } from "node:fs/promises";
import { MAX_BOARDS, MIN_PER_STYLE, TO_SOURCE_READ, applyOwnerRulings, dropSameUnitBoards, keepBoardIds, mergeBoards, savedPatch, setMismatch } from "./lib/meta-boards.mjs";
import { familyOf as familyOfStyle } from "./lib/comp-match.mjs";
import { buildCompsFile, liftsOf, ownerEmblemFlags, playedComps, promotedGuides } from "./lib/meta-comps.mjs";
import { BOARD_PROMOTE, BOARD_STRENGTH } from "../config/boards.ts";
import { SOURCE_READERS, makeResolver, readerById } from "./lib/sources/index.mjs";
import { buildUnitItems } from "./lib/unit-items.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = path.join(root, ".cache", "meta-boards");
const USER_AGENT = "Mozilla/5.0 (compatible; meta-boards-fetch/1.0)";
/**
 * MetaTFT's numbers: the current patch, over this many days back, at the
 * ranks its comps page shows by default. The patch filter cuts the window at
 * the patch's start, so a window longer than any patch gives the whole patch
 * (checked 2026-11-13, day 8 of patch 18.6: 8, 14 and 30 days gave the same
 * counts; with no days the site gives the last 7).
 */
const METATFT_DAYS = 30;
const METATFT_RANKS = "CHALLENGER,DIAMOND,EMERALD,GRANDMASTER,MASTER,PLATINUM";
/** Where MetaTFT says which patch is current and when it started. */
const PATCH_SOURCE = { origin: "https://api-hc.metatft.com", path: "/tft-stat-api/patch" };
/**
 * The stats sites' first days of the patch may differ by a day or two (region
 * roll-out, time zones; 2026-11-13: tactics.tools 11-04, MetaTFT 11-06 for
 * the same patch, 16.22 in tactics.tools' and Data Dragon's numbering, 18.6
 * in MetaTFT's and TFT Academy's). Patches last about two weeks, so further
 * apart means two patches: stop.
 */
const PATCH_START_SLACK_DAYS = 3;
/** Pause between requests, in milliseconds. */
const PAUSE_MS = 2500;
/** A unit this many spaces away or more attacks from range (same rule as lib/sets/catalog.ts). */
const RANGED_FROM = 2;

/**
 * Each fetched site: the page people visit (linked from our page), the data that page loads, and the reader
 * that turns it into records (scripts/lib/sources/index.mjs `SOURCE_READERS`). Pasted sites need no entry here.
 */
const SOURCES = [
  {
    name: "TFT Academy",
    origin: "https://tftacademy.com",
    page: "/tierlist/comps",
    data: ["/tierlist/comps"],
    reader: "tftacademy",
  },
  {
    name: "MetaTFT",
    origin: "https://www.metatft.com",
    page: "/comps",
    dataOrigin: "https://api-hc.metatft.com",
    data: [
      "/tft-comps-api/comps_data?queue=1100",
      `/tft-comps-api/comps_stats?queue=1100&patch=current&days=${METATFT_DAYS}&rank=${METATFT_RANKS}&permit_filter_adjustment=true`,
    ],
    reader: "metatft",
  },
  {
    name: "tactics.tools",
    origin: "https://tactics.tools",
    page: "/team-compositions",
    data: ["/team-compositions"],
    reader: "tactics",
  },
];

function fail(message) {
  console.error(`fetch-meta-boards: ${message}`);
  process.exit(1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** `--cache-patch=<patch>`: read only that patch's saved copies, never the network. */
const CACHE_PATCH = process.argv.find((a) => a.startsWith("--cache-patch="))?.slice("--cache-patch=".length) ?? null;
if (CACHE_PATCH !== null && !/^\d+\.\d+$/.test(CACHE_PATCH)) {
  console.error("fetch-meta-boards: give the patch as --cache-patch=18.6");
  process.exit(1);
}
const REFRESH = process.argv.includes("--refresh");
const today = () => new Date().toISOString().slice(0, 10);
/** A parsed play style for the log: kind, level and carry cost ("fast-level 8", "reroll 3-cost"); "none" when absent. */
const styleText = (style) => (style ? [style.kind, style.level, style.carryCost ? `${style.carryCost}-cost` : null].filter(Boolean).join(" ") : "none");
/**
 * The `_verified` block each saved file carries (scripts/lib/content-review.mjs): fetched for this patch,
 * so `npm run review-content` lists the file once the site moves to a newer patch.
 */
const fetchedVerified = (patch, checkedOn) => ({ patch, checkedOn, scope: "patch", notes: "Fetched by npm run fetch-meta-boards." });
/** This patch's cache folder, set once the patch is known. */
let patchCacheDir = null;
let lastRequest = 0;

async function politeGet(url) {
  const wait = lastRequest + PAUSE_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  return { status: response.status, text: await response.text() };
}

/** This patch's saved copy of a URL (with the day it was fetched), or a fresh fetch saved to the cache. */
async function cachedGet(url) {
  if (!patchCacheDir) throw new Error("the patch is not known yet");
  const file = path.join(patchCacheDir, url.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.-]+/g, "_"));
  if (existsSync(file) && (!REFRESH || CACHE_PATCH)) {
    return { status: 200, text: await readFile(file, "utf8"), cached: true, fetchedOn: (await stat(file)).mtime.toISOString().slice(0, 10) };
  }
  // A cache-only run treats a missing copy as no answer (a missing robots.txt as no rules).
  if (CACHE_PATCH) return { status: 404, text: "", cached: true };
  const result = await politeGet(url);
  if (result.status === 200) {
    await mkdir(patchCacheDir, { recursive: true });
    await writeFile(file, result.text);
  }
  return { ...result, cached: false, fetchedOn: today() };
}

/** The current patch and the day it started, from MetaTFT (never cached), or from --cache-patch. */
async function currentPatch(setNumber) {
  if (CACHE_PATCH) return { patch: CACHE_PATCH, start: null };
  const check = await allowedBy(PATCH_SOURCE.origin, PATCH_SOURCE.path, { fresh: true });
  console.log(`Current patch, ${PATCH_SOURCE.origin}${PATCH_SOURCE.path}: ${check.note}`);
  if (!check.allowed) fail(`cannot ask which patch is current (${check.note}). Nothing saved.`);
  const response = await politeGet(`${PATCH_SOURCE.origin}${PATCH_SOURCE.path}`);
  let answer = null;
  try {
    answer = response.status === 200 ? JSON.parse(response.text) : null;
  } catch {}
  const patch = typeof answer?.patch === "string" && /^\d+\.\d+$/.test(answer.patch) ? answer.patch : null;
  if (!patch) fail(`could not read the current patch (the site answered ${response.status}). Nothing saved; --cache-patch=<patch> rebuilds from saved copies.`);
  // A coming set (asked by name before launch): MetaTFT's patch answer carries only the live patch, so stop plainly.
  const mismatch = setMismatch("MetaTFT", setNumber, patch);
  if (mismatch) fail(`${mismatch} (its current patch is ${patch})`);
  const start = typeof answer.start === "string" && !Number.isNaN(Date.parse(answer.start)) ? answer.start.slice(0, 10) : null;
  return { patch, start };
}

/** Whole days between two YYYY-MM-DD dates. */
const daysBetween = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;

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

async function allowedBy(origin, pathname, { fresh = false } = {}) {
  const robots = fresh ? await politeGet(`${origin}/robots.txt`) : await cachedGet(`${origin}/robots.txt`);
  // No robots.txt (404) means no rules.
  if (robots.status !== 200) return { allowed: true, note: `no robots.txt (${robots.status})` };
  const blocked = disallowedPaths(robots.text).find((rule) => pathname.startsWith(rule.replace(/\*.*$/, "")));
  return blocked ? { allowed: false, note: `robots.txt disallows ${blocked}` } : { allowed: true, note: "robots.txt allows it" };
}

async function readSource(source, ctx) {
  const dataOrigin = source.dataOrigin ?? source.origin;
  const checks = [[source.origin, source.page], ...source.data.map((data) => [dataOrigin, data.split("?")[0]])];
  for (const [origin, pathname] of checks.filter(([o, p], i) => checks.findIndex(([o2, p2]) => o2 === o && p2 === p) === i)) {
    const check = await allowedBy(origin, pathname);
    console.log(`  ${origin}${pathname}: ${check.note}`);
    if (!check.allowed) return { ...source, error: check.note };
  }
  const responses = [];
  for (const data of source.data) {
    const response = await cachedGet(`${dataOrigin}${data}`);
    if (response.status !== 200) return { ...source, error: `the site answered ${response.status} for ${data.split("?")[0]}` };
    responses.push(response);
  }
  try {
    const result = readerById(source.reader).read(responses.map((r) => r.text), ctx);
    return {
      ...source,
      result,
      ...TO_SOURCE_READ[source.reader](result),
      cached: responses.every((r) => r.cached),
      fetchedOn: responses.map((r) => r.fetchedOn).sort()[0],
    };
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
      name: entry.name,
      cost: typeof entry.cost === "number" ? entry.cost : 0,
      melee: (info.range ?? 1) < RANGED_FROM,
      // The game's role names end in "Tank" for tanks ("APTank", "ADTank").
      tank: typeof info.role === "string" && /Tank$/.test(info.role),
      traits: info.traits,
    });
  }
  const itemNames = new Map(Object.values(items.data).map((entry) => [entry.id, entry.name ?? ""]));
  const augmentIds = new Set(Object.keys(details.augments ?? {}));
  const traitFile = await readJson(path.join(setDir, "tft-trait.json"));
  const traits = Object.values(traitFile.data ?? {}).filter((t) => details.traits?.[t.id]).map((t) => ({ id: t.id, name: t.name }));
  return {
    unit: (id) => units.get(id),
    item: (id) => itemNames.has(id),
    augment: (id) => augmentIds.has(id),
    // An emblem is an item named "<Trait> Emblem" (the same test as lib/boards/derive.ts).
    isEmblem: (id) => /^.+ Emblem$/.test(itemNames.get(id) ?? ""),
    // For the paste readers: display names, the set's own items, traits.
    unitList: [...units].map(([id, u]) => ({ id, name: u.name })),
    itemList: Object.keys(details.items ?? {}).map((id) => ({ id, name: itemNames.get(id) ?? "" })),
    traits,
  };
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
async function saveUnitItems(setNumber, setDir, patch) {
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
  const mismatch = raw.tft_set === `TFTSet${setNumber}` ? null : setMismatch(`${source.name} (unit items)`, setNumber, raw.tft_set);
  if (mismatch) fail(mismatch);
  const details = await readJson(path.join(setDir, "set-details.json"));
  const unitIds = new Set(Object.entries(details.units).filter(([, u]) => u.traits?.length).map(([id]) => id));
  const items = new Map(Object.entries(details.items ?? {}));
  const { units, itemUsers, dropped } = buildUnitItems(raw, { unitIds, items });
  const out = {
    _verified: fetchedVerified(patch, today()),
    checkedOn: today(),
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
  const { patch: currentPatchLabel, start: liveStart } = await currentPatch(setNumber);
  patchCacheDir = path.join(CACHE_DIR, `${setNumber}-${currentPatchLabel}`);
  // The patch's start is kept with its copies, so a --cache-patch rebuild still knows it.
  const patchFile = path.join(patchCacheDir, "patch.json");
  if (!CACHE_PATCH) {
    await mkdir(patchCacheDir, { recursive: true });
    await writeFile(patchFile, `${JSON.stringify({ patch: currentPatchLabel, start: liveStart })}\n`);
  }
  const patchStart = liveStart ?? (existsSync(patchFile) ? (await readJson(patchFile)).start ?? null : null);
  const current = await readJson(path.join(root, "data", "sets", "current.json"));
  if (current.setNumber === setNumber && current.patch !== currentPatchLabel) {
    console.log(`  note: data/sets/current.json says patch ${current.patch}; change it to ${currentPatchLabel} once the live game is on it`);
  }
  console.log(`Patch ${currentPatchLabel}${patchStart ? `, started ${patchStart}` : ""}; copies in ${path.relative(root, patchCacheDir)}${REFRESH ? " (refreshing)" : ""}`);
  if (patchStart && daysBetween(patchStart, today()) > METATFT_DAYS) {
    console.log(`  note: the patch is over ${METATFT_DAYS} days old, so MetaTFT's numbers cover only its last ${METATFT_DAYS} days`);
  }
  if (!CACHE_PATCH) await saveUnitItems(setNumber, setDir, currentPatchLabel);
  if (process.argv.includes("--unit-items-only")) return;
  const catalog = await loadCatalog(setDir);
  const manifest = await readJson(path.join(setDir, "manifest.json"));

  const read = [];
  for (const source of SOURCES) {
    console.log(`${source.name}:`);
    const result = await readSource(source, { isEmblem: catalog.isEmblem });
    if (result.error) {
      console.log(`  skipped: ${result.error}`);
      continue;
    }
    // Stop so no boards from another set are saved (a coming set: "no Set N data on <site> yet").
    const mismatch = result.sets.length === 0 ? setMismatch(source.name, setNumber, null) : result.sets.map((s) => setMismatch(source.name, setNumber, s)).find(Boolean);
    if (mismatch) fail(mismatch);
    console.log(`  ${result.boards.length} boards${result.comps ? ` (${result.comps.length} comps with numbers)` : ""}${result.cached ? ` (saved copy from ${result.fetchedOn})` : ""}`);
    read.push(result);
  }
  if (read.length < 2) fail(`only ${read.length} source(s) could be read; at least 2 are needed. Nothing saved.`);

  // Which patch and days each source's numbers cover. MetaTFT's start comes from its patch answer.
  for (const r of read) if (r.name === "MetaTFT") Object.assign(r, { patch: currentPatchLabel, since: patchStart ?? r.since ?? null });
  // Saved files name patches set-style ("18.6"). A source that gives the game client's number ("16.22", as
  // tactics.tools does) keeps it as `clientVersion`; it maps to the current patch when it is the client version
  // of the saved set files (manifest.json), otherwise it gets no set-style patch.
  const clientNow = manifest.dataDragonVersion.split(".").slice(0, 2).join(".");
  for (const r of read) {
    for (const holder of [r, r.result]) {
      if (typeof holder.patch !== "string" || holder.patch.startsWith(`${setNumber}.`)) continue;
      const saved = savedPatch(holder.patch, { setNumber, currentPatch: currentPatchLabel, clientNow });
      delete holder.patch;
      Object.assign(holder, saved);
    }
    if (r.clientVersion && r.clientVersion !== clientNow) console.log(`  note: ${r.name} gives client patch ${r.clientVersion}, not ${clientNow} (the saved set files); no set-style patch saved for it`);
  }
  const starts = read.filter((r) => r.since);
  for (const a of starts) {
    for (const b of starts) {
      if (daysBetween(a.since, b.since) > PATCH_START_SLACK_DAYS) {
        fail(`${a.name}'s numbers start on ${a.since} and ${b.name}'s on ${b.since}: two different patches. Nothing saved; try again once both show the new patch.`);
      }
    }
  }
  const academy = read.find((r) => r.name === "TFT Academy");
  if (academy?.patch && academy.patch !== currentPatchLabel) console.log(`  note: TFT Academy's guides are for patch ${academy.patch}, the numbers for ${currentPatchLabel}`);

  // A reroll board no source tags with a level stays at the level guide's level for its carry's cost.
  const levelling = await readJson(path.join(root, "data", "levelling.json"));
  const rollLevelFor = (cost) => levelling.reroll?.find((r) => r.cost === cost)?.stayAt ?? null;
  // Boards whose cards fail the page's checks, left out by hand (id -> reason); see the file's note.
  const skipFile = path.join(setDir, "meta-boards-skip.json");
  const skip = existsSync(skipFile) ? (await readJson(skipFile)).boards ?? {} : {};
  // The meta database's records (fetched and pasted). A guide whose comp it shows wide agreement on is saved
  // as a board even when the older two-fetched-sites rule would not keep it (promotedGuides).
  const checkedOn = read.map((r) => r.fetchedOn).filter(Boolean).sort()[0] ?? today();
  const results = await gatherResults({ setDir, read, catalog, patch: currentPatchLabel });
  const promote = promotedGuides(buildCompsFile({ results, catalog, boards: [], patch: currentPatchLabel, checkedOn }));
  const merge = (entries) =>
    mergeBoards(
      read.map(({ name, boards, comps, totalGames }) => ({ name, boards, ...(comps ? { comps } : {}), ...(totalGames ? { totalGames } : {}) })),
      catalog,
      { rollLevelFor, skip, promote: entries },
    );
  // Then the comps the meta database shows heavily played that none of those boards stands for (playedComps,
  // config/boards.ts BOARD_PROMOTE): merged again with them last, so every earlier board and id stays as it was.
  const linked = buildCompsFile({ results, catalog, boards: merge(promote).boards, patch: currentPatchLabel, checkedOn });
  const heavy = playedComps(linked, { minShare: BOARD_PROMOTE.minShare, minGames: BOARD_STRENGTH.minGames });
  const { boards, dropped, skipped, duplicates, filled, promoted, played, groups, seenOnEnough, droppedAugments } = merge([...promote, ...heavy]);
  const twins = dropSameUnitBoards(boards);
  for (const p of played) if (p.id && twins[p.id]) Object.assign(p, { id: null, reason: `the same units as the saved ${twins[p.id]} board` });
  if (Object.keys(twins).length) console.log(`  dropped as repeats of another board's units: ${Object.entries(twins).map(([a, b]) => `${a} (same as ${b})`).join(", ")}`);
  // Same board, same id as last run (hand-made files are keyed by board id): see keepBoardIds.
  const previousFile = path.join(setDir, "meta-boards.json");
  const previous = existsSync(previousFile) ? ((await readJson(previousFile)).boards ?? []) : [];
  const renames = keepBoardIds(boards, previous);
  for (const p of played) if (p.id && renames[p.id]) p.id = renames[p.id];
  for (const p of played) if (p.variantOf && renames[p.variantOf]) p.variantOf = renames[p.variantOf];
  if (Object.keys(renames).length) console.log(`  ids kept from the last run: ${Object.entries(renames).map(([a, b]) => `${a} -> ${b}`).join(", ")}`);
  // The owner's rulings by board id (versions across carries, a difficulty no source gives, a required emblem), once ids are settled.
  const ownerFile = path.join(setDir, "meta-boards-owner.json");
  const rulings = existsSync(ownerFile) ? ((await readJson(ownerFile)).boards ?? {}) : {};
  const owner = applyOwnerRulings(boards, rulings);
  for (const a of owner.applied) console.log(`  owner ruling: ${a}`);
  for (const r of owner.refused) console.log(`  owner ruling for ${r.id} not applied: ${r.reason}`);
  if (owner.stale.length) console.log(`  meta-boards-owner.json names boards no longer found (remove them): ${owner.stale.join(", ")}`);
  console.log(
    `${groups} distinct boards across the sources; ${seenOnEnough} seen on 2 or more; ${duplicates} skipped as another take on a kept board; ${filled} added from one site to fill a play style to ${MIN_PER_STYLE}; ${promoted} added because the meta database shows wide agreement on them; ${played.filter((p) => p.id).length} of ${heavy.length} heavily played comps with no board added (play share ${BOARD_PROMOTE.minShare * 100}% or more); ${skipped.length} left out by meta-boards-skip.json; ${boards.length} saved (cap ${MAX_BOARDS}), ${boards.filter((b) => b.variantOf).length} of them variants.`,
  );
  for (const p of played) console.log(`  heavily played ${p.comp}: ${p.id ? `saved as ${p.id}${p.variantOf ? `, a variant of ${p.variantOf}` : ""}` : `not saved: ${p.reason}`}`);
  for (const d of dropped) console.log(`  dropped the ${d.carry} board (seen on ${d.seenOn.join(", ")}): ${d.reason}`);
  for (const s of skipped) console.log(`  left out ${s.id}: ${s.reason}`);
  const stale = Object.keys(skip).filter((id) => !skipped.some((s) => s.id === id));
  if (stale.length) console.log(`  meta-boards-skip.json names boards no longer found (remove them): ${stale.join(", ")}`);
  console.log(`  example augments: ${boards.filter((b) => b.guide?.augments?.length).length} of ${boards.length} boards have some; ${droppedAugments.length} augment ids not in the set data dropped${droppedAugments.length ? ` (${[...new Set(droppedAugments)].join(", ")})` : ""}`);
  // The meta database first: each saved board's numbers come from the comp it links to, so both files agree.
  const comps = await saveComps({ setDir, results, catalog, boards, patch: currentPatchLabel, checkedOn, rulings });
  for (const board of boards) {
    const comp = comps.comps.find((c) => c.boardId === board.id || c.alsoBoards?.includes(board.id));
    const stats = comp?.numbers ?? [];
    if (stats.length) board.stats = stats;
    else delete board.stats;
    // When the board does clearly better than its own average (an emblem, the carry's build, an item), from the
    // comp's biggest MetaTFT cluster in the same window: the Niche boards' "Play it when" leads with these.
    const cluster = (comp?.records ?? []).filter((r) => r.source === "metatft" && r.conditional).sort((a, b) => b.conditional.games - a.conditional.games)[0];
    const lifts = cluster ? liftsOf(cluster.conditional, { carry: board.carry, isEmblem: catalog.isEmblem, known: catalog.item }) : [];
    if (lifts.length) board.lifts = lifts.map((l) => ({ ...l, from: "MetaTFT", comp: cluster.sourceId, ...(cluster.conditional.from ? { window: `${cluster.conditional.from}..${cluster.conditional.to}` } : {}) }));
    else delete board.lifts;
    // A guide whose style is a tactic, not a levelling plan ("Lose Streak"), takes the play style the comp's
    // other sources agree on (the comp's vote), saying which sites gave it. The guide's own word is not kept.
    const own = board.guide?.style;
    if (board.guide && comp?.style && own?.kind !== "fast-level" && own?.kind !== "reroll") {
      const sites = [...new Set(comp.records.filter((r) => familyOfStyle(r.style) === comp.style.family && (!comp.style.level || r.style?.level === comp.style.level)).map((r) => readerById(r.source)?.site ?? r.source))];
      const carryCost = catalog.unit(board.carry)?.cost;
      board.guide.style =
        comp.style.family === "fast"
          ? { kind: "fast-level", ...(comp.style.level ? { level: comp.style.level } : {}) }
          : { kind: "reroll", ...(carryCost ? { carryCost } : {}) };
      if (comp.style.family === "reroll" && comp.style.level && !board.rollLevel) board.rollLevel = { level: comp.style.level, from: sites.join(", ") };
      board.guide.styleFrom = sites;
      console.log(`  ${board.id}: the guide's style (${styleText(own)}) is no levelling plan; using ${styleText(board.guide.style)} from ${sites.join(", ")}`);
    }
  }
  console.log(`  play numbers: ${boards.filter((b) => b.stats).length} of ${boards.length} boards have some; none for ${boards.filter((b) => !b.stats).map((b) => b.id).join(", ") || "none"}`);
  for (const b of boards) {
    const g = b.guide;
    console.log(`  ${b.id}: ${g ? `guide from ${g.from}, style ${styleText(g.style)}, ${g.difficulty ?? "no difficulty"}${g.leftOut.length ? `, left out ${g.leftOut.join(", ")}` : ""}` : "no guide"}${b.rollLevel ? `, reroll level ${b.rollLevel.level} (${b.rollLevel.from})` : ""}${b.variantOf ? `, variant of ${b.variantOf}` : ""}${b.stats ? `, ${b.stats.map((x) => `${x.from} ${(x.share * 100).toFixed(1)}% avg ${x.avgPlace}${x.winRate !== undefined ? ` 1st ${(x.winRate * 100).toFixed(1)}%` : ""}`).join(", ")}` : ""}`);
  }

  // `patch` is the set-style patch ("18.6"); the game client's own number ("16.22", which tactics.tools and
  // Data Dragon use) is kept beside it for the record.
  const clientVersion = read.find((r) => r.clientVersion)?.clientVersion ?? clientNow;
  const out = {
    _verified: fetchedVerified(currentPatchLabel, checkedOn),
    checkedOn,
    patch: currentPatchLabel,
    clientVersion,
    sources: read.map((r) => ({
      name: r.name,
      url: `${r.origin}${r.page}`,
      how: "fetched",
      ...(r.patch ? { patch: r.patch } : {}),
      ...(r.clientVersion ? { clientVersion: r.clientVersion } : {}),
      ...(r.since ? { since: r.since } : {}),
      ...(r.ranks ? { ranks: r.ranks } : {}),
      ...(r.fetchedOn ? { fetchedOn: r.fetchedOn } : {}),
    })),
    boards,
    ...(skipped.length ? { skipped } : {}),
  };
  const file = path.join(setDir, "meta-boards.json");
  await writeFile(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Saved ${boards.length} boards to ${path.relative(root, file)}`);
}

/** Where the owner's pasted comps live (gitignored): `<reader paste prefix><date>.txt`. */
const PASTE_DIR = path.join(root, ".cache", "reference", "sources");

/** The meta database's inputs: the fetched sites' records plus every pasted file a pasted reader knows (scripts/lib/sources/index.mjs). */
async function gatherResults({ setDir, read, catalog, patch }) {
  const results = read.map((r) => ({
    reader: readerById(r.reader),
    result: r.result,
    meta: { url: `${r.origin}${r.page}`, ...(r.fetchedOn ? { fetchedOn: r.fetchedOn } : {}), ...(r.name === "MetaTFT" && r.since ? { since: r.since } : {}) },
  }));
  const aliasFile = path.join(setDir, "source-aliases.json");
  const aliases = existsSync(aliasFile) ? await readJson(aliasFile) : {};
  // Where two items share a name (an older set's copy), the one the fetched sites use wins.
  const preferItems = new Set(read.flatMap((r) => r.result.records.flatMap((rec) => rec.units.flatMap((u) => u.items))));
  const pasteFiles = existsSync(PASTE_DIR) ? (await readdir(PASTE_DIR)).filter((f) => f.endsWith(".txt")).sort() : [];
  for (const reader of SOURCE_READERS.filter((r) => r.how === "pasted")) {
    const files = pasteFiles.filter((f) => f.startsWith(reader.paste));
    if (files.length === 0) continue;
    const resolver = makeResolver({ units: catalog.unitList, items: catalog.itemList, traits: catalog.traits, aliases, preferItems });
    const records = [];
    const unresolved = [];
    let completeList = true;
    for (const f of files) {
      const r = reader.read(await readFile(path.join(PASTE_DIR, f), "utf8"), { resolver, patch, isTank: (id) => Boolean(catalog.unit(id)?.tank), file: f });
      records.push(...r.records.map((rec) => ({ ...rec, order: records.length + rec.order })));
      unresolved.push(...r.unresolved);
      completeList &&= r.completeList;
    }
    unresolved.push(...resolver.unresolved);
    console.log(`${reader.id} (pasted, ${files.join(", ")}): ${records.length} comps${unresolved.length ? `; not resolved: ${[...new Set(unresolved)].join("; ")}` : ""}`);
    results.push({ reader, result: { sets: [], patch: null, completeList, records, unresolved: [...new Set(unresolved)] }, meta: { files } });
  }
  return results;
}

/** Saves data/sets/{set}/meta-comps.json, the meta database (scripts/lib/meta-comps.mjs), linked to the saved boards. */
async function saveComps({ setDir, results, catalog, boards, patch, checkedOn, rulings }) {
  const comps = { _verified: fetchedVerified(patch, checkedOn), ...buildCompsFile({ results, catalog, boards, patch, checkedOn }) };
  for (const f of ownerEmblemFlags(comps, rulings)) console.log(`  owner ruling: ${f}`);
  const file = path.join(setDir, "meta-comps.json");
  await writeFile(file, `${JSON.stringify(comps, null, 1)}\n`);
  const linked = comps.comps.filter((c) => c.boardId).length;
  console.log(
    `Saved ${comps.comps.length} unique comps to ${path.relative(root, file)}: ${comps.comps.filter((c) => c.sites.length >= 3).length} on 3+ sites, ${comps.comps.filter((c) => c.sites.length === 1).length} on one; ${linked} of ${boards.length} saved boards linked${comps.unplaced ? `; ${comps.unplaced.length} name-only rows not placed` : ""}`,
  );
  const unlinked = boards.filter((b) => !comps.comps.some((c) => c.boardId === b.id || c.alsoBoards?.includes(b.id))).map((b) => b.id);
  if (unlinked.length) console.log(`  saved boards with no comp: ${unlinked.join(", ")}`);
  for (const c of comps.comps.filter((c) => c.alsoBoards)) console.log(`  comp ${c.id} stands for several saved boards: ${[c.boardId, ...c.alsoBoards].join(", ")}`);
  return comps;
}

main().catch((error) => fail(error.stack ?? String(error)));
