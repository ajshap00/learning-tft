import { HexBoard } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { PlusIcon } from "@/components/lesson/icons";
import { gradeWord, LETTER_INK } from "@/components/paper/grades";
import { SHEET_LABEL, TEACHER_HAND } from "@/components/paper/links";
import { MarkerGrade } from "@/components/paper/MarkerGrade";
import { badgeClass } from "@/components/ui/Badge";
import { Sheet } from "@/components/paper/Sheet";
import { Squiggle } from "@/components/paper/Squiggle";
import { SubjectRow } from "@/components/paper/SubjectRow";
import { AREA_INFO } from "@/content/grading";
import type { LandingPreview } from "@/lib/landing";
import type { Lesson } from "@/lib/lessons";
import { letterFor } from "@/lib/rating/areas";

/*
 * The home page's step pictures. Each is a small, real piece of the product:
 * a lesson's own cards, a picture of the game with a recommended board (the
 * still before the practice round loads), an example of a game's test
 * results (made up, labelled as such) and part of the cheat sheet. Captions
 * say what each one is.
 */

const LABEL = "text-small font-bold tracking-wider text-ink-muted uppercase";

/**
 * Each step's picture as a glass card with its own accent wash from the top
 * left (atmosphere only, docs/design-system.md "Two layers"): step 1 yellow,
 * 3 green, 4 pink (step 2's game picture keeps its arena, with a sky wash
 * laid over it). No pink text sits on these cards.
 */
const CARD = "rounded-card bg-surface gloss bg-linear-135 to-transparent to-70%";
const WASH = { yellow: "from-wash-yellow", green: "from-wash-green", pink: "from-wash-pink" } as const;

function Caption({ children }: { children: React.ReactNode }) {
  return <figcaption className="mt-3 text-small text-ink-muted">{children}</figcaption>;
}

/** Lesson 1 as the reader shows it: the card marks, the first card open, and the lesson's new words, with two cards stacked behind. */
export function LessonPeek({ lesson }: { lesson: Lesson }) {
  const [first] = lesson.sections;
  return (
    <figure className="m-0">
      <div aria-hidden="true" className="relative">
        {/* The cards still to read, stacked behind. */}
        <div className="absolute inset-x-6 -bottom-3 top-6 rotate-2 rounded-card bg-raised/60" />
        <div className="absolute inset-x-3 -bottom-1.5 top-3 -rotate-1 rounded-card bg-raised" />
        <div className={`${CARD} ${WASH.yellow} p-3 sm:p-4`}>
          <p className="mb-3 flex items-center gap-3 px-1 text-small font-bold text-ink-muted">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent">
              <LessonIcon name={lesson.icon} size={20} />
            </span>
            Lesson 1 · {lesson.title}
          </p>
          {/* The card's "1 of 5" line with one mark per card, as the reader draws it (lesson/IdeaCards). */}
          <p className="m-0 flex items-center gap-3 px-1 text-small font-bold text-ink-muted">
            <span>
              <span className="text-accent tabular">1</span> of {lesson.sections.length}
            </span>
            <span className="flex items-center gap-4">
              {lesson.sections.map((s, i) => (
                <span key={s.heading} className={`block h-2 rounded-full ${i === 0 ? "w-6 bg-accent" : "w-2 bg-line-strong"}`} />
              ))}
            </span>
          </p>
          <div className="mt-3 flex gap-3 rounded-card bg-raised/50 p-4 sm:gap-4 sm:p-5">
            <span className="w-6 shrink-0 text-center font-display text-h2 leading-none font-normal text-accent">1</span>
            <div className="min-w-0">
              <p className="text-h3 font-extrabold">{first.heading}</p>
              <p className="mt-1.5 text-body">{first.lines.join(" ")}</p>
            </div>
          </div>
          {lesson.terms && (
            <dl className="m-0 mt-3 grid gap-x-3 gap-y-1 px-1 text-small sm:grid-cols-[max-content_minmax(0,1fr)]">
              {lesson.terms.slice(0, 2).map((t) => (
                <div key={t.term} className="contents">
                  <dt className="font-bold text-sky">{t.term}</dt>
                  <dd className="m-0 mb-1 text-ink-muted sm:mb-0">{t.meaning}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
      <Caption>
        The first card of lesson 1, &quot;{lesson.title}&quot;. The lesson has {lesson.sections.length} cards, opened one at a time.
      </Caption>
    </figure>
  );
}

/** A picture of the game with a recommended board, the carry outlined; point at a unit for its card. The practice round's still. */
export function PracticePeek({ board, boardClassName = "max-w-md" }: { board: NonNullable<LandingPreview["board"]>; boardClassName?: string }) {
  return (
    <figure className="m-0">
      <div className="arena gloss rounded-card p-4 pt-14 sm:p-6 sm:pt-16">
        {/* Step 2's accent: a sky wash over the arena, under the board (gloss isolates, so -z-10 stays inside the card). */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-linear-135 from-wash-sky to-transparent to-70%" />
        <span className={`absolute top-4 left-4 sm:top-5 sm:left-5 ${badgeClass()}`}>
          Picture of the game
        </span>
        <HexBoard
          pieces={board}
          label="Picture of the game: a team on your half of the board, the carry outlined in yellow."
          className={`mx-auto ${boardClassName}`}
        />
      </div>
      <Caption>
        A picture of the game, made up for practice. The yellow outline marks the carry, the unit holding the items. Point at a
        unit to see its card.
      </Caption>
    </figure>
  );
}

/** The example sheet's made-up numbers: the overall score and three subjects (names from AREA_INFO, letters from the real cutoffs). */
const EXAMPLE_OVERALL = 74;
const EXAMPLE_SUBJECTS: { area: "items" | "levelling" | "gold"; score: number; strongest?: boolean; focus?: boolean }[] = [
  { area: "items", score: 88, strongest: true },
  { area: "levelling", score: 72 },
  { area: "gold", score: 51, focus: true },
];

/**
 * A game's test results as the coaching grade shows them, cut down to three
 * subjects and made up for this page (labelled so): the overall grade circled,
 * the teacher's note (one thing that went well, one thing to try, with its
 * number), and the subjects. Built from the same paper parts as the real
 * sheet; letters come from lib/rating, so they follow config/rating.ts.
 */
export function CoachingPeek() {
  const overall = letterFor(EXAMPLE_OVERALL);
  return (
    <figure className="m-0">
      <Sheet aria-label="Example test results, made up for this page">
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <p className={SHEET_LABEL}>Example · private to you</p>
          <p className="mt-1.5 text-h2">Test results</p>
          <Squiggle className="mt-1 w-24 text-marker" />
          <div className="mt-4 flex items-center gap-4 border-t border-line pt-4">
            <MarkerGrade letter={overall} size="lg" label={false} />
            <div className="min-w-0">
              <p className={SHEET_LABEL}>Coaching grade</p>
              <p className={`mt-1 text-h2 leading-none ${LETTER_INK[overall]}`}>{gradeWord(overall)}</p>
              <p className="mt-1.5 text-small text-ink-muted">
                <span className="font-bold text-ink tabular">{EXAMPLE_OVERALL}</span> of 100
              </p>
            </div>
          </div>
        </div>
        <div className="mx-5 mt-4 border-l-[3px] border-marker/70 pl-4 sm:mx-6">
          <p className={SHEET_LABEL}>Teacher&apos;s note</p>
          <p className={`${TEACHER_HAND} mt-1 text-ink`}>Your main damage dealer ended the game with 3 items that suit it.</p>
          <p className="mt-2 text-small font-bold text-marker">
            Next time, try spending more before the end: you finished with 38 gold, and gold left over buys nothing.
          </p>
        </div>
        <ul className="@container m-0 mt-4 list-none px-5 pb-3 sm:px-6">
          {EXAMPLE_SUBJECTS.map((s, i) => (
            <li key={s.area} className="border-t border-line py-2.5">
              <SubjectRow
                index={i}
                showAction={false}
                subject={{ key: s.area, name: AREA_INFO[s.area].name, letter: letterFor(s.score), score: s.score, strongest: s.strongest, focus: s.focus }}
              />
            </li>
          ))}
        </ul>
      </Sheet>
      <Caption>An example, made up for this page. A real one shows six subjects, each with a number from your game.</Caption>
    </figure>
  );
}

/** Part of the cheat sheet: one item recipe and a unit of each cost. */
export function LookupPeek({ recipe, byCost }: Pick<LandingPreview, "recipe" | "byCost">) {
  return (
    <figure className="m-0">
      <div className={`${CARD} ${WASH.pink} p-5 sm:p-6`}>
        {recipe && (
          <>
            <p className={LABEL}>Item recipes</p>
            <div className="mt-3 flex items-start gap-2 sm:gap-3">
              {recipe.parts.map((part, i) => (
                <div key={`${part.id}-${i}`} className="contents">
                  {i > 0 && (
                    <span aria-hidden="true" className="mt-4 text-ink-muted">
                      <PlusIcon size={18} />
                    </span>
                  )}
                  <span className="flex w-20 flex-col items-center gap-1.5 text-center text-small leading-tight">
                    <ItemIcon item={part} size={48} />
                    {part.name}
                    {i === 0 && <span className="sr-only"> and</span>}
                  </span>
                </div>
              ))}
              <span aria-hidden="true" className="mt-3 font-display text-h2 leading-none font-normal text-accent">
                =
              </span>
              <span className="sr-only">make</span>
              <span className="flex w-24 flex-col items-center gap-1.5 text-center text-small leading-tight font-bold">
                <ItemIcon item={recipe.item} size={56} className="-mt-1 ring-2 ring-accent" />
                {recipe.item.name}
              </span>
            </div>
          </>
        )}
        {byCost.length > 0 && (
          <>
            <p className={`${LABEL} ${recipe ? "mt-6" : ""}`}>Units by cost</p>
            <ul className="m-0 mt-3 grid list-none grid-cols-5 gap-2 p-0 sm:gap-3">
              {byCost.map((unit) => (
                <li key={unit.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                  <UnitPortrait unit={unit} edge sizes="128px" className="aspect-square w-full max-w-16 rounded-control" />
                  <span className="w-full truncate text-small font-bold">{unit.name}</span>
                  <span className="text-small text-ink-muted">{unit.cost}-cost</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <Caption>From the cheat sheet. Point at an item or a unit to see its card.</Caption>
    </figure>
  );
}

/**
 * The first-game plan lesson as a plan on one card: its stage cards by
 * heading, then the after-game checklist it ends with. Headings and checklist
 * lines come from the lesson itself, so the picture follows the lesson.
 */
export function PlanPeek({ lesson }: { lesson: Lesson }) {
  const checklist = lesson.sections.find((s) => s.figure?.kind === "checklist")?.figure;
  const stages = lesson.sections.filter((s) => s.figure?.kind !== "checklist");
  return (
    <figure className="m-0">
      <div className={`${CARD} ${WASH.green} p-4 sm:p-5`}>
        <p className="m-0 flex items-center gap-3 text-small font-bold text-ink-muted">
          <span aria-hidden="true" className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent">
            <LessonIcon name={lesson.icon} size={20} />
          </span>
          Lesson {lesson.order} · {lesson.title}
        </p>
        <ol className="m-0 mt-3 grid list-none gap-1 p-0">
          {stages.map((s, i) => (
            <li key={s.heading} className="flex items-baseline gap-3 rounded-control px-1 py-1">
              <span aria-hidden="true" className="w-5 shrink-0 text-center font-display text-h3 leading-none font-normal text-accent">
                {i + 1}
              </span>
              <span className="min-w-0 text-body font-bold">{s.heading}</span>
            </li>
          ))}
        </ol>
        {checklist?.kind === "checklist" && (
          <div className="mt-3 rounded-card bg-raised/50 p-4">
            <p className={LABEL}>{checklist.title}</p>
            <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
              {checklist.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-small">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-muted" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Caption>
        A picture of lesson {lesson.order}&apos;s cards.
      </Caption>
    </figure>
  );
}
