import type { BoardDetail } from "@/lib/boards/detail";
import type { TextPart } from "@/lib/boards/tips";
import { splitCondition, traitsForDetails } from "@/lib/boards/present";
import { AugmentChips } from "./AugmentChips";
import { BoardPicture, ItemHolders, TraitChip } from "./BoardParts";
import { DifficultyChip } from "./DifficultyChip";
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

const LABEL = "text-sm font-bold text-ink-muted";

/**
 * The comp at a glance on a wide card (from 64rem): the board on the left, its item cards and traits
 * beside it, then "When to play it" across the width. The page order (board, items, traits, when) is the
 * reading order on phones and for screen readers, and the areas follow it column by column.
 */
const TOP_LAYOUT =
  "@5xl:grid-cols-2 @5xl:grid-rows-[auto_1fr_auto] @5xl:[grid-template-areas:'board_items'_'board_traits'_'when_when']";

type Step = BoardDetail["steps"][number];
type Line = BoardDetail["when"]["play"][number];
type Anchors = BoardDetail["anchors"];

/** Words with glossary terms linked to their meaning on the cheat sheet (plain text when the word is not in the glossary; `anchors` are resolved on the server, lib/boards/detail). */
function Parts({ parts, anchors }: { parts: TextPart[]; anchors: Anchors }) {
  return (
    <>
      {parts.map((part, i) => {
        if (typeof part === "string") return part;
        const anchor = anchors[part.term.toLowerCase()];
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
function Sentences({ step, anchors }: { step: Step; anchors: Anchors }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0 text-base leading-snug">
      {step.sentences.map((s) => (
        <li key={s.text} className="flex gap-2">
          <span aria-hidden="true" className="mt-[0.55em] size-1 shrink-0 rounded-full bg-ink-muted" />
          <span className="min-w-0">{s.parts ? <Parts parts={s.parts} anchors={anchors} /> : s.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Colours of each part of the "When to play it" box: heading text, heading mark, line dot; and the mark's icon (a tick, a cross, an arrow) as an SVG path on a 16-unit grid. */
const WHEN_TONE = {
  play: { text: "text-correct", mark: "bg-correct-tint text-correct", dot: "bg-correct", iconPath: "M3 8.5l3.2 3L13 4.5" },
  skip: { text: "text-retry", mark: "bg-retry-tint text-retry", dot: "bg-retry", iconPath: "M4 4l8 8M12 4l-8 8" },
  decide: { text: "text-accent", mark: "bg-accent-tint text-accent", dot: "bg-accent", iconPath: "M3 8h10M9 4l4 4-4 4" },
} as const;

/** One part of the "When to play it" box: a heading with its mark, then short lines, each with its condition in bold (the words to scan for) and glossary words linked. */
function WhenList({ title, lines, tone, id, anchors }: { title: string; lines: Line[]; tone: keyof typeof WHEN_TONE; id: string; anchors: Anchors }) {
  if (lines.length === 0) return null;
  const { text, mark, dot, iconPath } = WHEN_TONE[tone];
  return (
    <div className="min-w-0">
      <p id={id} className={`m-0 mb-2 flex items-center gap-2 text-sm font-bold ${text}`}>
        <span aria-hidden="true" className={`flex size-5 items-center justify-center rounded-full text-xs leading-none ${mark}`}>
          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
            <path d={iconPath} />
          </svg>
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
                      <Parts parts={split.lead} anchors={anchors} />
                    </strong>
                    <Parts parts={split.rest} anchors={anchors} />
                  </>
                ) : (
                  <span className="text-ink">{line.parts ? <Parts parts={line.parts} anchors={anchors} /> : line.text}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BlockLabel({ step }: { step: Step }) {
  return (
    <span className="flex items-center gap-2 text-sm font-bold text-ink">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${STEP_DOT[step.label] ?? "bg-primary"}`} />
      {step.label}
    </span>
  );
}

/**
 * One recommended board, as one wide card in the Boards page's panel (its
 * details are loaded when the panel opens: lib/boards/detail): a header line
 * (our name for it, its tier chip and the source's difficulty; no numbers:
 * they are internal only, owner 2026-11-15), then "How to play it" first
 * (audit B-16: the step-by-step plan is what a beginner needs most): the Plan
 * line and the board's stage blocks in order, each at most three short lines
 * (one column on narrow cards, two balanced columns, then one row on wide
 * ones), then the carousel and augment lines. Then the comp: the board
 * picture ("Positioning", with name tags, its front and back edges and a note
 * when the layout breaks the usual rule), the units' items, the traits and
 * "When to play it" (play, skip, commit or pivot; TOP_LAYOUT), and "Good
 * augments" across the width. Glossary words link to the cheat sheet.
 * Everything is laid out by the card's own width (container queries), so it
 * fits the details panel at any screen size.
 */
// On phones the card drops its own tile and padding: the details panel already frames it, so the board gets the width.
export function BoardCard({ board }: { board: BoardDetail }) {
  const headingId = `board-${board.id}`;
  const { anchors } = board;
  const plan = board.steps.find((s) => s.label === "Plan");
  const blocks = board.steps.filter((s) => s.label !== "Plan");
  return (
    <article
      id={board.id}
      aria-labelledby={headingId}
      className="@container flex min-w-0 scroll-mt-20 flex-col gap-4 sm:scroll-mt-36 sm:rounded-card sm:bg-surface sm:p-5 sm:shadow-card"
    >
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-row flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id={headingId} className="min-w-0 text-xl leading-tight sm:text-2xl">
            {board.name}
          </h2>
          <p className="m-0 flex flex-wrap gap-2">
            <StrengthChip strength={board.tier} />
            {board.difficulty && <DifficultyChip difficulty={board.difficulty} />}
          </p>
        </div>
      </header>

      {board.steps.length > 0 && (
        <section aria-labelledby={`${headingId}-how`}>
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
                <Sentences step={step} anchors={anchors} />
              </li>
            ))}
          </ol>

          {board.facts.length > 0 && (
            <ul className="m-0 mt-4 list-none space-y-1 p-0 text-sm text-ink-muted">
              {board.facts.map((line, i) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[0.6em] size-1 shrink-0 rounded-full bg-ink-muted" />
                  <span className="max-w-prose">{board.factParts[i] ? <Parts parts={board.factParts[i]} anchors={anchors} /> : line}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/*
        The comp at a glance, laid out by the card's own width (container queries, so the same card fits the
        details panel at any size). The order on the page is the reading order on phones and tablets: the
        board, the item cards, the traits, when to play it. On a narrow card they stack (the board capped and
        centred on wide tablets so it stays whole on screen). From a 64rem card (laptops and up) the board
        sits on the left with the item cards and traits beside it, and "When to play it" runs across under
        both (TOP_LAYOUT).
      */}
      <div className={`grid gap-4 border-t border-line pt-4 @5xl:gap-x-6 @5xl:gap-y-6 ${TOP_LAYOUT}`}>
        <section aria-labelledby={`${headingId}-positioning`} className="min-w-0 @5xl:self-start @5xl:[grid-area:board]">
          <h3 id={`${headingId}-positioning`} className={`mb-2 ${LABEL}`}>
            Positioning
          </h3>
          {/* The centrepiece: lifted off the card (the hero tile's shadow), capped and centred on wide tablets so it stays whole on screen. */}
          <div className="@2xl:mx-auto @2xl:max-w-[46rem] @5xl:max-w-none">
            <div className="rounded-card shadow-lift">
              <BoardPicture board={board} labels />
            </div>
            {board.positioningNote && <p className="m-0 mt-2 max-w-prose text-sm leading-snug text-ink-muted">{board.positioningNote}</p>}
          </div>
        </section>

        <section aria-labelledby={`${headingId}-carry`} className="min-w-0 @5xl:self-start @5xl:[grid-area:items]">
          <h3 id={`${headingId}-carry`} className={`mb-2 ${LABEL}`}>
            Items
          </h3>
          <ItemHolders board={board} />
        </section>
        <section aria-labelledby={`${headingId}-traits`} className="min-w-0 @5xl:self-start @5xl:[grid-area:traits]">
          <h3 id={`${headingId}-traits`} className={`mb-2 ${LABEL}`}>
            Traits
          </h3>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-1.5 p-0">
            {traitsForDetails(board.traits).map((trait) => (
              <TraitChip key={trait.id} trait={trait} fill />
            ))}
          </ul>
        </section>

        {(board.when.play.length > 0 || board.when.skip.length > 0) && (
          <section aria-labelledby={`${headingId}-when`} className="@container min-w-0 rounded-control bg-sunken px-4 py-3 shadow-card @5xl:[grid-area:when]">
            {/* The two halves carry their own visible headings, so this one is for screen readers only. */}
            <h3 id={`${headingId}-when`} className="sr-only">
              When to play it
            </h3>
            {/*
              Laid out by the box's own width: stacked when narrow; "Play it when" and "Skip it when" side by
              side with a hairline between them once each half has room for its lines, with "Commit or pivot"
              (when to go all in, and where to go if the carry is contested) across under both; three columns
              only in a box wide enough for each to keep readable lines.
            */}
            <div className={`grid gap-3 @lg:grid-cols-2 @lg:gap-x-0 ${board.when.decide.length > 0 ? "@4xl:grid-cols-[1.2fr_1fr_1fr]" : ""}`}>
              <div className="min-w-0 @lg:pr-5">
                <WhenList title="Play it when" lines={board.when.play} tone="play" id={`${headingId}-play`} anchors={anchors} />
              </div>
              <div className="min-w-0 border-t border-line pt-3 empty:hidden @lg:border-t-0 @lg:border-l @lg:pt-0 @lg:pl-5">
                <WhenList title="Skip it when" lines={board.when.skip} tone="skip" id={`${headingId}-skip`} anchors={anchors} />
              </div>
              {board.when.decide.length > 0 && (
                <div className="min-w-0 border-t border-line pt-3 @lg:col-span-2 @4xl:col-span-1 @4xl:border-t-0 @4xl:border-l @4xl:pt-0 @4xl:pl-5">
                  <WhenList title="Commit or pivot" lines={board.when.decide} tone="decide" id={`${headingId}-decide`} anchors={anchors} />
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {board.augments.length > 0 && (
        <section aria-labelledby={`${headingId}-augments`}>
          <h3 id={`${headingId}-augments`} className={`mb-2 ${LABEL}`}>
            Good augments
          </h3>
          <AugmentChips augments={board.augments} labelId={`${headingId}-augments`} />
        </section>
      )}
    </article>
  );
}
