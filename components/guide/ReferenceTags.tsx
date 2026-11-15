import Link from "next/link";

/**
 * The tag beside a cheat sheet heading that says what the section is about:
 * this set's lists (units, items, traits, labelled with the set and patch) or
 * how the game works in every set (the screen, leveling, words: "Every set").
 */
export function ScopeTag({ setLabel }: { setLabel?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-sunken px-3 py-1 text-sm font-bold whitespace-nowrap ${setLabel ? "text-sky" : "text-ink-muted"}`}
    >
      {setLabel ?? "Every set"}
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

const KINDS = {
  tool: { word: "Interactive", dot: "bg-primary" },
  quick: { word: "Quick reference", dot: "bg-sky" },
  learn: { word: "Background", dot: "bg-ink-muted" },
} as const;

export type SectionKindId = keyof typeof KINDS;

/**
 * The small line above a cheat sheet heading that says what kind of section it is: an interactive tool (the
 * screen, item recipes, traits and units), a quick reference to scan (special items, leveling) or background
 * reading (what is new, the words). A dot and a word, so it never rests on colour alone.
 */
export function SectionKind({ kind }: { kind: SectionKindId }) {
  const { word, dot } = KINDS[kind];
  return (
    <p className="mb-1 flex items-center gap-2 text-sm font-bold text-ink-muted">
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {word}
    </p>
  );
}
