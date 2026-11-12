import type { Metadata } from "next";
import Link from "next/link";
import { QuizHome } from "@/components/quiz/QuizHome";
import { Container } from "@/components/ui/Container";
import { getQuizKit } from "@/lib/quizzes/load";

export const metadata: Metadata = { title: "Quizzes · Learning TFT" };

/**
 * Quizzes: short runs of questions about moments from a game, made from the
 * current set's data, plus the gradebook kept on this device. Static
 * teaching only: nothing here reads a live game.
 */
export default function QuizzesPage() {
  const kit = getQuizKit();
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="font-display text-5xl font-normal tracking-normal sm:text-6xl">Quizzes</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Test what you learned on moments from a game. Every answer counts toward your gradebook.
      </p>
      <div className="mt-8">
        {kit ? (
          <QuizHome kit={kit} />
        ) : (
          <p className="max-w-prose text-lg">
            The set data is not downloaded yet, so there are no questions to ask. Meanwhile, the{" "}
            <Link href="/lessons/quick-start" className="font-bold text-primary underline underline-offset-4 hover:text-ink">
              lessons
            </Link>{" "}
            are ready.
          </p>
        )}
      </div>
    </Container>
  );
}
