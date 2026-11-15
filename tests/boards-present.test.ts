import { describe, expect, it } from "vitest";
import { getRecommendedBoards } from "@/lib/boards";
import { itemsCarryId, partsText, splitCondition, traitsForDetails } from "@/lib/boards/present";
import { isTankRole } from "@/lib/sets/roles";

describe("splitCondition", () => {
  it("splits at the first colon and keeps the words", () => {
    const s = splitCondition({ text: "You have a Recurve Bow: Draven's two main items need it." });
    expect(s).not.toBeNull();
    expect(partsText(s!.lead)).toBe("You have a Recurve Bow:");
    expect(partsText(s!.rest)).toBe(" Draven's two main items need it.");
  });

  it("keeps glossary terms whole", () => {
    const parts = ["You are ", { term: "win streak", text: "win streaking" }, " with health to spare: level first."];
    const s = splitCondition({ text: partsText(parts), parts })!;
    expect(s.lead[1]).toEqual({ term: "win streak", text: "win streaking" });
    expect(partsText(s.rest)).toBe(" level first.");
  });

  it("gives null with no separator", () => {
    expect(splitCondition({ text: "Nothing to split here." })).toBeNull();
    expect(splitCondition({ text: "Ends with a colon:" })).toBeNull();
  });

  it("rejoins to the exact words on every saved board", () => {
    const data = getRecommendedBoards();
    if (!data) return;
    for (const board of data.boards) {
      for (const line of [...board.when.play, ...board.when.skip]) {
        const s = splitCondition(line);
        if (s) expect(partsText([...s.lead, ...s.rest])).toBe(line.text);
      }
    }
  });
});

describe("traitsForDetails", () => {
  it("puts switched-on traits with steps first, then uniques, then the rest, keeping saved order", () => {
    const t = (name: string, active: boolean, breakpoints: number[]) => ({ name, active, breakpoints });
    const out = traitsForDetails([t("Unique", true, [1]), t("Vanguard", true, [2, 4, 6]), t("Off", false, [2, 4]), t("Fae", true, [2, 4])]);
    expect(out.map((x) => x.name)).toEqual(["Vanguard", "Fae", "Unique", "Off"]);
  });
});

describe("itemsCarryId (the Items panel's Carry chip)", () => {
  type Role = { damage: "attack" | "magic"; job: "tank" | "caster" | "marksman" };
  const piece = (id: string, job: Role["job"], kinds: ("offensive" | "defensive" | undefined)[]) => ({
    unit: { id, role: { damage: "magic" as const, job } },
    items: kinds.map((statKind) => (statKind ? { statKind } : {})),
  });

  it("keeps the board's carry when it is not a tank, or is a tank holding a damage item", () => {
    expect(itemsCarryId([piece("mage", "caster", ["offensive"]), piece("wall", "tank", ["defensive"])], "mage")).toBe("mage");
    expect(itemsCarryId([piece("wall", "tank", ["offensive", "defensive"]), piece("mage", "caster", ["offensive", "offensive"])], "wall")).toBe("wall");
  });

  it("moves the chip off a tank holding only tank items to the unit with the most damage items, first on a tie", () => {
    // An item with no stat kind (a mixed item like Crownguard) is not a damage item.
    const pieces = [piece("wall", "tank", ["defensive", "defensive", undefined]), piece("a", "caster", ["offensive", "defensive"]), piece("b", "caster", ["offensive", "offensive"]), piece("c", "marksman", ["offensive", "offensive"])];
    expect(itemsCarryId(pieces, "wall")).toBe("b");
  });

  it("gives no Carry when nobody holds a damage item: the tank stays a Tank", () => {
    expect(itemsCarryId([piece("wall", "tank", ["defensive", undefined, "defensive"])], "wall")).toBeNull();
  });

  it("on the saved boards, never marks a tank holding only tank items as Carry, and leaves every other board's carry alone", () => {
    const data = getRecommendedBoards();
    if (!data) return;
    for (const b of data.boards) {
      const chip = itemsCarryId(b.pieces, b.carry.unit.id);
      const tankOnly = isTankRole(b.carry.unit) && !b.carry.items.some((i) => i.statKind === "offensive");
      if (!tankOnly) expect(chip, b.id).toBe(b.carry.unit.id);
      else {
        expect(chip, b.id).not.toBe(b.carry.unit.id);
        if (chip) expect(b.pieces.find((p) => p.unit.id === chip)!.items.some((i) => i.statKind === "offensive"), b.id).toBe(true);
      }
    }
    // The audit's two cases (2026-11-15): Malphite's damage items are on Zyra; Hecarim's board has no damage holder.
    const malphite = data.boards.find((b) => b.id === "da-18-malphite");
    if (malphite) expect(malphite.pieces.find((p) => p.unit.id === itemsCarryId(malphite.pieces, malphite.carry.unit.id))?.unit.name).toBe("Zyra");
    const hecarim = data.boards.find((b) => b.id === "da-18-hecarim");
    if (hecarim) expect(itemsCarryId(hecarim.pieces, hecarim.carry.unit.id)).toBeNull();
  });
});
