import type { BoardView } from "@/lib/boards";
import type { PlayStep } from "@/lib/boards/derive";
import type { TextPart } from "@/lib/boards/tips";
import { getGlossary } from "@/lib/glossary";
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

/** One half of the "When to play it" box: a heading with its mark, then short lines with glossary words linked. */
function WhenList({ title, lines, tone }: { title: string; lines: BoardView["when"]["play"]; tone: "play" | "skip" }) {
  if (lines.length === 0) return null;
  const mark = tone === "play" ? "bg-correct-tint text-correct" : "bg-retry-tint text-retry";
  return (
    <div className="min-w-0">
      <p className={`m-0 mb-1.5 flex items-center gap-2 text-sm font-bold tracking-wide uppercase ${tone === "play" ? "text-correct" : "text-retry"}`}>
        <span aria-hidden="true" className={`flex size-5 items-center justify-center rounded-full text-xs leading-none ${mark}`}>
          {tone === "play" ? "\u2713" : "\u2715"}
        </span>
        {title}
      </p>
      <ul className="m-0 list-none space-y-1 p-0 text-base leading-snug">
        {lines.map((line) => (
          <li key={line.text} className="flex gap-2">
            <span aria-hidden="true" className={`mt-[0.55em] size-1.5 shrink-0 rounded-full ${tone === "play" ? "bg-correct" : "bg-retry"}`} />
            <span className="min-w-0">{line.parts ? <Parts parts={line.parts} /> : line.text}</span>
          </li>
        ))}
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
 * difficulty), "When to play it" (play and skip signals, side by side from tablet width), the
 * board picture under "Positioning" with example augments under it ("Good augments"), beside the carry and traits (side by side from laptop
 * width), then "How to play it": the Plan line and four blocks, one per
 * stage, each at most three short lines (one column on phones, two balanced
 * columns from tablet width), with glossary words linked to the cheat sheet.
 * Then the carousel and augment lines. The words are built by lib/boards from the
 * saved guide facts, the notes and the set catalogue.
 */
export function BoardCard({ board }: { board: BoardView }) {
  const headingId = `board-${board.id}`;
  const plan = board.steps.find((s) => s.label === "Plan");
  const blocks = board.steps.filter((s) => s.label !== "Plan");
  return (
    <article
      id={board.id}
      aria-labelledby={headingId}
      className="flex min-w-0 scroll-mt-20 sm:scroll-mt-36 flex-col gap-5 rounded-card bg-surface p-4 shadow-card sm:gap-6 sm:p-6"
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
        <section aria-labelledby={`${headingId}-when`} className="rounded-control border border-line bg-sunken/60 px-4 py-3">
          <h3 id={`${headingId}-when`} className={`m-0 ${LABEL}`}>
            When to play it
          </h3>
          <div className="mt-2 grid gap-3 md:grid-cols-2 md:gap-5">
            <WhenList title="Play it when" lines={board.when.play} tone="play" />
            <WhenList title="Skip it when" lines={board.when.skip} tone="skip" />
          </div>
        </section>
      )}

      {/* Picture beside items and traits from laptop width; in the wide details panel (xl) picture, items and traits are three columns. */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.85fr)] xl:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          <section aria-labelledby={`${headingId}-positioning`}>
            <h3 id={`${headingId}-positioning`} className={`mb-2 ${LABEL}`}>
              Positioning
            </h3>
            <BoardPicture board={board} />
          </section>
          {board.augments.length > 0 && (
            <section aria-labelledby={`${headingId}-augments`}>
              <h3 id={`${headingId}-augments`} className={`mb-2 ${LABEL}`}>
                Good augments
              </h3>
              <AugmentChips augments={board.augments} labelId={`${headingId}-augments`} />
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5 xl:contents">
          <section aria-labelledby={`${headingId}-carry`} className="min-w-0">
            <h3 id={`${headingId}-carry`} className={`mb-2 ${LABEL}`}>
              Items
            </h3>
            <ItemHolders board={board} />
          </section>
          <section aria-labelledby={`${headingId}-traits`} className="min-w-0">
            <h3 id={`${headingId}-traits`} className={`mb-2 ${LABEL}`}>
              Traits
            </h3>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {board.traits.map((trait) => (
                <TraitChip key={trait.id} trait={trait} />
              ))}
            </ul>
          </section>
        </div>
      </div>

      {board.steps.length > 0 && (
        <section aria-labelledby={`${headingId}-how`} className="border-t border-line pt-5">
          <h3 id={`${headingId}-how`} className={`mb-2 ${LABEL}`}>
            How to play it
          </h3>
          {plan && <p className="m-0 mb-4 max-w-prose text-lg leading-snug">{plan.text}</p>}

          {/* The stages: one column on phones (each is at most three short lines, so nothing needs folding), two balanced columns from tablet width, a row of four in the wide panel. */}
          <ol className="m-0 grid list-none gap-2 p-0 md:grid-cols-2 md:gap-3 xl:grid-flow-col xl:grid-cols-none xl:auto-cols-fr" aria-label="Stage by stage">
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
