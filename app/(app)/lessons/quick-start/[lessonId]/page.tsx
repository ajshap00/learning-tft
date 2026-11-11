import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeftIcon } from "@/components/lesson/icons";
import { LessonCheck } from "@/components/lesson/LessonCheck";
import { LessonVisual } from "@/components/lesson/LessonVisual";
import { ProgressDots } from "@/components/lesson/ProgressDots";
import { Container } from "@/components/ui/Container";
import { getLesson, getLessons, getNextLesson } from "@/lib/lessons";
import { getLessonArt } from "@/lib/lessons/art";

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
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-36 rounded-full bg-sunken" />
          <div className="h-4 w-24 rounded-full bg-sunken" />
        </div>
        <div className="mt-8 h-11 w-2/3 rounded-control bg-sunken sm:mt-10" />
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
  const lessonIds = lessons.map((l) => l.id);
  const index = lessonIds.indexOf(lesson.id);
  const previous = index > 0 ? lessons[index - 1] : undefined;
  const next = getNextLesson("quick-start", lesson.id);

  const art = getLessonArt();

  return (
    <Container className="pt-2 pb-12 sm:pt-4 sm:pb-16">
      <ProgressDots lessonIds={lessonIds} currentIndex={index} />

      <article className="mt-6 grid items-start gap-8 sm:mt-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-x-12 lg:gap-y-8">
        <header className="lg:col-start-2 lg:row-start-1">
          <h1 className="flex items-baseline gap-4 text-4xl sm:text-5xl">
            <span aria-hidden="true" className="font-display text-accent">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span>
              <span className="sr-only">Lesson {index + 1}: </span>
              {lesson.title}
            </span>
          </h1>
          <ul className="mt-6 list-none space-y-3 p-0 text-xl leading-relaxed">
            {lesson.lines.map((line) => (
              <li key={line} className="relative pl-6">
                <span
                  aria-hidden="true"
                  className="absolute top-[0.72em] left-0 size-2.5 -translate-y-1/2 rounded-sm bg-accent"
                />
                {line}
              </li>
            ))}
          </ul>
        </header>

        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-stretch">
          <div className="lg:sticky lg:top-6">
            <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} art={art} />
          </div>
        </div>

        <div className="lg:col-start-2 lg:row-start-2">
          <section aria-labelledby="in-game-heading" className="rounded-card bg-sunken p-5 sm:p-6">
            <h2 id="in-game-heading" className="text-2xl">
              In a real game
            </h2>
            <ul className="mt-3 list-none space-y-2.5 p-0 text-base">
              {lesson.inGame.map((line) => (
                <li key={line} className="relative pl-6">
                  <span aria-hidden="true" className="absolute top-[0.55em] left-0 size-2 rounded-full bg-correct" />
                  {line}
                </li>
              ))}
            </ul>
          </section>

          {lesson.mistake && (
            <section aria-labelledby="mistake-heading" className="mt-4 rounded-card bg-retry-tint p-5 sm:p-6">
              <h2 id="mistake-heading" className="text-xl text-retry">
                Watch out for this
              </h2>
              <p className="mt-2 text-base">{lesson.mistake}</p>
            </section>
          )}

          <LessonCheck
            key={lesson.id}
            lessonId={lesson.id}
            question={lesson.check.question}
            options={lesson.check.options}
            correctOptionId={lesson.check.correctOptionId}
            explanation={lesson.check.explanation}
            nextHref={next ? `${BASE}/${next.id}` : `${BASE}/done`}
            nextLabel={next ? "Next lesson" : "Finish"}
          />

          {previous && (
            <p className="mt-8">
              <Link
                href={`${BASE}/${previous.id}`}
                prefetch={true}
                className="inline-flex min-h-12 items-center gap-2 rounded-control text-base font-bold text-ink-muted no-underline hover:text-ink"
              >
                <ArrowLeftIcon size={18} />
                Back to lesson {index}: {previous.title}
              </Link>
            </p>
          )}
        </div>
      </article>
    </Container>
  );
}
