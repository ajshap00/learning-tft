import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import { carryComponents, carryDamage, checkWhen, contestFact, openerOf, planOf, whenBox, type WhenContext, type WhenItem } from "@/lib/boards/when";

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
  style: { kind: "fast-level", level: 8, carryCost: 4 },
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
  style: { kind: "reroll", carryCost: 3 },
  rollLevel: 7,
  early: [{ ...D, stars: 1, holdsItems: true }],
  notes: { pattern: "reroll-3", stages: { "1-2": [], "3": [], "4": [{ do: "roll", level: 7, at: "4-1", for: [{ unit: "D", stars: 3 }] }], "5+": [] }, holders: [], units: [] },
};
const texts = (c: WhenContext) => {
  const box = whenBox(c);
  return { play: box.play.map((l) => l.text), skip: box.skip.map((l) => l.text) };
};

describe("whenBox", () => {
  it("writes the owner's fast 9 lines: plan, opener; health and gold, items that don't fit by component", () => {
    const nine = ctx({}, { style: { kind: "fast-level", level: 9 }, carryId: "G", notes: undefined });
    const nineHeld = { ...nine, heldItems: [{ item: "staff", holder: "G" }, { item: "wand", holder: "G" }] };
    expect(texts(nineHeld)).toEqual({
      play: ["You can safely reach level 9 with gold left to spend.", "You have a strong AP opener that turns into this board easily."],
      skip: ["Your health or gold is too low to push for level 9.", "Your items don't fit: this board needs Rods and Tears for its carry."],
    });
    expect(checkWhen(nineHeld, whenBox(nineHeld))).toEqual([]);
  });

  it("bolds the condition and links each glossary word once", () => {
    const box = whenBox(ctx());
    expect(box.play[1].lead).toEqual(["You have a strong ", { term: "AP", text: "AP" }, " ", { term: "opener", text: "opener" }]);
    expect(box.play[1].rest).toEqual([" that turns into this board easily."]);
    expect(box.skip.map((l) => l.kind)).toEqual(["health", "misfit"]);
  });

  it("says fast 8 with the carry; a two-rival contest line only fills an otherwise short skip list", () => {
    const c = ctx({}, { early: [{ ...u("H", 1), holdsItems: true }] });
    expect(texts(c)).toEqual({
      play: ["You can reach level 8 with enough gold to roll for Unit E.", "You have a strong AP opener that turns into this board easily."],
      // The misfit line fills the second slot; the 4-cost 2-star's two-rival line would only fill an empty one.
      skip: ["Your health or gold is too low to reach level 8 and roll.", "Your items don't fit: this board needs Rods and Tears for its carry."],
    });
    expect(checkWhen(c, whenBox(c))).toEqual([]);
    const bare = ctx({ heldItems: [] }, { early: [] });
    expect(texts(bare).skip).toEqual(["Your health or gold is too low to reach level 8 and roll.", "Two other players are already going for Unit E."]);
  });

  it("names the opener by trait: most early units share it and it stays on, else the board's defining trait, else the damage type", () => {
    const trait = (id: string, name: string, breakpoints = [2, 4]) => ({ id, name, breakpoints, members: 6 });
    const tagged = (unit: TipUnit, traitIds: string[]) => ({ ...unit, traitIds });
    const board = [tagged(A, ["wolf", "seer"]), tagged(C, ["wolf"]), tagged(E, ["wolf", "seer"]), tagged(G, ["seer"])];
    const early = [tagged(A, ["wolf", "seer"]), tagged(u("H", 1), ["wolf", "mage"]), tagged(u("I", 1), ["mage"])];
    const traits = [trait("wolf", "Wolfpack"), trait("seer", "Seer"), trait("mage", "Mage")];
    const c = ctx({ definingTraitId: "seer" }, { board, early, traits });
    // Wolfpack: two early units, and on in the final board; Mage has two early units too but is off in the final board.
    expect(openerOf(c)).toEqual({ kind: "trait", traitId: "wolf", name: "Wolfpack", from: "early" });
    const box = whenBox(c);
    expect(box.play[1].text).toBe("You have a Wolfpack opener that turns into this board easily.");
    expect(box.play[1].lead).toEqual(["You have a ", { term: "trait:wolf", text: "Wolfpack" }, " ", { term: "opener", text: "opener" }]);
    expect(checkWhen(c, box)).toEqual([]);
    // No trait two early units share: the defining trait, when it is on.
    const lone = ctx({ definingTraitId: "seer" }, { board, early: [tagged(A, ["seer"])], traits });
    expect(openerOf(lone)).toEqual({ kind: "trait", traitId: "seer", name: "Seer", from: "name" });
    expect(whenBox(lone).play[1].text).toBe("You have a Seer opener that turns into this board easily.");
    // Neither: the carry's damage type.
    expect(openerOf(ctx({ definingTraitId: null }, { board, early: [], traits }))).toEqual({ kind: "damage", damage: "magic" });
    // A defining trait that is off in the final board is skipped.
    expect(openerOf(ctx({ definingTraitId: "mage" }, { board, early: [], traits }))).toEqual({ kind: "damage", damage: "magic" });
  });

  it("names the carry's two most needed damage components, in short plural names", () => {
    expect(carryComponents(ctx())).toEqual(["Rod", "Tear"]);
    const gloves = ctx({ heldItems: [{ item: "string", holder: "E" }, { item: "string", holder: "E" }, { item: "staff", holder: "E" }] });
    expect(carryComponents(gloves)).toEqual(["Bow", "Gloves", "Rod"]);
    expect(whenBox(gloves).skip.find((l) => l.kind === "misfit")?.text).toBe("Your items don't fit: this board needs Bows and Gloves for its carry.");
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
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("says no item type when role and components disagree or are close", () => {
    expect(carryDamage(ctx())).toBe("magic");
    expect(carryDamage(ctx({ heldItems: [{ item: "blade", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    expect(carryDamage(ctx({ heldItems: [{ item: "mixed", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    const none = ctx({ heldItems: [{ item: "mixed", holder: "E" }] }, { early: [] });
    expect(whenBox(none).play.map((l) => l.kind)).toEqual(["plan"]);
  });

  it("gives a tank carry holding defensive components tank items", () => {
    const vest = part("vest", "Vest", ["Armor"]);
    const belt = part("belt", "Belt", ["Health"]);
    const plate = done("plate", "Plate", ["vest", "belt"]);
    const c = ctx({ item: (id) => ({ ...items, vest, belt, plate })[id] ?? null, heldItems: [{ item: "plate", holder: "T" }, { item: "plate", holder: "T" }] }, { board: [A, { ...u("T", 4) }, G], carryId: "T", early: [] });
    expect(carryDamage(c)).toBe("tank");
    // A tank carry has no damage opener; its misfit line names its defensive components.
    expect(whenBox(c).play.some((l) => l.kind === "opener")).toBe(false);
    expect(texts(c).skip).toContain("Your items don't fit: this board needs Vests and Belts for its carry.");
    expect(checkWhen(c, whenBox(c))).toEqual([]);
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

  it("rejects a third section, long lines, the wrong opener and a misfit line without the carry's components", () => {
    expect(checkWhen(c, { ...box, decide: [] } as never)).toContain("box sections are decide,play,skip, not play and skip");
    expect(checkWhen(c, withLine("This line has far too many words in it to scan quickly during a short look at it."))).toEqual([expect.stringMatching(/over 15 words/)]);
    const opener = { ...box, play: [box.play[0], { kind: "opener" as const, text: "You have a strong attack damage opener that turns into this board easily.", lead: ["You have a strong attack damage opener that turns into this board easily."], rest: [] }] };
    expect(checkWhen(c, opener)).toEqual(expect.arrayContaining([expect.stringMatching(/not the board's opener/)]));
    const wrong = { ...box, skip: [box.skip[0], { kind: "misfit" as const, text: "Your items don't fit: this board needs Swords and Bows for its carry.", lead: ["Your items don't fit"], rest: [": this board needs Swords and Bows for its carry."] }] };
    expect(checkWhen(c, wrong)).toEqual(expect.arrayContaining([expect.stringMatching(/not the carry's components/)]));
  });
});
