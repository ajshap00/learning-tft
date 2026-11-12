import { LessonBar } from "@/components/lesson/LessonBar";

/** Lessons add their own row under the shared header: a way back to the list of lessons. */
export default function LessonsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LessonBar />
      {children}
    </>
  );
}
