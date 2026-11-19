import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { boardsPage, getMetaDatabase } from "@/lib/boards/database";
import { guidedLayout } from "@/lib/boards/positioning-text";
import { itemsCarryId } from "@/lib/boards/present";

/*
 * The positioning board's spots (lib/boards/positioning-text): every unit's
 * hex and role from its layout, on every shown board. The guided board shows
 * no per-unit reason lines and no divers layout (owner, 2026-11-16), and the
 * 3-step build gave way to the Early / Mid / Late boards (2026-11-18), so the
 * payload carries none of them.
 */

describe("every shown board's spots", () => {
  const data = getRecommendedBoards();
  const db = getMetaDatabase();
  const shown = data && db ? boardsPage(data.boards, db.records).boards : [];

  it("place every unit once, on one hex", () => {
    expect(shown.length).toBeGreaterThan(0);
    for (const b of shown) {
      const guide = guidedLayout(b);
      expect(guide.units.map((u) => u.piece).sort((x, y) => x - y), b.id).toEqual(b.pieces.map((_, i) => i));
      for (const u of guide.units) expect(u.hexes, b.id).toHaveLength(1);
      expect(Object.keys(guide).sort(), b.id).toEqual(["side", "units"]);
    }
  });

  it("name the same carry as the Items list's Carry mark", () => {
    for (const b of shown) {
      const guide = guidedLayout(b);
      const carry = guide.units.find((u) => u.role === "carry");
      expect(carry ? b.pieces[carry.piece].unit.id : null, b.id).toBe(itemsCarryId(b.pieces, b.carry.unit.id));
    }
  });
});
