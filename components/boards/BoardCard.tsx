import type { BoardView } from "@/lib/boards";
import type { PlayStep } from "@/lib/boards/derive";
import type { TextPart } from "@/lib/boards/tips";
import { getGlossary } from "@/lib/glossary";
import { splitCondition, traitsForDetails } from "@/lib/boards/present";
import { AugmentChips } from "./AugmentChips";
import { BoardPicture, ItemHolders, TraitChip } from "./BoardParts";
import { StrengthChip } from "./StrengthChip";

/** Accent colour of each "How to play it" block, in game order: the same four colours on every card. */
const STEP_DOT: Record<string, string> = {
  Early: "bg-correct",
  Middle: "bg-sky",
  Late: "bg-accent",
  "Stages 1-2": "bg-correct",
  "Stage 3": "bg-sky",
  "Stage 4": "bg-accent",
  "Stage 5 and later": "bg-primary",
};

const DIFFICULTY_WORDS = { EASY: "Difficulty: Easy", MEDIUM: "Difficulty: Medium", HARD: "Difficulty: Hard" } as const;

const LABEL = "text-sm font-bold tracking-wide text-ink-muted uppercase";

/**
 * The comp's arrangements (see the comment on its grid): "beside" puts the board next to a column of item
 * cards with the trait tiles across the width under them; "wide" puts the traits under the items, beside the
 * board; "stacked" puts the board alone on its row (capped, centred) above the item cards. Boards with up to
 * four item cards go beside from 42rem and wide from 64rem. With more, a column of item cards would run far
 * past the board, so they stack until 64rem, go beside until 72rem (the items two across) and wide after.
 */
const COMP_LAYOUT = {
  few: "@2xl:grid-cols-[minmax(0,30rem)_minmax(14rem,1fr)] @2xl:[grid-template-areas:'board_items'_'traits_traits'] @5xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] @5xl:grid-rows-[auto_1fr] @5xl:[grid-template-areas:'board_items'_'board_traits']",
  many: "@2xl:grid-cols-1 @2xl:[grid-template-areas:'board'_'items'_'traits'] @5xl:grid-cols-[minmax(0,30rem)_minmax(14rem,1fr)] @5xl:[grid-template-areas:'board_items'_'traits_traits'] @6xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] @6xl:grid-rows-[auto_1fr] @6xl:[grid-template-areas:'board_items'_'board_traits']",
} as const;

/** Glossary anchors by every name a word goes by (its term and the names it is also called), lower case. */
let anchors: Map<string, string> | null = null;
function anchorFor(term: string): string | null {
  if (!anchors) {
    anchors = new Map();
    for (const group of getGlossary().groups) {
      for (const entry of group.entries) {
        for (const name of [entry.term, ...entry.alsoCalled]) anchors.set(name.toLowerCase(), entry.anchor);
      }
    }
  }
  return anchors.get(term.toLowerCase()) ?? null;
}

/** Words with glossary terms linked to their meaning on the cheat sheet (plain text when the word is not in the glossary). */
function Parts({ parts }: { parts: TextPart[] }) {
  return (
    <>
      {parts.map((part, i) => {
        if (typeof part === "string") return part;
        const anchor = anchorFor(part.term);
        return anchor ? (
          <a
            key={i}
            href={`/cheat-sheet#${anchor}`}
            className="rounded-sm text-inherit underline decoration-ink-muted decoration-dotted decoration-1 underline-offset-[0.2em] hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {part.text}
          </a>
        ) : (
          part.text
        );
      })}
    </>
  );
}

/** A block's sentences as a short list, one idea per line. */
function Sentences({ step }: { step: PlayStep }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0 text-base leading-snug">
      {step.sentences.map((s) => (
        <li key={s.text} className="flex gap-2">
          <span aria-hidden="true" className="mt-[0.55em] size-1 shrink-0 rounded-full bg-ink-muted" />
          <span className="min-w-0">{s.parts ? <Parts parts={s.parts} /> : s.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Colours of each part of the "When to play it" box: heading text, heading mark, line dot. */
const WHEN_TONE = {
  play: { text: "text-correct", mark: "bg-correct-tint text-correct", dot: "bg-correct", glyph: "\u2713" },
  skip: { text: "text-retry", mark: "bg-retry-tint text-retry", dot: "bg-retry", glyph: "\u2715" },
  decide: { text: "text-accent", mark: "bg-accent-tint text-accent", dot: "bg-accent", glyph: "\u2192" },
} as const;

/** One part of the "When to play it" box: a heading with its mark, then short lines, each with its condition in bold (the words to scan for) and glossary words linked. */
function WhenList({ title, lines, tone, id }: { title: string; lines: BoardView["when"]["play"]; tone: keyof typeof WHEN_TONE; id: string }) {
  if (lines.length === 0) return null;
  const { text, mark, dot, glyph } = WHEN_TONE[tone];
  return (
    <div className="min-w-0">
      <p id={id} className={`m-0 mb-2 flex items-center gap-2 text-sm font-bold tracking-wide uppercase ${text}`}>
        <span aria-hidden="true" className={`flex size-5 items-center justify-center rounded-full text-xs leading-none ${mark}`}>
          {glyph}
        </span>
        {title}
      </p>
      <ul aria-labelledby={id} className="m-0 list-none space-y-2 p-0 text-base leading-snug">
        {lines.map((line) => {
          const split = splitCondition(line);
          return (
            <li key={line.text} className="flex gap-2.5">
              <span aria-hidden="true" className={`mt-[0.5em] size-1.5 shrink-0 rounded-full ${dot}`} />
              <span className="min-w-0 text-ink-muted">
                {split ? (
                  <>
                    <strong className="font-bold text-ink">
                      <Parts parts={split.lead} />
                    </strong>
                    <Parts parts={split.rest} />
                  </>
                ) : (
                  <span className="text-ink">{line.parts ? <Parts parts={line.parts} /> : line.text}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BlockLabel({ step }: { step: PlayStep }) {
  return (
    <span className="flex items-center gap-2 text-sm font-bold tracking-wide text-ink uppercase">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${STEP_DOT[step.label] ?? "bg-primary"}`} />
      {step.label}
    </span>
  );
}

/**
 * One recommended board, as one wide card: a header line (our name for it,
 * its strength right now, the "Good first board" mark, the source's
 * difficulty), "When to play it" (play and skip signals, side by side once
 * the card is wide enough), the board picture ("Positioning") with the
 * units' items and the traits beside or under it, "Good augments" across
 * the width, then "How to play it": the Plan line and four blocks, one per
 * stage, each at most three short lines (one column on narrow cards, two
 * balanced columns, then one row of four on wide ones), with glossary words
 * linked to the cheat sheet. Everything is laid out by the card's own width
 * (container queries), so it fits the details panel at any screen size.
 * Then the carousel and augment lines. The words are built by lib/boards from the
 * saved guide facts, the notes and the set catalogue.
 */
// On phones the card drops its own tile and padding: the details panel already frames it, so the board gets the width.
export function BoardCard({ board }: { board: BoardView }) {
  const headingId = `board-${board.id}`;
  const plan = board.steps.find((s) => s.label === "Plan");
  const blocks = board.steps.filter((s) => s.label !== "Plan");
  // More than four item cards would make a column of them far taller than the board (COMP_LAYOUT).
  const manyHolders = board.pieces.filter((p) => p.items.length > 0).length > 4;
  return (
    <article
      id={board.id}
      aria-labelledby={headingId}
      className="@container flex min-w-0 scroll-mt-20 flex-col gap-4 sm:scroll-mt-36 sm:rounded-card sm:bg-surface sm:p-5 sm:shadow-card"
    >
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
          <h2 id={headingId} className="min-w-0 text-xl leading-tight sm:text-2xl">
            {board.name}
          </h2>
          <p className="m-0 flex flex-wrap gap-2">
            <StrengthChip strength={board.strength} />
            {board.goodFirst && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-2.5 py-0.5 text-sm font-bold text-correct">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
                Good first board
              </span>
            )}
            {board.difficulty && (
              <span className="inline-flex items-center rounded-full bg-sunken px-2.5 py-0.5 text-sm font-bold text-ink-muted">
                {DIFFICULTY_WORDS[board.difficulty]}
              </span>
            )}
          </p>
        </div>
      </header>

      {(board.when.play.length > 0 || board.when.skip.length > 0) && (
        <section aria-labelledby={`${headingId}-when`} className="rounded-control border border-line bg-sunken/60 px-4 py-3.5 sm:px-5">
          {/* The two halves carry their own visible headings, so this one is for screen readers only. */}
          <h3 id={`${headingId}-when`} className="sr-only">
            When to play it
          </h3>
          {/*
            Side by side with a hairline between them once each half has room for its lines; "Commit or pivot"
            (when to go all in, and where to go if the carry is contested) runs across under both halves, and
            becomes a third column on the widest cards so the box stays short and the board comes up sooner.
          */}
          <div className={`grid gap-4 @2xl:grid-cols-2 @2xl:gap-x-0 ${board.when.decide.length > 0 ? "@5xl:grid-cols-[1.2fr_1fr_1fr]" : ""}`}>
            <div className="min-w-0 @2xl:pr-6">
              <WhenList title="Play it when" lines={board.when.play} tone="play" id={`${headingId}-play`} />
            </div>
            <div className="min-w-0 border-t border-line pt-4 empty:hidden @2xl:border-t-0 @2xl:border-l @2xl:pt-0 @2xl:pl-6">
              <WhenList title="Skip it when" lines={board.when.skip} tone="skip" id={`${headingId}-skip`} />
            </div>
            {board.when.decide.length > 0 && (
              <div className="min-w-0 border-t border-line pt-4 @2xl:col-span-2 @5xl:col-span-1 @5xl:border-t-0 @5xl:border-l @5xl:pt-0 @5xl:pl-6">
                <WhenList title="Commit or pivot" lines={board.when.decide} tone="decide" id={`${headingId}-decide`} />
              </div>
            )}
          </div>
        </section>
      )}

      {/*
        The comp at a glance, laid out by the card's own width (container queries, so the same card fits the
        details panel at any size; COMP_LAYOUT): narrow, one column (board, items, traits); medium, the board
        (at most 30rem wide) beside a column of up to four item cards, or alone on its row above them when
        there are more, with the trait tiles across the width under them; wide, the board (at most 30rem) beside the item cards with the
        traits under the items. The board is capped so the item cards and traits get the width (three item
        cards and four trait tiles across at laptop size) and the whole comp fits on a laptop screen. The
        board's ground stretches to its row, so no column leaves a hole. Good augments then span the width.
      */}
      <div className={`grid gap-4 @2xl:gap-x-6 ${COMP_LAYOUT[manyHolders ? "many" : "few"]}`}>
        <section aria-labelledby={`${headingId}-positioning`} className="flex w-full min-w-0 flex-col @2xl:max-w-[30rem] @2xl:justify-self-center @2xl:[grid-area:board]">
          <h3 id={`${headingId}-positioning`} className={`mb-2 ${LABEL}`}>
            Positioning
          </h3>
          <BoardPicture board={board} fill />
        </section>
        <section aria-labelledby={`${headingId}-carry`} className="min-w-0 @2xl:[grid-area:items]">
          <h3 id={`${headingId}-carry`} className={`mb-2 ${LABEL}`}>
            Items
          </h3>
          <ItemHolders board={board} />
        </section>
        <section aria-labelledby={`${headingId}-traits`} className="min-w-0 @2xl:[grid-area:traits]">
          <h3 id={`${headingId}-traits`} className={`mb-2 ${LABEL}`}>
            Traits
          </h3>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-1.5 p-0">
            {traitsForDetails(board.traits).map((trait) => (
              <TraitChip key={trait.id} trait={trait} fill />
            ))}
          </ul>
        </section>
      </div>

      {board.augments.length > 0 && (
        <section aria-labelledby={`${headingId}-augments`}>
          <h3 id={`${headingId}-augments`} className={`mb-2 ${LABEL}`}>
            Good augments
          </h3>
          <AugmentChips augments={board.augments} labelId={`${headingId}-augments`} />
        </section>
      )}

      {board.steps.length > 0 && (
        <section aria-labelledby={`${headingId}-how`} className="border-t border-line pt-4">
          <h3 id={`${headingId}-how`} className={`mb-2 ${LABEL}`}>
            How to play it
          </h3>
          {plan && <p className="m-0 mb-3 max-w-prose text-lg leading-snug">{plan.text}</p>}

          {/* The stages: one column on phones (each is at most three short lines, so nothing needs folding), two balanced columns from tablet width, a row of four in the wide panel. */}
          <ol className="m-0 grid list-none gap-2 p-0 @2xl:grid-cols-2 @2xl:gap-3 @5xl:grid-flow-col @5xl:grid-cols-none @5xl:auto-cols-fr" aria-label="Stage by stage">
            {blocks.map((step) => (
              <li key={step.label} className="min-w-0 rounded-control bg-sunken px-3.5 py-2.5">
                <p className="m-0 mb-1.5">
                  <BlockLabel step={step} />
                </p>
                <Sentences step={step} />
              </li>
            ))}
          </ol>

          {board.facts.length > 0 && (
            <ul className="m-0 mt-4 list-none space-y-1 p-0 text-sm text-ink-muted">
              {board.facts.map((line, i) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-muted" />
                  <span className="max-w-prose">{board.factParts[i] ? <Parts parts={board.factParts[i]} /> : line}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  );
}
