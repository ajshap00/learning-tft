import type { Metadata } from "next";
import { LessonsPage } from "@/components/lesson/LessonsPage";
import { finalQuizSlots } from "@/components/quiz/final/finalQuizSlots";

export const metadata: Metadata = { title: "Lessons · Learning TFT" };

/** /lessons: the canonical lessons page (LESSONS_HREF), every level from the first. */
export default function LessonsIndexPage() {
  return <LessonsPage finalQuiz={finalQuizSlots()} />;
}
