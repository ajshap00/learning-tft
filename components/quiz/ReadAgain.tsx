import Link from "next/link";
import { ArrowRightIcon } from "@/components/lesson/icons";

/** "Read again: <lesson>" under a low grade (the gradebook and Profile's highlights): printed type, at least 44px tall. */
export function ReadAgain({ lesson, className = "" }: { lesson: { title: string; href: string }; className?: string }) {
  return (
    <p className={`m-0 text-small leading-snug ${className}`}>
      <Link
        href={lesson.href}
        className="inline-block min-h-11 py-3 font-bold text-ink underline decoration-primary decoration-2 underline-offset-4 hover:text-primary"
      >
        Read again: {lesson.title}
        {/* Inline, so on a wrapped title the arrow follows the last word instead of the far edge. */}
        <ArrowRightIcon size={14} className="ml-1 inline-block align-[-2px]" />
      </Link>
    </p>
  );
}
