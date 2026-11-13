import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { SCREEN_AREA_BY_LESSON } from "@/components/guide/screen-areas";
import { LessonCheck } from "@/components/lesson/LessonCheck";
import { LessonVisual } from "@/components/lesson/LessonVisual";
import { LessonNav } from "@/components/lesson/LessonNav";
import { LessonSteps } from "@/components/lesson/LessonSteps";
import { StickyAside } from "@/components/lesson/StickyAside";
import { TryIt } from "@/components/lesson/TryIt";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PRACTICE } from "@/content/lessons/practice";
import { TRACK_IDS, getLesson, getLessons, getNextLesson, isTrackId } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

type LessonPageProps = { params: Promise<{ trackId: string; lessonId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.flatMap((trackId) => getLessons(trackId).map((lesson) => ({ trackId, lessonId: lesson.id })));
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { trackId, lessonId } = await params;
  const lesson = isTrackId(trackId) ? getLesson(trackId, lessonId) : undefined;
  return { title: lesson ? `${lesson.title} · Learning TFT` : "Lesson not found · Learning TFT" };
}

/**
 * Every lesson is prerendered from generateStaticParams. The params-dependent
 * part still sits inside Suspense so client navigations between lessons can
 * show the shell at once instead of blocking (Cache Components rule).
 */
export default function LessonPage({ params }: LessonPageProps) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <LessonContent params={params} />
    </Suspense>
  );
}

const COUNT_WORDS = ["Zero", "One", "Two", "Three", "Four"];
const countWord = (n: number) => COUNT_WORDS[n] ?? String(n);

function LessonSkeleton() {
  return (
    <Container className="pt-2 pb-12 sm:pt-4 sm:pb-16">
      <div aria-hidden="true">
        <div className="h-12 w-72 max-w-full rounded-control bg-sunken" />
        <div className="mt-8 h-11 w-2/3 rounded-control bg-sunken" />
        <div className="mt-6 h-14 rounded-card bg-sunken" />
        <div className="mt-6 h-56 rounded-card bg-sunken sm:mt-8" />
      </div>
      <p className="sr-only">Loading the lesson…</p>
    </Container>
  );
}

async function LessonContent({ params }: LessonPageProps) {
  const { trackId, lessonId } = await params;
  if (!isTrackId(trackId)) notFound();
  const lesson = getLesson(trackId, lessonId);
  if (!lesson) notFound();

  const BASE = `/lessons/${trackId}`;
  const lessons = getLessons(trackId);
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const next = getNextLesson(trackId, lesson.id);
  const art = getLessonArt();
  const setLookup = getSetLookup(currentSetNumber());
  const screen = setLookup ? toDemoScreen(setLookup) : null;

  /**
   * Step 1: the idea as small numbered cards in reading order (what it is, how
   * it works, what you do), the new words, and the picture with one line saying
   * what to do with it. On phones the picture comes right after the first card,
   * so it is seen early; on wide screens it sits beside the cards (column 2,
   * across both rows) and stays in view while they scroll.
   */
  const card = (section: (typeof lesson.sections)[number], i: number) => (
    <li key={section.heading} className="flex gap-3 rounded-card bg-surface p-4 shadow-card sm:gap-4 sm:p-5">
      <span aria-hidden="true" className="w-6 shrink-0 text-center font-display text-2xl leading-none text-accent">
        {i + 1}
      </span>
      <div className="min-w-0">
        <h2 className="text-xl leading-tight">{section.heading}</h2>
        <p className="mt-1.5 text-lg leading-normal">{section.lines.join(" ")}</p>
      </div>
    </li>
  );
  const [firstSection, ...otherSections] = lesson.sections;
  const idea = (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-0">
      <ol className="m-0 grid min-w-0 list-none gap-3 p-0 lg:col-start-1 lg:row-start-1">{firstSection && card(firstSection, 0)}</ol>
      <StickyAside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <p className="mb-3 text-lg leading-snug">
          <span className="font-bold text-accent">Play with the picture.</span> {lesson.pictureTask}
        </p>
        <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} art={art} screen={screen} />
      </StickyAside>
      <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:mt-3">
        {otherSections.length > 0 && (
          <ol start={2} className="m-0 grid list-none gap-3 p-0">
            {otherSections.map((section, i) => card(section, i + 1))}
          </ol>
        )}
        {lesson.seeAlso && (
          <Link
            href={lesson.seeAlso.href}
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-control bg-surface px-4 text-base font-bold text-primary no-underline shadow-card transition-colors duration-150 hover:bg-raised hover:text-ink"
          >
            {lesson.seeAlso.label}
            <span aria-hidden="true">&rarr;</span>
          </Link>
        )}
        {lesson.terms && (
          <section aria-labelledby="new-words" className="mt-6">
            <h2 id="new-words" className="text-base font-bold text-ink-muted">
              New words
            </h2>
            <dl className="m-0 mt-2 grid gap-x-4 gap-y-1.5 text-base sm:grid-cols-[max-content_minmax(0,1fr)]">
              {lesson.terms.map((term) => (
                <div key={term.term} className="contents">
                  <dt className="font-bold text-sky">{term.term}</dt>
                  <dd className="m-0 mb-1.5 text-ink sm:mb-0">{term.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );

  /** Step 2: try it on the practice round, with the coach giving one task at a time. Left out when the lesson has nothing to do there. */
  const screenArea = SCREEN_AREA_BY_LESSON[lesson.id];
  const hasPractice = Object.prototype.hasOwnProperty.call(PRACTICE, lesson.id);
  const kit = setLookup && screen && hasPractice ? toSandboxKit(setLookup) : null;
  const tryIt =
    screen && kit ? (
      <TryIt key={lesson.id} lessonId={lesson.id} kit={kit} screen={screen} example={art.boards.practice} fallbackArea={screenArea} />
    ) : null;

  /** Optional step: when it shows up in a real game, as tip tiles, with the common mistake last. */
  const tipsEven = lesson.inGame.length % 2 === 0;
  const inGame = (
    <>
      <h2 className="mb-4 text-2xl">In a real game</h2>
      <ol className="m-0 grid list-none gap-3 p-0 sm:gap-4 md:grid-cols-2">
        {lesson.inGame.map((line, i) => (
          <li key={line} className="flex gap-4 rounded-card bg-surface p-5 shadow-card">
            <span aria-hidden="true" className="w-6 shrink-0 text-center font-display text-2xl leading-none text-sky">
              {i + 1}
            </span>
            <p className="text-lg leading-normal">{line}</p>
          </li>
        ))}
        {lesson.mistake && (
          <li className={`rounded-card bg-surface p-5 ring-2 ring-retry/60 ring-inset ${tipsEven ? "md:col-span-2" : ""}`}>
            <h2 className="text-xl text-retry">Watch out for this</h2>
            <p className="mt-2 text-lg leading-normal">{lesson.mistake}</p>
          </li>
        )}
      </ol>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <Button href="/cheat-sheet" variant="secondary" className="sm:shrink-0">
          Open the cheat sheet
        </Button>
        <p className="max-w-prose text-base text-ink-muted">The whole screen, item recipes, traits and units.</p>
      </div>
    </>
  );

  const check = (
    <div className="mx-auto max-w-2xl">
      <LessonCheck
        key={lesson.id}
        lessonId={lesson.id}
        checks={lesson.checks}
        nextHref={next ? `${BASE}/${next.id}` : `${BASE}/done`}
        nextLabel={next ? `Next lesson: ${next.title}` : "Finish: see what is next"}
      />
    </div>
  );

  return (
    <Container className="pt-1 pb-12 sm:pt-2 sm:pb-16">
      <LessonNav basePath={BASE} lessons={lessons.map(({ id, title }) => ({ id, title }))} currentIndex={index} />

      <article className="mt-5 sm:mt-7">
        <header className="mb-5 sm:mb-6">
          <h1 className="flex items-baseline gap-4 text-4xl sm:text-5xl">
            <span aria-hidden="true" className="font-display text-accent">
              {String(index + 1).padStart(2, "0")}
            </span>
            {lesson.title}
          </h1>
          <p className="mt-2 max-w-prose text-xl leading-snug text-ink">{lesson.subtitle}</p>
          <p className="mt-3 max-w-prose text-base text-ink-muted">
            <span className="font-bold text-ink">After this lesson</span> you can {lesson.goal}
          </p>
        </header>

        <LessonSteps
          key={lesson.id}
          steps={[
            {
              id: "idea",
              label: "The idea",
              shortLabel: "Idea",
              content: idea,
              instruction: `Read the ${countWord(lesson.sections.length).toLowerCase()} cards in order, then play with the picture. Press Next when you are ready.`,
            },
            ...(tryIt
              ? [
                  {
                    id: "try",
                    label: "Try it",
                    shortLabel: "Try it",
                    content: tryIt,
                    waitsForReady: true,
                    instruction: "Your turn. Follow the coach's tasks on the practice round, one at a time.",
                  },
                ]
              : []),
            {
              id: "check",
              label: "Quick check",
              shortLabel: "Check",
              content: check,
              instruction: `${countWord(lesson.checks.length)} quick ${lesson.checks.length === 1 ? "question" : "questions"} to check it stuck. Answer them to finish the lesson.`,
            },
            {
              id: "more",
              label: "Read more",
              shortLabel: "More",
              content: inGame,
              optional: true,
              instruction: "Tips for when you play a real game. Read them now or come back later.",
            },
          ]}
        />
      </article>
    </Container>
  );
}
