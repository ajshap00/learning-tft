import type { BoardDetail } from "@/lib/boards/detail";
import type { TextPart } from "@/lib/boards/tips";
import { traitsForDetails } from "@/lib/boards/present";
import { AugmentChips } from "./AugmentChips";
import { CopyTeamCode } from "./CopyTeamCode";
import { ItemHolders, TraitChip } from "./BoardParts";
import { PriorityRows } from "./PriorityRows";
import { GuidedBoard } from "./GuidedBoard";
import { DifficultyChip } from "./DifficultyChip";
import { StrengthChip } from "./StrengthChip";
import { PhoneFold } from "./PhoneFold";

const LABEL = "text-small font-bold text-ink-muted";

/**
 * The comp at a glance on a wide card (from 64rem): the board on the left, its item cards and traits
 * beside it. The page order (board, items, traits) is the reading order on phones and for screen
 * readers, and the areas follow it column by column.
 */
const TOP_LAYOUT =
  "@5xl:grid-cols-2 @5xl:grid-rows-[auto_1fr] @5xl:[grid-template-areas:'board_items'_'board_traits']";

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
    <ul className="m-0 list-none space-y-1 p-0 text-body leading-snug">
      {step.sentences.map((s) => (
        <li key={s.text} className="flex gap-2">
          <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-ink-muted" />
          <span className="min-w-0">{s.parts ? <Parts parts={s.parts} anchors={anchors} /> : s.text}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The mark's icon of each part of the "When to play it" box (a tick, a cross) as an SVG path on a 16-unit grid.
 * The heading and its mark are green for "Play it when" and red for "Skip it when" (owner 2026-11-18: play/skip
 * green/red); the lines under them stay cream. The tick, the cross and the words still tell them apart.
 */
const WHEN_TONE = {
  play: { iconPath: "M3 8.5l3.2 3L13 4.5", text: "text-correct" },
  skip: { iconPath: "M4 4l8 8M12 4l-8 8", text: "text-game-lost" },
} as const;

/** One part of the "When to play it" box: a heading with its mark, then short lines, each with its condition in bold (the words to scan for) and glossary words linked. */
function WhenList({ title, lines, tone, id, anchors }: { title: string; lines: Line[]; tone: keyof typeof WHEN_TONE; id: string; anchors: Anchors }) {
  if (lines.length === 0) return null;
  const { iconPath, text } = WHEN_TONE[tone];
  return (
    <div className="min-w-0">
      <p id={id} className={`m-0 mb-2 flex items-center gap-2 text-small font-bold ${text}`}>
        <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-raised">
          <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round">
            <path d={iconPath} />
          </svg>
        </span>
        {title}
      </p>
      <ul aria-labelledby={id} className="m-0 list-none space-y-2 p-0 text-body leading-snug">
        {lines.map((line) => (
          <li key={line.text} className="flex gap-2.5">
            <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink-muted" />
            <span className="min-w-0 text-ink-muted">
              <strong className="font-bold text-ink">
                <Parts parts={line.lead} anchors={anchors} />
              </strong>
              <Parts parts={line.rest} anchors={anchors} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BlockLabel({ step }: { step: Step }) {
  return (
    <span className="flex items-center gap-2 text-small font-bold text-ink">
      <span aria-hidden="true" className="size-2 rounded-full bg-ink-muted" />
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
 * line, then "When to play it" (play and skip, owner 2026-11-16: right under
 * the plan), then the carousel and augment priority rows (./PriorityRows);
 * on a narrow card (a phone's panel) those two fold into 48px rows, closed at
 * first (./PhoneFold, 2026-11-16 visual audit).
 * Then the comp: the board ("Positioning": the guided board,
 * components/boards/GuidedBoard, with its Early / Mid / Late tabs docked
 * on it), the units' items and the traits (TOP_LAYOUT); then "Stage by
 * stage", the board's stage blocks in order (owner 2026-11-16: after the
 * board), each at most two short bullets (one column on narrow cards, two
 * balanced columns, then one row on wide ones); and "Good augments" across
 * the width. Glossary words link to the cheat sheet.
 * Everything is laid out by the card's own width (container queries), so it
 * fits the details panel at any screen size.
 */
// On phones the card drops its own tile and padding: the details panel already frames it, so the board gets the width.
export function BoardCard({ board }: { board: BoardDetail }) {
  const headingId = `board-${board.id}`;
  const { anchors } = board;
  const plan = board.steps.find((s) => s.label === "Plan");
  const blocks = board.steps.filter((s) => s.label !== "Plan");
  const hasSteps = board.steps.length > 0;
  // Inside "How to play it" its (screen-reader) heading sits one level down; without a plan it stands alone.
  const WhenHeading = hasSteps ? "h4" : "h3";
  const when = (board.when.play.length > 0 || board.when.skip.length > 0) && (
    <section aria-labelledby={`${headingId}-when`} className="@container min-w-0 rounded-control bg-surface px-4 py-3 gloss sm:bg-sunken">
      {/* The two halves carry their own visible headings, so this one is for screen readers only. */}
      <WhenHeading id={`${headingId}-when`} className="sr-only">
        When to play it
      </WhenHeading>
      {/* Laid out by the box's own width: stacked when narrow; "Play it when" and "Skip it when" in two equal columns with a hairline between them once each half has room for its lines. */}
      <div className="grid gap-3 @md:grid-cols-2 @md:gap-x-0">
        <div className="min-w-0 @md:pr-5">
          <WhenList title="Play it when" lines={board.when.play} tone="play" id={`${headingId}-play`} anchors={anchors} />
        </div>
        <div className="min-w-0 border-t border-line pt-3 empty:hidden @md:border-t-0 @md:border-l @md:pt-0 @md:pl-5">
          <WhenList title="Skip it when" lines={board.when.skip} tone="skip" id={`${headingId}-skip`} anchors={anchors} />
        </div>
      </div>
    </section>
  );
  return (
    <article
      id={board.id}
      aria-labelledby={headingId}
      className="@container flex min-w-0 scroll-mt-20 flex-col gap-4 sm:scroll-mt-36 sm:rounded-card sm:bg-surface sm:p-5 sm:gloss"
    >
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-row flex-wrap items-center gap-x-3 gap-y-2">
          <div className="min-w-0">
            <h2 id={headingId} className="text-h2">
              {board.name}
            </h2>
            {/* A nicknamed board keeps its traits and carry in view, quietly. */}
            {board.plainName && <p className="m-0 text-small text-ink-muted">{board.plainName}</p>}
          </div>
          <p className="m-0 flex flex-wrap gap-2">
            <StrengthChip strength={board.tier} />
            {board.difficulty && <DifficultyChip difficulty={board.difficulty} />}
          </p>
        </div>
      </header>

      {/* The board's units as a code for the game's Team Planner (built on the server; no button when a unit has no code). */}
      {board.teamCode && <CopyTeamCode code={board.teamCode} />}

      {hasSteps ? (
        <section aria-labelledby={`${headingId}-how`}>
          <h3 id={`${headingId}-how`} className={`mb-2 ${LABEL}`}>
            How to play it
          </h3>
          {/* One 12px rhythm from the plan line through the When box to the priority rows (the rows' own gap too). */}
          <div className="flex flex-col gap-3">
            {plan && <p className="m-0 max-w-prose text-body leading-snug">{plan.text}</p>}
            {/* On a narrow card (a phone's panel) these two fold into rows, so the plan leads straight into the board. */}
            {when && <PhoneFold label="When to play it">{when}</PhoneFold>}
            {(board.carousel.length > 0 || board.augmentOrder.length > 0) && (
              <PhoneFold label="Carousel and augment priority">
                <PriorityRows board={board} idBase={headingId} />
              </PhoneFold>
            )}
          </div>
        </section>
      ) : (
        when
      )}

      {/*
        The comp at a glance, laid out by the card's own width (container queries, so the same card fits the
        details panel at any size). The order on the page is the reading order on phones and tablets: the
        board, the item cards, the traits. On a narrow card they stack (the board capped and centred on wide
        tablets so it stays whole on screen). From a 64rem card (laptops and up) the board sits on the left
        with the item cards and traits beside it (TOP_LAYOUT).
      */}
      <div className={`grid gap-4 border-t border-line pt-3 @5xl:gap-x-6 @5xl:gap-y-6 ${TOP_LAYOUT}`}>
        <section aria-labelledby={`${headingId}-positioning`} className="min-w-0 @5xl:self-start @5xl:[grid-area:board]">
          <h3 id={`${headingId}-positioning`} className={`mb-2 ${LABEL}`}>
            Positioning
          </h3>
          {/* The centrepiece, with its Early / Mid / Late boards: capped and centred on wide tablets so it stays whole on screen. */}
          <div className="@2xl:mx-auto @2xl:max-w-[46rem] @5xl:max-w-none">
            <GuidedBoard pieces={board.pieces} guide={board.guide} stages={board.stages} stageUnits={board.stageUnits} stageItems={board.stageItems} traits={[...board.traits, ...board.stageTraits]} />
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
      </div>

      {blocks.length > 0 && (
        <section aria-labelledby={`${headingId}-stages`}>
          <h3 id={`${headingId}-stages`} className={`mb-2 ${LABEL}`}>
            Stage by stage
          </h3>
          {/* The stages: one column on phones (each is at most two short bullets, so nothing needs folding), two balanced columns from tablet width, a row of four in the wide panel. */}
          <ol className="m-0 grid list-none gap-2 p-0 @2xl:grid-cols-2 @2xl:gap-3 @5xl:grid-flow-col @5xl:grid-cols-none @5xl:auto-cols-fr" aria-labelledby={`${headingId}-stages`}>
            {blocks.map((step) => (
              <li key={step.label} className="min-w-0 rounded-control bg-surface px-3.5 py-2.5 sm:bg-sunken">
                <p className="m-0 mb-1.5">
                  <BlockLabel step={step} />
                </p>
                <Sentences step={step} anchors={anchors} />
              </li>
            ))}
          </ol>
        </section>
      )}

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
