import { LessonSkeleton } from "@/components/lesson/LessonSkeleton";

/** Shown at once when a lesson link is tapped, before the lesson's own page arrives. Same skeleton as the page's fallback. */
export default function LessonLoading() {
  return <LessonSkeleton />;
}
