import type { BoardView } from "@/lib/boards";
import { BoardPicture, CarryBox, TraitChip } from "./BoardParts";

/** Accent colour of each "How to play it" step, in game order. */
const STEP_DOT: Record<string, string> = {
  Plan: "bg-primary",
  Early: "bg-correct",
  Middle: "bg-sky",
  Late: "bg-accent",
};

export const DIFFICULTY_WORDS = { EASY: "Easy to play", MEDIUM: "Medium to play", HARD: "Hard to play" } as const;

/**
 * One recommended board, as one wide card: a header line (popularity
 * number, our name for it, the source's difficulty, the "Good first
 * board" mark), then from laptop width the picture of the board on the
 * left and the carry and traits on the right, and under both "How to play
 * it" as up to four small labelled steps and the carousel and augment
 * lines. The words are built by lib/boards from the saved guide facts and
 * the set catalogue.
 */
export function BoardCard({ board }: { board: BoardView }) {
  const headingId = `board-${board.id}`;
  return (
    <article aria-labelledby={headingId} className="flex h-full min-w-0 flex-col gap-5 rounded-card bg-surface p-4 shadow-card sm:p-6">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-lg text-accent tabular"
        >
          {board.popularity}
        </span>
        <h2 id={headingId} className="min-w-0 text-xl leading-tight sm:text-2xl">
          <span className="sr-only">Board {board.popularity}: </span>
          {board.name}
        </h2>
        {board.difficulty && (
          <p className="m-0 inline-flex items-center rounded-full bg-sunken px-2.5 py-0.5 text-sm font-bold text-ink-muted">
            {DIFFICULTY_WORDS[board.difficulty]}
          </p>
        )}
        {board.goodFirst && (
          <p className="m-0 inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-2.5 py-0.5 text-sm font-bold text-correct">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
            Good first board
          </p>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-6">
        <BoardPicture board={board} />

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby={`${headingId}-carry`}>
            <h3 id={`${headingId}-carry`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
              Carry
            </h3>
            <CarryBox board={board} />
          </section>
          <section aria-labelledby={`${headingId}-traits`}>
            <h3 id={`${headingId}-traits`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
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
        <section aria-labelledby={`${headingId}-how`}>
          <h3 id={`${headingId}-how`} className="mb-2 text-sm font-bold tracking-wide text-ink-muted uppercase">
            How to play it
          </h3>
          <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
            {board.steps.map((step) => (
              <li key={step.label} className="min-w-0 rounded-control bg-sunken px-3 py-2.5">
                <p className="m-0 flex items-center gap-1.5 text-xs font-bold tracking-wide text-ink-muted uppercase">
                  <span aria-hidden="true" className={`size-2 rounded-full ${STEP_DOT[step.label] ?? "bg-primary"}`} />
                  {step.label}
                </p>
                <p className="m-0 mt-1 text-base">{step.text}</p>
              </li>
            ))}
          </ol>
          {board.facts.length > 0 && (
            <ul className="m-0 mt-3 list-none space-y-1 p-0 text-sm text-ink-muted">
              {board.facts.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-ink-muted" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </article>
  );
}
