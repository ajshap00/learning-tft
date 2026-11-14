import { HexBoard } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { MarkerGrade } from "@/components/paper/MarkerGrade";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { PlusIcon } from "@/components/lesson/icons";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { QUIZ_SECTIONS, QUIZ_SUBJECTS } from "@/lib/quizzes/types";
import type { LandingPreview } from "@/lib/landing";
import type { Lesson } from "@/lib/lessons";
import type { AreaKey, GradeLetter } from "@/lib/rating/types";

/*
 * The landing page's five learning-path pictures. Each is a small, real
 * piece of the product: a lesson's own cards, a picture of the game with a
 * recommended board, the quiz subjects as the gradebook lists them, part of
 * the cheat sheet and a made-up test paper (labelled as one, for invited
 * testers). Captions say what each one is.
 */

const LABEL = "text-xs font-bold tracking-[0.12em] text-ink-muted uppercase";

function Caption({ children }: { children: React.ReactNode }) {
  return <figcaption className="mt-3 text-sm text-ink-muted">{children}</figcaption>;
}

/** Lesson 1 as the reader shows it: the menu of cards, the first card open, and the lesson's new words, with two cards stacked behind. */
export function LessonPeek({ lesson }: { lesson: Lesson }) {
  const [first] = lesson.sections;
  return (
    <figure className="m-0">
      <div aria-hidden="true" className="relative">
        {/* The cards still to read, stacked behind. */}
        <div className="absolute inset-x-6 -bottom-3 top-6 rotate-2 rounded-card bg-raised/60" />
        <div className="absolute inset-x-3 -bottom-1.5 top-3 -rotate-1 rounded-card bg-raised" />
        <div className="relative rounded-card bg-surface p-3 shadow-lift sm:p-4">
          <p className="mb-3 flex items-center gap-3 px-1 text-sm font-bold text-ink-muted">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-tint text-accent">
              <LessonIcon name={lesson.icon} size={20} />
            </span>
            Lesson 1 · {lesson.title}
          </p>
          <ol className="m-0 flex list-none gap-1 overflow-hidden rounded-card bg-sunken p-1.5 [mask-image:linear-gradient(to_right,black_80%,transparent)]">
            {lesson.sections.map((s, i) => (
              <li
                key={s.heading}
                className={`flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-sm font-bold whitespace-nowrap ${
                  i === 0 ? "bg-accent text-on-accent" : "text-ink"
                }`}
              >
                <span className={`font-display text-base leading-none ${i === 0 ? "" : "text-accent"}`}>{i + 1}</span>
                {s.heading}
              </li>
            ))}
            {lesson.terms && <li className="shrink-0 px-3 py-2 text-sm font-bold text-sky">New words</li>}
          </ol>
          <div className="mt-3 flex gap-3 rounded-card bg-raised/50 p-4 sm:gap-4 sm:p-5">
            <span className="w-6 shrink-0 text-center font-display text-2xl leading-none text-accent">1</span>
            <div className="min-w-0">
              <p className="text-xl leading-tight font-extrabold">{first.heading}</p>
              <p className="mt-1.5 text-base leading-normal">{first.lines.join(" ")}</p>
            </div>
          </div>
          {lesson.terms && (
            <dl className="m-0 mt-3 grid gap-x-3 gap-y-1 px-1 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]">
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

/** A picture of the game with a recommended board, the carry outlined; point at a unit for its card. */
export function PracticePeek({ board }: { board: NonNullable<LandingPreview["board"]> }) {
  return (
    <figure className="m-0">
      <div className="arena relative rounded-card p-4 pt-14 shadow-lift sm:p-6 sm:pt-16">
        <span className="absolute top-4 left-4 inline-flex items-center rounded-full bg-primary px-3 py-1 text-sm font-bold text-on-primary sm:top-5 sm:left-5">
          Picture of the game
        </span>
        <HexBoard
          pieces={board}
          label="Picture of the game: a team on your half of the board, the carry outlined in yellow."
          className="mx-auto max-w-md"
        />
      </div>
      <Caption>
        A recommended board on a picture of the game. The yellow outline marks the carry, the unit holding the items. Point at
        a unit to see its card.
      </Caption>
    </figure>
  );
}

/** The quiz subjects as the gradebook lists them, each mark still waiting for its grade. */
export function QuizPeek() {
  return (
    <figure className="m-0">
      <div className="ruled rounded-card bg-surface p-5 shadow-lift sm:p-6">
        <p className={LABEL}>Gradebook</p>
        {QUIZ_SECTIONS.map((section) => (
          <div key={section.id} className="mt-4">
            <p className="text-base font-bold">{section.name}</p>
            <ul className="m-0 mt-2 grid list-none grid-cols-2 content-start gap-x-4 gap-y-2.5 p-0">
              {QUIZ_SUBJECTS.filter((subject) => subject.section === section.id).map((subject) => (
                <li key={subject.id} className="flex items-center gap-2.5 leading-tight">
                  {/* An empty mark waiting for its grade, as on the gradebook. */}
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-ink-muted/60 font-marker text-base text-ink-muted"
                  >
                    ?
                  </span>
                  {subject.name}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Caption>The {QUIZ_SUBJECTS.length} quiz subjects. Each one gets its own line in your gradebook.</Caption>
    </figure>
  );
}

/** A made-up example game, labelled as one, to show what a coaching grade looks like. */
const exampleSubjects: { area: AreaKey; letter: GradeLetter; fact: string }[] = [
  { area: "gold", letter: "C", fact: "38 gold left over" },
  { area: "levelling", letter: "A", fact: "Level 8 in stage 5" },
  { area: "upgrades", letter: "B", fact: "4 units upgraded" },
  { area: "items", letter: "S", fact: "3 items on the carry" },
  { area: "positioning", letter: "A", fact: "Above your team's strength" },
  { area: "scouting", letter: "A", fact: "Main units not shared" },
];

/** The test paper a game comes back as, with made-up numbers: circled grades, then the teacher's note. */
export function GradePeek() {
  return (
    <figure className="m-0">
      <div className="ruled relative rounded-card bg-surface p-5 shadow-lift sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={LABEL}>Test results · example game</p>
            <p className="mt-1 text-2xl leading-tight font-extrabold sm:text-3xl">Finished 3rd</p>
            <p className="mt-1 text-sm text-ink-muted">Coaching grade, private to you</p>
          </div>
          <MarkerGrade letter="A" size="lg" />
        </div>
        <ul className="m-0 mt-5 grid list-none gap-x-6 gap-y-2 border-t border-line p-0 pt-4 sm:grid-cols-2">
          {exampleSubjects.map((s, i) => (
            <li key={s.area} className="flex items-center gap-3">
              <MarkerGrade letter={s.letter} index={i} label={false} />
              <span className="min-w-0">
                <span className="block leading-tight font-bold">{AREA_INFO[s.area].name}</span>
                <span className="block text-sm text-ink-muted">{s.fact}</span>
                <span className="sr-only">
                  Grade {s.letter}, {LETTER_LABELS[s.letter]}.
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-5 border-t border-line pt-4 font-hand text-xl leading-snug">
          <p>Well done: one unit carried 3 finished items.</p>
          <p className="mt-1 text-marker">Next time, try spending more of your gold before your game ends.</p>
        </div>
      </div>
      <Caption>For invited testers. Example game, made up for this page.</Caption>
    </figure>
  );
}

/** Part of the cheat sheet: one item recipe and a unit of each cost. */
export function LookupPeek({ recipe, byCost }: Pick<LandingPreview, "recipe" | "byCost">) {
  return (
    <figure className="m-0">
      <div className="rounded-card bg-surface p-5 shadow-lift sm:p-6">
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
                  <span className="flex w-20 flex-col items-center gap-1.5 text-center text-sm leading-tight">
                    <ItemIcon item={part} size={48} />
                    {part.name}
                    {i === 0 && <span className="sr-only"> and</span>}
                  </span>
                </div>
              ))}
              <span aria-hidden="true" className="mt-3 font-display text-2xl leading-none text-accent">
                =
              </span>
              <span className="sr-only">make</span>
              <span className="flex w-24 flex-col items-center gap-1.5 text-center text-sm leading-tight font-bold">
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
                  <span className="w-full truncate text-sm font-bold">{unit.name}</span>
                  <span className="text-xs text-ink-muted">{unit.cost}-cost</span>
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
