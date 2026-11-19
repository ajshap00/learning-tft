import { describe, expect, it } from "vitest";
import {
  FALLBACK_SIZE,
  LAYOUTS,
  MURAL_SIZE,
  SHARP_SIZE,
  UNIT_CAP,
  type HeroArt,
  type LayoutId,
  coverageAt,
  cropRect,
  fallbackArt,
  featherAlpha,
  fetchWidth,
  layoutFor,
  place,
  slotRect,
  tileCrop,
} from "@/components/stage/mural";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { readFileSync } from "node:fs";
import path from "node:path";
import { atlasDir, getShowcaseArt, readHeroAtlas, validAtlas, webpSize } from "@/lib/sets/showcase";

const art = (n: number, focused: number[] = []): HeroArt[] =>
  Array.from({ length: n }, (_, i) => ({ id: `u${i}`, src: `/a${i}.png`, focus: focused.includes(i) ? { x: 0.6, y: 0.3 } : null }));

/** The test widths per layout, with the hero's measured height there (2026-11-19). Each is also checked 15% shorter and taller. */
const SIZES: Record<LayoutId, [number, number][]> = {
  phone: [
    [390, 900],
    [360, 1436],
    [390, 1414],
    [479, 1300],
  ],
  tablet: [
    [480, 1250],
    [768, 1218],
    [820, 1225],
    [1023, 1200],
  ],
  laptop: [
    [1024, 1000],
    [1024, 962],
    [1366, 962],
    [1439, 962],
  ],
  wide: [
    [1440, 962],
    [1920, 962],
    [2560, 962],
  ],
};

describe("home hero mural", () => {
  it("picks a layout per screen size", () => {
    expect(layoutFor(390)).toBe("phone");
    expect(layoutFor(479)).toBe("phone");
    expect(layoutFor(480)).toBe("tablet");
    expect(layoutFor(820)).toBe("tablet");
    expect(layoutFor(1024)).toBe("laptop");
    expect(layoutFor(1439)).toBe("laptop");
    expect(layoutFor(1440)).toBe("wide");
    expect(layoutFor(2560)).toBe("wide");
  });

  it("covers every point of the hero with faded pictures at each layout's widths, the far layer alone too", () => {
    for (const [id, sizes] of Object.entries(SIZES) as [LayoutId, [number, number][]][]) {
      const slots = LAYOUTS[id];
      const far = slots.filter((s) => s.depth === "far");
      for (const [w, measured] of sizes) {
        expect(layoutFor(w)).toBe(id);
        for (const h of [Math.round(measured * 0.85), measured, Math.round(measured * 1.15)]) {
          for (let i = 0; i <= 32; i++) {
            for (let j = 0; j <= 32; j++) {
              const x = (i / 32) * (w - 1);
              const y = (j / 32) * (h - 1);
              const all = coverageAt(slots, w, h, UNIT_CAP[id], x, y);
              const back = coverageAt(far, w, h, UNIT_CAP[id], x, y);
              if (all < 0.6 || back < 0.6) throw new Error(`${id} ${w}x${h}: gap at ${Math.round(x)},${Math.round(y)} (${all.toFixed(2)}, far ${back.toFixed(2)})`);
            }
          }
        }
      }
    }
  });

  it("puts near and mid pictures toward the outer parts: none centred inside the text column on wide screens", () => {
    for (const id of ["laptop", "wide"] as const) {
      for (const [w, h] of SIZES[id]) {
        for (const slot of LAYOUTS[id].filter((s) => s.depth !== "far")) {
          const r = slotRect(slot, w, h, UNIT_CAP[id]);
          const cy = r.y + r.h / 2;
          expect(cy < h * 0.3 || cy > h * 0.75 || r.x + r.w / 2 < w * 0.12 || r.x + r.w / 2 > w * 0.82).toBe(true);
        }
      }
    }
  });

  it("fades every picture to nothing at its rim and keeps its middle solid", () => {
    expect(featherAlpha(0.5, 0.5)).toBe(1);
    expect(featherAlpha(0, 0.5)).toBe(0);
    expect(featherAlpha(0.5, 1)).toBe(0);
    expect(featherAlpha(0.05, 0.5)).toBeLessThan(0.25);
  });

  it("never repeats a champion within a layout, and the atlas holds enough for the biggest one", () => {
    const pictures = getShowcaseArt();
    expect(new Set(pictures.map((a) => a.id)).size).toBe(pictures.length);
    for (const slots of Object.values(LAYOUTS)) {
      const placed = place(slots, pictures);
      expect(new Set(placed.map((p) => p.art.id)).size).toBe(placed.length);
    }
    expect(MURAL_SIZE).toBeGreaterThanOrEqual(28);
    expect(SHARP_SIZE).toBeLessThan(MURAL_SIZE);
  });

  it("reads the current set's atlas when it has one: one file, tiles inside it, units from the set", () => {
    const setNumber = currentSetNumber();
    const atlas = readHeroAtlas(setNumber);
    if (!atlas) {
      // A coming set (PREVIEW_SET) before `npm run build-hero-atlas`: separate splash files, few of them.
      const pictures = getShowcaseArt();
      expect(pictures.length).toBeLessThanOrEqual(FALLBACK_SIZE);
      expect(pictures.every((a) => !a.rect)).toBe(true);
      return;
    }
    expect(atlas.tiles.length).toBe(MURAL_SIZE);
    const ids = new Set(getCatalog(getSetLookup(setNumber)!).units.map((u) => u.id));
    for (const t of atlas.tiles) {
      expect(ids.has(t.unit)).toBe(true);
      const [x, y, w, h] = t.rect;
      expect(x + w).toBeLessThanOrEqual(atlas.width);
      expect(y + h).toBeLessThanOrEqual(atlas.height);
    }
    const pictures = getShowcaseArt();
    expect(new Set(pictures.map((a) => a.src))).toEqual(new Set([`/hero/${setNumber}/atlas.webp?v=${atlas.version}`]));
  });

  it("has an atlas tile for every slot of every layout", () => {
    const atlas = readHeroAtlas(currentSetNumber());
    if (!atlas) return;
    for (const slots of Object.values(LAYOUTS)) expect(atlas.tiles.length).toBeGreaterThanOrEqual(slots.length);
    for (const slots of Object.values(LAYOUTS)) expect(place(slots, getShowcaseArt())).toHaveLength(slots.length);
  });

  it("trusts an atlas only when its manifest matches the picture file", () => {
    const setNumber = currentSetNumber();
    const atlas = readHeroAtlas(setNumber);
    if (!atlas) return;
    const size = webpSize(readFileSync(path.join(atlasDir(setNumber), "atlas.webp")));
    expect(size).toEqual([atlas.width, atlas.height]);
    expect(validAtlas(atlas, setNumber, size)).toBe(true);
    expect(validAtlas(atlas, setNumber + 1, size)).toBe(false);
    expect(validAtlas(atlas, setNumber, [atlas.width - 1, atlas.height])).toBe(false);
    expect(validAtlas({ ...atlas, tiles: [{ ...atlas.tiles[0], rect: [atlas.width - 10, 0, 560, 448] }] }, setNumber, size)).toBe(false);
    expect(validAtlas({ ...atlas, tiles: [] }, setNumber, size)).toBe(false);
    expect(validAtlas(null, setNumber, size)).toBe(false);
    expect(webpSize(Buffer.from("not a webp file at all, just text"))).toBeNull();
  });

  it("falls back to each champion's own splash when the atlas fails to load", () => {
    const pictures = getShowcaseArt();
    if (!pictures[0]?.rect) return;
    expect(pictures.every((a) => a.fallback?.src.startsWith("https://ddragon.leagueoflegends.com/"))).toBe(true);
    const backup = fallbackArt(pictures);
    expect(backup).toHaveLength(FALLBACK_SIZE);
    expect(backup.every((a) => !a.rect && !a.file)).toBe(true);
    expect(new Set(backup.map((a) => a.id)).size).toBe(backup.length);
  });

  it("falls back to a few separate splash pictures for a set without an atlas", () => {
    expect(readHeroAtlas(9999)).toBeNull();
    // The fallback asks for few files, since each is a full-size download.
    expect(FALLBACK_SIZE).toBeLessThanOrEqual(11);
    const few = place(LAYOUTS.wide, art(FALLBACK_SIZE));
    expect(few).toHaveLength(FALLBACK_SIZE);
    expect(few.filter((p) => p.slot.depth === "near")).toHaveLength(LAYOUTS.wide.filter((s) => s.depth === "near").length);
  });

  it("puts pictures with a known face in the near slots first", () => {
    const placed = place(LAYOUTS.wide, art(LAYOUTS.wide.length, [7, 9]));
    const near = placed.filter((p) => p.slot.depth === "near").map((p) => p.art.src);
    expect(near.slice(0, 2)).toEqual(["/a7.png", "/a9.png"]);
    expect(placed).toHaveLength(LAYOUTS.wide.length);
    expect(place(LAYOUTS.phone, [])).toEqual([]);
  });

  it("keeps bands short on very wide screens: heights follow 1.5 times the canvas height there", () => {
    const slot = { x: 0, y: 0, w: 0.3, h: 0.2, depth: "near" as const, from: "bottom" as const };
    expect(slotRect(slot, 1440, 962).h).toBeCloseTo(288);
    expect(slotRect(slot, 1920, 962).h).toBeCloseTo(0.2 * 962 * 1.5);
    expect(slotRect(slot, 479, 1400, 400).h).toBeCloseTo(80);
    expect(slotRect({ ...slot, v: "h" }, 1920, 962).h).toBeCloseTo(0.2 * 962);
  });

  it("crops around the focus, inside the picture or its atlas tile", () => {
    const c = cropRect(1024, 512, { x: 0.9, y: 0.2 }, 1);
    expect(c.sw).toBe(512);
    expect(c.sx).toBe(512);
    expect(c.sy).toBe(0);
    expect(cropRect(1024, 512, { x: 0.5, y: 0.5, zoom: 2 }, 2)).toEqual({ sx: 256, sy: 128, sw: 512, sh: 256 });
    const t = tileCrop({ id: "x", src: "/atlas.webp", focus: null, rect: [560, 448, 560, 448] }, 2240, 2688, 1.25);
    expect(t).toEqual({ sx: 560, sy: 448, sw: 560, sh: 448 });
  });

  it("fetches far pictures at half the width of near ones (no-atlas path)", () => {
    expect(fetchWidth(400, 2, null, "near")).toBe(400);
    expect(fetchWidth(400, 2, null, "far")).toBe(200);
    expect(fetchWidth(300, 1, null, "near")).toBe(600);
  });
});
