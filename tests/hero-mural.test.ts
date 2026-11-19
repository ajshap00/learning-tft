import { describe, expect, it } from "vitest";
import { LAYOUTS, MURAL_SIZE, type HeroArt, cropRect, fetchWidth, layoutFor, place, slotRect } from "@/components/stage/mural";
import { getShowcaseArt } from "@/lib/sets/showcase";

const art = (n: number, focused: number[] = []): HeroArt[] =>
  Array.from({ length: n }, (_, i) => ({ src: `/a${i}.png`, focus: focused.includes(i) ? { x: 0.6, y: 0.3 } : null }));

describe("home hero mural", () => {
  it("picks a layout per screen size at the site's breakpoints", () => {
    expect(layoutFor(390)).toBe("phone");
    expect(layoutFor(479)).toBe("phone");
    expect(layoutFor(480)).toBe("tablet");
    expect(layoutFor(820)).toBe("tablet");
    expect(layoutFor(1024)).toBe("wide");
    expect(layoutFor(1440)).toBe("wide");
  });

  it("the page asks for enough pictures for the biggest layout, from the current set", () => {
    const picked = getShowcaseArt(MURAL_SIZE);
    expect(picked.length).toBe(MURAL_SIZE);
    expect(new Set(picked.map((a) => a.src)).size).toBe(picked.length);
  });

  it("puts pictures with a known face in the near slots first", () => {
    const placed = place(LAYOUTS.wide, art(LAYOUTS.wide.length, [7, 9]));
    const near = placed.filter((p) => p.slot.depth === "near").map((p) => p.art.src);
    expect(near.slice(0, 2)).toEqual(["/a7.png", "/a9.png"]);
    expect(placed).toHaveLength(LAYOUTS.wide.length);
  });

  it("works with no focus data at all (a new set) and with fewer pictures than slots", () => {
    expect(place(LAYOUTS.wide, art(20)).length).toBe(LAYOUTS.wide.length);
    const few = place(LAYOUTS.wide, art(3));
    expect(few).toHaveLength(3);
    expect(few.every((p) => p.slot.depth === "near")).toBe(true);
    expect(place(LAYOUTS.phone, [])).toEqual([]);
  });

  it("every slot touches the canvas at each layout's own width", () => {
    const sizes = { phone: [390, 1400], tablet: [820, 1450], wide: [1440, 960] } as const;
    for (const [id, slots] of Object.entries(LAYOUTS)) {
      const [w, h] = sizes[id as keyof typeof sizes];
      for (const slot of slots) {
        const r = slotRect(slot, w, h);
        expect(r.x + r.w).toBeGreaterThan(0);
        expect(r.x).toBeLessThan(w);
        expect(r.y + r.h).toBeGreaterThan(0);
        expect(r.y).toBeLessThan(h);
      }
    }
  });

  it("keeps bands short on very wide screens: heights follow 1.5 times the canvas height there", () => {
    const slot = { x: 0, y: 0, w: 0.3, h: 0.2, depth: "near" as const, from: "bottom" as const };
    expect(slotRect(slot, 1440, 962).h).toBeCloseTo(288);
    expect(slotRect(slot, 1920, 962).h).toBeCloseTo(0.2 * 962 * 1.5);
    expect(slotRect(slot, 1920, 962).w).toBeCloseTo(576);
    expect(slotRect(slot, 479, 1400, 400).h).toBeCloseTo(80);
  });

  it("crops around the focus, inside the picture", () => {
    const c = cropRect(1024, 512, { x: 0.9, y: 0.2 }, 1);
    expect(c.sw).toBe(512);
    expect(c.sx).toBe(512);
    expect(c.sy).toBe(0);
    const zoomed = cropRect(1024, 512, { x: 0.5, y: 0.5, zoom: 2 }, 2);
    expect(zoomed).toEqual({ sx: 256, sy: 128, sw: 512, sh: 256 });
  });

  it("fetches far pictures at half the width of near ones", () => {
    expect(fetchWidth(400, 2, null, "near")).toBe(400);
    expect(fetchWidth(400, 2, null, "far")).toBe(200);
    expect(fetchWidth(300, 1, null, "near")).toBe(600);
  });
});
