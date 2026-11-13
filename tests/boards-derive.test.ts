import { describe, expect, it } from "vitest";
import { MAX_SHOWN_AUGMENTS, boardName, checkAugments, emblemTraits, shownAugments, lessonBoards, placeUnits, toBoardViews, unitEffects, whenContextOf, type MetaBoardsFile } from "@/lib/boards/derive";
import { loadBoardNotes } from "@/lib/boards";
import type { ItemView, TraitView } from "@/lib/sets/catalog";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import rules from "@/data/rules.json";
import { BUDGET, GLOSSARY_TERMS, checkCardLines, checkTips, wordCount, type PlayStep } from "@/lib/boards/tips";
import glossary from "@/content/glossary.json";
import { getRecommendedBoards, shownPatch } from "@/lib/boards";
import { WHEN_TERMS, checkWhen, contestFact, partDependency } from "@/lib/boards/when";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";

describe("board wording", () => {
  it("names a board by its top trait and carry, with a second trait when asked", () => {
    expect(boardName(["Alpha", "Beta"], "Hero")).toBe("Alpha with Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", true)).toBe("Alpha and Beta with Hero");
    expect(boardName([], "Hero")).toBe("Built around Hero");
  });

  it("lays out a board: sturdiest melee centred in front, ranged carry in a back corner", () => {
    const placed = placeUnits([
      { id: "m1", ranged: false, cost: 1 },
      { id: "r1", ranged: true, cost: 2 },
      { id: "m4", ranged: false, cost: 4 },
      { id: "carry", ranged: true, cost: 3, carry: true },
      { id: "m2", ranged: false, cost: 2 },
      { id: "r4", ranged: true, cost: 4 },
    ]);
    const at = Object.fromEntries(placed.map((p) => [p.unit.id, [p.row, p.col]]));
    expect(at).toEqual({ m4: [0, 3], m2: [0, 4], m1: [0, 2], carry: [3, 0], r4: [3, 1], r1: [3, 2] });
    // Same input, same board.
    expect(placeUnits([{ ranged: false, cost: 1 }, { ranged: true, cost: 2 }])).toEqual(placeUnits([{ ranged: false, cost: 1 }, { ranged: true, cost: 2 }]));
  });

  it("keeps rows in one block, puts a melee carry beside the tank and spills a full row", () => {
    const placed = placeUnits([
      { id: "tank", ranged: false, cost: 4 },
      { id: "carry", ranged: false, cost: 5, carry: true },
      { id: "r", ranged: true, cost: 1 },
    ]);
    const at = Object.fromEntries(placed.map((p) => [p.unit.id, [p.row, p.col]]));
    expect(at).toEqual({ tank: [0, 3], carry: [0, 2], r: [3, 3] });
    const many = placeUnits(Array.from({ length: 9 }, () => ({ ranged: false })));
    expect(many.filter((p) => p.row === 0).map((p) => p.col).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(many.filter((p) => p.row === 1).map((p) => p.col).sort()).toEqual([2, 3]);
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const cols = placeUnits(Array.from({ length: n }, () => ({ ranged: false }))).map((p) => p.col).sort((a, b) => a - b);
      expect(cols[cols.length - 1] - cols[0]).toBe(n - 1);
    }
  });
});


describe("what a unit's own trait or an emblem changes", () => {
  const trait = (id: string, name: string, summary: string, unitIds: string[], steps: TraitView["steps"] = []): TraitView => ({
    id, name, iconUrl: null, breakpoints: [1], summary, steps, unitIds,
  });
  const traits = [
    trait("big", "Huge", "Big One takes up 2 team slots and grants +2 to the Pack trait.", ["U1"]),
    trait("pack", "Pack", "Pack units hunt together.", ["U1", "U2", "U3"]),
    trait("odd", "Oddity", "Your team gains +1 max team size.", ["U4"]),
  ];
  const item = (name: string, description: string | null = null) => ({ id: name, name, description }) as unknown as ItemView;

  it("reads extra spaces and a trait bonus from the unit's own trait text", () => {
    expect(unitEffects({ name: "Big One", traits: [{ id: "big", name: "Huge" }, { id: "pack", name: "Pack" }] }, traits)).toEqual({ slots: 2, bonus: { pack: 1 }, unread: [] });
    // "+2 to Pack" on a unit that is not a Pack unit itself adds the full 2.
    expect(unitEffects({ name: "Big One", traits: [{ id: "big", name: "Huge" }] }, traits).bonus).toEqual({ pack: 2 });
    expect(unitEffects({ name: "Plain", traits: [{ id: "pack", name: "Pack" }] }, traits)).toEqual({ slots: 1, bonus: {}, unread: [] });
  });

  it("flags team-size text it cannot read instead of guessing", () => {
    expect(unitEffects({ name: "Odd", traits: [{ id: "odd", name: "Oddity" }] }, traits).unread).toEqual(["Oddity's text on Odd"]);
  });

  it("an emblem adds its trait unless the holder has it; an unknown emblem or a team-size item is flagged", () => {
    const holder = { name: "Holder", traits: [{ id: "pack", name: "Pack" }] };
    expect(emblemTraits(holder, [item("Huge Emblem")], traits)).toEqual({ gained: [{ id: "big", name: "Huge", iconUrl: null }], unread: [] });
    expect(emblemTraits(holder, [item("Pack Emblem")], traits)).toEqual({ gained: [], unread: [] });
    expect(emblemTraits(holder, [item("Nobody Emblem"), item("Cape", "Your team gains +1 max team size.")], traits).unread).toEqual([
      "Nobody Emblem on Holder",
      "Cape on Holder",
    ]);
  });
});

describe("boards from the set catalogue", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const catalog = getCatalog(lookup);
  const units = catalog.units;
  const cheapCarry = units.find((u) => u.cost === 1)!;
  const dearCarry = units.find((u) => u.cost === 5)!;
  const others = units.filter((u) => u.id !== cheapCarry.id && u.id !== dearCarry.id).slice(0, 6);
  const item = catalog.recipes[0];
  const file: MetaBoardsFile = {
    checkedOn: "2026-01-01",
    patch: "1.1",
    sources: [],
    boards: [
      {
        id: "dear",
        carry: dearCarry.id,
        units: [dearCarry, ...others].map((u) => ({ unit: u.id, items: u.id === dearCarry.id ? [item.id] : [] })),
        seenOn: ["A", "B"],
        popularity: 2,
      },
      {
        id: "cheap",
        carry: cheapCarry.id,
        units: [cheapCarry, ...others.slice(0, 3)].map((u, i) => ({ unit: u.id, items: [], hex: { row: 0, col: i } })),
        seenOn: ["A", "B", "C"],
        popularity: 1,
      },
      { id: "broken", carry: "Nobody", units: [{ unit: "Nobody", items: [] }], seenOn: ["A", "B"], popularity: 3 },
      {
        id: "guided",
        carry: dearCarry.id,
        units: [dearCarry, ...others.slice(0, 4)].map((u) => ({ unit: u.id, items: [] })),
        seenOn: ["A", "B"],
        popularity: 4,
        guide: {
          from: "A",
          style: { raw: "Fast 9", kind: "fast-level", level: 9 },
          difficulty: "EASY",
          early: [{ unit: others[0].id }],
          lateUpgrades: [],
          carousel: [item.id],
          augmentKinds: ["ECON"],
          leftOut: [],
        },
      },
    ],
  };
  const views = toBoardViews(file, lookup, catalog, { copiesForThreeStar: 9, maxInterestGold: 50 });

  it("keeps resolvable boards in popularity order, uses saved spaces, derives the rest", () => {
    expect(views.map((v) => v.id)).toEqual(["cheap", "dear", "guided"]);
    expect(views[0].pieces.map((p) => [p.row, p.col])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ]);
    expect(views[1].pieces).toHaveLength(7);
    expect(views[1].carry.items.map((i) => i.id)).toEqual([item.id]);
    for (const v of views) {
      expect(v.name).toContain(v.carry.unit.name.replace(/\s*\(.*\)$/, ""));
      expect(v.steps[0].label).toBe("Plan");
      expect(checkTips(v.tipInput, v.steps)).toEqual([]);
    }
    // Without a guide: no style claim, no early step. Without notes no board is a good first board.
    expect(views[0].steps.map((s) => s.label)).toEqual(["Plan", "Middle", "Late"]);
    expect(views[0].steps[0].text).toMatch(/^Build the board around /);
    expect(views[0].difficulty).toBeNull();
    expect(views.some((v) => v.goodFirst)).toBe(false);
    // With a guide: its difficulty is shown, its facts give the steps and fact lines.
    expect(views[2].difficulty).toBe("EASY");
    expect(views[2].steps.map((s) => s.label)).toEqual(["Plan", "Early", "Middle", "Late"]);
    expect(views[2].steps[0].text).toBe("A fast 9 board: level up first, roll later.");
    expect(views[2].facts).toEqual([`Carousel, best first: ${item.name}.`, "Augments that suit it: economy."]);
    expect(views[2].factParts[0][0]).toEqual({ term: "carousel", text: "Carousel" });
  });
});

describe("the saved boards for the current set", () => {
  const lookup = getSetLookup(currentSetNumber())!;
  const file = path.join(process.cwd(), "data", "sets", String(currentSetNumber()), "meta-boards.json");
  const saved = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile) : null;
  const { notes, problems } = saved ? loadBoardNotes(currentSetNumber(), lookup, saved) : { notes: null, problems: [] };
  const views = saved ? toBoardViews(saved, lookup, getCatalog(lookup), rules, notes) : [];

  it("has a board-notes file without problems, so its stage plans are used", () => {
    expect(problems).toEqual([]);
  });

  it("has tips that pass every check, so a wrong tip cannot ship", () => {
    for (const v of views) {
      expect({ board: v.id, problems: checkTips(v.tipInput, v.steps) }).toEqual({ board: v.id, problems: [] });
      expect(v.steps.length).toBeGreaterThan(0);
      // The level shown with the board is the team spaces its units fill.
      expect(v.level).toBe(v.tipInput.board.reduce((sum, u) => sum + (u.slots ?? 1), 0));
      // No item placement: no step says which item goes where.
      for (const step of v.steps) for (const item of v.pieces.flatMap((p) => p.items)) expect(step.text).not.toContain(item.name);
      // A board with notes walks the four stages after its Plan line; "Good first board" follows the notes' beginner flag.
      const note = notes?.boards[v.id];
      if (note) {
        expect(v.steps.map((s) => s.label)).toEqual(["Plan", "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later"]);
        expect(v.steps[0].sentences).toHaveLength(1);
      }
      expect(v.goodFirst).toBe(note?.beginner === true);
    }
  });

  it("shows each guide's own board: the carry is the guide's and every unit is on it", () => {
    const data = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as MetaBoardsFile) : { boards: [] };
    for (const board of data.boards.filter((b) => b.guide)) {
      const view = views.find((v) => v.id === board.id);
      expect(view?.carry.unit.id).toBe(board.carry);
      expect(view?.pieces).toHaveLength(board.units.length);
      for (const left of board.guide!.leftOut) expect(lookup.unit(left)).toBeUndefined();
    }
  });
});

describe("the saved boards' cards stay short", () => {
  const data = getRecommendedBoards();
  const boards = data?.boards ?? [];
  const box = (b: (typeof boards)[number]) => [...b.when.play.map((l) => `PLAY ${l.text}`), ...b.when.skip.map((l) => `SKIP ${l.text}`)];
  const lines = (steps: PlayStep[]) => steps.map((s) => `${s.label}: ${s.sentences.map((x) => x.text).join(" | ")}`);

  it("keeps every card within the budget: a short Plan, three short bullets a block, about 110 words, two short fact lines, a checked When box", () => {
    for (const b of boards) {
      expect({ board: b.id, problems: [...checkTips(b.tipInput, b.steps), ...checkCardLines(b.facts), ...checkWhen(whenContextOf(b)!, b.when)] }).toEqual({ board: b.id, problems: [] });
      expect(b.when.play.length, b.id).toBeGreaterThan(0);
      expect(b.when.skip.length, b.id).toBeGreaterThan(0);
      const words = b.steps.reduce((n, s) => n + s.sentences.reduce((m, x) => m + wordCount(x.text), 0), 0);
      expect(words, b.id).toBeLessThanOrEqual(BUDGET.cardWords);
      for (const s of b.steps.filter((x) => x.label !== "Plan")) {
        expect(s.sentences.length, `${b.id} ${s.label}`).toBeLessThanOrEqual(BUDGET.bullets);
        for (const x of s.sentences) expect(wordCount(x.text), x.text).toBeLessThanOrEqual(BUDGET.bulletWords);
      }
    }
  });

  it("leads every Niche board's Play it when with a viability condition backed by its numbers", () => {
    const niche = boards.filter((b) => b.strength === "niche");
    expect(niche.length).toBeGreaterThan(0);
    for (const b of niche) {
      expect(b.when.play[0]?.signal.kind, b.id).toBe("viable");
      expect(whenContextOf(b)!.lifts?.length, b.id).toBeGreaterThan(0);
    }
  });

  it("marks only glossary words that exist, linking each term once per card", () => {
    const terms = new Set(glossary.terms.map((t) => t.term));
    for (const id of [...Object.values(GLOSSARY_TERMS), ...Object.values(WHEN_TERMS)]) expect(terms.has(id), id).toBe(true);
    for (const b of boards) {
      const marked = [...b.steps.flatMap((s) => s.sentences.flatMap((x) => x.parts ?? [])), ...b.factParts.flat()].flatMap((p) => (typeof p === "string" ? [] : [p.term]));
      expect(new Set(marked).size, b.id).toBe(marked.length);
    }
  });

  it("shows one patch number: the notes' when given, preferring the set-style one", () => {
    expect(shownPatch(18, "16.22", "18.6")).toBe("18.6");
    expect(shownPatch(18, "18.7", null)).toBe("18.7");
    expect(shownPatch(18, "16.22", null)).toBe("16.22");
    expect(shownPatch(18, "18.7", "18.6")).toBe("18.6");
  });

  it("says nothing about where the boards came from", () => {
    for (const b of boards) {
      const text = [...b.when.play, ...b.when.skip].map((l) => l.text).concat(b.steps.map((s) => s.text), b.facts).join(" ");
      expect(text, b.id).not.toMatch(/hand-written|hand-entered|usual timings|may lag|tier list|TFT Academy|MetaTFT|tactics\.tools/i);
    }
  });

  // The owner's cases (2026-11-13): "any of the units can use a variety of items. Invoker is a good tip";
  // Aphelios depends on bows and its Elderwood emblem; contest is judged by the carry's star target, not an automatic skip.
  it("gives Ahri no item line but keeps the Invoker emblem, and gives Aphelios its bow and Elderwood dependencies first", () => {
    const ahri = boards.find((x) => x.id === "da-18-ahri");
    expect(ahri, "the Ahri board is saved").toBeDefined();
    if (ahri) {
      expect(partDependency(whenContextOf(ahri)!)).toBeNull();
      expect([...ahri.when.play, ...ahri.when.skip].filter((l) => l.signal.kind === "part" || l.signal.kind === "no-part")).toEqual([]);
      expect(box(ahri)[0]).toBe("PLAY You hold an Invoker Emblem by 4-2: on Ahri it makes this board much stronger.");
      expect(box(ahri).join(" ")).not.toMatch(/Jeweled Gauntlet/);
    }
    const aphelios = boards.find((x) => x.id === "da-18-aphelios");
    expect(aphelios, "the Aphelios board is saved").toBeDefined();
    if (aphelios) {
      const dep = partDependency(whenContextOf(aphelios)!);
      expect(dep && whenContextOf(aphelios)!.item(dep.part)?.name).toBe("Recurve Bow");
      expect(box(aphelios).filter((l) => /Emblem|Recurve Bow/.test(l))).toEqual([
        "PLAY You hold an Elderwood Emblem by 4-2: on Aphelios it takes Elderwood to 7.",
        "PLAY You have a Recurve Bow: Aphelios's two main items need it.",
        "SKIP You have no Elderwood Emblem by 4-2: this board depends on it.",
        "SKIP You have no Recurve Bow: Aphelios's two main items need it.",
      ]);
      expect(aphelios.when.play.slice(0, 2).map((l) => l.signal.kind)).toEqual(["emblem", "part"]);
    }
  });

  it("says 'depends on it' only for an emblem a source calls required: Aphelios yes, Kayle and Ezreal only stronger", () => {
    for (const [id, emblem] of [["da-18-kayle-2", "Lunar Emblem"], ["da-18-ezreal", "Executioner Emblem"]]) {
      const b = boards.find((x) => x.id === id);
      expect(b, `${id} is saved`).toBeDefined();
      if (!b) continue;
      expect(box(b).filter((l) => l.includes(emblem))).toEqual([expect.stringMatching(new RegExp(`^PLAY You hold an? ${emblem}.*: this board is stronger with it on \\S+\\.$`))]);
      expect(b.when.skip.filter((l) => l.signal.kind === "no-emblem")).toEqual([]);
    }
    const aphelios = boards.find((x) => x.id === "da-18-aphelios");
    if (aphelios) expect(box(aphelios)).toContain("SKIP You have no Elderwood Emblem by 4-2: this board depends on it.");
  });

  it("judges contest by the star target: Alune as a 2-star carry, a 3-star reroll carry with the pool odds", () => {
    const alune = boards.find((x) => x.id === "da-18-alune");
    expect(alune, "the Alune board is saved").toBeDefined();
    if (alune) {
      const fact = contestFact(whenContextOf(alune)!, alune.tipInput.carryId)!;
      // A 2-star needs only 3 copies: one other player on Alune is no reason to skip.
      expect(fact).toMatchObject({ stars: 2, need: rules.copiesToUpgrade });
      expect(fact.rivals).toBeGreaterThan(1);
      expect(box(alune)).toContain(`SKIP Alune is contested by two or more players: a 2-star needs 3 of ${fact.pool} copies.`);
    }
    const yi = boards.find((x) => x.id === "da-18-masteryi-ad");
    expect(yi, "the Master Yi board is saved").toBeDefined();
    if (yi) {
      expect(box(yi)).toContain(`SKIP Master Yi is contested by another player: a 3-star needs ${rules.copiesForThreeStar} of ${rules.poolCopiesCost3} copies.`);
    }
  });

  // Fixed text for two boards, so a future edit cannot quietly grow the card.
  it("board 1 (a fast board with a stage plan) reads exactly so", () => {
    const b = boards.find((x) => x.id === "da-brambleback18");
    if (!b) return;
    expect(box(b)).toEqual([
      "PLAY You have strong econ or an econ augment: you roll for Elder Dragon at level 9.",
      "PLAY You are win streaking with health to spare: level first, roll for Elder Dragon later.",
      "PLAY Your early board has Pebbles, Yorick, Scuttlecrab or Murkwolf: an easy way into Brambleback.",
      "SKIP Krug is contested by another player: a 3-star needs 9 of 18 copies.",
      "SKIP Your health is low before 4-2: you can't wait that long to roll for Krug.",
    ]);
    expect(lines(b.steps)).toEqual([
      "Plan: A fast 9 board: level up first, roll later.",
      "Stages 1-2: Play Pebbles, Yorick, Scuttlecrab and Murkwolf early. | Murkwolf holds items until you find Brambleback. | Level to 4 at 2-1, 5 at 2-5.",
      "Stage 3: Level to 6 at 3-1, 7 at 3-5. | Aim for 5 Riftbeast: shops then offer more Riftbeast units, like Krug.",
      "Stage 4: Level to 8 at 4-2 and roll for 3-star Krug, then 2-star Sentinel. | Buy every Brambleback: at 2 stars it carries while you level. | Swap out Yorick and Scuttlecrab.",
      "Stage 5 and later: Elder Dragon takes 2 spaces, so level to 9 at 5-2. | Then roll for Elder Dragon, Taric and Gnar. | Play Rakan if you miss Taric, Sett if you miss Gnar.",
    ]);
    expect(b.facts).toEqual(["Carousel, best first: Guinsoo's Rageblade, Edge of Night, Giant's Belt, Sparring Gloves.", "Augments, best first: item, then combat, then economy."]);
  });

  it("the good first board (a 3-cost reroll) reads exactly so", () => {
    const b = boards.find((x) => x.id === "da-18-masteryi-ad");
    if (!b) return;
    expect(box(b)).toEqual([
      "PLAY You can save gold through stage 3: you roll for Master Yi at level 7.",
      "PLAY Your early board has Karma, Yorick, Gromp or Master Yi: an easy way into this board.",
      "SKIP You are still losing at 3-2 with no 2-star Master Yi: switch to a 4-cost carry.",
      "SKIP Master Yi is contested by another player: a 3-star needs 9 of 18 copies.",
      "SKIP Your health is low before 4-1: you can't wait that long to roll for Master Yi.",
    ]);
    expect(lines(b.steps)).toEqual([
      "Plan: A reroll board: spend gold on rerolls to get key units to 3 stars.",
      "Stages 1-2: Play Karma, Yorick, Gromp and Master Yi early. | Level to 4 at 2-1, 5 at 2-5.",
      "Stage 3: Level to 6 at 3-2. | If Master Yi is still losing at 3-2, play a 4-cost carry instead. | If you're winning, save gold for stage 4.",
      "Stage 4: Level to 7 at 4-1 and roll for 2-star Master Yi. | Then slow roll at level 7 for 3-star Master Yi, Kog'Maw and Vi. | Add Krug, Nidalee and Sett; swap out Karma and Gromp.",
      "Stage 5 and later: With the 3-stars done, level to 8 and bring Gromp back for 4 Adaptor.",
    ]);
    expect(b.facts).toEqual(["Carousel, best first: Guinsoo's Rageblade, Edge of Night, Chain Vest, Recurve Bow.", "Augments, best first: item, then reroll, then economy, then combat."]);
  });
});

describe("example augments", () => {
  const known: Record<string, { id: string; name: string; imageUrl: null; tier: null; description: null }> = Object.fromEntries(
    ["A", "B", "C", "D", "E", "F", "G"].map((id) => [id, { id, name: `Aug ${id}`, imageUrl: null, tier: null, description: null }]),
  );
  const resolve = (id: string) => known[id];

  it("puts the notes' best augments first, keeps each once, drops ids the set data lacks and stops at five", () => {
    expect(shownAugments(["C", "Nope"], ["A", "C", "B", "Gone", "D", "E", "F"], resolve).map((a) => a.id)).toEqual(["C", "A", "B", "D", "E"]);
    expect(shownAugments([], [], resolve)).toEqual([]);
    expect(MAX_SHOWN_AUGMENTS).toBe(5);
  });

  it("checkAugments catches unknown ids, more than five and repeats", () => {
    expect(checkAugments([known.A, known.B], resolve)).toEqual([]);
    expect(checkAugments([{ id: "Nope" }, known.A, known.A], resolve)).toEqual([expect.stringMatching(/Nope is not in the set data/), expect.stringMatching(/A is listed twice/)]);
    expect(checkAugments(Object.values(known).slice(0, 6), resolve)).toEqual([expect.stringMatching(/6 augments, over 5/)]);
  });

  it("a reroll board's chip names its carry's own cost", () => {
    for (const b of getRecommendedBoards()?.boards ?? []) {
      if (b.style.note) expect(b.style.note, b.id).toBe(`${b.carry.unit.cost}-cost carry`);
    }
  });

  it("every saved board's augments resolve in the set data, at most five, none twice", () => {
    const lookup = getSetLookup(currentSetNumber())!;
    for (const b of getRecommendedBoards()?.boards ?? []) {
      expect({ board: b.id, problems: checkAugments(b.augments, (id) => lookup.augment(id)) }).toEqual({ board: b.id, problems: [] });
    }
  });
});

describe("lesson boards", () => {
  it("puts good first boards first, then the most popular, up to the limit", () => {
    const boards = [
      { id: "a", goodFirst: false, popularity: 1 },
      { id: "b", goodFirst: true, popularity: 5 },
      { id: "c", goodFirst: false, popularity: 2 },
      { id: "d", goodFirst: true, popularity: 3 },
      { id: "e", goodFirst: false, popularity: 4 },
    ];
    expect(lessonBoards(boards).map((b) => b.id)).toEqual(["d", "b", "a"]);
    expect(lessonBoards(boards, 2).map((b) => b.id)).toEqual(["d", "b"]);
    expect(lessonBoards([])).toEqual([]);
  });
});
