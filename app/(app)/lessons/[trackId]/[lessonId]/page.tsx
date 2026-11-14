import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { SCREEN_AREA_BY_LESSON } from "@/components/guide/screen-areas";
import { LessonCheck } from "@/components/lesson/LessonCheck";
import { LessonVisual, isWideVisual } from "@/components/lesson/LessonVisual";
import { LessonNav } from "@/components/lesson/LessonNav";
import { LessonSkeleton } from "@/components/lesson/LessonSkeleton";
import { ScenarioWalk } from "@/components/lesson/ScenarioWalk";
import { LessonSteps } from "@/components/lesson/LessonSteps";
import { IdeaCards } from "@/components/lesson/IdeaCards";
import { CardFigure } from "@/components/lesson/figures/CardFigure";
import { TryIt } from "@/components/lesson/TryIt";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PRACTICE } from "@/content/lessons/practice";
import { TRACK_IDS, getLesson, getLessons, getTrack, getNextLesson, isTrackId, lessonLink } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { pictureRegionLabel } from "@/lib/lessons/focus-regions";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import { resolveScenarios } from "@/lib/lessons/scenario-scene";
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

  /** Each card's own small picture, worked out here so the browser gets only what it draws. */
  const figures = lesson.sections.map((section, i) => {
    const view = section.figure ? resolveFigure(section.figure) : null;
    return view ? <CardFigure key={i} view={view} /> : null;
  });

  /** Advanced lessons: worked situations in a step of their own after the idea, in place of a picture (components/lesson/ScenarioWalk). */
  const situations = lesson.scenarios ? (
    <>
      <p className="mb-3 max-w-prose text-lg leading-snug">
        <span className="font-bold text-accent">Work through the situations.</span> {lesson.pictureTask}
      </p>
      <ScenarioWalk
        scenarios={lesson.scenarios}
        views={resolveScenarios(lesson.scenarios)}
        figures={lesson.scenarios.map((s, i) => {
          const view = s.figure ? resolveFigure(s.figure) : null;
          return view ? <CardFigure key={i} view={view} /> : null;
        })}
      />
    </>
  ) : null;

  /**
   * Step 1: the idea as small numbered cards in reading order (what it is, how
   * it works, what you do) and the new words, opened one at a time from a menu
   * (IdeaCards), with the picture and one line saying what to do with it.
   */
  const idea = (
    <IdeaCards
      sections={lesson.sections}
      figures={figures}
      terms={lesson.terms}
      seeAlso={lesson.seeAlso}
      wide={situations ? false : isWideVisual(lesson.visual)}
      picture={situations ? null : <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} art={art} screen={screen} />}
      guide={
        situations
          ? undefined
          : {
              task: lesson.pictureTask,
              focus: lesson.sections.map((section) => {
                const label = section.focus ? pictureRegionLabel(lesson.visual, section.focus) : null;
                return section.focus && label ? { region: section.focus, label } : null;
              }),
            }
      }
    />
  );

  /** Step 2: try it on the practice round, with the coach giving one task at a time. Left out when the lesson has nothing to do there. */
  const screenArea = SCREEN_AREA_BY_LESSON[lesson.id];
  const hasPractice = Object.prototype.hasOwnProperty.call(PRACTICE, lesson.id);
  const kit = setLookup && screen && hasPractice ? toSandboxKit(setLookup) : null;
  const tryIt =
    screen && kit ? (
      <TryIt key={lesson.id} lessonId={lesson.id} kit={kit} screen={screen} example={art.boards.practice} fallbackArea={screenArea} />
    ) : null;

  /** Optional step: when it shows up in a real game, as tip tiles in one column, with the common mistake last. */
  const inGame = (
    <div className="max-w-2xl">
      <h2 className="mb-4 text-2xl">In a real game</h2>
      <ol className="m-0 grid list-none gap-3 p-0">
        {lesson.inGame.map((line, i) => (
          <li key={line} className="flex gap-4 rounded-card bg-surface p-5 shadow-card">
            <span aria-hidden="true" className="w-6 shrink-0 text-center font-display text-2xl leading-none text-sky">
              {i + 1}
            </span>
            <p className="text-lg leading-normal">{line}</p>
          </li>
        ))}
        {lesson.mistake && (
          <li className="rounded-card bg-surface p-5 ring-2 ring-retry/60 ring-inset">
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
    </div>
  );

  /**
   * The quick check, with the lesson's key points beside it on wide screens: each card's heading and its last
   * sentence (the takeaway the card ends on), word for word, so the answer can be looked back on without leaving.
   */
  const check = (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,42rem)_minmax(0,1fr)] lg:gap-14">
      <div className="min-w-0">
      <LessonCheck
        key={lesson.id}
        lessonId={lesson.id}
        checks={lesson.checks}
        nextHref={next ? `${BASE}/${next.id}` : `${BASE}/done`}
        nextLabel={next ? `Next lesson: ${next.title}` : "Finish: see what is next"}
      />
      </div>
      <aside aria-label="Key points from this lesson" className="hidden lg:sticky lg:top-6 lg:block">
        <h2 className="text-sm font-bold tracking-wide text-ink-muted uppercase">Key points</h2>
        <ol className="m-0 mt-3 grid list-none gap-4 p-0">
          {lesson.sections.map((section, i) => (
            <li key={section.heading} className="flex gap-3">
              <span aria-hidden="true" className="mt-0.5 w-4 shrink-0 text-sm font-bold text-accent tabular">
                {i + 1}
              </span>
              <p className="m-0 text-base leading-snug">
                <span className="block font-bold">{section.heading}</span>
                <span className="text-ink-muted">{section.lines[section.lines.length - 1]}</span>
              </p>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );

  return (
    <Container className="pt-1 pb-12 sm:pt-2 sm:pb-16">
      <LessonNav basePath={BASE} level={getTrack(trackId).level} lessons={lessons.map(({ id, title }) => ({ id, title }))} currentIndex={index} />

      <article className="mt-2 sm:mt-3">
        <header className="mb-4 sm:mb-5">
          <h1 className="flex items-baseline gap-3 text-3xl sm:text-4xl">
            <span aria-hidden="true" className="font-display text-accent">
              {String(index + 1).padStart(2, "0")}
            </span>
            {lesson.title}
          </h1>
          <p className="mt-1.5 max-w-prose text-lg leading-snug text-ink">{lesson.subtitle}</p>
          <p className="mt-1 max-w-4xl text-base text-ink-muted">
            <span className="font-bold text-ink">After this lesson</span> you can {lesson.goal}
          </p>
          {lesson.buildsOn && (
            // One sideways-scrolling row on phones (it would otherwise stack three rows above the lesson), wrapping from `sm`.
            <div className="-mx-5 mt-2 flex items-center gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              <span className="mr-1 shrink-0 text-sm font-bold text-ink-muted">Builds on</span>
              {lesson.buildsOn.map((id) => {
                const link = lessonLink(id);
                return link ? (
                  <Link
                    key={id}
                    href={link.href}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-control bg-surface px-3 text-sm font-bold whitespace-nowrap text-ink no-underline transition-colors duration-150 hover:bg-raised"
                  >
                    {link.title}
                  </Link>
                ) : null;
              })}
            </div>
          )}
        </header>

        <LessonSteps
          key={lesson.id}
          steps={[
            {
              id: "idea",
              label: "The idea",
              shortLabel: "Idea",
              content: idea,
              nextInContent: true,
            },
            ...(situations
              ? [
                  {
                    id: "situations",
                    label: "Situations",
                    shortLabel: "Situations",
                    content: situations,
                    waitsForReady: true,
                  },
                ]
              : []),
            ...(tryIt
              ? [
                  {
                    id: "try",
                    label: "Try it",
                    shortLabel: "Try it",
                    content: tryIt,
                    waitsForReady: true,
                  },
                ]
              : []),
            {
              id: "check",
              label: "Quick check",
              shortLabel: "Check",
              content: check,
            },
            {
              id: "more",
              label: "Read more",
              shortLabel: "More",
              content: inGame,
              optional: true,
            },
          ]}
        />
      </article>
    </Container>
  );
}
