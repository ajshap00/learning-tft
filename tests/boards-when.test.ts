import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import { carryDamage, checkWhen, contestFact, openerDamage, planOf, whenBox, type WhenContext, type WhenItem } from "@/lib/boards/when";

const u = (id: string, cost: number, stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds: [] });
const A = u("A", 1);
const C = u("C", 2, 3);
const D = u("D", 3, 3);
const E = u("E", 4);
const G = u("G", 5);

const part = (id: string, name: string, stats: string[]): WhenItem => ({ id, name, component: true, parts: [], stats, lean: null });
const done = (id: string, name: string, parts: [string, string], lean: WhenItem["lean"] = null): WhenItem => ({ id, name, component: false, parts, stats: [], lean });
const items: Record<string, WhenItem> = {
  rod: part("rod", "Rod", ["AP"]),
  tear: part("tear", "Tear", ["ManaRegen"]),
  sword: part("sword", "Sword", ["AD"]),
  bow: part("bow", "Bow", ["AS"]),
  gloves: part("gloves", "Gloves", ["CritChance"]),
  staff: done("staff", "Big Staff", ["rod", "rod"], "magic"),
  wand: done("wand", "Wand", ["rod", "tear"], "magic"),
  blade: done("blade", "Big Blade", ["sword", "sword"], "attack"),
  string: done("string", "Long Bow", ["bow", "gloves"], "attack"),
  mixed: done("mixed", "Mixed", ["rod", "bow"]),
  badge: { id: "badge", name: "Wide Emblem", component: false, parts: [], stats: [], lean: null },
};
const damage: Record<string, "attack" | "magic" | "hybrid"> = { A: "magic", C: "magic", D: "attack", E: "magic", G: "magic", H: "attack", T: "magic" };

const fastStages = (): Record<StageKey, NoteStep[]> => ({
  "1-2": [{ do: "level", to: 4, at: "2-1" }],
  "3": [{ do: "level", to: 6, at: "3-2" }],
  "4": [{ do: "level", to: 8, at: "4-2" }, { do: "roll", level: 8, at: "4-2", for: [{ unit: "E", stars: 2 }] }],
  "5+": [{ do: "level", to: 9, at: "5-2" }],
});
const tipInput = (over: Partial<TipInput> = {}): TipInput => ({
  board: [A, C, E, G],
  carryId: "E",
  style: { raw: "4-Cost Fast 8", kind: "fast-level", level: 8, carryCost: 4 },
  rollLevel: null,
  early: [{ ...A, holdsItems: true }, u("H", 1)],
  upgrades: [],
  traits: [],
  shopOdds: null,
  copiesForThreeStar: 9,
  maxInterestGold: 50,
  notes: { pattern: "fast-8-9", stages: fastStages(), holders: [], units: [] },
  ...over,
});
const ctx = (over: Partial<WhenContext> = {}, input: Partial<TipInput> = {}): WhenContext => ({
  tipInput: tipInput(input),
  item: (id) => items[id] ?? null,
  roleOf: (id) => (damage[id] ? { damage: damage[id], job: id === "T" ? "tank" : "caster" } : undefined),
  heldItems: [
    { item: "staff", holder: "E" },
    { item: "wand", holder: "E" },
  ],
  pool: [30, 25, 18, 10, 9],
  copiesToUpgrade: 3,
  emblemRequired: [],
  ...over,
});
const reroll: Partial<TipInput> = {
  board: [A, D, E, G],
  carryId: "D",
  style: { raw: "3-Cost Reroll", kind: "reroll", carryCost: 3 },
  rollLevel: 7,
  early: [{ ...D, stars: 1, holdsItems: true }],
  notes: { pattern: "reroll-3", stages: { "1-2": [], "3": [], "4": [{ do: "roll", level: 7, at: "4-1", for: [{ unit: "D", stars: 3 }] }], "5+": [] }, holders: [], units: [] },
};
const texts = (c: WhenContext) => {
  const box = whenBox(c);
  return { play: box.play.map((l) => l.text), skip: box.skip.map((l) => l.text) };
};

describe("whenBox", () => {
  it("writes the owner's fast 9 lines: plan, opener; health and gold, items that don't fit", () => {
    const nine = ctx({}, { style: { raw: "Fast 9", kind: "fast-level", level: 9 }, carryId: "G", notes: undefined });
    const nineHeld = { ...nine, heldItems: [{ item: "staff", holder: "G" }, { item: "wand", holder: "G" }] };
    expect(texts(nineHeld)).toEqual({
      play: ["You can safely reach level 9 with gold left to spend.", "You have a strong AP opener that turns into this board easily."],
      skip: ["Your health or gold is too low to push for level 9.", "Your items don't fit (you have attack damage items, not AP)."],
    });
    expect(checkWhen(nineHeld, whenBox(nineHeld))).toEqual([]);
  });

  it("bolds the condition and links each glossary word once", () => {
    const box = whenBox(ctx());
    expect(box.play[1].lead).toEqual(["You have a strong ", { term: "AP", text: "AP" }, " ", { term: "opener", text: "opener" }]);
    expect(box.play[1].rest).toEqual([" that turns into this board easily."]);
    // AP was linked in the play list, so the skip list's AP stays plain.
    expect(box.skip[1].rest).toEqual([" (you have ", { term: "AD", text: "attack damage" }, " items, not AP)."]);
  });

  it("says fast 8 with the carry, and names component examples when no opener fits", () => {
    const c = ctx({}, { early: [{ ...u("H", 1), holdsItems: true }] });
    expect(texts(c)).toEqual({
      play: ["You can reach level 8 with enough gold to roll for Unit E.", "Your early items are AP items (Rod, Tear)."],
      // Nothing else fills the skip list, so the 4-cost 2-star's two-rival line does.
      skip: ["Your health or gold is too low to reach level 8 and roll.", "Two other players are already going for Unit E."],
    });
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("gives a reroll board its level, its health line and a contest line (one rival hurts a 3-star)", () => {
    const c = ctx({ heldItems: [{ item: "blade", holder: "D" }, { item: "string", holder: "D" }] }, reroll);
    expect(planOf(c)).toEqual({ kind: "reroll", level: 7 });
    expect(texts(c)).toEqual({
      play: ["You find early copies of Unit D and can roll at level 7.", "You have a strong attack damage opener that turns into this board easily."],
      skip: ["Your health is too low to wait for Unit D copies.", "Another player is already going for Unit D."],
    });
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("names a required emblem as a third play line", () => {
    const c = ctx({ emblemRequired: ["badge"] });
    expect(texts(c).play).toEqual(["You can reach level 8 with enough gold to roll for Unit E.", "You have a Wide Emblem.", "You have a strong AP opener that turns into this board easily."]);
  });

  it("says no item type when role and components disagree or are close", () => {
    expect(carryDamage(ctx())).toBe("magic");
    expect(carryDamage(ctx({ heldItems: [{ item: "blade", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    expect(carryDamage(ctx({ heldItems: [{ item: "mixed", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    const none = ctx({ heldItems: [{ item: "mixed", holder: "E" }] }, { early: [] });
    expect(whenBox(none).skip.map((l) => l.kind)).toEqual(["health", "contest"]);
  });

  it("gives a tank carry holding defensive components tank items", () => {
    const vest = part("vest", "Vest", ["Armor"]);
    const belt = part("belt", "Belt", ["Health"]);
    const plate = done("plate", "Plate", ["vest", "belt"]);
    const c = ctx({ item: (id) => ({ ...items, vest, belt, plate })[id] ?? null, heldItems: [{ item: "plate", holder: "T" }, { item: "plate", holder: "T" }] }, { board: [A, { ...u("T", 4) }, G], carryId: "T", early: [] });
    expect(carryDamage(c)).toBe("tank");
    expect(texts(c).play[1]).toBe("Your early items are tank items (Vest, Belt).");
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("reads the opener from the early item holder, else most early units", () => {
    expect(openerDamage(ctx())).toBe("magic");
    expect(openerDamage(ctx({}, { early: [A, u("H", 1), { ...D, stars: 1 }] }))).toBe("attack");
    expect(openerDamage(ctx({}, { early: [A, u("H", 1)] }))).toBeNull();
  });

  it("judges contest by the star target", () => {
    expect(contestFact(ctx({}, { board: [u("Q", 3, 3), E] }), "Q")).toEqual({ stars: 3, need: 9, pool: 18, rivals: 1 });
    expect(contestFact(ctx(), "E")).toEqual({ stars: 2, need: 3, pool: 10, rivals: 2 });
    expect(contestFact(ctx({ pool: [] }), "E")).toBeNull();
  });
});

describe("checkWhen", () => {
  const c = ctx();
  const box = whenBox(c);
  const withLine = (text: string) => ({ ...box, skip: [...box.skip, { kind: "contest" as const, text, lead: [text], rest: [] }] });

  it("rejects rounds, gold amounts, copy counts and commit or pivot lines", () => {
    expect(checkWhen(c, withLine("Hold 50 gold, the interest cap, until 4-2."))).toEqual(expect.arrayContaining([expect.stringMatching(/names a round/), expect.stringMatching(/gold amount/)]));
    expect(checkWhen(c, withLine("Three 2-stars would use all 9 copies."))).toEqual(expect.arrayContaining([expect.stringMatching(/counts copies/)]));
    expect(checkWhen(c, withLine("If contested, pivot to another board."))).toEqual(expect.arrayContaining([expect.stringMatching(/commit or pivot/)]));
    expect(checkWhen(c, withLine("Top players rank it high on MetaTFT."))).toEqual(expect.arrayContaining([expect.stringMatching(/banned wording/)]));
    expect(checkWhen(c, withLine("No 2-star Unit E yet."))).toEqual(expect.arrayContaining([expect.stringMatching(/missing upgrade/)]));
    expect(checkWhen(c, withLine("Your gold is low. Skip it."))).toEqual(expect.arrayContaining([expect.stringMatching(/more than one sentence/)]));
  });

  it("rejects a third section, long lines and an item line with the wrong damage type", () => {
    expect(checkWhen(c, { ...box, decide: [] } as never)).toContain("box sections are decide,play,skip, not play and skip");
    expect(checkWhen(c, withLine("This line has far too many words in it to scan quickly during a short look at it."))).toEqual([expect.stringMatching(/over 15 words/)]);
    const opener = { ...box, play: [box.play[0], { kind: "opener" as const, text: "You have a strong attack damage opener that turns into this board easily.", lead: ["You have a strong attack damage opener that turns into this board easily."], rest: [] }] };
    expect(checkWhen(c, opener)).toEqual(expect.arrayContaining([expect.stringMatching(/opener is not the carry's damage type/)]));
    const wrong = { ...box, play: [box.play[0], { kind: "items" as const, text: "Your early items are attack damage items.", lead: ["Your early items are attack damage items."], rest: [] }] };
    expect(checkWhen(c, wrong)).toEqual(expect.arrayContaining([expect.stringMatching(/not the carry's damage type/)]));
  });
});
