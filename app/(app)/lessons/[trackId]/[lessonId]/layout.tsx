import { LessonBar } from "@/components/lesson/LessonBar";

/** Inside a lesson, a row under the shared header leads back to the list of lessons (the list itself has none). */
export default function LessonsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LessonBar />
      {children}
    </>
  );
}
