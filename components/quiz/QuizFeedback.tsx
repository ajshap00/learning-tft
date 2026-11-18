import Link from "next/link";
import { ArrowRightIcon, StarIcon } from "@/components/lesson/icons";
import type { ShownQuestion } from "@/lib/quizzes/types";

/**
 * What a question teaches after an answer, shared by the question screen and
 * the results' "To review" list: the note on the option picked (when it was
 * not the answer), "Why not the others" with the remaining notes, the
 * takeaway for future games and the lesson link. The verdict and the
 * explanation sit above it, in each screen's own frame.
 */
export function QuizFeedback({ question, picked, openOthers = false }: { question: ShownQuestion; picked: string | null; openOthers?: boolean }) {
  const notes = question.optionNotes ?? {};
  const pickedOption = picked && picked !== question.correctOptionId ? question.options.find((o) => o.id === picked) : undefined;
  const pickedNote = pickedOption ? notes[pickedOption.id] : undefined;
  const others = question.options.filter((o) => o.id !== question.correctOptionId && o.id !== pickedOption?.id && notes[o.id]);

  return (
    <div className="grid gap-3">
      {pickedOption && pickedNote && (
        <p className="m-0 max-w-prose leading-snug">
          <span className="font-bold text-retry">Why not your pick: </span>
          {pickedNote}
        </p>
      )}
      {others.length > 0 && (
        <details open={openOthers} className="group motion-details rounded-control bg-sunken px-4 py-1">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
            <ArrowRightIcon size={16} className="shrink-0 transition-transform duration-fast ease-snap group-open:rotate-90 motion-reduce:transition-none" />
            {pickedOption ? "Why not the others" : "Why not the other answers"}
          </summary>
          <ul className="m-0 grid list-none gap-2 p-0 pb-3">
            {others.map((o) => (
              <li key={o.id} className="max-w-prose leading-snug">
                <span className="font-bold">{o.text}: </span>
                <span className="text-ink-muted">{notes[o.id]}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {question.takeaway && (
        <p className="m-0 flex max-w-prose items-start gap-3 rounded-control bg-accent-tint px-4 py-3 leading-snug">
          <StarIcon size={20} className="mt-0.5 shrink-0 text-accent" />
          <span>
            <span className="font-bold text-accent">Next game: </span>
            {question.takeaway}
          </span>
        </p>
      )}
      {question.lesson && (
        <p className="m-0">
          <Link
            href={question.lesson.href}
            className="inline-flex min-h-12 items-center font-bold text-ink underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
          >
            Review: {question.lesson.title}
          </Link>
        </p>
      )}
    </div>
  );
}
