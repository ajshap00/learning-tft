import type { Metadata } from "next";
import Link from "next/link";
import { QuizHome } from "@/components/quiz/QuizHome";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";
import { LESSONS_HREF } from "@/lib/lessons/types";

export const metadata: Metadata = { title: "Quizzes · Learning TFT" };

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
      <PageHeader title="Quizzes" intro="Test what you learned on moments from a game. Every answer counts towards your gradebook." />
      <div className="mt-8">
        {kit ? (
          <QuizHome kit={splitQuizKit(kit).base} />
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
