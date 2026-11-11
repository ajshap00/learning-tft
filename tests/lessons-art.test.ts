import { describe, expect, it } from "vitest";
import { getLessonArt } from "@/lib/lessons/art";

describe("lesson art from set data", () => {
  it("picks a 1-cost unit and two components from the current set, with pictures", () => {
    const art = getLessonArt();
    expect(art.unit?.cost).toBe(1);
    expect(art.unit?.imageUrl).toMatch(/^https:\/\/ddragon\.leagueoflegends\.com\//);
    expect(art.components).toHaveLength(2);
    for (const c of art.components) expect(c.imageUrl).toMatch(/tft-item/);
  });
});
