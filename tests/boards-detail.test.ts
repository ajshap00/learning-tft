import { describe, expect, it } from "vitest";
import { versionChange } from "@/components/boards/versions";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { boardDetails, positioningNote, toBoardDetail, type PositioningNotesFile } from "@/lib/boards/detail";
import type { BoardPiece } from "@/lib/boards/derive";

/*
 * A board's details as the Boards page's panel loads them (audit B-17): only
 * what the card draws, no statistic, glossary links resolved on the server;
 * the lone-front-tank note (owner decision 6); what a version changes (B-15).
 */

const DETAIL_KEYS = ["anchors", "augments", "carry", "difficulty", "factParts", "facts", "id", "name", "pieces", "positioningNote", "steps", "tier", "traits", "when"];
/** Key names and words that would mean a statistic (or an internal field) reached the browser. */
const INTERNAL = /"(rank|strength|numbers|assessment|popularity|games|share|avgPlace|top4Rate|winRate|itemsDependent|carries|lifts|gain|score|tipInput|planFrom|signal)"\s*:|places better|avg place|average place/i;

const data = getRecommendedBoards();
const db = getMetaDatabase();
const shown = data && db ? boardsPage(data.boards, db.records).boards : [];

describe("board details for the panel", () => {
  it("holds only the card's fields, with no statistic or internal field", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const board of shown) {
      const detail = toBoardDetail(board);
      expect(Object.keys(detail).sort()).toEqual(DETAIL_KEYS);
      expect(JSON.stringify(detail)).not.toMatch(INTERNAL);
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

describe("lone front-row note", () => {
  const unit = (id: string, name: string) => ({ id, name }) as BoardPiece["unit"];
  const item = (id: string, name: string) => ({ id, name }) as BoardPiece["items"][number];
  const notes: PositioningNotesFile = { loneFront: { ITEM_G: "{unit} stands alone in front: {item} helps." } };
  const tank: BoardPiece = { row: 0, col: 3, unit: unit("U1", "Tank"), items: [item("ITEM_G", "Stoneplate")] };
  const back: BoardPiece = { row: 3, col: 0, unit: unit("U2", "Carry"), items: [] };

  it("shows for one front unit holding a noted item, with its names filled in", () => {
    expect(positioningNote([tank, back], notes)).toBe("Tank stands alone in front: Stoneplate helps.");
  });

  it("stays away with two units in front, a front unit without the item, or no notes", () => {
    expect(positioningNote([tank, { ...back, row: 0, col: 4 }], notes)).toBeNull();
    expect(positioningNote([{ ...tank, items: [] }, back], notes)).toBeNull();
    expect(positioningNote([tank, back], null)).toBeNull();
  });

  it("explains the saved lone-tank boards from the set's notes file", () => {
    const lone = shown.filter((b) => b.pieces.filter((p) => p.row === 0).length === 1 && b.pieces.some((p) => p.row === 0 && p.items.some((i) => i.name === "Gargoyle Stoneplate")));
    for (const board of lone) expect(toBoardDetail(board).positioningNote).toMatch(/alone in front/);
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
