import { describe, expect, it } from "vitest";
import type { NoteStep, StageKey } from "@/lib/boards/notes";
import type { TipInput, TipUnit } from "@/lib/boards/tips";
import { boardPath, carryComponents, carryDamage, checkWhen, contestFact, openerTraits, planOf, whenBox, type TraitMember, type WhenContext, type WhenItem } from "@/lib/boards/when";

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
  it("writes the fast 9 lines of a board with no opener trait: plan, any strong opener; health and gold, items that don't fit", () => {
    const nine = ctx({}, { style: { kind: "fast-level", level: 9 }, carryId: "G", notes: undefined });
    const nineHeld = { ...nine, heldItems: [{ item: "staff", holder: "G" }, { item: "wand", holder: "G" }] };
    expect(texts(nineHeld)).toEqual({
      play: ["You can safely reach level 9 with gold left to spend.", "Any strong AP opener works; the carry's items matter more than traits."],
      skip: ["Your health or gold is too low to push for level 9.", "Your items don't fit: this board needs Rods and Tears for its carry."],
    });
    expect(checkWhen(nineHeld, whenBox(nineHeld))).toEqual([]);
  });

  it("bolds the condition and links each glossary word once", () => {
    const box = whenBox(ctx());
    expect(box.play[1].lead).toEqual(["Any strong ", { term: "AP", text: "AP" }, " ", { term: "opener", text: "opener" }, " works"]);
    expect(box.play[1].rest).toEqual(["; the carry's items matter more than traits."]);
    expect(box.skip.map((l) => l.kind)).toEqual(["health", "misfit"]);
  });

  it("says fast 8 with the carry; a two-rival contest line only fills an otherwise short skip list", () => {
    const c = ctx({}, { early: [{ ...u("H", 1), holdsItems: true }] });
    expect(texts(c)).toEqual({
      play: ["You can reach level 8 with enough gold to roll for Unit E.", "Any strong AP opener works; the carry's items matter more than traits."],
      // The misfit line fills the second slot; the 4-cost 2-star's two-rival line would only fill an empty one.
      skip: ["Your health or gold is too low to reach level 8 and roll.", "Your items don't fit: this board needs Rods and Tears for its carry."],
    });
    expect(checkWhen(c, whenBox(c))).toEqual([]);
    const bare = ctx({ heldItems: [] }, { early: [] });
    expect(texts(bare).skip).toEqual(["Your health or gold is too low to reach level 8 and roll.", "Two other players are already going for Unit E."]);
  });

  // The owner's three cases (2026-11-16) in made-up units: the rule, not the names, decides.
  describe("the path from an opener", () => {
    const trait = (id: string, name: string, breakpoints: number[], members: number) => ({ id, name, breakpoints, members });
    const traits = [trait("wood", "Wood", [3, 5], 6), trait("guard", "Guard", [2, 4], 5), trait("thorn", "Thorn", [2, 4], 4), trait("exec", "Exec", [2, 3], 3), trait("spry", "Spry", [3, 5], 4), trait("bounty", "Bounty", [1], 1)];
    const unit = (id: string, cost: number, traitIds: string[], stars = 1): TipUnit => ({ id, name: `Unit ${id}`, cost, stars, traitIds });
    // Set members: Wood opens from four cheap units (two of them deal damage); Guard is a tank trait;
    // Thorn opens from cheap units; Exec has one cheap unit, so nobody opens with it.
    const sets: Record<string, [string, number, boolean][]> = {
      wood: [["w1", 1, false], ["w2", 1, true], ["w3", 2, true], ["w4", 2, false], ["w5", 4, false], ["w6", 5, false]],
      guard: [["g1", 1, true], ["g2", 2, true], ["g3", 3, false], ["g4", 4, true], ["g5", 5, true]],
      thorn: [["v1", 1, false], ["t2", 1, true], ["t3", 2, false], ["Z", 3, false]],
      exec: [["y1", 2, false], ["Z", 3, false], ["e4", 4, false]],
      spry: [["v1", 1, false], ["s2", 2, false], ["s3", 3, true], ["s4", 5, false]],
      bounty: [["K", 5, false]],
    };
    const tanks = new Set(Object.values(sets).flat().filter(([, , tank]) => tank).map(([id]) => id));
    const pathCtx = (input: Partial<TipInput>, held: { item: string; holder: string }[], definingTraitId: string) =>
      ctx(
        {
          definingTraitId,
          heldItems: held,
          traitMembers: (id) => (sets[id] ?? []).map(([uid, cost]): TraitMember => ({ id: uid, name: `Unit ${uid}`, cost })),
          roleOf: (id) => (tanks.has(id) ? { damage: "magic", job: "tank" } : { damage: id === "K" ? "attack" : "magic", job: "caster" }),
        },
        { traits, notes: undefined, ...input },
      );

    it("names the opener trait one early unit leads in through, with an opener of the carry's damage type as the fallback (a late carry on items)", () => {
      // Like Elderwood Draven: one early unit stays and carries Wood (on at 3 in the final board) and Guard (a tank trait).
      const board = [unit("w3", 2, ["wood", "guard"]), unit("w5", 4, ["wood"]), unit("w6", 5, ["wood"]), unit("g4", 4, ["guard"]), unit("K", 5, ["bounty"])];
      const c = pathCtx({ board, carryId: "K", style: { kind: "fast-level", level: 9 }, early: [unit("x1", 1, []), unit("w3", 2, ["wood", "guard"]), unit("x2", 2, [])] }, [{ item: "blade", holder: "K" }, { item: "string", holder: "K" }], "wood");
      expect(boardPath(c)).toEqual({ kind: "trait", trait: { id: "wood", name: "Wood", carryHasIt: false }, damage: "attack", alternative: true });
      // Guard: a tank trait one leading unit cannot switch on is no opener.
      expect(openerTraits(c).map((x) => x.id)).toEqual(["wood"]);
      expect(texts(c).play[1]).toBe("Ideal: a Wood opener; an attack damage opener with the right items can work.");
      expect(checkWhen(c, whenBox(c))).toEqual([]);
    });

    it("says any strong opener of the carry's damage type works when only a tank trait or an incidental pair leads in", () => {
      // Like Vanguard Alune: the defining Guard trait (on at 4) has one cheap unit that stays; that is not a path.
      const board = [unit("g1", 1, ["guard"]), unit("g3", 3, ["guard"]), unit("g4", 4, ["guard"]), unit("g5", 5, ["guard"]), unit("w1", 1, ["wood"]), unit("w6", 5, ["wood"]), unit("G", 5, [])];
      const c = pathCtx({ board, carryId: "G", style: { kind: "fast-level", level: 9 }, early: [unit("g1", 1, ["guard"]), unit("x1", 1, []), unit("x2", 2, [])] }, [{ item: "staff", holder: "G" }, { item: "wand", holder: "G" }], "guard");
      expect(boardPath(c)).toEqual({ kind: "item", trait: null, damage: "magic", alternative: false });
      expect(texts(c).play[1]).toBe("Any strong AP opener works; Guard units aren't needed early.");
      // An item-path line names no opener trait.
      expect(whenBox(c).play[1].text).not.toMatch(/\b(Guard|Wood) opener/);
      expect(checkWhen(c, whenBox(c))).toEqual([]);
    });

    it("names an early carry with its own trait a cheap final unit shares, not a trait nobody opens with", () => {
      // Like Sprykin Azir: a 3-cost carry the plan plays early and rolls to 3 stars; Thorn (with a 1-cost unit) is its own
      // trait; Exec is too (and an early unit has it) but only one cheap unit carries it; Spry leads in by one more unit.
      const board = [unit("v1", 1, ["thorn", "spry"]), unit("s2", 2, ["spry"], 3), unit("s3", 3, ["spry"]), unit("Z", 3, ["thorn", "exec"], 3), unit("e4", 4, ["exec"])];
      const stages = { "1-2": [], "3": [], "4": [{ do: "roll" as const, level: 7, for: [{ unit: "Z", stars: 3 }] }], "5+": [] };
      const c = pathCtx(
        { board, carryId: "Z", style: { kind: "reroll", carryCost: 3 }, rollLevel: 7, early: [unit("y1", 2, ["exec"]), unit("x1", 1, []), { ...unit("Z", 3, ["thorn", "exec"]), holdsItems: true }], notes: { pattern: "reroll-3", stages, holders: [], units: [] } },
        [{ item: "staff", holder: "Z" }, { item: "wand", holder: "Z" }],
        "spry",
      );
      expect(boardPath(c)).toMatchObject({ kind: "carry", trait: { id: "thorn", name: "Thorn", carryHasIt: true } });
      expect(openerTraits(c).map((x) => x.id)).not.toContain("exec");
      expect(texts(c).play).toEqual(["You can stay at level 7 and roll there for Unit Z.", "Ideal: early Unit Z copies or a Thorn opener."]);
      expect(checkWhen(c, whenBox(c))).toEqual([]);
    });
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
      play: ["You can stay at level 7 and roll there for Unit D.", "Ideal: early Unit D copies holding attack damage items from the start."],
      skip: ["Your health is too low to wait for Unit D copies.", "Another player is already going for Unit D."],
    });
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("names a required emblem as a third play line", () => {
    const c = ctx({ emblemRequired: ["badge"] });
    expect(texts(c).play).toEqual(["You can reach level 8 with enough gold to roll for Unit E.", "You have a Wide Emblem.", "Any strong AP opener works; the carry's items matter more than traits."]);
    expect(checkWhen(c, whenBox(c))).toEqual([]);
  });

  it("says no item type when role and components disagree or are close", () => {
    expect(carryDamage(ctx())).toBe("magic");
    expect(carryDamage(ctx({ heldItems: [{ item: "blade", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    expect(carryDamage(ctx({ heldItems: [{ item: "mixed", holder: "E" }, { item: "string", holder: "E" }] }))).toBeNull();
    const none = ctx({ heldItems: [{ item: "mixed", holder: "E" }] }, { early: [] });
    // No damage type: the item-path line names none.
    expect(texts(none).play).toEqual(["You can reach level 8 with enough gold to roll for Unit E.", "Any strong opener works; the carry's items matter more than traits."]);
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
    const opener = { ...box, play: [box.play[0], { kind: "opener" as const, text: "You have an attack damage opener.", lead: ["You have an attack damage opener."], rest: [] }] };
    expect(checkWhen(c, opener)).toEqual(expect.arrayContaining([expect.stringMatching(/item-path line that does not say any strong opener works/)]));
    const wrong = { ...box, skip: [box.skip[0], { kind: "misfit" as const, text: "Your items don't fit: this board needs Swords and Bows for its carry.", lead: ["Your items don't fit"], rest: [": this board needs Swords and Bows for its carry."] }] };
    expect(checkWhen(c, wrong)).toEqual(expect.arrayContaining([expect.stringMatching(/not the carry's components/)]));
  });
});
