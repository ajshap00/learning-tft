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
    <Container width="narrow" className="pt-2 pb-12 sm:pt-4 sm:pb-16">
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

  return (
    <Container width="narrow" className="pt-2 pb-12 sm:pt-4 sm:pb-16">
      <ProgressDots lessonIds={lessonIds} currentIndex={index} />

      <article className="mt-8 sm:mt-10">
        <h1 className="text-4xl sm:text-5xl">{lesson.title}</h1>
        <div className="mt-6 sm:mt-8">
          <LessonVisual visual={lesson.visual} alt={lesson.visualAlt} />
        </div>
        <ul className="mt-8 list-none space-y-4 text-xl leading-relaxed sm:text-[1.3125rem]">
          {lesson.lines.map((line) => (
            <li key={line} className="relative pl-6">
              <span
                aria-hidden="true"
                className="absolute top-[0.7em] left-0 size-2 -translate-y-1/2 rounded-full bg-primary"
              />
              {line}
            </li>
          ))}
        </ul>
      </article>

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
            className="inline-flex min-h-12 items-center gap-2 rounded-control text-base font-bold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
          >
            <ArrowLeftIcon size={18} />
            Back to lesson {index}: {previous.title}
          </Link>
        </p>
      )}
    </Container>
  );
}
