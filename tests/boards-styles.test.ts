import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { styleGroup } from "@/lib/boards/styles";
import { variationLabel, type MetaBoardsFile } from "@/lib/boards/derive";
import { baseName } from "@/lib/sets/catalog";
import { loadSetFile } from "@/lib/sets";
import { styleKey, VARIANT_MIN_SHARED } from "../scripts/lib/meta-boards.mjs";

describe("style groups", () => {
  it("names each group from the guide style and the saved reroll level, in our own words", () => {
    expect(styleGroup({ kind: "fast-level", level: 9 }, null)).toEqual({ id: "fast-9", label: "Fast 9", name: "Fast 9" });
    expect(styleGroup({ kind: "fast-level", level: 8, carryCost: 4 }, null)).toMatchObject({ id: "fast-8", label: "Fast 8" });
    expect(styleGroup({ kind: "reroll", carryCost: 3 }, 7)).toEqual({
      id: "reroll-7-3",
      label: "Level 7 reroll (3-cost carry)",
      name: "Level 7 reroll",
      note: "3-cost carry",
    });
    expect(styleGroup({ kind: "reroll", carryCost: 2 }, null)).toMatchObject({ id: "reroll-2", label: "Reroll (2-cost carry)" });
    expect(styleGroup({ kind: "reroll" }, 6)).toEqual({ id: "reroll-6", label: "Level 6 reroll", name: "Level 6 reroll" });
    expect(styleGroup({ kind: "slow-roll", level: 7 }, null)).toMatchObject({ id: "slow-roll-7", label: "Slow roll at level 7" });
    expect(styleGroup({ kind: "other" }, null)).toMatchObject({ id: "other", label: "Other boards" });
    expect(styleGroup(null, null)).toMatchObject({ id: "other", label: "Other boards" });
  });

  it("groups a fast board by its actual roll level: a 5-cost carry saved as 4-Cost Fast 8 is a fast 9 board", () => {
    expect(styleGroup({ kind: "fast-level", level: 8, carryCost: 4 }, null, 9)).toEqual({ id: "fast-9", label: "Fast 9", name: "Fast 9" });
    // A lower plan roll never lowers the source's tag; other styles ignore it.
    expect(styleGroup({ kind: "fast-level", level: 9 }, null, 8)).toMatchObject({ id: "fast-9" });
    expect(styleGroup({ kind: "reroll", carryCost: 3 }, 7, 9)).toMatchObject({ id: "reroll-7-3" });
    const boards = getRecommendedBoards()?.boards ?? [];
    const ashe = boards.find((b) => b.id === "da-18-ashe");
    if (ashe) {
      expect(ashe.style.id).toBe("fast-9");
      // The tile's group and the panel's Plan line say the same level.
      expect(ashe.steps.find((s) => s.label === "Plan")?.text).toMatch(/fast 9/);
    }
    // Every fast board's group matches its Plan line.
    for (const b of boards.filter((x) => x.style.id.startsWith("fast-"))) {
      const plan = b.steps.find((s) => s.label === "Plan")?.text ?? "";
      if (/fast \d/.test(plan)) expect(plan, b.id).toContain(`fast ${b.style.id.slice(5)}`);
    }
  });

  it("puts every saved board in a named group, one label per group", () => {
    const boards = getRecommendedBoards()?.boards ?? [];
    const labels = new Map(boards.map((b) => [b.style.id, b.style.label]));
    for (const b of boards) expect(b.style.label, b.id).toBe(labels.get(b.style.id));
    expect(new Set(labels.values()).size).toBe(labels.size);
    for (const b of boards) expect(b.style.id, b.id).not.toBe("other");
  });

  it("names each saved board's style the way the fetch script keys it", () => {
    const file = loadSetFile<MetaBoardsFile>("meta-boards.json");
    for (const board of file.boards) expect(styleGroup(board.guide?.style, board.rollLevel?.level).id, board.id).toBe(styleKey(board.guide?.style, board.rollLevel?.level));
  });
});

/** The set's owner rulings file, or null when it has none. */
function ownerRulings() {
  try {
    return loadSetFile<{ boards: Record<string, { variantOf?: string }> }>("meta-boards-owner.json");
  } catch {
    return null;
  }
}

describe("variations", () => {
  const boards = getRecommendedBoards()?.boards ?? [];
  const byId = new Map(boards.map((b) => [b.id, b]));

  // Owner rulings (data/sets/<set>/meta-boards-owner.json): a version the owner put under a main board may have another carry.
  const ruled = new Set(
    Object.entries(ownerRulings()?.boards ?? {})
      .filter(([, r]) => r.variantOf)
      .map(([id]) => id),
  );

  it("links a variation only to a main board with the same carry and style and several shared units", () => {
    const linked = boards.filter((b) => b.variantOf);
    expect(linked.length).toBeGreaterThan(0);
    for (const v of linked) {
      const main = byId.get(v.variantOf!)!;
      expect(main.variantOf, v.id).toBeNull();
      expect(main.variants, v.id).toContain(v.id);
      if (ruled.has(v.id)) {
        // Named by its own carry when the owner put it under another carry's board.
        if (baseName(v.carry.unit.name) !== baseName(main.carry.unit.name)) expect(v.variation, v.id).toBe(`${baseName(v.carry.unit.name)} carry`);
        continue;
      }
      expect(baseName(v.carry.unit.name), v.id).toBe(baseName(main.carry.unit.name));
      expect(v.style.id, v.id).toBe(main.style.id);
      const names = (b: typeof v) => new Set(b.pieces.map((p) => baseName(p.unit.name)));
      const shared = [...names(v)].filter((u) => names(main).has(u)).length;
      expect(shared, v.id).toBeGreaterThanOrEqual(VARIANT_MIN_SHARED);
      expect(v.variation, v.id).toMatch(/\S/);
    }
  });

  it("groups the owner's examples and nothing with a different carry", () => {
    // Owner, 2026-11-13: the two Mama Beak boards, Master Yi with Rengar or Kog'Maw, and the two Ahri boards are one board each.
    // (The second Mama Beak board left the saved list on the 2026-11-13 refresh: only one site lists it now.)
    // Owner, 2026-11-15: heavily played comps fold into the board they share a carry and plan with (Blossom and
    // Brawler Ahri into Blossom Ahri, Elderwood Ezreal, Sprykin Veigar, Fae and Sprykin Tristana).
    // Which board of a group leads it follows play numbers and can change each patch, so a group is compared as a set.
    const groups = boards.filter((b) => b.variants.length > 0).map((b) => [b.id, ...b.variants].sort());
    expect(groups).toEqual(
      expect.arrayContaining([
        ["da-18-masteryi-ad", "da-18-masteryi-ad-2"],
        ["da-18-ahri", "da-18-ahri-2", "da-18-ahri-3"],
        ["da-18-ezreal", "da-18-ezreal-2"],
        ["da-18-veigar", "da-18-veigar-2"],
        ["da-18-tristana", "da-18-tristana-2"],
        // Owner, 2026-11-19: Vanguard Morgana is a version of the Alune board (meta-boards-owner.json).
        ["da-18-alune", "da-18-morgana-2"],
      ]),
    );
    expect(byId.get("da-18-masteryi-ad-2")?.variation).toBe("Rengar for Kog'Maw");
  });
});

describe("variationLabel", () => {
  it("names one or two swaps, else the variation's leading trait", () => {
    expect(variationLabel({ units: ["A", "B", "C"], traits: ["T1"] }, { units: ["A", "B", "D"], traits: ["T1"] })).toBe("D for C");
    expect(variationLabel({ units: ["A", "B"], traits: ["T1"] }, { units: ["A", "B", "D"], traits: ["T1"] })).toBe("adds D");
    expect(variationLabel({ units: ["A", "B", "C"], traits: ["T1"] }, { units: ["A", "B"], traits: ["T1"] })).toBe("without C");
    expect(variationLabel({ units: ["A", "B", "C", "D"], traits: ["T1", "T2"] }, { units: ["A", "E", "F", "G"], traits: ["T1", "T3"] })).toBe("T3 team");
    // A trait another version of the board leads with moves this one on to its next trait.
    expect(variationLabel({ units: ["A", "B", "C", "D"], traits: ["T1"] }, { units: ["A", "E", "F", "G"], traits: ["T3", "T4", "T5"] }, ["T3", "T4"])).toBe("T5 team");
    expect(variationLabel({ units: ["A", "B", "C", "D"], traits: ["T1"] }, { units: ["A", "E", "F", "G"], traits: ["T3"] }, ["T3"])).toBe("3 units swapped");
    // A version with another carry (an owner ruling) is named by its carry.
    expect(variationLabel({ units: ["A", "B", "C"], traits: ["T1"], carry: "A" }, { units: ["B", "C", "D"], traits: ["T1"], carry: "D" })).toBe("D carry");
  });
});
