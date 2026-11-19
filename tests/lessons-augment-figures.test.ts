// Augment card pictures beside a worked situation (lesson scenarios and
// replays): a trait card the picture shows must be for a trait the
// situation's board already has, or the situation must say it means a change
// of plan. Otherwise the picture contradicts the board drawn next to it.
// Reading cards (`sections`) have no board, so their augment pictures are
// generic examples of each kind and are not checked here.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import { getReplays } from "@/lib/lessons/replays";
import { sceneBoard } from "@/lib/lessons/scenario-scene";
import type { LessonScenario } from "@/lib/lessons/scenarios";
import { boardAt, walkStageOf } from "@/lib/boards/example-steps";
import { currentSetNumber, getSetLookup } from "@/lib/sets";

const setNumber = currentSetNumber();
const lookup = getSetLookup(setNumber)!;
const examples = JSON.parse(readFileSync(`data/sets/${setNumber}/augment-examples.json`, "utf8")) as {
  augments: Record<string, { kind: string; trait?: string }>;
};

/** Trait card name (as the picture shows it) to the trait it boosts. */
const traitByCard = new Map(
  Object.entries(examples.augments)
    .filter(([, a]) => a.kind === "trait" && a.trait)
    .map(([id, a]) => [lookup.augment(id)?.name ?? id, lookup.trait(a.trait!)?.name ?? a.trait!]),
);

/** Words that frame a card as a change of plan, in the moment's setup, question or options. */
const PIVOT = /\b(?:pivot|start again|(?:switch|change) (?:to|your board|boards|carries|plans))\b/i;

/** Trait cards in a situation's augment picture that neither fit its board nor are framed as a pivot. */
function misfits(s: LessonScenario): string[] {
  if (s.figure?.kind !== "augments") return [];
  const view = resolveFigure(s.figure);
  if (!view || view.kind !== "augments") return [];
  const b = sceneBoard(s.scene, s.state);
  const units = b ? boardAt(b, walkStageOf(s.state.stage), s.state.level) : [];
  const onBoard = new Set(units.flatMap((p) => (lookup.unit(p.unit.id)?.traits ?? []).map((t) => lookup.trait(t)?.name ?? t)));
  const framed = [...s.setup, s.question, ...s.options.map((o) => o.text)].some((t) => PIVOT.test(t));
  return view.cards
    .filter((c) => c.kind === "Trait")
    .map((c) => ({ card: c.name, trait: traitByCard.get(c.name) }))
    .filter(({ trait }) => !trait || (!onBoard.has(trait) && !framed))
    .map(({ card, trait }) => `${card} (${trait ?? "unknown trait"})`);
}

const situations = TRACK_IDS.flatMap((track) =>
  getLessons(track).flatMap((lesson) => [
    ...(lesson.scenarios ?? []).map((s) => ({ s, at: `${lesson.id}/${s.id}` })),
    ...getReplays(lesson.id).flatMap((r) => r.situations.map((s) => ({ s, at: `${lesson.id}/${r.id}/${s.id}` }))),
  ]),
);

describe("augment pictures beside a board", () => {
  it("show a trait card only for a trait on the board, or one the moment frames as a change of plan", () => {
    for (const { s, at } of situations) expect(misfits(s), at).toEqual([]);
  });

  it("catch a trait card the board does not play (the check itself works)", () => {
    // The generic kinds picture beside a 2-1 board: its trait card's trait is on none of the board's units.
    const base = situations.find(({ s }) => s.state.stage === "2-1")!.s;
    const probe: LessonScenario = { ...base, setup: ["It's 2-1."], question: "Which card?", figure: { kind: "augments", show: "kinds" } };
    const view = resolveFigure(probe.figure!);
    const trait = view?.kind === "augments" ? view.cards.find((c) => c.kind === "Trait") : undefined;
    if (!trait) return; // the set's kinds picture has no trait card, so there is nothing to catch
    const units = boardAt(sceneBoard(probe.scene, probe.state)!, walkStageOf(probe.state.stage), probe.state.level);
    const plays = units.some((p) => (lookup.unit(p.unit.id)?.traits ?? []).some((t) => lookup.trait(t)?.name === traitByCard.get(trait.name)));
    expect(misfits(probe).length).toBe(plays ? 0 : 1);
    // Ordinary trait wording ("switched on") is not a change of plan, so it must not excuse the card.
    const worded: LessonScenario = { ...probe, setup: ["It's 2-1, and one trait is switched on and another switches on soon."] };
    expect(misfits(worded).length).toBe(plays ? 0 : 1);
  });
});
