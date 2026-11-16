import { describe, expect, it } from "vitest";
import details from "@/data/sets/18/set-details.json";
import { tidyTraitSteps } from "@/lib/sets/trait-steps";

describe("tidyTraitSteps", () => {
  it("merges two rows for the same count, saying each sentence once", () => {
    const steps = tidyTraitSteps("", [
      { units: 1, text: "Only one. They collect points." },
      { units: 1, text: "They collect points. Points give 0.2% more." },
      { units: 2, text: "Two together." },
    ]);
    expect(steps).toEqual([
      { units: 1, text: "Only one. They collect points. Points give 0.2% more." },
      { units: 2, text: "Two together." },
    ]);
  });

  it("labels team and trait-unit values and adds the stat to bare numbers", () => {
    expect(tidyTraitSteps("Your team gains Durability. Guards gain more.", [{ units: 2, text: "4% Durability or 20% Durability" }])[0].text).toBe(
      "Team: 4% Durability · Guards: 20% Durability",
    );
    expect(tidyTraitSteps("Your team gains Mana Regen, increased for Sages.", [{ units: 2, text: "1 Mana Regen | 3 Mana Regen" }])[0].text).toBe(
      "Team: 1 Mana Regen · Sages: 3 Mana Regen",
    );
    expect(tidyTraitSteps("Your team gains 12 Armor and Magic Resist. Wardens gain more.", [{ units: 2, text: "25" }])[0].text).toBe(
      "Wardens: 25 Armor and Magic Resist",
    );
    expect(tidyTraitSteps("Shifters gain Ability Power or Attack Damage, depending on which is higher.", [{ units: 2, text: "25%" }])[0].text).toBe(
      "25% Ability Power or Attack Damage",
    );
    expect(tidyTraitSteps("Each Spark grants Fae champions Attack Damage and Ability Power, and more.", [{ units: 2, text: "4.5% and 3% Heal." }])[0].text).toBe(
      "4.5% Attack Damage and Ability Power, 3% Heal.",
    );
  });

  it("starts a row that carries on from the one above", () => {
    const [, thing, effect] = tidyTraitSteps("", [
      { units: 1, text: "A tree" },
      { units: 2, text: "and the Protector" },
      { units: 3, text: "and grant a heal." },
    ]);
    expect(thing.text).toBe("Adds the Protector");
    expect(effect.text).toBe("Also grant a heal.");
  });

  it("leaves no fragment in the current set's trait steps", () => {
    for (const [id, trait] of Object.entries(details.traits) as [string, { summary?: string; steps?: { units: number; text: string }[] }][]) {
      const steps = tidyTraitSteps(trait.summary ?? "", trait.steps ?? []);
      const counts = steps.map((s) => s.units);
      expect(new Set(counts).size, `${id} repeats a count`).toBe(counts.length);
      for (const step of steps) {
        expect(step.text, `${id} has a bare number`).not.toMatch(/^[+-]?\d+(?:\.\d+)?%?$/);
        expect(step.text, `${id} starts with "and"`).not.toMatch(/^and\b/i);
        expect(step.text, `${id} has an unlabeled pair`).not.toMatch(/^\d[^|]*\s(?:or|\|)\s\d/);
      }
    }
  });
});
