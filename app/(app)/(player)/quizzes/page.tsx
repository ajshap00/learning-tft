import type { Metadata } from "next";
import Link from "next/link";
import { QuizHome } from "@/components/quiz/QuizHome";
import type { HubLessons } from "@/components/quiz/QuizHub";
import { Container } from "@/components/ui/Container";
import { QUIZ } from "@/config/quiz";
import { TRACK_IDS, getLesson, getLessons, getTrack, isTrackId } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { subjectLessons } from "@/lib/quizzes/hub";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";
import type { QuizKit, QuizSubject } from "@/lib/quizzes/types";

export const metadata: Metadata = { title: "Quizzes · Learning TFT" };

/** Each subject's lesson for the hub's "From lessons" link: the one its questions link to most, with its icon (also the subject's icon). */
function hubLessons(kit: QuizKit): HubLessons {
  const out: HubLessons = {};
  for (const [subject, list] of Object.entries(subjectLessons(kit)) as [QuizSubject, { title: string; href: string }[]][]) {
    out[subject] = list.slice(0, 1).map(({ title, href }) => {
      const [, , track, id] = href.split("/");
      const icon = isTrackId(track) ? getLesson(track, id)?.icon : undefined;
      return { title, href, ...(icon ? { icon } : {}) };
    });
  }
  return out;
}

/** Each lesson level for the "Final quizzes" group: its name and lesson ids (unlock needs every one done). */
function finalTracks() {
  return TRACK_IDS.map((id) => ({ id, level: getTrack(id).level, lessonIds: getLessons(id).map((l) => l.id) }));
}

/**
 * Quizzes: short runs of questions about moments from a game, made from the
 * current set's data, plus the gradebook kept on this device. The page sends
 * the fundamentals and saved boards; the advanced banks load when an advanced
 * quiz starts (GET /api/quizzes/advanced). Static teaching only: nothing
 * here reads a live game.
 */
export default function QuizzesPage() {
  const kit = getQuizKit();
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="font-display text-5xl font-normal tracking-normal sm:text-6xl">Quizzes</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Test what you learned on moments from a game, up to {QUIZ.questionsPerRun} questions a run. After each answer you see why the best one wins, and every
        answer counts toward your gradebook.
      </p>
      <div className="mt-8">
        {kit ? (
          <QuizHome kit={splitQuizKit(kit).base} lessons={hubLessons(kit)} finals={finalTracks()} />
        ) : (
          <p className="max-w-prose text-lg">
            The set data is not downloaded yet, so there are no questions to ask. Meanwhile, the{" "}
            <Link href={LESSONS_HREF} className="font-bold text-primary underline underline-offset-4 hover:text-ink py-1">
              lessons
            </Link>{" "}
            are ready.
          </p>
        )}
      </div>
    </Container>
  );
}
