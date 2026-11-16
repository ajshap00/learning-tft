import { describe, expect, it } from "vitest";
import { MAX_SHOWN_AUGMENTS, boardName, checkAugments, emblemTraits, shownAugments, lessonBoards, placeUnits, toBoardViews, unitEffects, whenContextOf, type MetaBoardsFile } from "@/lib/boards/derive";
import { loadBoardNotes } from "@/lib/boards";
import type { ItemView, TraitView } from "@/lib/sets/catalog";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import levelling from "@/data/levelling.json";
import rules from "@/data/rules.json";
import { BUDGET, GLOSSARY_TERMS, checkCardLines, checkTips, wordCount, type PlayStep } from "@/lib/boards/tips";
import glossary from "@/content/glossary.json";
import { getRecommendedBoards } from "@/lib/boards";
import { MAX_CONTEST_RIVALS, WHEN_TERMS, checkWhen, contestFact, partDependency } from "@/lib/boards/when";
import { BOARD_DECIDE, BOARD_WHEN } from "@/config/boards";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { getCatalog } from "@/lib/sets/catalog";
import { isTankRole } from "@/lib/sets/roles";

describe("board wording", () => {
  it("names a board by its top trait and carry, with a second trait when asked", () => {
    expect(boardName(["Alpha", "Beta"], "Hero")).toBe("Alpha Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", true)).toBe("Alpha and Beta Hero");
    expect(boardName(["Alpha", "Beta", "Gamma"], "Hero", 3)).toBe("Alpha, Beta and Gamma Hero");
    expect(boardName(["Alpha", "Beta"], "Hero", 3)).toBe("Alpha and Beta Hero");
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
    // Without a guide: no style claim, no early step.
    expect(views[0].steps.map((s) => s.label)).toEqual(["Plan", "Middle", "Late"]);
    expect(views[0].steps[0].text).toMatch(/^Build the board around /);
    expect(views[0].difficulty).toBeNull();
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
  // As the page builds them (lib/boards/index): the level guide gives each reroll level's round to roll at.
  const views = saved ? toBoardViews(saved, lookup, getCatalog(lookup), rules, notes, levelling.normal, levelling.reroll) : [];

  it("never suggests a late swap or fallback that switches off a step, or a carry swap whose unit cannot use the carry's items (audit B-9, B-19)", () => {
    const text = (id: string) => views.find((v) => v.id === id)?.steps.map((s) => s.text).join(" ") ?? "";
    // The audit's cases: Defender 6 to 5, Fae and Vanguard 2 off, Blackthorn 2 off.
    expect(text("da-18-cassiopeia")).not.toMatch(/Rengar can replace Leona/);
    expect(text("da-18-ahri-2")).not.toMatch(/Shen can replace Rakan/);
    expect(text("da-18-sivir-2")).not.toMatch(/Taric can replace Rek'Sai/);
    // Fallbacks too: Executioner 3 to 2 and Inferno 2 to 1; Brawler 2 to 1.
    expect(text("da-18-malphite")).not.toMatch(/Lillia if you miss Kennen/);
    expect(text("da-18-aphelios")).not.toMatch(/LeBlanc if you miss Gnar/);
    // A magic unit for a carry holding attack items.
    expect(text("da-draven18-2")).not.toMatch(/Morgana if you miss Draven/);
    for (const v of views) {
      const carry = v.pieces.find((p) => p.unit.id === v.carry.unit.id);
      const held = new Set(carry?.items.map((i) => i.id) ?? []);
      for (const up of v.tipInput.upgrades) {
        if (!("replaces" in up) || up.replaces.id !== v.carry.unit.id || held.size === 0) continue;
        const uses = lookup.recommendedItems(up.unit.id).filter((id) => held.has(id)).length;
        expect(uses, `${v.id}: ${up.unit.name} for the carry`).toBeGreaterThanOrEqual(Math.min(BOARD_DECIDE.holderSharedItems, held.size));
      }
    }
  });

  it("has every reroll board with 3-stars leave its level the same way in Stage 5 (docs/rules/spending.md rule 3)", () => {
    for (const v of views) {
      if (v.tipInput.style?.kind !== "reroll" || !v.tipInput.board.some((u) => u.stars >= 3)) continue;
      const five = v.steps.find((s) => s.label === "Stage 5 and later")?.text ?? "";
      expect(five, v.id).not.toMatch(/3-stars done/);
      // A board that levels past its rolling level on the plan's own rounds ("Level to 8 around 5-2") needs no other cue.
      const planRounds = v.steps.some((s) => [...s.text.matchAll(/\bLevel to (\d+) around/g)].some((m) => Number(m[1]) > (v.tipInput.rollLevel ?? 0)));
      if (!planRounds) expect(five, v.id).toMatch(/^Once the 3-stars are done or you settle for 2-stars, level to \d+\./);
    }
  });

  it("gives every board a Stage 5 step (docs/rules/spending.md rule 6), never only a swap", () => {
    for (const v of views) {
      const five = v.steps.find((s) => s.label === "Stage 5 and later" || s.label === "Late");
      expect(five?.text, `${v.id} has a Stage 5 step`).toMatch(/\S/);
    }
    const sivir = views.find((v) => v.id === "da-18-sivir-2");
    if (sivir) expect(sivir.steps.find((s) => s.label === "Stage 5 and later")?.text).toMatch(/^Level toward \d+ or 2-star .*Sivir.*, whichever makes the board stronger now\.$/);
  });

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
      // A board with notes walks the four stages after its Plan line.
      const note = notes?.boards[v.id];
      if (note) {
        expect(v.steps.map((s) => s.label)).toEqual(["Plan", "Stages 1-2", "Stage 3", "Stage 4", "Stage 5 and later"]);
        expect(v.steps[0].sentences).toHaveLength(1);
      }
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

  it("names as the tank a unit whose game role is a tank whenever one holds items, the one with the most", () => {
    for (const v of views) {
      const tanks = v.pieces.filter((p) => p.unit.id !== v.carry.unit.id && p.items.length > 0 && isTankRole(p.unit));
      if (tanks.length === 0) continue;
      expect(v.tank && isTankRole(v.tank.unit), v.id).toBe(true);
      expect(v.tank!.items.length, v.id).toBe(Math.max(...tanks.map((p) => p.items.length)));
    }
  });
});

describe("the saved boards' cards stay short", () => {
  const data = getRecommendedBoards();
  const boards = data?.boards ?? [];
  const lookup = getSetLookup(currentSetNumber())!;
  const savedFile = path.join(process.cwd(), "data", "sets", String(currentSetNumber()), "meta-boards.json");
  const saved = existsSync(savedFile) ? (JSON.parse(readFileSync(savedFile, "utf8")) as MetaBoardsFile) : null;
  const box = (b: (typeof boards)[number]) => [...b.when.play.map((l) => `PLAY ${l.text}`), ...b.when.skip.map((l) => `SKIP ${l.text}`), ...b.when.decide.map((l) => `DECIDE ${l.text}`)];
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

  // Owner's brief, 2026-11-14: the heading already names the board, so the carry's name is not repeated line after line.
  it("names the carry at most once in each list (possessives count), three times a card at most", () => {
    for (const b of boards) {
      const name = b.carry.unit.name;
      const count = (text: string) => text.split(new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`)).length - 1;
      const lists = { play: b.when.play, skip: b.when.skip, decide: b.when.decide };
      let total = 0;
      for (const [list, lines] of Object.entries(lists)) {
        const n = lines.reduce((sum, l) => sum + count(l.text), 0);
        expect(n, `${b.id} ${list}: ${lines.map((l) => l.text).join(" | ")}`).toBeLessThanOrEqual(1);
        total += n;
      }
      expect(total, b.id).toBeLessThanOrEqual(3);
    }
  });

  // Owner's brief, 2026-11-14: "no 2-star Master Yi at 3-2" is not a baseline; a missed early upgrade is no reason to quit.
  it("never expects an upgrade before the plan's own roll for it, and never quits on a missing upgrade", () => {
    for (const b of boards) {
      for (const l of [...b.when.play, ...b.when.skip, ...b.when.decide]) {
        expect(l.text, b.id).not.toMatch(/\b(no|without)\s+(a\s+)?[23]-star\b/i);
        // Any "N-star <unit>" next to a round of stage 3 or earlier: the shape of "a 2-star carry by 3-2".
        expect(l.text, b.id).not.toMatch(/\b[23]-star [A-Z][\w' ]*\b(by|at|before) [1-3]-\d/);
        expect(l.text, b.id).not.toMatch(/\b(by|at|before) [1-3]-\d\b.*\b[23]-star [A-Z]/);
      }
      // A reroll carry commits on copies, not on a star level.
      const commit = b.when.decide.find((l) => l.signal.kind === "commit");
      if (commit?.signal.kind === "commit" && commit.signal.unit) expect(commit.text, b.id).not.toMatch(/\d-star/);
    }
  });

  it("marks only glossary words that exist, linking each term once per card", () => {
    const terms = new Set(glossary.terms.map((t) => t.term));
    const { fastLevel, ...fixed } = GLOSSARY_TERMS;
    for (const id of [...Object.values(fixed), ...Object.values(WHEN_TERMS)]) expect(terms.has(id), id).toBe(true);
    // A marked word links the entry that goes by that name: its term, or a name it is also called ("fast 9").
    const names = new Set(glossary.terms.flatMap((t) => [t.term, ...((t as { alsoCalled?: string[] }).alsoCalled ?? [])].map((n) => n.toLowerCase())));
    const termsOf = (parts: (string | { term: string })[]) => parts.flatMap((p) => (typeof p === "string" ? [] : [p.term]));
    for (const b of boards) {
      const marked = termsOf([...b.steps.flatMap((s) => s.sentences.flatMap((x) => x.parts ?? [])), ...b.factParts.flat()]);
      expect(new Set(marked).size, b.id).toBe(marked.length);
      const box = termsOf([...b.when.play, ...b.when.skip, ...b.when.decide].flatMap((l) => l.parts ?? []));
      expect(new Set(box).size, b.id).toBe(box.length);
      for (const t of [...marked, ...box]) expect(names.has(t.toLowerCase()), `${b.id}: ${t}`).toBe(true);
    }
    // A fast 9 board links "fast 9" (the glossary's fast 8 entry, also called fast 9), never the words "fast 8".
    const nine = boards.find((b) => b.tipInput.style?.kind === "fast-level" && b.tipInput.style.level === 9);
    expect(nine, "a fast 9 board is saved").toBeDefined();
    if (nine) expect(nine.steps[0].sentences[0].parts).toContainEqual({ term: `${fastLevel} 9`, text: "fast 9" });
  });

  it("saves the set-style patch, keeping the client's own number apart", () => {
    const saved = getRecommendedBoards();
    expect(saved?.patch).toMatch(new RegExp(`^${saved?.setNumber}\\.\\d+$`));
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
      expect(box(ahri)[0]).toBe("PLAY You hold an Invoker Emblem: on the carry it takes Invoker to 4.");
      // No item tip and no commit on items; the pivot line may still say which other board uses the same items.
      expect(box(ahri).filter((l) => !/^DECIDE .*pivot to /.test(l)).join(" ")).not.toMatch(/Jeweled Gauntlet/);
    }
    const aphelios = boards.find((x) => x.id === "da-18-aphelios");
    expect(aphelios, "the Aphelios board is saved").toBeDefined();
    if (aphelios) {
      const dep = partDependency(whenContextOf(aphelios)!);
      expect(dep && whenContextOf(aphelios)!.item(dep.part)?.name).toBe("Recurve Bow");
      expect(box(aphelios).filter((l) => /Emblem|Recurve Bow/.test(l))).toEqual([
        "PLAY You hold an Elderwood Emblem: it takes Elderwood to 7.",
        // The items named are the ones the card shows on Aphelios (audit B-6).
        "PLAY Your early components include a Recurve Bow: Guinsoo's Rageblade and Kraken's Fury use one.",
        "SKIP No Elderwood Emblem by 4-2: without it Elderwood stops short of 7.",
        "DECIDE You hold an Elderwood Emblem and components for Guinsoo's Rageblade: commit to the level 8 roll at 4-2.",
        // One missing component is a decision, not a reason to skip (audit B-7).
        "DECIDE No Recurve Bow by 4-2: if your board is strong, still play it; a later Recurve Bow finishes Guinsoo's Rageblade.",
      ]);
      expect(aphelios.when.play.slice(0, 2).map((l) => l.signal.kind)).toEqual(["emblem", "part"]);
    }
  });

  it("gives a skip line only for an emblem a source calls required: Aphelios yes, Kayle and Ezreal a play line only", () => {
    for (const [id, emblem] of [["da-18-kayle-2", "Lunar Emblem"], ["da-18-ezreal", "Executioner Emblem"]]) {
      const b = boards.find((x) => x.id === id);
      expect(b, `${id} is saved`).toBeDefined();
      if (!b) continue;
      expect(box(b).filter((l) => l.includes(emblem))).toEqual([expect.stringMatching(new RegExp(`^PLAY You hold an? ${emblem}: on \\S+ it takes \\S+ to \\d\\.$`))]);
      expect(b.when.skip.filter((l) => l.signal.kind === "no-emblem")).toEqual([]);
    }
    const aphelios = boards.find((x) => x.id === "da-18-aphelios");
    if (aphelios) expect(box(aphelios)).toContain("SKIP No Elderwood Emblem by 4-2: without it Elderwood stops short of 7.");
  });

  it("judges contest by the star target: Alune as a 2-star carry, a 3-star reroll carry with the pool odds", () => {
    const alune = boards.find((x) => x.id === "da-18-alune");
    expect(alune, "the Alune board is saved").toBeDefined();
    if (alune) {
      const fact = contestFact(whenContextOf(alune)!, alune.tipInput.carryId)!;
      // A 2-star needs only 3 copies: one other player on Alune is no reason to skip.
      expect(fact).toMatchObject({ stars: 2, need: rules.copiesToUpgrade });
      expect(fact.rivals).toBeGreaterThan(1);
      expect(box(alune)).toContain(`SKIP Two or more rivals contest Alune before you commit: three 2-stars would use all ${fact.pool} copies.`);
      // The pivot fires on the same threshold, not on any rival, and only if the roll misses (docs/rules/spending.md rule 3b).
      expect(box(alune)).toContainEqual(expect.stringMatching(/^DECIDE With two rivals on Alune, .* if the roll misses/));
    }
    const yi = boards.find((x) => x.id === "da-18-masteryi-ad");
    expect(yi, "the Master Yi board is saved").toBeDefined();
    if (yi) {
      // A 3-cost 3-star: two 3-stars take the whole pool, so one rival collecting it is enough to skip.
      expect(2 * rules.copiesForThreeStar).toBe(rules.poolCopiesCost3);
      // Every unit the plan takes to 3 stars is judged: Kog'Maw and Vi are 3-cost 3-stars too.
      expect(box(yi)).toContain(`SKIP Another player contests Master Yi, Kog'Maw or Vi: two 3-stars would use all ${rules.poolCopiesCost3} copies.`);
    }
    // A 2-cost 3-star: one rival already makes it much harder (docs/rules/spending.md rule 3b), so the commit line tolerates none.
    const teemo = boards.find((x) => x.id === "da-18-teemo");
    if (teemo) {
      expect(contestFact(whenContextOf(teemo)!, teemo.tipInput.carryId)).toMatchObject({ stars: 3, rivals: 1 });
      expect(box(teemo)).toContainEqual(expect.stringMatching(/^DECIDE A few copies and no rival collecting: commit to slow rolling at level 6 from /));
    }
  });

  it("never builds a contest line on more than two rivals, and aims a reroll board with no star data at a 3-star", () => {
    for (const b of boards) {
      for (const line of [...b.when.skip, ...b.when.decide]) {
        const rivals = (line.signal as { rivals?: number }).rivals;
        if (rivals !== undefined) expect(rivals, `${b.id}: ${line.text}`).toBeLessThanOrEqual(MAX_CONTEST_RIVALS);
        expect(line.text, b.id).not.toMatch(/\b(three|four|five|six|seven) (or more )?rivals\b/i);
      }
    }
    // Hecarim and Fae and Defender Tristana are level 7 reroll boards saved with no stars: one rival on the 3-star is the limit.
    for (const [id, unit] of [["da-18-hecarim", "Hecarim"], ["da-18-tristana-2", "Tristana"]]) {
      const b = boards.find((x) => x.id === id);
      if (!b) continue;
      expect(box(b)).toContain(`SKIP Another player contests ${unit}: two 3-stars would use all ${rules.poolCopiesCost3} copies.`);
      // The Plan's "3-star" and the Stage 4 roll agree.
      expect(b.steps[0].text).toContain("3-star");
      expect(lines(b.steps).find((l) => l.startsWith("Stage 4"))).toContain(`slow roll at level 7 for 3-star ${unit}`);
    }
    // The cap itself: a 3-cost unit wanted only at 2 stars (3 of 18) would need five rivals, so no contest is claimed.
    const hecarim = boards.find((x) => x.id === "da-18-hecarim");
    if (hecarim) {
      const ctx = whenContextOf(hecarim)!;
      const twoStar = { ...ctx, tipInput: { ...ctx.tipInput, notes: undefined, board: ctx.tipInput.board.map((u) => ({ ...u, stars: 1 })) } };
      expect(contestFact(twoStar, hecarim.tipInput.carryId)).toBeNull();
      expect(contestFact(ctx, hecarim.tipInput.carryId)).toMatchObject({ stars: 3, rivals: 1 });
    }
  });

  it("names, in the early holder line, the unit whose items are held: Zyra on Summoner Malphite, not the tank", () => {
    const malphite = boards.find((x) => x.id === "da-18-malphite");
    if (malphite) {
      const early = lines(malphite.steps).find((l) => l.startsWith("Stages 1-2"))!;
      expect(early).toContain("Karma holds items until you find Zyra.");
      // Zyra is still added with the rest of the board.
      expect(lines(malphite.steps).find((l) => l.startsWith("Stage 4"))).toMatch(/Add [^|]*Zyra/);
    }
    for (const b of boards) {
      for (const s of b.steps.flatMap((st) => st.sentences)) {
        const m = /holds items until you find (.+)\.$/.exec(s.text);
        if (!m) continue;
        const found = b.pieces.find((p) => p.unit.name.replace(/\s*\(.*\)$/, "") === m[1]);
        expect(found, `${b.id}: ${s.text}`).toBeDefined();
        // The unit waited for holds damage items: never a tank holding only tank items.
        expect(found!.items.some((i) => i.statKind === "offensive"), `${b.id}: ${s.text}`).toBe(true);
        // And it ends up with at least one of the items the saved guide gives the early holder.
        const holder = /^(.+?) holds items/.exec(s.text)![1];
        const early = saved?.boards.find((x) => x.id === b.id)?.guide?.early.find((e) => e.holdsItems && lookup.unit(e.unit)?.name.replace(/\s*\(.*\)$/, "") === holder);
        if (early?.items?.length) expect(found!.items.some((i) => early.items!.includes(i.id)), `${b.id}: ${s.text}`).toBe(true);
      }
    }
  });

  it("lists every switched-on trait, cutting only inactive ones: the nine boards the audit found short", () => {
    const want: Record<string, string[]> = {
      "da-18-alune": ["Spellweaver", "Flora Fatalis"],
      "da-draven18": ["Juggernaut"],
      "da-draven18-2": ["Vanguard"],
      "da-18-ahri-2": ["Vanguard", "Summoner", "Flora Fatalis"],
      "da-18-sivir": ["Vanguard"],
      "da-18-aphelios-2": ["Vanguard"],
      "da-18-sivir-2": ["Primal"],
      "da-18-morgana-2": ["Spellweaver"],
      "da-18-aphelios-4": ["Spellweaver", "Rapidfire", "Flora Fatalis"],
    };
    for (const [id, names] of Object.entries(want)) {
      const b = boards.find((x) => x.id === id);
      if (!b) continue;
      const active = b.traits.filter((t) => t.active).map((t) => t.name);
      for (const n of names) expect(active, `${id} lists ${n}`).toContain(n);
    }
    for (const b of boards) expect(b.activeTraitCount, b.id).toBe(b.traits.filter((t) => t.active).length);
  });

  // Fixed text for two boards, so a future edit cannot quietly grow the card.
  it("board 1 (a fast board with a stage plan) reads exactly so", () => {
    const b = boards.find((x) => x.id === "da-brambleback18");
    if (!b) return;
    expect(box(b)).toEqual([
      "PLAY You can reach level 9 by 5-2 with 50 gold, the interest cap, in hand.",
      "PLAY You open with Pebbles, Yorick, Scuttlecrab or Murkwolf: Pebbles and Murkwolf stay to the end.",
      "PLAY You open on a win streak: its gold helps pay for level 9 at 5-2.",
      // The first roll (4-2) is for a 3-star Krug: one rival collecting it leaves no spare copy.
      "SKIP Another player contests Krug: two 3-stars would use all 18 copies.",
      // No commit or pivot line: Brambleback is a 2-star carry with no emblem or item part it depends on, and no
      // other board fits the pivot rule. The stop line names the unit whose own recommended items (unit-items.json)
      // use two of Brambleback's.
      "DECIDE With two rivals on Brambleback, Nidalee is your backup if it stays 1-star: it uses two of the carry's items.",
    ]);
    expect(lines(b.steps)).toEqual([
      "Plan: A fast 9 board: roll at 8, then level.",
      "Stages 1-2: Play Pebbles, Yorick, Scuttlecrab and Murkwolf early. | Murkwolf holds items until you find Brambleback. | Level to 4 around 2-1, 5 around 2-5.",
      "Stage 3: Level to 6 around 3-1, 7 around 3-5. | Aim for 5 Riftbeast: shops then offer more Riftbeast units, like Krug.",
      "Stage 4: Level to 8 around 4-2 and roll for 3-star Krug, then 2-star Sentinel. | Buy every Brambleback: at 2 stars it carries while you level. | Swap out Yorick and Scuttlecrab.",
      "Stage 5 and later: Elder Dragon takes 2 spaces, so level to 9 around 5-2. | Then roll for Elder Dragon, Taric and Gnar. | Play Rakan if you miss Taric, Sett if you miss Gnar.",
    ]);
    expect(b.facts).toEqual(["Carousel, best first: Guinsoo's Rageblade, Edge of Night, Giant's Belt, Sparring Gloves.", "Augments, best first: item, then combat, then economy."]);
  });

  it("Adaptor Master Yi (a 3-cost reroll) reads exactly so", () => {
    const b = boards.find((x) => x.id === "da-18-masteryi-ad");
    if (!b) return;
    expect(box(b)).toEqual([
      "PLAY You can bank 50 gold through stage 3 while buying copies for the 4-1 roll.",
      "PLAY You open with Karma, Yorick, Gromp or Master Yi: Yorick and the carry stay.",
      // The plan's own fallback, with no upgrade asked for: the 2-star is what the 4-1 roll is for.
      "SKIP Low on health at 3-2: play a 4-cost carry instead of saving for the 4-1 roll.",
      "SKIP Another player contests Master Yi, Kog'Maw or Vi: two 3-stars would use all 18 copies.",
      "DECIDE A few copies and no rival collecting: commit to the level 7 roll at 4-1.",
      // Close to the 3-star, keep going; otherwise hand the items to Nidalee, already on the board.
      // Nidalee is on the board but a 4-cost at level 7 sits at the 10% floor: level up to field it.
      "DECIDE With two rivals on Master Yi, or one close in copies, stop and level: Nidalee uses two of its items.",
      // Not another reroll board (Mama Beak): a fast 9 board that uses two of the same items, with its condition.
      // Brambleback's plan finds it at level 8 (4-2), though that board goes on to level 9.
      "DECIDE Long-term, if it's contested and you're healthy with gold for level 8: pivot to Riftbeast Brambleback, keeping two items.",
    ]);
    expect(lines(b.steps)).toEqual([
      "Plan: A reroll board: stay at a low level and roll there for 3-star key units.",
      "Stages 1-2: Play Karma, Yorick, Gromp and Master Yi early. | Level to 4 around 2-1, 5 around 2-5.",
      "Stage 3: Level to 6 around 3-2. | If your health is low at 3-2, play a 4-cost carry instead. | Save gold toward 50 for stage 4.",
      "Stage 4: Level to 7 around 4-1 and roll for 2-star Master Yi. | Then slow roll at level 7 for 3-star Master Yi, Kog'Maw and Vi. | Add Krug, Nidalee and Sett; swap out Karma and Gromp.",
      "Stage 5 and later: Once the 3-stars are done or you settle for 2-stars, level to 8. | Bring Gromp back for 4 Adaptor.",
    ]);
    expect(b.facts).toEqual(["Carousel, best first: Guinsoo's Rageblade, Edge of Night, Chain Vest, Recurve Bow.", "Augments, best first: item, then reroll, then economy, then combat."]);
  });
});

// Every commit and pivot claim, rebuilt here straight from the saved files (set data, rules, notes), not through lib/boards/when.
describe("commit and pivot lines on every saved board", () => {
  const data = getRecommendedBoards();
  const boards = data?.boards ?? [];
  const lookup = getSetLookup(currentSetNumber())!;
  const notesFile = path.join(process.cwd(), "data", "sets", String(currentSetNumber()), "board-notes.json");
  const emblemRequired = (existsSync(notesFile) ? (JSON.parse(readFileSync(notesFile, "utf8")) as { emblemRequired?: Record<string, string[]> }).emblemRequired : undefined) ?? {};
  const name = (id: string) => lookup.item(id)?.name ?? id;
  /** The carry's finished items in recommended order: two parts, no emblem. */
  const finished = (unit: string) => lookup.recommendedItems(unit).filter((id) => (lookup.item(id)?.recipe?.length ?? 0) === 2 && !/ Emblem$/.test(name(id)));
  const unitsOf = (b: (typeof boards)[number]) => new Set(b.pieces.map((p) => p.unit.id));
  const lineOf = (b: (typeof boards)[number], kind: "commit" | "pivot") => b.when.decide.find((l) => l.signal.kind === kind);
  /** The finished items the card shows on the carry, each once, in recommended order (audit B-6: lines name only these). */
  const shown = (b: (typeof boards)[number]) => {
    const rec = finished(b.carry.unit.id);
    const rank = (id: string) => (rec.includes(id) ? rec.indexOf(id) : rec.length);
    const ids = [...new Set(b.carry.items.map((i) => i.id))].filter((id) => (lookup.item(id)?.recipe?.length ?? 0) === 2 && !/ Emblem$/.test(name(id)));
    return ids.map((id, i) => ({ id, i })).sort((x, y) => rank(x.id) - rank(y.id) || x.i - y.i).map((x) => x.id);
  };

  it("gives a commit line to every board with copies, an emblem or an item part to name, naming only those, and its own roll level", () => {
    expect(boards.length).toBeGreaterThan(0);
    for (const b of boards) {
      const line = lineOf(b, "commit");
      const carry = b.carry.unit;
      // Copies only for a carry the board shows at 3 stars or the plan rolls to 3 stars, never a 2-star asked before its roll.
      const threeStar = b.pieces.some((p) => p.unit.id === carry.id && (p.stars ?? 1) >= 3) || b.steps.some((s) => s.text.includes(`3-star ${carry.name}`));
      const dependsOn = (kind: "no-emblem" | "no-part") => [...b.when.skip, ...b.when.decide].some((l) => l.signal.kind === kind);
      expect(line !== undefined, `${b.id}: a commit line exactly when there is something real to commit on`).toBe(threeStar || dependsOn("no-emblem") || dependsOn("no-part"));
      if (!line || line.signal.kind !== "commit") continue;
      const c = line.signal;
      expect(c.items.length, b.id).toBeLessThanOrEqual(BOARD_DECIDE.commitItems);
      // Items only for a carry that depends on an item part: the card's own items built from it, best first.
      if (c.items.length > 0) {
        const part = b.when.decide.find((l) => l.signal.kind === "no-part")?.signal;
        if (part?.kind === "no-part") expect(c.items, b.id).toEqual(shown(b).filter((id) => lookup.item(id)?.recipe?.includes(part.item)).slice(0, c.items.length));
        expect(part, `${b.id}: items named without an item-part dependency`).toBeDefined();
        if (part?.kind === "no-part") for (const id of c.items) expect(lookup.item(id)?.recipe, b.id).toContain(part.item);
      }
      for (const id of c.items) expect(line.text, b.id).toContain(name(id));
      if (c.unit) {
        expect(c.unit, b.id).toBe(carry.id);
        expect(threeStar, `${b.id}: copies asked of a carry not taken to 3 stars`).toBe(true);
        expect(line.text, b.id).toMatch(/\bcopies\b/);
        expect(line.text, b.id).not.toMatch(/\d-star/);
      }
      // The emblem only where a source says the board needs it and the board's own skip line says it depends on it.
      if (c.emblem) {
        expect(emblemRequired[b.id] ?? [], b.id).toContain(c.emblem);
        expect(b.when.skip.some((l) => l.signal.kind === "no-emblem" && l.signal.item === c.emblem), b.id).toBe(true);
      }
      // The level is the board's own: its reroll tag, its fast level, or a level its stage plan names.
      if (c.level !== undefined) {
        const own = [b.tipInput.rollLevel, b.tipInput.style?.level].filter((n): n is number => typeof n === "number");
        const planned = b.steps.some((s) => s.text.includes(`level ${c.level}`) || s.text.includes(`fast ${c.level}`) || s.text.includes(`to ${c.level} `) || s.text.includes(`to ${c.level},`));
        expect(own.includes(c.level) || planned, `${b.id}: level ${c.level}`).toBe(true);
        if (b.tipInput.rollLevel !== null && c.unit) expect(c.level, b.id).toBe(b.tipInput.rollLevel);
      }
    }
  });

  it("pivots only to a real alternative: a rated main board with another carry that shares the carry's items or most of its units", () => {
    const targets: readonly string[] = BOARD_DECIDE.pivotTargets;
    let pivots = 0;
    for (const b of boards) {
      const line = lineOf(b, "pivot");
      if (!line || line.signal.kind !== "pivot") continue;
      pivots++;
      const p = line.signal;
      const to = boards.find((x) => x.id === p.board);
      expect(to, `${b.id} pivots to a saved board`).toBeDefined();
      if (!to) continue;
      expect(line.text, b.id).toContain(to.name);
      expect(to.variantOf, `${b.id}: a pivot names a main board`).toBeNull();
      expect(targets, `${b.id}: ${to.id} is ${to.strength}`).toContain(to.strength);
      expect(to.carry.unit.id, b.id).not.toBe(b.carry.unit.id);
      // A 1- or 2-cost carry on the other board is just a unit there; a dearer one is the contested unit.
      if (b.carry.unit.cost >= BOARD_DECIDE.pivotFieldsCarryFromCost) expect(unitsOf(to).has(b.carry.unit.id), `${b.id}: ${to.id} fields ${b.carry.unit.name}`).toBe(false);
      // A board whose own level rarely shows its carry is a high roll, not a rescue.
      const toLevel = p.level;
      expect((lookup.shopOdds()?.[toLevel - 1]?.[to.carry.unit.cost - 1] ?? 0) * 100, `${b.id}: ${to.id}'s carry at level ${toLevel}`).toBeGreaterThanOrEqual(BOARD_WHEN.econMinShare);
      expect(emblemRequired[to.id] ?? [], `${b.id}: ${to.id} needs an emblem`).toEqual([]);
      expect(to.when.skip.some((l) => l.signal.kind === "no-emblem"), `${b.id}: ${to.id} depends on an emblem`).toBe(false);
      const mine = shown(b).slice(0, BOARD_DECIDE.pivotTopItems);
      // The items both cards show on their carries (audit B-6: "the same items" means what the reader sees).
      const theirs = shown(to);
      const shared = mine.filter((id) => theirs.includes(id));
      const units = [...unitsOf(b)].filter((id) => unitsOf(to).has(id)).length;
      if (p.match === "items") {
        expect(shared.length, b.id).toBeGreaterThanOrEqual(BOARD_DECIDE.pivotSharedItems);
        expect(p.items, b.id).toEqual(shared);
        if (/same items/.test(line.text)) expect(shared.length, b.id).toBe(mine.length);
        if (p.reason === "named") for (const id of p.items) expect(line.text, b.id).toContain(name(id));
      } else {
        expect(units, b.id).toBeGreaterThanOrEqual(BOARD_DECIDE.pivotSharedUnits);
        if (p.reason !== "none") expect(line.text, b.id).toContain(`keeping ${units} of these units`);
      }
      // Owner, 2026-11-14: a long line shortens its reason, never "pivot to" and the board.
      expect(line.text, b.id).toContain(`pivot to ${to.name}`);
    }
    expect(pivots).toBeGreaterThan(0);
  });

  // Owner's brief, 2026-11-14: shared items alone are no pivot.
  it("never pivots one reroll board to another, and labels a pivot that needs more levels as long-term", () => {
    for (const b of boards) {
      const line = lineOf(b, "pivot");
      if (!line || line.signal.kind !== "pivot") continue;
      const signal = line.signal;
      const to = boards.find((x) => x.id === signal.board)!;
      const rerolls = (x: (typeof boards)[number]) => x.when.decide.some((l) => l.signal.kind === "commit" && l.signal.unit !== undefined) || x.pieces.some((p) => p.unit.id === x.carry.unit.id && (p.stars ?? 1) >= 3);
      expect(rerolls(b) && rerolls(to), `${b.id} -> ${to.id}`).toBe(false);
      if (signal.when === "later") expect(line.text, b.id).toMatch(/^Long-term, if it's contested and you're healthy with gold for level \d+: pivot to /);
      else expect(line.text, b.id).toMatch(new RegExp(`^With (a rival|\\w+ rivals) on ${b.carry.unit.name}, pivot to `));
    }
  });

  it("names as the stop line's holder only a unit whose own recommended items use two of the carry's top items", () => {
    let named = 0;
    for (const b of boards) {
      const line = b.when.decide.find((l) => l.signal.kind === "stop");
      if (!line || line.signal.kind !== "stop" || !line.signal.holder) continue;
      named++;
      const mine = shown(b).slice(0, BOARD_DECIDE.pivotTopItems);
      const theirs = lookup.recommendedItems(line.signal.holder);
      const shared = mine.filter((id) => theirs.includes(id));
      expect(shared.length, `${b.id}: ${line.signal.holder}`).toBeGreaterThanOrEqual(BOARD_DECIDE.holderSharedItems);
      for (const id of line.signal.items) expect(shared, b.id).toContain(id);
      expect(lookup.unit(line.signal.holder)!.cost, b.id).toBeGreaterThanOrEqual(b.carry.unit.cost);
      expect(unitsOf(b).has(line.signal.holder), b.id).toBe(line.signal.onBoard === true);
    }
    expect(named).toBeGreaterThan(0);
  });

  it("an unrated board's box says only what its own units and items show", () => {
    for (const b of boards.filter((x) => x.strength === "unrated")) {
      const kinds = [...b.when.play, ...b.when.skip].map((l) => l.signal.kind);
      expect(kinds.filter((k) => ["econ", "streak", "save", "stabilise"].includes(k)), b.id).toEqual([]);
      expect(b.when.play.length + b.when.skip.length, b.id).toBeGreaterThan(0);
    }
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
  it("puts the most popular first, up to the limit", () => {
    const boards = [
      { id: "a", popularity: 1 },
      { id: "b", popularity: 5 },
      { id: "c", popularity: 2 },
      { id: "d", popularity: 3 },
      { id: "e", popularity: 4 },
    ];
    expect(lessonBoards(boards).map((b) => b.id)).toEqual(["a", "c", "d"]);
    expect(lessonBoards(boards, 2).map((b) => b.id)).toEqual(["a", "c"]);
    expect(lessonBoards([])).toEqual([]);
  });
});
