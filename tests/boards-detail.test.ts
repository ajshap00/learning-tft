import { describe, expect, it } from "vitest";
import { getExampleBoards, getRecommendedBoards } from "@/lib/boards";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { boardDetails, toBoardDetail } from "@/lib/boards/detail";
import { readFileSync } from "node:fs";
import path from "node:path";

/*
 * A board's details as the Boards page's panel loads them (audit B-17): only
 * what the card draws, no statistic, glossary links resolved on the server.
 */

const DETAIL_KEYS = ["anchors", "augmentOrder", "augments", "carousel", "carry", "difficulty", "guide", "id", "name", "pieces", "plainName", "stageItems", "stageTraits", "stageUnits", "stages", "steps", "teamCode", "tier", "traits", "when"];
/** Key names and words that would mean a statistic (or an internal field) reached the browser. */
const INTERNAL = /"(rank|strength|numbers|assessment|popularity|games|share|avgPlace|top4Rate|winRate|itemsDependent|carries|lifts|gain|score|tipInput|planFrom|signal)"\s*:|places better|avg place|average place/i;

const data = getRecommendedBoards();
const db = getMetaDatabase();
const shown = data && db ? boardsPage(data.boards, db.records).boards : [];

describe("board details for the panel", () => {
  // Owner, 2026-11-16: "Commit or pivot" is gone for good. The box has two sections, and nothing brings a third back.
  it("has only Play it when and Skip it when: no commit, pivot or decide section anywhere", () => {
    for (const board of data?.boards ?? []) {
      expect(Object.keys(board.when).sort(), board.id).toEqual(["play", "skip"]);
      const detail = toBoardDetail(board);
      expect(Object.keys(detail.when).sort(), board.id).toEqual(["play", "skip"]);
      for (const l of [...detail.when.play, ...detail.when.skip]) expect(Object.keys(l).sort()).toEqual(["lead", "rest", "text"]);
      expect(JSON.stringify(detail.when)).not.toMatch(/commit|pivot|"decide"/i);
    }
    const card = readFileSync(path.join(process.cwd(), "components", "boards", "BoardCard.tsx"), "utf8");
    expect(card).not.toMatch(/Commit or pivot|when\.decide|tone="decide"/);
  });

  it("holds only the card's fields, with no statistic or internal field", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const board of shown) {
      const detail = toBoardDetail(board);
      expect(Object.keys(detail).sort()).toEqual(DETAIL_KEYS);
      expect(JSON.stringify(detail)).not.toMatch(INTERNAL);
    }
  });

  it("carries each unit's spot for the guided board, with no reason lines, no divers layout and nothing of the rules behind them", () => {
    for (const board of shown) {
      const { guide, pieces } = toBoardDetail(board);
      expect(guide.units.map((u) => u.piece).sort((a, b) => a - b)).toEqual(pieces.map((_, i) => i));
      for (const u of guide.units) {
        expect(Object.keys(u).sort()).toEqual(["hexes", "piece", "role"]);
        expect({ row: u.hexes[0].row, col: u.hexes[0].col }).toEqual({ row: pieces[u.piece].row, col: pieces[u.piece].col });
      }
      expect(Object.keys(guide).sort()).toEqual(["side", "units"]);
      // The generator's inner workings (scores, item counts, plans) never ride along.
      expect(JSON.stringify(guide)).not.toMatch(/"(index|unitId|neighbor|dive|divers|diversLine|reason|text|carryId|tankId|wish|rows|score|sturdiness|damageItems|defensiveItems)"\s*:/);
    }
  });

  it("serves every shown board under one version that is a hash of the details, so cached old data never meets new code", () => {
    const { version, byId } = boardDetails();
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect([...byId.keys()]).toEqual(shown.map((b) => b.id));
    const examples = new Map(getExampleBoards().map((e) => [e.id, e]));
    const catalog = getCatalog(getSetLookup(currentSetNumber())!);
    for (const board of shown) expect(byId.get(board.id)).toEqual(toBoardDetail(board, examples.get(board.id), catalog));
    expect(boardDetails().version).toBe(version);
  });

    it("resolves every marked glossary word it can link", () => {
    const linked = shown.map((board) => toBoardDetail(board)).find((d) => Object.keys(d.anchors).length > 0);
    expect(linked).toBeDefined();
    for (const [term, anchor] of Object.entries(linked!.anchors)) {
      expect(term).toBe(term.toLowerCase());
      // A trait name links its cheat-sheet trait entry (the trait id keeps its case); every other word a glossary entry.
      if (term.startsWith("trait:")) expect(anchor).toMatch(/^trait-[A-Za-z0-9_]+$/);
      else expect(anchor).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
