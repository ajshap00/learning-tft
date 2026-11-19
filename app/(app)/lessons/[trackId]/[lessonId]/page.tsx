import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import { SCREEN_AREA_BY_LESSON } from "@/components/guide/screen-areas";
import { lookOf } from "@/components/hub/looks";
import { LessonCheck } from "@/components/lesson/LessonCheck";
import { LessonDone } from "@/components/lesson/LessonDone";
import { LessonVisual, isWideVisual, shownByVisual } from "@/components/lesson/LessonVisual";
import { LessonNav } from "@/components/lesson/LessonNav";
import { LessonRecap } from "@/components/lesson/LessonRecap";
import { LessonSkeleton } from "@/components/lesson/LessonSkeleton";
import { ScenarioWalk } from "@/components/lesson/ScenarioWalk";
import { LessonPlayer, type ReplayVariant } from "@/components/lesson/LessonPlayer";
import { CardFigure } from "@/components/lesson/figures/CardFigure";
import { TryIt } from "@/components/lesson/TryIt";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { PRACTICE } from "@/content/lessons/practice";
import { TRACK_IDS, getLesson, getLessons, getTrack, getNextLesson, isTrackId, lessonLink, type TrackId } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { pictureRegionLabel } from "@/lib/lessons/focus-regions";
import { resolveFigure } from "@/lib/lessons/figure-resolve";
import { getReplays } from "@/lib/lessons/replays";
import { resolveScenarios } from "@/lib/lessons/scenario-scene";
import type { LessonScenario } from "@/lib/lessons/scenarios";
import { lessonHref, type LessonCheck as LessonCheckData } from "@/lib/lessons/types";
import { offeredSubjects } from "@/lib/quizzes/bank";
import { lessonQuizPointer, practiceHref, subjectLessons } from "@/lib/quizzes/hub";
import { getQuizKit } from "@/lib/quizzes/load";
import { QUIZ_SUBJECTS } from "@/lib/quizzes/types";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

type LessonPageProps = { params: Promise<{ trackId: string; lessonId: string }> };

export function generateStaticParams() {
  return TRACK_IDS.flatMap((trackId) => getLessons(trackId).map((lesson) => ({ trackId, lessonId: lesson.id })));
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { trackId, lessonId } = await params;
  const lesson = isTrackId(trackId) ? getLesson(trackId, lessonId) : undefined;
  if (!lesson) return { title: "Lesson not found · Learning TFT" };
  // The one-line teaser is not shown on the lesson page (its header keeps only the goal); it describes the page instead.
  return { title: `${lesson.title} · Learning TFT`, description: lesson.subtitle };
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

  /** Each card's own small picture, worked out here so the browser gets only what it draws (none where the live picture already shows it). */
  const figures = lesson.sections.map((section, i) => {
    const view = section.figure && !shownByVisual(lesson.visual, section.figure) ? resolveFigure(section.figure) : null;
    return view ? <CardFigure key={i} view={view} /> : null;
  });

  /** Worked situations (components/lesson/ScenarioWalk) with each one's picture and walkthrough figure worked out here. */
  const walk = (scenarios: LessonScenario[]) => (
    <ScenarioWalk
      scenarios={scenarios}
      views={resolveScenarios(scenarios)}
      figures={scenarios.map((s, i) => {
        const view = s.figure ? resolveFigure(s.figure, { spec: s.scene, state: s.state }) : null;
        return view ? <CardFigure key={i} view={view} /> : null;
      })}
    />
  );

  /** Advanced lessons: worked situations in a step of their own after the idea, in place of a picture. */
  const situations = lesson.scenarios ? (
    <>
      <p className="mb-3 max-w-prose text-lg leading-snug">
        <span className="font-bold text-accent">Work through the situations.</span> {lesson.pictureTask}
      </p>
      {walk(lesson.scenarios)}
    </>
  ) : null;

  /**
   * Step 1: the idea as small numbered cards in reading order (what it is, how it works, what you do) with the
   * picture and one line saying what to do with it (IdeaCards); in a replay, the same cards folded into a
   * refresher (Refresher). Built in LessonPlayer from these parts, so the picture is sent once.
   */
  const idea = {
    sections: lesson.sections,
    terms: lesson.terms,
    seeAlso: lesson.seeAlso,
    figures,
    wide: situations ? false : isWideVisual(lesson.visual),
    picture: situations ? null : <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} art={art} screen={screen} />,
    guide: situations
      ? undefined
      : {
          task: lesson.pictureTask,
          focus: lesson.sections.map((section) => {
            const label = section.focus ? pictureRegionLabel(lesson.visual, section.focus) : null;
            return section.focus && label ? { region: section.focus, label } : null;
          }),
        },
  };

  /** Step 2: try it on the practice round, with the coach giving one task at a time. Left out when the lesson has nothing to do there. */
  const screenArea = SCREEN_AREA_BY_LESSON[lesson.id];
  const hasPractice = Object.prototype.hasOwnProperty.call(PRACTICE, lesson.id);
  const kit = setLookup && screen && hasPractice ? toSandboxKit(setLookup) : null;
  // The lesson's own checklist figure (lesson 9's "After each game"), shown when a practice game ends.
  const checklist = lesson.sections.map((section) => section.figure).find((figure) => figure?.kind === "checklist");
  const checklistView = checklist ? resolveFigure(checklist) : null;
  const tryIt =
    screen && kit ? (
      <TryIt
        key={lesson.id}
        lessonId={lesson.id}
        kit={kit}
        screen={screen}
        example={art.boards.practice}
        fallbackArea={screenArea}
        closing={checklistView ? <CardFigure view={checklistView} /> : undefined}
      />
    ) : null;

  /** Optional step: when it shows up in a real game, as tip tiles in one column, with the common mistake last. */
  const inGame = (
    <div className="max-w-2xl">
      <h2 className="mb-4 text-h2">In a real game</h2>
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
            <h2 className="text-h3 text-retry">Watch out for this</h2>
            <p className="mt-2 text-lg leading-normal">{lesson.mistake}</p>
          </li>
        )}
      </ol>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <Button href="/cheat-sheet" variant="secondary" className="sm:shrink-0">
          Open the cheat sheet
        </Button>
        <p className="max-w-prose text-small text-ink-muted">The whole screen, item recipes, traits and units.</p>
      </div>
    </div>
  );

  /**
   * "What you learned", shown under the finished check (lesson and replays alike), with a link that starts the
   * quiz practicing it, only on the lesson where everything that quiz asks has been taught (lessonQuizPointer).
   */
  const quiz = quizPointer(trackId, lesson.id);
  const recap = lesson.recap ? <LessonRecap items={lesson.recap} quiz={quiz} /> : undefined;

  /**
   * The quick check, with a recap of the lesson's cards (beside it on wide screens, a press-to-open list under
   * the question on phones; LessonCheck places both): each card's heading and its last sentence (the line the
   * card ends on), word for word, so the answer can be looked back on without leaving.
   * A replay asks its own questions and counts as practice when finished (replayId).
   */
  const cards = (
    <ol className="m-0 mt-3 grid list-none gap-4 p-0">
      {lesson.sections.map((section, i) => (
        <li key={section.heading} className="flex gap-3">
          <span aria-hidden="true" className="mt-0.5 w-4 shrink-0 text-small font-bold text-accent tabular">
            {i + 1}
          </span>
          <p className="m-0 text-small">
            <span className="block font-bold">{section.heading}</span>
            <span className="text-ink-muted">{section.lines[section.lines.length - 1]}</span>
          </p>
        </li>
      ))}
    </ol>
  );
  const checkStep = (checks: LessonCheckData[], replayId?: string) => (
    <LessonCheck
      key={replayId ?? lesson.id}
      lessonId={lesson.id}
      checks={checks}
      replayId={replayId}
      recap={recap}
      done={
        <LessonDone
          lessonId={lesson.id}
          t={TRACK_IDS.indexOf(trackId)}
          level={getTrack(trackId).level}
          lessonIds={lessons.map((l) => l.id)}
          next={next ? { number: index + 2, title: next.title } : undefined}
        />
      }
      cards={cards}
      nextHref={next ? `${BASE}/${next.id}` : `${BASE}/done`}
      nextLabel={next ? `Next lesson: ${next.title}` : "Finish: see what is next"}
    />
  );

  /**
   * Replays of a finished lesson (lib/lessons/replays): only what differs from the lesson, worked out here.
   * LessonPlayer picks one on this device when a finished lesson is opened.
   */
  const replays: ReplayVariant[] = getReplays(lesson.id).map((replay) => ({
    id: replay.id,
    label: replay.label,
    figures: lesson.sections.map((section, i) => {
      const spec = replay.figures?.[section.heading];
      const view = spec && !shownByVisual(lesson.visual, spec) ? resolveFigure(spec) : null;
      return view ? <CardFigure key={i} view={view} /> : null;
    }),
    practice: (
      <>
        <p className="mb-3 max-w-prose text-lg leading-snug">
          <span className="font-bold text-accent">{replay.situations.length > 1 ? "New situations." : "A new situation."}</span> Pick your move first, then read the walkthrough to see why it wins.
        </p>
        {walk(replay.situations)}
      </>
    ),
    check: checkStep(replay.checks, replay.id),
  }));

  const look = lookOf(TRACK_IDS.indexOf(trackId));
  return (
    <Container className="relative isolate pt-1 pb-12 sm:pt-2 sm:pb-16">
      {/* The level's faint ambient light at the top of the page (atmosphere), on the page ground and gone before the steps. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-radial-[ellipse_40%_100%_at_35%_0%] to-transparent to-70% ${look.glow}`}
      />
      <LessonNav
        basePath={BASE}
        level={getTrack(trackId).level}
        levelDot={look.bg}
        lessons={lessons.map(({ id, title }) => ({ id, title }))}
        currentIndex={index}
      />

      <article className="mt-2 sm:mt-3">
        {/* The level's 3px edge over the lesson, as on its card on the lessons page. */}
        <span aria-hidden="true" className={`mt-3 block h-[3px] w-16 rounded-full ${look.bg}`} />
        {/* The page's one header, built like every page's: the lesson number in Bungee (a big number, neutral), the title, then one line, what you can do after it. (The subtitle stays in the lesson list and the page's description.) */}
        <PageHeader
          className="mb-4 sm:mb-5"
          title={
            <>
              <span aria-hidden="true" className="mr-3 font-display font-normal text-ink-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              {lesson.title}
            </>
          }
          intro={
            <>
              <span className="font-bold text-ink">After this lesson</span> you can {lesson.goal}
            </>
          }
        >
          {lesson.buildsOn && (
            // A quiet line of small links (44px tall each), wrapping onto a second line when it runs out of room.
            <p className="m-0 flex flex-wrap items-center gap-x-3 text-small text-ink-muted">
              <span className="shrink-0">Builds on</span>
              {lesson.buildsOn.map((id) => {
                const link = lessonLink(id);
                return link ? (
                  <Link
                    key={id}
                    href={link.href}
                    className="inline-flex min-h-11 shrink-0 items-center font-bold text-ink-muted underline decoration-line-strong underline-offset-4 transition-colors duration-fast hover:text-ink hover:decoration-ink"
                  >
                    {link.title}
                  </Link>
                ) : null;
              })}
            </p>
          )}
        </PageHeader>

        <LessonPlayer
          key={lesson.id}
          lessonId={lesson.id}
          idea={idea}
          situations={situations}
          tryIt={tryIt}
          check={checkStep(lesson.checks)}
          more={inGame}
          replays={replays}
        />
      </article>
    </Container>
  );
}

/** The quiz pointer under a lesson's recap: its subject's name and the link that starts it, or undefined. */
function quizPointer(trackId: TrackId, lessonId: string): { name: string; href: string } | undefined {
  const kit = getQuizKit();
  if (!kit) return undefined;
  const order = TRACK_IDS.flatMap((track) => getLessons(track).map((l) => lessonHref(track, l.id)));
  const subject = lessonQuizPointer(lessonHref(trackId, lessonId), subjectLessons(kit), order, offeredSubjects(kit));
  const name = QUIZ_SUBJECTS.find((s) => s.id === subject)?.name;
  return subject && name ? { name, href: practiceHref(subject) } : undefined;
}
