import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { FALLBACK_SIZE, type HeroArt } from "@/components/stage/mural";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { artFocus, type Focus } from "@/lib/sets/art-focus";
import { baseName, getCatalog, type UnitView } from "@/lib/sets/catalog";

/** The picture's file name, so two units drawn with the same art count as one. */
const artFile = (url: string) => url.split("/").pop() ?? url;

/**
 * Pick `count` units for a showcase: each champion and each picture once,
 * taken in turn from the most expensive cost down (5, 4, 3, 2, then round
 * again), and within a cost the unit whose traits have shown up least so
 * far, so the row mixes costs and traits. Picked by rule, never by name.
 */
export function pickShowcase(units: readonly UnitView[], count: number, marker: string): UnitView[] {
  const seenNames = new Set<string>();
  const seenArt = new Set<string>();
  const byCost = new Map<number, UnitView[]>();
  for (const unit of [...units].sort((a, b) => a.name.localeCompare(b.name))) {
    const url = unit.splashUrl;
    if (unit.cost < 2 || !url?.includes(marker)) continue;
    const name = baseName(unit.name);
    if (seenNames.has(name) || seenArt.has(artFile(url))) continue;
    seenNames.add(name);
    seenArt.add(artFile(url));
    byCost.set(unit.cost, [...(byCost.get(unit.cost) ?? []), unit]);
  }

  const costs = [...byCost.keys()].sort((a, b) => b - a);
  const traitSeen = new Map<string, number>();
  const overlap = (unit: UnitView) => unit.traits.reduce((sum, t) => sum + (traitSeen.get(t.id) ?? 0), 0);
  const picked: UnitView[] = [];
  while (picked.length < count && costs.some((c) => (byCost.get(c)?.length ?? 0) > 0)) {
    for (const cost of costs) {
      const pool = byCost.get(cost) ?? [];
      if (pool.length === 0 || picked.length >= count) continue;
      // The first unit with the least overlap (the pool is A to Z, so ties go by name).
      const best = pool.reduce((a, b) => (overlap(b) < overlap(a) ? b : a));
      pool.splice(pool.indexOf(best), 1);
      picked.push(best);
      for (const t of best.traits) traitSeen.set(t.id, (traitSeen.get(t.id) ?? 0) + 1);
    }
  }
  return picked;
}

/** The showcase units of one set (the hero atlas script uses this too, so both pick by the same rule). */
export function showcaseUnits(setNumber: number, count: number): UnitView[] {
  const lookup = getSetLookup(setNumber);
  if (!lookup) return [];
  return pickShowcase(getCatalog(lookup).units, count, `Set${setNumber}`);
}

/** public/hero/<set>/atlas.json, written by `npm run build-hero-atlas -- <set>` beside its atlas.webp. */
export type HeroAtlas = {
  set: number;
  version: string;
  width: number;
  height: number;
  tiles: { unit: string; rect: [number, number, number, number]; focus: Focus | null }[];
};

export const atlasDir = (setNumber: number) => path.join(process.cwd(), "public", "hero", String(setNumber));

/** A WebP file's width and height from its header (lossy, lossless or extended), or null when it is not one. */
export function webpSize(file: Buffer): [number, number] | null {
  if (file.length < 30 || file.toString("ascii", 0, 4) !== "RIFF" || file.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = file.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + file.readUIntLE(24, 3), 1 + file.readUIntLE(27, 3)];
  if (chunk === "VP8 ") return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
  if (chunk === "VP8L") {
    const bits = file.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return null;
}

/** Whether a manifest is whole and matches its picture file: right set, the file's real size, every tile inside it. */
export function validAtlas(atlas: unknown, setNumber: number, size: [number, number] | null): atlas is HeroAtlas {
  const a = atlas as Partial<HeroAtlas> | null;
  if (!a || a.set !== setNumber || typeof a.version !== "string" || !Array.isArray(a.tiles) || a.tiles.length === 0) return false;
  if (!size || a.width !== size[0] || a.height !== size[1]) return false;
  return a.tiles.every(
    (t) =>
      typeof t?.unit === "string" &&
      Array.isArray(t.rect) &&
      t.rect.length === 4 &&
      t.rect.every((n) => Number.isFinite(n) && n >= 0) &&
      t.rect[2] > 0 &&
      t.rect[3] > 0 &&
      t.rect[0] + t.rect[2] <= size[0] &&
      t.rect[1] + t.rect[3] <= size[1],
  );
}

/** The set's hero atlas, or null when it has none yet, or its manifest is broken or does not match the picture file. */
export function readHeroAtlas(setNumber: number): HeroAtlas | null {
  const dir = atlasDir(setNumber);
  const manifest = path.join(dir, "atlas.json");
  const picture = path.join(dir, "atlas.webp");
  if (!existsSync(manifest) || !existsSync(picture)) return null;
  try {
    const atlas: unknown = JSON.parse(readFileSync(manifest, "utf8"));
    return validAtlas(atlas, setNumber, webpSize(readFileSync(picture))) ? atlas : null;
  } catch {
    return null;
  }
}

/**
 * Official unit pictures from the current set's Data Dragon files, for the
 * landing page mural: distinct champions, a spread of costs and traits, each
 * with its saved focus (where the face is) when it has one. From the set's
 * atlas when it has one (every picture a tile of one small file); otherwise
 * FALLBACK_SIZE splash files, one download each.
 */
export function getShowcaseArt(): HeroArt[] {
  const setNumber = currentSetNumber();
  const atlas = readHeroAtlas(setNumber);
  if (atlas) {
    const src = `/hero/${setNumber}/atlas.webp?v=${atlas.version}`;
    const lookup = getSetLookup(setNumber);
    const splash = new Map(lookup ? getCatalog(lookup).units.map((u) => [u.id, u.splashUrl]) : []);
    return atlas.tiles.map((t) => {
      const url = splash.get(t.unit);
      return {
        id: t.unit,
        src,
        focus: t.focus,
        rect: t.rect,
        file: [atlas.width, atlas.height] as const,
        ...(url ? { fallback: { src: url, focus: artFocus(t.unit, "splash") } } : {}),
      };
    });
  }
  return showcaseUnits(setNumber, FALLBACK_SIZE).map((u) => ({ id: u.id, src: u.splashUrl as string, focus: artFocus(u.id, "splash") }));
}
