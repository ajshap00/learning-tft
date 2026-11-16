// Augment pictures and moments agree with the data they stand for:
// - a worked situation's offer picture (an augments figure with `offer`) draws the cards its own
//   setup offers (one per answer option), all real augments of one tier that
//   the set offers at that round;
// - checks that describe a kind of card describe one the set really has;
// - an augment moment built from a reroll board sits at the level that board's
//   plan holds at its round, with the units the plan has on the board then.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { AUGMENT_KINDS, PAYS } from "@/lib/lessons/augment-choice";
import { offerMatches, resolveFigure } from "@/lib/lessons/figure-resolve";
import { OFFER_CARDS, type OfferCard } from "@/lib/lessons/figures";
import { getReplays } from "@/lib/lessons/replays";
import { getExampleBoards } from "@/lib/boards";
import { boardAt, levelStages, walkStageOf } from "@/lib/boards/example-steps";
import { currentSetNumber, getSetLookup } from "@/lib/sets";

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const read = <T,>(name: string) => JSON.parse(readFileSync(`data/sets/${setNumber}/${name}`, "utf8")) as T;
const details = read<{ augments: Record<string, { name: string; tier?: number; text?: string }>; augmentPool: { rounds: Record<string, string[]> } }>("set-details.json");
const examples = read<{
  augments: Record<string, { kind: string; pays?: string }>;
  situations: { id: string; label: string; round: string; level: number; from: string; board: string[]; quiz?: { situation: string } }[];
}>("augment-examples.json");
const metaBoards = read<{ boards: { id: string; guide?: { style?: { kind: string } } }[] }>("meta-boards.json");

/** The hand-picked augment by the name a picture shows (several set files reuse a name), with the rounds the set offers it at. */
const byName = new Map(
  Object.keys(examples.augments).map((id) => [details.augments[id]?.name ?? id, { id, ...details.augments[id], rounds: details.augmentPool.rounds[id] ?? [] }]),
);

const situations = TRACK_IDS.flatMap((track) =>
  getLessons(track).flatMap((lesson) => [
    ...(lesson.scenarios ?? []).map((s) => ({ s, at: `${lesson.id}/${s.id}` })),
    ...getReplays(lesson.id).flatMap((r) => r.situations.map((s) => ({ s, at: `${lesson.id}/${r.id}/${s.id}` }))),
  ]),
);

describe("offer pictures beside a worked situation", () => {
  it("name the same cards as augment-choice", () => {
    expect([...OFFER_CARDS].sort()).toEqual([...AUGMENT_KINDS.filter((k) => k !== "economy"), ...PAYS].sort());
  });

  const offers = situations.filter(({ s }) => s.figure?.kind === "augments" && s.figure.offer !== undefined);

  it("exist where a situation offers named kinds of card (next-steps augments r3)", () => {
    expect(offers.map(({ at }) => at)).toContain("augments/r3/augments-experience");
  });

  it("list exactly the cards the situation's options choose between", () => {
    for (const { s, at } of offers) {
      const spec = s.figure as { offer: OfferCard[] };
      // An option named only "economy" stands for whichever economy card the picture draws.
      const named = spec.offer.map((o) => ((PAYS as readonly string[]).includes(o) && !s.options.some((x) => x.id === o) ? "economy" : o));
      expect([...named].sort(), at).toEqual(s.options.map((o) => o.id).sort());
    }
  });

  it("draw one real card per offered entry, all of one tier, each offered by the set at the moment's round", () => {
    for (const { s, at } of offers) {
      const spec = s.figure as { offer: OfferCard[]; round: string };
      expect(spec.round, at).toBe(s.state.stage);
      const view = resolveFigure(s.figure!);
      expect(view?.kind, at).toBe("augments");
      if (view?.kind !== "augments") continue;
      expect(view.cards.length, at).toBe(spec.offer.length);
      expect(new Set(view.cards.map((c) => c.tier)).size, at).toBe(1);
      view.cards.forEach((card, i) => {
        const real = byName.get(card.name);
        expect(real, `${at}: ${card.name}`).toBeDefined();
        expect(real!.rounds, `${at}: ${card.name}`).toContain(spec.round);
        const entry = examples.augments[real!.id] as { kind: "economy"; pays?: (typeof PAYS)[number] };
        expect(offerMatches(entry, spec.offer[i]), `${at}: ${card.name} is not a ${spec.offer[i]} card`).toBe(true);
      });
    }
  });
});

describe("checks that describe a kind of card", () => {
  // Each described card, pinned to a real augment whose game text gives what the option says.
  const PINNED = [
    {
      lesson: "augments-in-context",
      question: /^Your carry attacks rather than casts\. Which combat card/,
      cards: {
        a: { id: "DA_CryMeARiver", says: /mana regeneration/i, text: /Mana Regen/ },
        c: { id: "DA_ClockworkAccelerator", says: /attack speed/i, text: /Attack Speed/ },
      },
    },
  ];

  it("describe cards the set offers at a shared augment round", () => {
    for (const pin of PINNED) {
      const check = getReplays(pin.lesson)
        .flatMap((r) => r.checks)
        .find((c) => pin.question.test(c.question));
      expect(check, pin.question.source).toBeDefined();
      const rounds = Object.values(pin.cards).map((card) => details.augmentPool.rounds[card.id] ?? []);
      expect(rounds[0].filter((r) => rounds.every((list) => list.includes(r))).length, pin.question.source).toBeGreaterThan(0);
      for (const [optionId, card] of Object.entries(pin.cards)) {
        const option = check!.options.find((o) => o.id === optionId)!;
        expect(option.text, card.id).toMatch(card.says);
        expect(details.augments[card.id]?.text ?? "", card.id).toMatch(card.text);
        expect(details.augments[card.id]?.tier, card.id).toBe(details.augments[Object.values(pin.cards)[0].id]?.tier);
      }
    }
  });
});

describe("augment moments built from a reroll board", () => {
  const boards = getExampleBoards(setNumber);
  const reroll = examples.situations.filter((s) => metaBoards.boards.find((b) => b.id === s.from)?.guide?.style?.kind === "reroll");
  const STAY = /\b(?:staying|stays?) at level (\d+)/i;

  // Every reroll moment is held to its board's plan; Moment 4 must be among them.
  it("include Moment 4", () => {
    expect(reroll.map((s) => s.id)).toContain("pairs");
  });

  for (const s of reroll) {
    it(`${s.label} (${s.id}) sits at the level its board's plan holds at ${s.round}, and its text says that level`, () => {
      const b = boards.find((x) => x.id === s.from);
      expect(b?.walk, s.from).toBeTruthy();
      const stage = walkStageOf(s.round);
      const { from, to } = levelStages(b!.walk!, s.level);
      expect(from <= stage && stage <= to, `level ${s.level} is not held at ${s.round} (walk stages ${from}-${to})`).toBe(true);
      const said = s.quiz ? STAY.exec(s.quiz.situation) : null;
      if (said) expect(Number(said[1]), "the moment's text names another level").toBe(s.level);
    });
  }

  // Moment 4's board is the plan's board at that moment. (Other moments still field units their plan adds later: not pinned yet.)
  it("Moment 4 fields the units its board's plan has at its round and level", () => {
    const s = examples.situations.find((x) => x.id === "pairs")!;
    const b = boards.find((x) => x.id === s.from)!;
    const planned = boardAt(b, walkStageOf(s.round), s.level).map((p) => p.unit.id);
    expect([...s.board].sort()).toEqual([...planned].sort());
  });
});

describe("set data used above", () => {
  it("is the current set's", () => {
    expect(lookup.augment("DA_ClockworkAccelerator")?.name).toBe(details.augments.DA_ClockworkAccelerator.name);
  });
});
