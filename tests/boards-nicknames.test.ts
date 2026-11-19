import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getRecommendedBoards, loadNicknames, type MetaBoardsFile } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { toBoardDetail } from "@/lib/boards/detail";
import { currentSetNumber } from "@/lib/sets";
import { versionLabel } from "@/components/boards/versions";

/*
 * The owner's board nicknames (owner, 2026-11-19; data/sets/<set>/meta-boards-owner.json `name`): a nickname is
 * the name every page shows, the rule name (top traits and carry) stays in search and in a quiet line in the panel.
 */

const setNumber = currentSetNumber();
const file = path.join(process.cwd(), "data", "sets", String(setNumber), "meta-boards.json");
const saved = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile) : null;

describe("board nicknames", () => {
  const boards = getRecommendedBoards()?.boards ?? [];
  const db = getMetaDatabase();
  const { nicknames, problems } = saved ? loadNicknames(setNumber, saved) : { nicknames: {}, problems: [] };

  it("every nickname names a saved board, none blank or repeated", () => {
    expect(problems).toEqual([]);
  });

  it("reports a nickname whose board is gone instead of failing", () => {
    if (!saved || Object.keys(nicknames).length === 0) return;
    const out = loadNicknames(setNumber, { ...saved, boards: [] });
    expect(out.nicknames).toEqual({});
    expect(out.problems).toHaveLength(Object.keys(nicknames).length);
    expect(out.problems[0]).toMatch(/no saved board has this id/);
  });

  it("shows the nickname as the board's name and keeps the rule name beside it", () => {
    for (const [id, nickname] of Object.entries(nicknames)) {
      const board = boards.find((b) => b.id === id);
      expect(board?.name).toBe(nickname);
      expect(board?.plainName).not.toBe(nickname);
      expect(toBoardDetail(board!).plainName).toBe(board!.plainName);
    }
    const plain = boards.find((b) => !(b.id in nicknames));
    if (plain) expect(toBoardDetail(plain).plainName).toBeNull();
  });

  it("keeps every shown name unique, and no nickname reads as another board's rule name", () => {
    expect(new Set(boards.map((b) => b.name)).size).toBe(boards.length);
    for (const b of boards.filter((x) => x.id in nicknames)) expect(boards.filter((o) => o !== b).map((o) => o.plainName)).not.toContain(b.name);
  });

  it("puts the nickname on the tile and still finds the board by its rule name's words", () => {
    if (!db) return;
    const { tiles } = boardsPage(boards, db.records);
    for (const [id, nickname] of Object.entries(nicknames)) {
      const tile = tiles.find((t) => t.cardId === id);
      if (!tile) continue;
      expect(tile.name).toBe(nickname);
      const plain = boards.find((b) => b.id === id)!.plainName.toLowerCase();
      for (const word of plain.split(/[\s,]+/).filter((w) => w && w !== "and")) expect(tile.search).toContain(word);
    }
    // The owner's example: "Primal Duo" is found by "adaptor" and "sivir".
    const duo = tiles.find((t) => t.name === "Primal Duo");
    expect(duo?.search).toContain("adaptor");
    expect(duo?.search).toContain("sivir");
  });

  it("leaves the versions' tab labels as they were (the page reads the rule names, never the nickname)", () => {
    const yi = boards.find((b) => b.id === "da-18-masteryi-ad-2");
    const yiMain = boards.find((b) => b.id === "da-18-masteryi-ad");
    if (yi && yiMain) expect(versionLabel(yiMain.plainName, yi.plainName, yi.variation ?? "")).toBe("Blossom");
  });
});
