import { describe, expect, it } from "vitest";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { baseName, getCatalog, type UnitView } from "@/lib/sets/catalog";
import { pickShowcase } from "@/lib/sets/showcase";

const setNumber = currentSetNumber();
const catalog = getCatalog(getSetLookup(setNumber)!);
const marker = `Set${setNumber}`;

describe("landing backdrop showcase", () => {
  const picked = pickShowcase(catalog.units, 8, marker);

  it("shows each champion and each picture once", () => {
    expect(picked.length).toBe(8);
    const names = picked.map((u) => baseName(u.name));
    const files = picked.map((u) => u.splashUrl?.split("/").pop());
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(files).size).toBe(files.length);
  });

  it("mixes costs 2 to 5, current-set art only", () => {
    expect(picked.every((u) => u.cost >= 2 && u.splashUrl?.includes(marker))).toBe(true);
    expect(new Set(picked.map((u) => u.cost)).size).toBeGreaterThanOrEqual(3);
  });

  it("drops forms of one champion that share a picture, even under different names", () => {
    const base = catalog.units.find((u) => u.cost >= 2 && u.splashUrl?.includes(marker))!;
    const twin: UnitView = { ...base, id: `${base.id}-twin`, name: `${base.name} (Form)` };
    const copy: UnitView = { ...base, id: `${base.id}-copy`, name: "Someone Else" };
    const out = pickShowcase([base, twin, copy], 3, marker);
    expect(out).toHaveLength(1);
  });
});
