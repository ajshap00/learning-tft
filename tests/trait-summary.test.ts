import { describe, expect, it } from "vitest";
import { tidyTraitSummary } from "@/lib/sets/trait-steps";

describe("tidyTraitSummary", () => {
  it("sets apart labels that run into the value before them, using unit names for labels of several words", () => {
    const raw = "Summoners empower their summons. Alpha: +30% Health Beta: +20% Damage Big Gamma: +45% Damage Delta: +4 Plant Attacks";
    expect(tidyTraitSummary(raw, ["Big Gamma", "Delta"])).toBe(
      "Summoners empower their summons. Alpha: +30% Health · Beta: +20% Damage · Big Gamma: +45% Damage · Delta: +4 Plant Attacks",
    );
  });

  it("takes one capitalised word as the label when no unit name fits", () => {
    expect(tidyTraitSummary("Hits shred and sunder. Shred: Reduce Magic Resist Sunder: Reduce Armor")).toBe(
      "Hits shred and sunder. Shred: Reduce Magic Resist · Sunder: Reduce Armor",
    );
  });

  it("leaves text without run-together labels alone", () => {
    for (const text of ["Your team gains 12 Armor and Magic Resist.", "Note: this one is a sentence. Then: another.", ""]) {
      expect(tidyTraitSummary(text, ["Note"])).toBe(text);
    }
  });
});
