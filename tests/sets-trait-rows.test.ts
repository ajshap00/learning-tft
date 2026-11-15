import { describe, expect, it } from "vitest";
import type { TraitView, UnitView } from "@/lib/sets/catalog";
import { traitRows } from "@/lib/sets/trait-rows";

describe("traitRows", () => {
  // Nine one-unit traits (shown gold, so first) and one two-unit trait whose first step is reached.
  const trait = (id: string, breakpoints: number[]): TraitView => ({ id, name: id, iconUrl: null, breakpoints, summary: "", steps: [], unitIds: [] });
  const uniques = Array.from({ length: 9 }, (_, i) => trait(`unique${i}`, [1]));
  const pair = trait("pair", [2, 4]);
  const off = trait("off", [3, 5]);
  const unit = (id: string, traits: TraitView[]) => ({ id, name: id, traits: traits.map((t) => ({ id: t.id, name: t.name, iconUrl: null })) }) as unknown as UnitView;
  const fielded = [...uniques.map((t, i) => unit(`u${i}`, i < 2 ? [t, pair, off] : [t])), unit("x", [])];

  it("never cuts a switched-on trait, however low the limit: only inactive rows are cut", () => {
    const rows = traitRows(fielded, [...uniques, pair, off], [], 8);
    expect(rows.filter((t) => t.active).map((t) => t.id).sort()).toEqual([...uniques.map((t) => t.id), "pair"].sort());
    expect(rows.some((t) => t.id === "off")).toBe(false);
  });

  it("fills up to the limit with inactive rows, last", () => {
    const rows = traitRows(fielded.slice(0, 2), [...uniques, pair, off], [], 4);
    expect(rows.map((t) => t.id)).toEqual(["unique0", "unique1", "pair", "off"]);
    expect(traitRows(fielded.slice(0, 2), [...uniques, pair, off], [], 3).map((t) => t.id)).toEqual(["unique0", "unique1", "pair"]);
  });
});
