import { describe, expect, it } from "vitest";
import { versionChange } from "@/components/boards/versions";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { boardDetails, toBoardDetail } from "@/lib/boards/detail";
import type { BoardPiece } from "@/lib/boards/derive";
import { readFileSync } from "node:fs";
import path from "node:path";

/*
 * A board's details as the Boards page's panel loads them (audit B-17): only
 * what the card draws, no statistic, glossary links resolved on the server;
 * what a version changes (B-15).
 */

const DETAIL_KEYS = ["anchors", "augments", "carry", "difficulty", "factParts", "facts", "guide", "id", "name", "pieces", "steps", "tier", "traits", "when"];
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

  it("carries each unit's spot and reason line for the guided board, and nothing of the rules behind them", () => {
    for (const board of shown) {
      const { guide, pieces } = toBoardDetail(board);
      expect(guide.units.map((u) => u.piece).sort((a, b) => a - b)).toEqual(pieces.map((_, i) => i));
      for (const u of guide.units) {
        expect(Object.keys(u).sort()).toEqual(["hexes", "piece", "reason", "role", "step", "text"]);
        expect(u.text.length).toBeGreaterThan(0);
        expect({ row: u.hexes[0].row, col: u.hexes[0].col }).toEqual({ row: pieces[u.piece].row, col: pieces[u.piece].col });
      }
      for (const s of guide.divers ?? []) expect(Object.keys(s).sort()).toEqual(["hexes", "moved", "piece", "text"]);
      // The generator's inner workings (scores, item counts, plans) never ride along.
      expect(JSON.stringify(guide)).not.toMatch(/"(index|unitId|neighbor|dive|carryId|tankId|wish|rows|score|sturdiness|damageItems|defensiveItems)"\s*:/);
    }
  });

  it("serves every shown board under one version that is a hash of the details, so cached old data never meets new code", () => {
    const { version, byId } = boardDetails();
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    expect([...byId.keys()]).toEqual(shown.map((b) => b.id));
    for (const board of shown) expect(byId.get(board.id)).toEqual(toBoardDetail(board));
    expect(boardDetails().version).toBe(version);
  });

    it("resolves every marked glossary word it can link", () => {
    const linked = shown.map((board) => toBoardDetail(board)).find((d) => Object.keys(d.anchors).length > 0);
    expect(linked).toBeDefined();
    for (const [term, anchor] of Object.entries(linked!.anchors)) {
      expect(term).toBe(term.toLowerCase());
      expect(anchor).toMatch(/^[a-z0-9-]+$/);
    }
  });
});

describe("what a version changes", () => {
  const piece = (name: string): BoardPiece => ({ row: 0, col: 0, unit: { name } as BoardPiece["unit"], items: [] });
  const trait = (name: string, active: boolean) => ({ name, active }) as Parameters<typeof versionChange>[0]["traits"][number];

  it("names the swapped units and the traits that switch on and off", () => {
    const main = { pieces: [piece("A"), piece("B"), piece("C")], traits: [trait("Bloom", false), trait("Brawl", true)] };
    const version = { pieces: [piece("A"), piece("D"), piece("E")], traits: [trait("Bloom", true), trait("Brawl", false)] };
    expect(versionChange(main, version)).toBe("Swaps B and C for D and E. Switches on Bloom; Brawl goes off.");
  });

  it("says when only units are added, or nothing but places change", () => {
    const main = { pieces: [piece("A")], traits: [] };
    expect(versionChange(main, { pieces: [piece("A"), piece("B")], traits: [] })).toBe("Adds B.");
    expect(versionChange(main, main)).toBe("Same units, different items or places.");
  });

  it("describes every saved version", () => {
    const byId = new Map(shown.map((b) => [b.id, b]));
    for (const board of shown.filter((b) => !b.variantOf)) {
      for (const id of board.variants) {
        const version = byId.get(id);
        if (version) expect(versionChange(board, version)).toMatch(/^(Swaps|Adds|Leaves out|Same units)/);
      }
    }
  });
});
