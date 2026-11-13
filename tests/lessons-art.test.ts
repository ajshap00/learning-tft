import { describe, expect, it } from "vitest";
import { getLessonArt } from "@/lib/lessons/art";

describe("lesson art from set data", () => {
  const art = getLessonArt();

  it("picks a 1-cost unit with a picture from the current set", () => {
    expect(art.unit?.cost).toBe(1);
    expect(art.unit?.splashUrl).toMatch(/^https:\/\/ddragon\.leagueoflegends\.com\//);
  });

  it("gives the item pictures a recommended carry's real items, each with the two parts that make it", () => {
    expect(art.combine).not.toBeNull();
    expect(art.combine!.builds.length).toBeGreaterThanOrEqual(2);
    for (const b of art.combine!.builds) {
      expect(b.item.imageUrl).toMatch(/tft-item/);
      expect(b.parts.map((p) => p.id).sort()).toEqual(b.item.recipe!.map((r) => r.id).sort());
    }
  });

  it("is plain data, safe to hand to client components", () => {
    expect(structuredClone(art)).toEqual(art);
  });
});
