import Link from "next/link";

type LessonRecapProps = {
  /** The lesson's 2 to 3 takeaways, placeholders already filled. */
  items: string[];
  /** The quiz subject that practices this lesson and the link that starts it, once everything it asks is taught (lib/quizzes/hub lessonQuizPointer). */
  quiz?: { name: string; href: string };
};

/**
 * "What you learned": the lesson's takeaways on one quiet tile, shown by LessonCheck once the last question is
 * answered, between "Lesson done" and the way on. Quieter than the main button: a muted small-caps label,
 * a short yellow rule before each line, and an optional underlined pointer to the matching quiz.
 */
export function LessonRecap({ items, quiz }: LessonRecapProps) {
  return (
    <section aria-label="What you learned" className="mt-5 animate-rise rounded-card bg-surface px-4 py-4 shadow-card sm:px-5">
      <h2 className="text-sm font-bold tracking-wide text-ink-muted uppercase">
        What you learned
      </h2>
      <ul className="m-0 mt-3 grid list-none gap-2.5 p-0">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <span aria-hidden="true" className="mt-[0.7em] h-0.5 w-4 shrink-0 rounded-full bg-accent" />
            <p className="m-0 text-lg leading-snug">{item}</p>
          </li>
        ))}
      </ul>
      {quiz && (
        <p className="mt-2 mb-0">
          <Link
            href={quiz.href}
            className="inline-flex min-h-11 items-center text-base font-bold text-primary underline underline-offset-4 hover:text-ink"
          >
            Practice it in the {quiz.name} quiz
          </Link>
        </p>
      )}
    </section>
  );
}
