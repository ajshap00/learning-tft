/**
 * Builds the home hero mural's atlas for one set: the showcase champions'
 * official splash pictures (Riot's Data Dragon files), each cropped around
 * the unit's saved focus, packed into one small WebP, so the mural costs one
 * download instead of one full-size picture per champion.
 *
 *   npm run build-hero-atlas -- <set>      (default: the current set)
 *
 * Run by hand after `npm run fetch-set-data` for a new set or a patch that
 * changes the units or the art (docs/new-set-runbook.md). Writes
 * public/hero/<set>/atlas.webp and atlas.json (tile rects, unit ids, focus
 * inside each tile). Champions are picked by the same rule as the page
 * (lib/sets/showcase), in the order the mural fills its slots
 * (components/stage/mural placementOrder): the ones the near and mid slots
 * use are stored large, the far fill's ones small (they are drawn soft).
 * Until a set has an atlas the page falls back to separate splash files.
 */
import { createHash } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { MURAL_SIZE, SHARP_SIZE, placementOrder } from "@/components/stage/mural";
import { currentSetNumber } from "@/lib/sets";
import { artFocus, type Focus } from "@/lib/sets/art-focus";
import { atlasDir, showcaseUnits, type HeroAtlas } from "@/lib/sets/showcase";

/** Tile aspect (width / height): a little wider than square, so both the tall and the wide slots crop it well. */
const ASPECT = 1.25;
const LARGE = { w: 560, h: 448 };
const SMALL = { w: 280, h: 224 };
/** The atlas is this wide: four large tiles or eight small ones per row. */
const SHEET_W = 2240;
const QUALITY = 70;
/** The budget the plan set for the whole file (2026-11-19). */
const MAX_BYTES = 450 * 1024;
const DDRAGON_HOST = "ddragon.leagueoflegends.com";

const arg = process.argv[2];
const setNumber = arg ? Number(arg) : currentSetNumber();
if (!Number.isInteger(setNumber) || setNumber <= 0) throw new Error(`Not a set number: ${arg}`);

const units = showcaseUnits(setNumber, MURAL_SIZE);
if (units.length === 0) throw new Error(`Set ${setNumber}: no units with current-set splash art (run fetch-set-data first).`);
if (units.length < MURAL_SIZE) console.warn(`Set ${setNumber}: only ${units.length} of ${MURAL_SIZE} champions; the mural leaves the last slots empty.`);
const ordered = placementOrder(units.map((u) => ({ unit: u, focus: artFocus(u.id, "splash") })));

const tiles: HeroAtlas["tiles"] = [];
const parts: OverlayOptions[] = [];
let x = 0;
let y = 0;
let rowH = 0;
for (const [i, { unit, focus }] of ordered.entries()) {
  const size = i < SHARP_SIZE ? LARGE : SMALL;
  if (x + size.w > SHEET_W || (rowH && size.h !== rowH)) {
    x = 0;
    y += rowH;
  }
  rowH = size.h;
  const url = new URL(unit.splashUrl as string);
  if (url.hostname !== DDRAGON_HOST) throw new Error(`${unit.id}: splash not on Data Dragon (${url.hostname})`);
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; hero-atlas/1.0)" } });
  if (!response.ok) throw new Error(`${unit.id}: ${response.status} for ${url}`);
  const source = sharp(Buffer.from(await response.arrayBuffer()));
  const { width: srcW = 0, height: srcH = 0 } = await source.metadata();
  // The tile: the picture's full height, as wide as the aspect allows, centred on the unit's focus.
  const cropW = Math.min(srcW, Math.round(srcH * ASPECT));
  const cropH = Math.round(cropW / ASPECT);
  const fx = focus?.x ?? 0.5;
  const left = Math.min(Math.max(Math.round(fx * srcW - cropW / 2), 0), srcW - cropW);
  const top = Math.min(Math.max(Math.round((focus?.y ?? 0.4) * srcH - cropH / 2), 0), srcH - cropH);
  const input = await source.extract({ left, top, width: cropW, height: cropH }).resize(size.w, size.h).toBuffer();
  parts.push({ input, left: x, top: y });
  const inTile: Focus | null = focus
    ? { x: round((focus.x * srcW - left) / cropW), y: round((focus.y * srcH - top) / cropH), ...(focus.zoom ? { zoom: focus.zoom } : {}) }
    : null;
  tiles.push({ unit: unit.id, rect: [x, y, size.w, size.h], focus: inTile });
  x += size.w;
}
const height = y + rowH;

const webp = await sharp({ create: { width: SHEET_W, height, channels: 3, background: "#121113" } })
  .composite(parts)
  .webp({ quality: QUALITY, effort: 6 })
  .toBuffer();
if (webp.length > MAX_BYTES) throw new Error(`Atlas is ${Math.round(webp.length / 1024)} KB, over the ${MAX_BYTES / 1024} KB budget: lower QUALITY or the tile sizes.`);

const dir = atlasDir(setNumber);
mkdirSync(dir, { recursive: true });
const manifest: HeroAtlas & { _about: string } = {
  _about:
    "Tiles of public/hero/<set>/atlas.webp for the home hero mural, written by `npm run build-hero-atlas -- <set>` (scripts/build-hero-atlas.ts) from Riot's Data Dragon splash art. rect is [x, y, w, h] in the file's pixels; focus is the unit's face inside the tile (data/sets/art-focus.json), null for the default crop. Tiles are in the order the mural fills its slots.",
  set: setNumber,
  version: createHash("sha256").update(webp).digest("hex").slice(0, 10),
  width: SHEET_W,
  height,
  tiles,
};
// One tile per line, so a diff after a patch reads unit by unit.
const { tiles: list, ...head } = manifest;
const body = JSON.stringify(head, null, 1).replace(/\n}$/, `,\n "tiles": [\n${list.map((t) => `  ${JSON.stringify(t)}`).join(",\n")}\n ]\n}`);
// Both files to temporary names first, then renamed into place, so a failed run never leaves a picture and a manifest that disagree.
writeFileSync(path.join(dir, "atlas.webp.tmp"), webp);
writeFileSync(path.join(dir, "atlas.json.tmp"), `${body}\n`);
renameSync(path.join(dir, "atlas.webp.tmp"), path.join(dir, "atlas.webp"));
renameSync(path.join(dir, "atlas.json.tmp"), path.join(dir, "atlas.json"));
console.log(`Set ${setNumber}: ${tiles.length} tiles (${Math.min(SHARP_SIZE, tiles.length)} large), ${SHEET_W}x${height}, ${Math.round(webp.length / 1024)} KB -> public/hero/${setNumber}/`);

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
