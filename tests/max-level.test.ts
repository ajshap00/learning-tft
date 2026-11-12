import { describe, expect, it } from "vitest";
import details from "@/data/sets/18/set-details.json";
import rules from "@/data/rules.json";
import { buyXp, createSandbox, maxLevel, seededRng, shopOddsFor } from "@/lib/game/sandbox";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toSandboxKit } from "@/lib/sets/demo-screen";

// There is no level 11 (owner, a player): the game files carry an unused 11th
// odds row, which the fetch script drops. Nothing may offer a level above maxLevel.
describe("no level above rules.maxLevel", () => {
  const lookup = getSetLookup(currentSetNumber())!;

  it("the saved odds have exactly maxLevel rows, and the lookup never returns more", () => {
    expect(details.shopOdds.levels).toHaveLength(rules.maxLevel);
    expect(lookup.shopOdds()).toHaveLength(rules.maxLevel);
  });

  it("the practice round tops out at maxLevel even if a file held an extra row", () => {
    const kit = toSandboxKit(lookup);
    expect(maxLevel(kit.rules)).toBe(rules.maxLevel);
    const extra = { ...kit.rules, shopOdds: [...kit.rules.shopOdds!, [0, 0, 0, 0.5, 0.5]] };
    expect(maxLevel(extra)).toBe(rules.maxLevel);
    expect(shopOddsFor(rules.maxLevel + 1, extra)).toEqual(extra.shopOdds[rules.maxLevel - 1]);
    const top = createSandbox(kit, { gold: 100, level: rules.maxLevel }, seededRng(1));
    const after = buyXp(top, kit);
    expect(after.level).toBe(rules.maxLevel);
    expect(after.event?.ok).toBe(false);
  });

  it("the lesson pictures get at most maxLevel odds rows", () => {
    expect(getLessonArt().shopOdds?.length ?? 0).toBeLessThanOrEqual(rules.maxLevel);
  });
});
