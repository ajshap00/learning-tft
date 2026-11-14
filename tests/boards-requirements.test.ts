import { describe, expect, it } from "vitest";
import { BOARD_REQUIRES } from "@/config/boards";
import { existsSync } from "node:fs";
import path from "node:path";
import type { CompRecord, MetaCompsFile } from "@/lib/boards/consensus";
import type { BoardNotesFile } from "@/lib/boards/notes";
import { requiredEmblems, requiredSpecialItems, requirementsOf, requiresLine, shownEmblemNeed } from "@/lib/boards/requirements";
import { currentSetNumber, loadSetFile } from "@/lib/sets";
import type { ItemCategory } from "@/lib/sets/lookup";

// Invented ids: no set's names in tests.
const KINDS: Record<string, ItemCategory> = {
  X_EmblemGlade: "emblem",
  X_EmblemStorm: "emblem",
  X_ArtifactLantern: "artifact",
  X_RadiantBlade: "radiant",
  X_Blade: "finished",
  X_Bow: "finished",
};
const categoryOf = (id: string) => KINDS[id];

const record = (source: string, over: Partial<CompRecord> = {}): CompRecord => ({
  source,
  sourceId: `${source}-1`,
  originalName: null,
  listed: true,
  carry: "X_Hero",
  units: [],
  style: null,
  difficulty: null,
  emblems: [],
  matchedBy: "units",
  ...over,
});
const stats = { games: 50_000, avgPlace: 4.3 };
const build = (source: string, items: string[]) => record(source, { units: [{ unit: "X_Tank", items: ["X_Bow"] }, { unit: "X_Hero", items }] });

describe("requiredEmblems", () => {
  it("labels a flagged emblem a stats site sees in most games", () => {
    const records = [record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] }), record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.82 }] })];
    expect(requiredEmblems(records)).toEqual(["X_EmblemGlade"]);
  });

  it("does not let an emblem-dependent tag back a flag the games do not", () => {
    const records = [
      record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] }),
      record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.58 }] }),
      record("tags", { tags: { emblemsDependent: true }, matchedBy: "named" }),
    ];
    expect(requiredEmblems(records)).toEqual([]);
  });

  it("does not label a flag the games contradict (half the games without it) and nothing backs", () => {
    const records = [record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] }), record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.5 }] })];
    expect(requiredEmblems(records)).toEqual([]);
  });

  it("does not label a flag with no second source", () => {
    const records = [record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] })];
    expect(requiredEmblems(records)).toEqual([]);
  });

  it("never labels an optional emblem, however often it is played", () => {
    const records = [record("stats", { stats, emblems: [{ item: "X_EmblemStorm", share: 0.91 }] })];
    expect(requiredEmblems(records)).toEqual([]);
  });

  it("labels nothing for an emblem-dependent tag that names no emblem", () => {
    const records = [record("stats", { stats }), record("tags", { tags: { emblemsDependent: true } })];
    expect(requiredEmblems(records)).toEqual([]);
    expect(requiresLine(requirementsOf({ records, carry: "X_Hero" }, categoryOf))).toBeNull();
  });
});

describe("shownEmblemNeed", () => {
  it("keeps a requirement the rule backs, naming only the backed emblems", () => {
    const records = [record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] }), record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.82 }] })];
    expect(shownEmblemNeed(records, { need: "required", items: ["X_EmblemGlade"] })).toEqual({ need: "required", items: ["X_EmblemGlade"] });
  });

  it("reads a flag the games do not back, or a tag alone, as stronger with one", () => {
    const flagged = [record("page", { emblems: [{ item: "X_EmblemGlade", required: true }] }), record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.58 }] })];
    expect(shownEmblemNeed(flagged, { need: "required", items: ["X_EmblemGlade"] })).toEqual({ need: "optional", items: ["X_EmblemGlade"] });
    const tagged = [record("stats", { stats }), record("tags", { tags: { emblemsDependent: true } })];
    expect(shownEmblemNeed(tagged, { need: "required", items: [] })).toEqual({ need: "optional", items: [] });
  });

  it("leaves an optional or absent need as it is", () => {
    expect(shownEmblemNeed([], { need: "optional", items: ["X_EmblemStorm"] })).toEqual({ need: "optional", items: ["X_EmblemStorm"] });
    expect(shownEmblemNeed([], { need: "none", items: [] })).toEqual({ need: "none", items: [] });
  });
});

describe("the current set's emblem requirements", () => {
  const dir = path.join(process.cwd(), "data", "sets", String(currentSetNumber()));
  const saved = existsSync(path.join(dir, "meta-comps.json")) && existsSync(path.join(dir, "board-notes.json"));

  it.runIf(saved)("board-notes.json `emblemRequired` (the When box's skip lines) lists exactly what the Requires rule backs", () => {
    const comps = loadSetFile<MetaCompsFile>("meta-comps.json").comps;
    const notes = loadSetFile<BoardNotesFile>("board-notes.json");
    const byRule: Record<string, string[]> = {};
    for (const c of comps) {
      const items = c.boardId ? requiredEmblems(c.records) : [];
      if (c.boardId && items.length > 0) byRule[c.boardId] = [...new Set([...(byRule[c.boardId] ?? []), ...items])].sort();
    }
    const hand = Object.fromEntries(Object.entries(notes.emblemRequired ?? {}).map(([id, items]) => [id, [...items].sort()]));
    expect(hand).toEqual(byRule);
  });
});

describe("requiredSpecialItems", () => {
  it("labels an artifact in nearly every build of the carry", () => {
    const records = [build("a", ["X_ArtifactLantern", "X_Blade"]), build("b", ["X_ArtifactLantern", "X_Bow"]), build("c", ["X_ArtifactLantern", "X_Blade", "X_Bow"])];
    expect(requiredSpecialItems(records, "X_Hero", categoryOf)).toEqual(["X_ArtifactLantern"]);
  });

  it("does not label one under the share threshold", () => {
    const records = [build("a", ["X_ArtifactLantern", "X_Blade"]), build("b", ["X_Blade", "X_Bow"]), build("c", ["X_Blade"])];
    expect(1 / 3).toBeLessThan(BOARD_REQUIRES.specialItemShare);
    expect(requiredSpecialItems(records, "X_Hero", categoryOf)).toEqual([]);
  });

  it("needs enough builds to call it a consensus", () => {
    const records = [build("a", ["X_RadiantBlade"]), build("b", ["X_RadiantBlade"])];
    expect(records.length).toBeLessThan(BOARD_REQUIRES.specialItemBuilds);
    expect(requiredSpecialItems(records, "X_Hero", categoryOf)).toEqual([]);
  });

  it("never labels a craftable item, however often it is built", () => {
    const records = [build("a", ["X_Blade"]), build("b", ["X_Blade"]), build("c", ["X_Blade"])];
    expect(requiredSpecialItems(records, "X_Hero", categoryOf)).toEqual([]);
  });

  it("ignores items on other units", () => {
    const records = ["a", "b", "c"].map((s) => record(s, { units: [{ unit: "X_Tank", items: ["X_ArtifactLantern"] }, { unit: "X_Hero", items: ["X_Blade"] }] }));
    expect(requiredSpecialItems(records, "X_Hero", categoryOf)).toEqual([]);
  });
});

describe("requirementsOf and requiresLine", () => {
  it("puts emblems first and joins names with a plus", () => {
    const records = [
      record("page", { emblems: [{ item: "X_EmblemGlade", required: true }], units: [{ unit: "X_Hero", items: ["X_ArtifactLantern"] }] }),
      record("stats", { stats, emblems: [{ item: "X_EmblemGlade", share: 0.9 }], units: [{ unit: "X_Hero", items: ["X_ArtifactLantern"] }] }),
      build("guide", ["X_ArtifactLantern", "X_Blade"]),
    ];
    expect(requirementsOf({ records, carry: "X_Hero" }, categoryOf)).toEqual(["X_EmblemGlade", "X_ArtifactLantern"]);
    expect(requiresLine(["Glade Emblem", "Lantern"])).toBe("Requires: Glade Emblem + Lantern");
    expect(requiresLine(["Glade Emblem"])).toBe("Requires: Glade Emblem");
    expect(requiresLine([])).toBeNull();
  });
});
