import type { Metadata } from "next";
import Link from "next/link";
import { QuizHome } from "@/components/quiz/QuizHome";
import type { QuizTrackInfo, SubjectIcons } from "@/components/quiz/QuizHub";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { QUIZ } from "@/config/quiz";
import { TRACK_IDS, getLesson, getLessons, getTrack, isTrackId } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { reviewLessons, type ReviewLessons } from "@/lib/quizzes/hub";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";
import type { QuizSubject } from "@/lib/quizzes/types";

export const metadata: Metadata = { title: "Quizzes · Learning TFT" };

/** Each subject's icon: that of the lesson its questions link to most (its lesson to read again). */
function subjectIcons(lessons: ReviewLessons): SubjectIcons {
  const out: SubjectIcons = {};
  for (const [subject, lesson] of Object.entries(lessons) as [QuizSubject, { href: string }][]) {
    const [, , track, id] = lesson.href.split("/");
    const icon = isTrackId(track) ? getLesson(track, id)?.icon : undefined;
    if (icon) out[subject] = icon;
  }
  return out;
}

/** Each lesson track in course order: its level, title and "best after" line, and its lesson ids (its final quiz opens once every one is done). */
function quizTracks(): QuizTrackInfo[] {
  return TRACK_IDS.map((id) => {
    const { level, title, needs } = getTrack(id);
    return { id, level, title, ...(needs ? { needs } : {}), lessonIds: getLessons(id).map((l) => l.id) };
  });
}

/**
 * Quizzes: practice by lesson track (short runs of questions about moments
 * from a game, made from the current set's data), each track's final quiz,
 * and the gradebook kept on this device. The page sends
 * the fundamentals and saved boards; the advanced banks load when an advanced
 * quiz starts (GET /api/quizzes/advanced). Static teaching only: nothing
 * here reads a live game.
 */
export default function QuizzesPage() {
  const kit = getQuizKit();
  const lessons = kit ? reviewLessons(kit) : {};
  const header = (
    <PageHeader
      title="Quizzes"
      intro={`Practice what each level teaches, ${QUIZ.questionsPerRun} questions at a time, and see why the best answer wins. When you finish a level's lessons, its final quiz checks the whole level.`}
    />
  );
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      {kit ? (
        // The header goes in through QuizHome, which shows it over the hub only: a quiz or its results take the top of the page.
        <QuizHome header={header} kit={splitQuizKit(kit).base} icons={subjectIcons(lessons)} reviewLessons={lessons} tracks={quizTracks()} />
      ) : (
        <>
          {header}
          <p className="mt-8 max-w-prose text-body">
            The set data is not downloaded yet, so there are no questions to ask. Meanwhile, the{" "}
            <Link href={LESSONS_HREF} className="font-bold text-primary underline underline-offset-4 hover:text-ink py-1">
              lessons
            </Link>{" "}
            are ready.
          </p>
        </>
      )}
    </Container>
  );
}
