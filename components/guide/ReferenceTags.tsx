import Link from "next/link";

/**
 * The tag beside a cheat sheet heading whose section is this set's own (units, items, traits, leveling with
 * the set's XP and shop odds): "Set 18", with the patch in small print (audit C-14). Sections that hold for
 * every set carry no tag. A neutral fact on the raised tile (2026-11-16: sky is for glossary words only).
 */
export function ScopeTag({ set, note }: { set: number; /** The small print: "patch 18.6". */ note: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-full bg-raised px-3 py-1 text-small font-bold whitespace-nowrap text-ink">
      Set {set}
      <span className="text-small font-normal text-ink-muted">{note}</span>
    </span>
  );
}

/** "Learn it: <lesson>" under a section's intro, where a lesson teaches the section's topic. */
export function LearnLink({ lesson, className = "mt-1" }: { lesson: { title: string; href: string } | null; className?: string }) {
  if (!lesson) return null;
  return (
    <p className={`text-sm ${className}`}>
      <Link href={lesson.href} className="inline-flex min-h-12 items-center font-bold text-primary underline underline-offset-2 hover:text-ink">
        Learn it: {lesson.title}
      </Link>
    </p>
  );
}
