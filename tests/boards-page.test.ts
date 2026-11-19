import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase, pageOrder, toTile } from "@/lib/boards/database";
import { pictureBoard } from "@/lib/boards/derive";
import { tierSections, type MasterRecord } from "@/lib/boards/filters";
import { STRENGTH_MEANING, STRENGTH_ORDER } from "@/lib/boards/tiers";

/*
 * The Boards page with tiers but no statistics (owner, 2026-11-15): boards in
 * Strong, Playable and Niche sections, consensus order within a tier; the
 * browser gets each board's tier name and never a number, rank or score.
 */

const TILE_KEYS = ["cardId", "carry", "carryDamage", "core", "difficulty", "emblem", "flex", "id", "name", "requires", "search", "style", "tier", "traits"];
/** Key names and words that would mean a statistic reached the browser. */
const STAT = /"(rank|strength|numbers|assessment|popularity|games|share|avgPlace|top4Rate|winRate|itemsDependent|carries|lifts|gain|score)"\s*:|places better|avg place|average place/i;

describe("tier sections", () => {
  it("groups Strong, Playable, then Niche, keeping the given order within each and leaving out empty tiers", () => {
    const boards = [
      { id: "n1", tier: "niche" as const },
      { id: "s2", tier: "strong" as const },
      { id: "s1", tier: "strong" as const },
      { id: "n0", tier: "niche" as const },
    ];
    expect(tierSections(boards).map((s) => [s.tier, s.boards.map((b) => b.id)])).toEqual([
      ["strong", ["s2", "s1"]],
      ["niche", ["n1", "n0"]],
    ]);
  });

  it("explains each tier in words, with no figures", () => {
    for (const tier of STRENGTH_ORDER) expect(STRENGTH_MEANING[tier]).not.toMatch(/\d|%/);
  });
});

describe("what the browser gets", () => {
  const record: MasterRecord & { strength: "strong" } = {
    id: "c1",
    rank: 1,
    name: "Elderwood Draven",
    cardId: "board-1",
    carry: { id: "d", name: "Draven", cost: 4, portraitUrl: null, splashUrl: null },
    carryDamage: "attack",
    carries: ["Ezreal"],
    core: [],
    flex: [],
    style: { id: "fast-9", label: "Fast 9", name: "Fast 9" },
    difficulty: "HARD",
    emblem: { need: "optional", items: ["Elderwood Emblem"] },
    itemsDependent: true,
    requires: [{ name: "Elderwood Emblem", icon: null }],
    strength: "strong",
    numbers: { games: 50000, share: 0.03, avgPlace: 4.21, top4Rate: 0.55, winRate: 0.2 },
    traits: ["Elderwood"],
    assessment: "Averages 4.21 place over 50k games this patch.",
    search: "elderwood draven",
  };

  it("a tile keeps what the board is, how it is played and its tier name, and no number", () => {
    const tile = toTile(record);
    expect(Object.keys(tile).sort()).toEqual(TILE_KEYS);
    expect(tile.tier).toBe("strong");
    expect(JSON.stringify(tile)).not.toMatch(STAT);
    expect(JSON.stringify(tile)).not.toMatch(/\d\.\d/);
    expect(Object.keys(toTile({ ...record, requires: [] }))).not.toContain("requires");
  });

  it("orders a tier by average place, best first, boards with no numbers last, then by rank", () => {
    const r = (id: string, strength: "strong" | "playable", avgPlace: number | null, rank: number) => ({ id, strength, rank, numbers: { games: 1, share: null, avgPlace, top4Rate: null, winRate: null } });
    const list = [r("p", "playable", 3.9, 1), r("none", "strong", null, 2), r("b", "strong", 4.2, 3), r("a", "strong", 4.1, 9), r("tie", "strong", 4.1, 4)];
    expect(list.sort(pageOrder).map((x) => x.id)).toEqual(["tie", "a", "b", "none", "p"]);
  });

  const data = getRecommendedBoards();
  const db = getMetaDatabase();

  it("the saved set's page: rated boards only, one tile each, tiers in order, best average place first within a tier, no statistic", () => {
    const records = db?.records ?? [];
    const page = boardsPage(data?.boards ?? [], records);
    expect(page.mains.length).toBeGreaterThan(0);
    for (const tile of page.tiles) expect(TILE_KEYS).toEqual(expect.arrayContaining(Object.keys(tile)));
    expect(JSON.stringify(page.tiles)).not.toMatch(STAT);
    expect(page.tiles.map((t) => t.cardId).sort()).toEqual(page.boards.map((x) => x.id).sort());
    // Tiers in page order, and within one the internal average place, best first, then rank (read here, never sent).
    const byId = new Map(records.map((r) => [r.id, r]));
    const key = (t: (typeof page.tiles)[number]) => [STRENGTH_ORDER.indexOf(t.tier), byId.get(t.id)?.numbers.avgPlace ?? Infinity, byId.get(t.id)?.rank ?? 0];
    for (let i = 1; i < page.tiles.length; i++) {
      const [ta, pa, ra] = key(page.tiles[i - 1]);
      const [tb, pb, rb] = key(page.tiles[i]);
      expect(ta < tb || (ta === tb && (pa < pb || (pa === pb && ra < rb))), `${page.tiles[i - 1].id} before ${page.tiles[i].id}`).toBe(true);
    }
    // The same page whatever order the boards and comps come in.
    const again = boardsPage((data?.boards ?? []).slice().reverse(), records.slice().reverse());
    expect(again.mains).toEqual(page.mains);
    expect(again.tiles.map((t) => t.id)).toEqual(page.tiles.map((t) => t.id));
    // Only rated boards show, and a tile's tier is its board's label.
    const strength = new Map((data?.boards ?? []).map((x) => [x.id, x.strength]));
    for (const t of page.tiles) expect(strength.get(t.cardId!)).toBe(t.tier);
    // A main board's tile is found by its versions' words too (the grid shows main boards only).
    for (const b of page.boards.filter((x) => x.variants.length > 0)) {
      const main = page.tiles.find((t) => t.cardId === b.id)!;
      for (const id of b.variants) expect(main.search, `${b.id} finds ${id}`).toContain(page.boards.find((x) => x.id === id)!.name.toLowerCase());
    }
  });

  it("a lesson's board picture gets no popularity, strength or tips", () => {
    const board = data?.boards[0];
    expect(board).toBeDefined();
    const picture = pictureBoard(board!);
    expect(Object.keys(picture).sort()).toEqual(["carry", "difficulty", "id", "level", "name", "pieces", "steps", "traits"]);
    // Items carry their own game stats ("stats": [{ key: "AD" }]); those are item facts, not board statistics.
    expect(JSON.stringify(picture)).not.toMatch(STAT);
  });
});

describe("each shown board's tier (owner, 2026-11-19: every version by its own numbers)", () => {
  it("the tile's tier (its comp) and the panel's chip (its board) agree for every shown board and version", () => {
    const data = getRecommendedBoards();
    const db = getMetaDatabase();
    const page = boardsPage(data?.boards ?? [], db?.records ?? []);
    for (const board of page.boards) {
      expect(["strong", "playable", "niche"]).toContain(board.strength);
      const tile = page.tiles.find((t) => t.cardId === board.id);
      if (tile) expect(tile.tier).toBe(board.strength);
    }
    // No board too weak for Niche, or with no numbers, reaches the page, as a main board or a version.
    const shown = new Set(page.boards.map((b) => b.id));
    for (const board of data?.boards ?? []) if (board.strength === "weak" || board.strength === "unrated") expect(shown.has(board.id)).toBe(false);
  });
});
