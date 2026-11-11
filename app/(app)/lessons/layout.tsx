import { LessonHeader } from "@/components/lesson/LessonHeader";

/** Lessons keep the quiet header with a single "Leave" link. */
export default function LessonsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LessonHeader />
      <main className="flex-1">{children}</main>
    </>
  );
}
