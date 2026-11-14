import Link from "next/link";
import { ArrowRightIcon, BookIcon } from "@/components/lesson/icons";

/**
 * Lessons to go over after a quiz, as 56px linked tiles with the book icon:
 * one column, or two from `sm` for exactly two (longer lists stay one column, so titles never wrap into an uneven grid). Practice results
 * (the lessons behind the misses) and final quiz results (lessons to go over
 * again) share it.
 */
export function LessonTiles({ lessons }: { lessons: { title: string; href: string }[] }) {
  return (
    <ul className={`m-0 mt-3 grid list-none gap-2 p-0 ${lessons.length === 2 ? "sm:grid-cols-2" : ""}`}>
      {lessons.map((l) => (
        <li key={l.href}>
          <Link
            href={l.href}
            className="group flex min-h-14 items-center gap-3 rounded-control bg-surface px-4 text-lg font-bold text-ink no-underline shadow-card transition-[background-color,translate] duration-fast ease-snap hover:translate-x-0.5 hover:bg-raised"
          >
            <BookIcon size={20} className="shrink-0 text-primary" />
            <span className="flex-1">{l.title}</span>
            <ArrowRightIcon size={18} className="shrink-0 text-ink-muted group-hover:text-ink" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
