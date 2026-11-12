import type { BoardView } from "@/lib/boards";
import type { PlayStep } from "@/lib/boards/derive";
import { BoardPicture, CarryBox, TraitChip } from "./BoardParts";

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

export const DIFFICULTY_WORDS = { EASY: "Easy to play", MEDIUM: "Medium to play", HARD: "Hard to play" } as const;

const LABEL = "text-sm font-bold tracking-wide text-ink-muted uppercase";

/** A block's sentences as a short list, one idea per line, so a long stage is easy to scan. */
function Sentences({ step }: { step: PlayStep }) {
  return (
    <ul className="m-0 list-none space-y-1.5 p-0 text-base">
      {step.sentences.map((s) => (
        <li key={s.text} className="flex gap-2">
          <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-muted" />
          <span className="min-w-0">{s.text}</span>
        </li>
      ))}
    </ul>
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
 * One recommended board, as one wide card: a header line (popularity
 * number, our name for it, the source's difficulty, the "Good first board"
 * mark), "Play this when" (when the hand-entered notes give conditions), the
 * picture of the board beside the carry and traits (side by side from laptop
 * width), then "How to play it": the Plan line and four blocks, one per
 * stage, each a short list. On phones the blocks fold (the first open) so a
 * long card stays easy to scan; from tablet width they flow down two
 * columns. Then the
 * carousel and augment lines. The words are built by lib/boards from the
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
      className="flex min-w-0 scroll-mt-6 flex-col gap-5 rounded-card bg-surface p-4 shadow-card sm:gap-6 sm:p-6"
    >
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-lg text-accent tabular"
        >
          {board.popularity}
        </span>
        <div className="flex min-w-0 flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
          <h2 id={headingId} className="min-w-0 text-xl leading-tight sm:text-2xl">
            <span className="sr-only">Board {board.popularity}: </span>
            {board.name}
          </h2>
          {(board.difficulty || board.goodFirst) && (
            <p className="m-0 flex flex-wrap gap-2">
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
          )}
        </div>
      </header>

      {board.playWhen.length > 0 && (
        <section aria-labelledby={`${headingId}-when`} className="rounded-control border border-line bg-sunken/60 px-4 py-3">
          <h3 id={`${headingId}-when`} className="m-0 text-sm font-bold tracking-wide text-accent uppercase">
            Play this when
          </h3>
          <ul className="m-0 mt-1.5 list-none space-y-1 p-0 text-base">
            {board.playWhen.map((line) => (
              <li key={line} className="flex gap-2">
                <span aria-hidden="true" className="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0">{line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
        <BoardPicture board={board} />

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby={`${headingId}-carry`}>
            <h3 id={`${headingId}-carry`} className={`mb-2 ${LABEL}`}>
              Carry
            </h3>
            <CarryBox board={board} />
          </section>
          <section aria-labelledby={`${headingId}-traits`}>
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

          {/* Phones: each stage folds, the first open. */}
          <div className="grid gap-2 md:hidden">
            {blocks.map((step, i) => (
              <details key={step.label} open={i === 0} className="group rounded-control bg-sunken">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-control px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
                  <BlockLabel step={step} />
                  <span aria-hidden="true" className="text-lg leading-none text-ink-muted transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none">
                    +
                  </span>
                </summary>
                <div className="px-3 pb-3">
                  <Sentences step={step} />
                </div>
              </details>
            ))}
          </div>

          {/* Tablet and wider: the four stages in two columns, read down then across, so a short stage never leaves an empty box beside a long one. */}
          <ol className="m-0 hidden list-none gap-3 p-0 md:block md:columns-2" aria-label="Stage by stage">
            {blocks.map((step) => (
              <li key={step.label} className="mb-3 min-w-0 break-inside-avoid rounded-control bg-sunken px-4 py-3 last:mb-0">
                <p className="m-0 mb-2">
                  <BlockLabel step={step} />
                </p>
                <Sentences step={step} />
              </li>
            ))}
          </ol>

          {board.facts.length > 0 && (
            <ul className="m-0 mt-4 list-none space-y-1 p-0 text-sm text-ink-muted">
              {board.facts.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-muted" />
                  <span className="max-w-prose">{line}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  );
}
