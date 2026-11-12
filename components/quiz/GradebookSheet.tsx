"use client";

import { useId } from "react";
import { SubjectSheet, type SheetSubject } from "@/components/paper/SubjectSheet";
import { TEACHER_HAND, paperLinkClass } from "@/components/paper/links";
import { QUIZ } from "@/config/quiz";
import { allGrades, practiseNext, type Gradebook } from "@/lib/quizzes/gradebook";
import { QUIZ_SUBJECTS, type QuizSubject } from "@/lib/quizzes/types";

/**
 * The gradebook on the shared school sheet: one row per quiz subject with its
 * red-marker letter, the word, how many answers count and a Quiz link, then the teacher's
 * note naming the subject to practise next with a Start link. Private, on
 * this device; separate from the coaching grade on games; never a rank.
 */
export function GradebookSheet({
  book,
  onStart,
  className = "",
}: {
  book: Gradebook;
  onStart: (subject: QuizSubject) => void;
  className?: string;
}) {
  const headingId = useId();
  const grades = allGrades(book);
  const next = practiseNext(book);
  const nextName = QUIZ_SUBJECTS.find((s) => s.id === next)?.name ?? next;
  const total = grades.reduce((sum, g) => sum + g.answered, 0);

  const subjects: SheetSubject[] = grades.map((g) => {
    const name = QUIZ_SUBJECTS.find((s) => s.id === g.subject)?.name ?? g.subject;
    const needed = QUIZ.minAnswers - g.answered;
    return {
      key: g.subject,
      name,
      letter: g.letter,
      score: g.share === null ? null : g.share * 100,
      focus: g.subject === next,
      detail: null,
      emptyLabel: needed > 0 ? `${needed} more ${needed === 1 ? "answer" : "answers"} for a grade` : undefined,
      note: `${g.correct} of ${g.answered} right`,
      action: { label: "Quiz", srLabel: `Start a quiz: ${name}`, onClick: () => onStart(g.subject) },
    };
  });

  return (
    <SubjectSheet
      headingId={headingId}
      title="Gradebook"
      kicker="Quizzes · private to you"
      meta={`Your last ${QUIZ.windowSize} answers in each subject count, so a grade always shows how you answer now.`}
      subjects={subjects}
      signature={false}
      className={className}
      teacher={
        <div>
          <p className={`mt-1 text-ink ${TEACHER_HAND}`}>
            {total === 0 ? (
              <>Start anywhere. Practise {nextName} first?</>
            ) : grades.find((g) => g.subject === next)?.letter ? (
              <>Good work so far. {nextName} is the one to practise next.</>
            ) : (
              <>Keep going: practise {nextName} next to earn its grade.</>
            )}
          </p>
          <button type="button" onClick={() => onStart(next)} className={`${paperLinkClass(true)} cursor-pointer bg-transparent p-0`}>
            Start a quiz: {nextName}
          </button>
        </div>
      }
      footLine="Quiz grades are separate from the coaching grade on your games. Private, on this device."
    />
  );
}
