import { describe, expect, it } from "vitest";
import { MAX_SHOWN_AUGMENTS, boardName, checkAugments, emblemTraits, shownAugments, lessonBoards, toBoardViews, unitEffects, whenContextOf, type MetaBoardsFile } from "@/lib/boards/derive";
import { checkLayout, layoutUnit } from "@/lib/boards/positioning";
import { loadBoardNotes } from "@/lib/boards";
import type { ItemView, TraitView } from "@/lib/sets/catalog";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import levelling from "@/data/levelling.json";
import rules from "@/data/rules.json";
import { BUDGET, GLOSSARY_TERMS, checkTips, wordCount, type PlayStep } from "@/lib/boards/tips";
import glossary from "@/content/glossary.json";
import { getRecommendedBoards } from "@/lib/boards";
import { EARLY_COST, TRAIT_TERM_PREFIX, WHEN_LIMITS, WHEN_TERMS, boardPath, carryComponents, checkWhen, contestFact, earlyUnits, lineWords } from "@/lib/boards/when";
import { traitCounts } from "@/lib/boards/tips";
import { BOARD_FIT } from "@/config/boards";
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
  // Where units stand: tests/boards-positioning.test.ts.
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
        units: [cheapCarry, ...others.slice(0, 3)].map((u) => ({ unit: u.id, items: [] })),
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
          style: { kind: "fast-level", level: 9 },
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

  it("keeps resolvable boards in popularity order and places every unit by our positioning rules", () => {
    expect(views.map((v) => v.id)).toEqual(["cheap", "dear", "guided"]);
    for (const v of views) {
      const units = v.pieces.map((p) => layoutUnit(p.unit, p.items, catalog.traits));
      expect(checkLayout(units, v.layout)).toEqual([]);
      expect(v.pieces.map((p) => [p.row, p.col])).toEqual(v.layout.placements.map((p) => [p.row, p.col]));
    }
    // The cheap board's units hold no items: a board with no carry is still laid out.
    expect(views[0].layout.carryId).toBeNull();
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
    // With a guide: its difficulty is shown, its facts give the steps; carousel and augment picks are the priority rows, not lines.
    expect(views[2].difficulty).toBe("EASY");
    expect(views[2].steps.map((s) => s.label)).toEqual(["Plan", "Early", "Middle", "Late"]);
    expect(views[2].steps[0].text).toBe("A fast 9 board: level up first, roll later.");
    expect(views[2].augmentPriority).toEqual(["ECON", "ITEMS", "COMBAT"]);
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
        expect(uses, `${v.id}: ${up.unit.name} for the carry`).toBeGreaterThanOrEqual(Math.min(BOARD_FIT.holderSharedItems, held.size));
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
  const box = (b: (typeof boards)[number]) => [...b.when.play.map((l) => `PLAY ${l.text}`), ...b.when.skip.map((l) => `SKIP ${l.text}`)];
  const lines = (steps: PlayStep[]) => steps.map((s) => `${s.label}: ${s.sentences.map((x) => x.text).join(" | ")}`);

  it("keeps every card within the budget: a short Plan, two short bullets a block, about 110 words, a checked When box", () => {
    for (const b of boards) {
      expect({ board: b.id, problems: [...checkTips(b.tipInput, b.steps), ...checkWhen(whenContextOf(b)!, b.when)] }).toEqual({ board: b.id, problems: [] });
      expect(b.when.play.length, b.id).toBeGreaterThan(0);
      expect(b.when.skip.length, b.id).toBeGreaterThan(0);
      const words = b.steps.reduce((n, s) => n + s.sentences.reduce((m, x) => m + wordCount(x.text), 0), 0);
      expect(words, b.id).toBeLessThanOrEqual(BUDGET.cardWords);
      for (const s of b.steps.filter((x) => x.label !== "Plan")) {
        expect(s.sentences.length, `${b.id} ${s.label}`).toBeLessThanOrEqual(BUDGET.bullets);
        // A single move stays at the bullet target; a bullet joined from two related moves may run to the hard cap.
        for (const x of s.sentences) expect(wordCount(x.text), x.text).toBeLessThanOrEqual(x.clauses ? BUDGET.bulletHardWords : BUDGET.bulletWords);
      }
    }
  });

  // The carry's name may appear in a plan, health or contest line, never more than twice a list.
  it("names the carry at most twice in each list", () => {
    for (const b of boards) {
      const name = b.carry.unit.name;
      const count = (text: string) => text.split(new RegExp(`(?<!\\w)${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`)).length - 1;
      for (const [list, lines] of Object.entries({ play: b.when.play, skip: b.when.skip })) {
        expect(lines.reduce((sum, l) => sum + count(l.text), 0), `${b.id} ${list}: ${lines.map((l) => l.text).join(" | ")}`).toBeLessThanOrEqual(2);
      }
    }
  });

  // Owner's brief, 2026-11-14: "no 2-star Master Yi at 3-2" is not a baseline; a missed early upgrade is no reason to quit.
  it("never expects an upgrade before the plan's own roll for it, and never quits on a missing upgrade", () => {
    for (const b of boards) {
      for (const l of [...b.when.play, ...b.when.skip]) {
        expect(l.text, b.id).not.toMatch(/\b(no|without)\s+(a\s+)?[23]-star\b/i);
        // Any "N-star <unit>" next to a round of stage 3 or earlier: the shape of "a 2-star carry by 3-2".
        expect(l.text, b.id).not.toMatch(/\b[23]-star [A-Z][\w' ]*\b(by|at|before) [1-3]-\d/);
        expect(l.text, b.id).not.toMatch(/\b(by|at|before) [1-3]-\d\b.*\b[23]-star [A-Z]/);
      }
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
      const marked = termsOf([...b.steps.flatMap((s) => s.sentences.flatMap((x) => x.parts ?? []))]);
      expect(new Set(marked).size, b.id).toBe(marked.length);
      const box = termsOf([...b.when.play, ...b.when.skip].flatMap((l) => [...l.lead, ...l.rest]));
      expect(new Set(box).size, b.id).toBe(box.length);
      // A trait name links its own cheat-sheet entry: a trait the board's units carry.
      for (const t of [...marked, ...box]) {
        if (t.startsWith(TRAIT_TERM_PREFIX)) expect(b.tipInput.traits.some((tr) => `${TRAIT_TERM_PREFIX}${tr.id}` === t), `${b.id}: ${t}`).toBe(true);
        else expect(names.has(t.toLowerCase()), `${b.id}: ${t}`).toBe(true);
      }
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
      const text = [...b.when.play, ...b.when.skip].map((l) => l.text).concat(b.steps.map((s) => s.text)).join(" ");
      expect(text, b.id).not.toMatch(/hand-written|hand-entered|usual timings|may lag|tier list|TFT Academy|MetaTFT|tactics\.tools/i);
    }
  });

  // Owner, 2026-11-16: two short plain lines a section by default, three at most, true for this board.
  it("keeps every box to 1 to 3 short lines a section, with no rounds, gold amounts, copy counts or commit and pivot lines", () => {
    for (const b of boards) {
      const names = [...b.tipInput.board, ...b.tipInput.early].map((u) => u.name);
      for (const list of [b.when.play, b.when.skip]) {
        expect(list.length, b.id).toBeGreaterThanOrEqual(WHEN_LIMITS.lines[0]);
        expect(list.length, b.id).toBeLessThanOrEqual(WHEN_LIMITS.lines[1]);
        for (const l of list) {
          expect(lineWords(l.text, names), l.text).toBeLessThanOrEqual(15);
          expect(l.text, b.id).not.toMatch(/\d-\d/);
          expect(l.text, b.id).not.toMatch(/gold, the interest cap/i);
          expect(l.text, b.id).not.toMatch(/\b\d+\s+(of\s+\d+\s+)?copies\b|[23]-stars (would|need)/i);
          expect(l.text, b.id).not.toMatch(/commit or pivot|\bpivot\b|\bcommit\b/i);
        }
      }
      // The plan line leads Play, the health line leads Skip, and the two lists say different things.
      expect(b.when.play[0].kind, b.id).toBe("plan");
      expect(b.when.skip[0].kind, b.id).toBe("health");
      // Each fact once across the two lists.
      const kinds = [...b.when.play, ...b.when.skip].map((l) => l.kind);
      expect(kinds.filter((k) => k !== "contest").length, b.id).toBe(new Set(kinds.filter((k) => k !== "contest")).size);
    }
  });

  it("names in every misfit line the carry's two most needed damage components, rebuilt from the saved files", () => {
    let said = 0;
    for (const b of boards) {
      const line = b.when.skip.find((l) => l.kind === "misfit");
      if (!line) continue;
      said++;
      const carryId = b.tipInput.itemsCarryId ?? b.tipInput.carryId;
      const parts = carryComponents(whenContextOf(b)!);
      expect(parts.length, b.id).toBeGreaterThan(0);
      // Every named component is in a recipe of an item the carry holds, and is a plain component.
      const held = b.pieces.find((p) => p.unit.id === carryId)?.items ?? [];
      const recipeNames = held.flatMap((i) => lookup.item(i.id)?.recipe ?? []).filter((id) => lookup.item(id)?.category === "part").map((id) => lookup.item(id)!.name);
      for (const short of parts.slice(0, 2)) expect(recipeNames.some((n) => n.includes(short)), `${b.id}: ${short}`).toBe(true);
      expect(line.text, b.id).toMatch(/^Your items don't fit: this board needs \w+ and \w+ for its carry\.$|^Your items don't fit: this board needs \w+ for its carry\.$/);
    }
    expect(said).toBeGreaterThan(10);
  });

  // Owner, 2026-11-16: a board is recommended by the natural way from an early opener into it.
  it("derives each board's path: carry when the carry is found early, trait when an opener trait leads in, else item", () => {
    const counts = { carry: 0, trait: 0, item: 0 };
    for (const b of boards) {
      const ctx = whenContextOf(b)!;
      const path = boardPath(ctx);
      counts[path.kind]++;
      const carry = b.tipInput.board.find((u) => u.id === b.tipInput.carryId)!;
      // Carry path: the carry costs 3 or less and the plan plays it early or rolls it to 3 stars (not the plan style alone).
      const early = earlyUnits(ctx);
      const threeStar = carry.stars >= 3 || Object.values(b.tipInput.notes?.stages ?? {}).flat().some((st) => st.do === "roll" && st.for.some((f) => f.unit === carry.id && f.stars >= 3));
      expect(path.kind === "carry", b.id).toBe(carry.cost <= EARLY_COST + 1 && (early.some((u) => u.id === carry.id) || threeStar));
      const line = b.when.play.find((l) => l.kind === "opener");
      if (!line) continue;
      if (path.kind === "item") {
        // An item-path board names no trait as its opener.
        expect(line.text, b.id).toMatch(/^Any strong /);
        for (const t of b.tipInput.traits) expect(line.text, b.id).not.toContain(`${t.name} opener`);
      } else if (path.trait) {
        const trait = b.tipInput.traits.find((t) => t.id === path.trait!.id)!;
        expect(line.text, b.id).toContain(`${trait.name} opener`);
        // Switched on in the final board, and never a final-only trait: one of the plan's early units carries it
        // (a board without a saved early board: one of its 1- and 2-cost units, the ones found early).
        expect(traitCounts(b.tipInput.board).get(trait.id) ?? 0, `${b.id} ${trait.name}`).toBeGreaterThanOrEqual(trait.breakpoints[0]);
        const own = (u: (typeof early)[number]) => u.traitIds.filter((id) => !(u.emblemTraitIds ?? []).includes(id));
        if (early.length > 0) expect(early.some((u) => own(u).includes(trait.id)), `${b.id} ${trait.name}: an early unit has it`).toBe(true);
        else expect(b.tipInput.board.some((u) => u.cost <= EARLY_COST && own(u).includes(trait.id)), `${b.id} ${trait.name}: a cheap unit has it`).toBe(true);
      }
      if (path.kind === "carry") expect(line.text, b.id).toContain(`early ${carry.name} copies`);
      // The fallback opener (any opener of the carry's damage type) only where the carry runs on items, outside the trait.
      if (path.alternative) expect(path.trait?.carryHasIt || carry.cost <= EARLY_COST + 1, b.id).toBe(false);
    }
    // No class swallows the rest: each is used, and no more than half the boards are item-path.
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(0);
    expect(counts.item).toBeLessThanOrEqual(boards.length / 2);
  });

  // The owner's three examples (2026-11-16), from the general rule.
  it("writes Vanguard Alune as an item-path board: any strong AP opener, no Vanguard units needed", () => {
    const alune = boards.find((x) => x.id === "da-18-alune");
    expect(alune, "the Alune board is saved").toBeDefined();
    if (!alune) return;
    expect(boardPath(whenContextOf(alune)!).kind).toBe("item");
    expect(box(alune)).toEqual([
      "PLAY You can safely reach level 9 with gold left to spend.",
      "PLAY Any strong AP opener works; Vanguard units aren't needed early.",
      "SKIP Your health or gold is too low to push for level 9.",
      "SKIP Your items don't fit: this board needs Tears and Rods for its carry.",
    ]);
    // Blue Buff, Archangel's Staff and Jeweled Gauntlet on Alune: Tear, Rod, Gloves (owner's worked example).
    expect(alune.carouselPriority.map((c) => c.short)).toEqual(["Tear", "Rod", "Gloves"]);
  });

  it("writes Elderwood Draven as an item-path board once no cheap Elderwood unit leads into it", () => {
    // Until 18.6 Alistar (a 2-cost Elderwood unit) stayed on the final board, so an Elderwood opener led into it.
    // On 18.7 Hecarim took his place: every Elderwood unit left costs 3 or more, so any attack damage opener works.
    const draven = boards.find((x) => x.id === "da-draven18");
    expect(draven, "the Draven board is saved").toBeDefined();
    if (!draven) return;
    expect(boardPath(whenContextOf(draven)!)).toMatchObject({ kind: "item", damage: "attack" });
    expect(box(draven)).toContain("PLAY Any strong attack damage opener works; Elderwood units aren't needed early.");
  });

  it("writes Sprykin Azir as a carry-path board: early Azir or a Blackthorn opener, not Executioner", () => {
    const azir = boards.find((x) => x.id === "da-18-azir");
    expect(azir, "the Azir board is saved").toBeDefined();
    if (!azir) return;
    expect(boardPath(whenContextOf(azir)!)).toMatchObject({ kind: "carry", trait: { name: "Blackthorn" } });
    expect(box(azir)).toContain("PLAY Ideal: early Azir copies or a Blackthorn opener.");
    expect(box(azir).join(" ")).not.toMatch(/Executioner/);
  });

  it("says a contest line only at the carry's own threshold: one rival for a 3-star target, two for a 2-star", () => {
    for (const b of boards) {
      const contest = b.when.skip.find((l) => l.kind === "contest");
      if (!contest) continue;
      const fact = contestFact(whenContextOf(b)!, b.tipInput.carryId)!;
      expect(fact, b.id).not.toBeNull();
      if (fact.stars === 3) expect(contest.text).toBe(`Another player is already going for ${b.carry.unit.name}.`);
      else expect(contest.text).toBe(`Two other players are already going for ${b.carry.unit.name}.`);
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
      "PLAY You can safely reach level 9 with gold left to spend.",
      // Pebbles, Murkwolf and Scuttlecrab open, Pebbles and Murkwolf stay, and the carry is a Riftbeast too.
      "PLAY Ideal: a Riftbeast opener; Brambleback shares that trait.",
      "SKIP Your health or gold is too low to push for level 9.",
      "SKIP Your items don't fit: this board needs Bows and Rods for its carry.",
    ]);
    // No hand notes since 2026-11-16 (owner rule): the plan is built from the usual timings (derivedNotes).
    expect(lines(b.steps)).toEqual([
      "Plan: A fast 9 board: roll at 8, then level.",
      "Stages 1-2: Play Pebbles, Yorick, Scuttlecrab and Murkwolf early; Murkwolf holds items until you find Brambleback. | Level to 4 around 2-1, 5 around 2-5.",
      "Stage 3: Level to 6 around 3-2, 7 around 3-5.",
      "Stage 4: Level to 8 around 4-2 and roll for Brambleback; keep buying Krug until it's 3-star. | Add Sentinel; swap out Yorick and Scuttlecrab.",
      "Stage 5 and later: Elder Dragon takes 2 spaces, so level to 9 once Brambleback is 2-star. | Then roll for Elder Dragon, Gnar and Taric; play Rakan if you miss Taric, Sett if you miss Gnar.",
    ]);
    // The note keeps only its augment priority (no stages), so the plan above still comes from the usual timings; the priority rows carry the picks.
    expect(b.augmentPriority).toEqual(["ITEMS", "COMBAT", "ECON"]);
  });

  it("Adaptor Master Yi (a 3-cost reroll) reads exactly so", () => {
    const b = boards.find((x) => x.id === "da-18-masteryi-ad");
    if (!b) return;
    expect(box(b)).toEqual([
      "PLAY You can stay at level 7 and roll there for Master Yi.",
      // A 3-cost carry the plan plays early: its copies, or its own Blossom trait (Yorick stays).
      "PLAY Ideal: early Master Yi copies or a Blossom opener.",
      "SKIP Your health is too low to wait for Master Yi copies.",
      // A 3-star target: one rival collecting it is enough (docs/rules/spending.md rule 3b).
      "SKIP Another player is already going for Master Yi.",
    ]);
    expect(lines(b.steps)).toEqual([
      "Plan: A reroll board: stay at a low level and roll there for 3-star key units.",
      "Stages 1-2: Play Karma, Yorick, Gromp and Master Yi early. | Level to 4 around 2-1, 5 around 2-5.",
      "Stage 3: Level to 6 around 3-2.",
      "Stage 4: Level to 7 around 4-1, roll for 2-star Master Yi, then slow roll for 3-star Kog'Maw, Master Yi and Vi. | Add Krug, Nidalee and Sett; swap out Karma and Gromp.",
      "Stage 5 and later: Once the 3-stars are done or you settle for 2-stars, level to 8. | Then level toward 9 or 2-star Nidalee, whichever makes the board stronger now.",
    ]);
    // Notes rank item, reroll, economy, combat: reroll is none of the three kinds the row shows.
    expect(b.augmentPriority).toEqual(["ITEMS", "ECON", "COMBAT"]);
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
