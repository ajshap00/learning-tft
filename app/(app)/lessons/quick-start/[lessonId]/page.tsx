import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { SCREEN_AREA_BY_LESSON } from "@/components/guide/screen-areas";
import { LessonCheck } from "@/components/lesson/LessonCheck";
import { LessonVisual } from "@/components/lesson/LessonVisual";
import { LessonNav } from "@/components/lesson/LessonNav";
import { LessonSteps } from "@/components/lesson/LessonSteps";
import { Container } from "@/components/ui/Container";
import { getLesson, getLessons, getNextLesson } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toDemoScreen } from "@/lib/sets/demo-screen";

const BASE = "/lessons/quick-start";

type LessonPageProps = { params: Promise<{ lessonId: string }> };

export function generateStaticParams() {
  return getLessons("quick-start").map((lesson) => ({ lessonId: lesson.id }));
}

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = getLesson("quick-start", lessonId);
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
  const { lessonId } = await params;
  const lesson = getLesson("quick-start", lessonId);
  if (!lesson) notFound();

  const lessons = getLessons("quick-start");
  const index = lessons.findIndex((l) => l.id === lesson.id);
  const next = getNextLesson("quick-start", lesson.id);
  const art = getLessonArt();

  /** Step 1: the idea in a few lines, beside a visual to play with. */
  const idea = (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
      <ul className="m-0 list-none space-y-4 p-0 text-xl leading-relaxed lg:pt-2">
        {lesson.lines.map((line) => (
          <li key={line} className="relative pl-7">
            <span aria-hidden="true" className="absolute top-[0.72em] left-0 size-3 -translate-y-1/2 rounded-sm bg-accent" />
            {line}
          </li>
        ))}
      </ul>
      <div>
        <p className="mb-2 text-sm font-bold text-ink-muted">Try it</p>
        <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} art={art} />
      </div>
    </div>
  );

  /** Step 2: when it shows up in a real game, as tip tiles, with the common mistake last. */
  const tipsEven = lesson.inGame.length % 2 === 0;
  const screenArea = SCREEN_AREA_BY_LESSON[lesson.id];
  const setLookup = getSetLookup(currentSetNumber());
  const screen = setLookup ? toDemoScreen(setLookup) : null;
  const inGame = (
    <>
    <ol className="m-0 grid list-none gap-3 p-0 sm:gap-4 md:grid-cols-2">
      {lesson.inGame.map((line, i) => (
        <li key={line} className="flex gap-4 rounded-card bg-surface p-5 shadow-card">
          <span aria-hidden="true" className="font-display text-2xl leading-none text-sky">
            {i + 1}
          </span>
          <p className="text-lg leading-snug">{line}</p>
        </li>
      ))}
      {lesson.mistake && (
        <li className={`rounded-card bg-surface p-5 ring-2 ring-retry/60 ring-inset ${tipsEven ? "md:col-span-2" : ""}`}>
          <h2 className="text-xl text-retry">Watch out for this</h2>
          <p className="mt-2 text-lg leading-snug">{lesson.mistake}</p>
        </li>
      )}
    </ol>
    {screenArea && screen && (
      <section aria-labelledby="screen-heading" className="mt-8">
        <h2 id="screen-heading" className="text-2xl">
          Where it is on your screen
        </h2>
        <p className="mt-1 mb-4 max-w-prose text-base text-ink-muted">
          The game screen on a computer, with real units from the current set. The outlined part is what this
          lesson is about; pick any part to see what it is for.{" "}
          <Link href="/cheat-sheet" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
            Open the cheat sheet
          </Link>{" "}
          for item recipes, traits and units.
        </p>
        <GameScreen key={lesson.id} screen={screen} highlight={screenArea} />
      </section>
    )}
    </>
  );

  const check = (
    <div className="mx-auto max-w-2xl">
      <LessonCheck
        key={lesson.id}
        lessonId={lesson.id}
        question={lesson.check.question}
        options={lesson.check.options}
        correctOptionId={lesson.check.correctOptionId}
        explanation={lesson.check.explanation}
        nextHref={next ? `${BASE}/${next.id}` : `${BASE}/done`}
        nextLabel={next ? `Next lesson: ${next.title}` : "Finish"}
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
          <p className="mt-2 max-w-prose text-lg text-ink-muted">{lesson.teaser}</p>
        </header>

        <LessonSteps
          key={lesson.id}
          steps={[
            { id: "idea", label: "The idea", shortLabel: "Idea", content: idea },
            { id: "in-game", label: "In a real game", shortLabel: "In game", content: inGame },
            { id: "check", label: "Quick check", shortLabel: "Check", content: check },
          ]}
        />
      </article>
    </Container>
  );
}
