import type { ReactNode } from "react";

/**
 * The top of a page, built the same way everywhere: the title (Headline type,
 * Bricolage 800), an optional intro line held to reading width, then
 * anything the page adds under it (a status line, a section nav).
 */
export function PageHeader({
  title,
  intro,
  children,
  className = "",
}: {
  title: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className}>
      <h1 className="text-4xl sm:text-5xl">{title}</h1>
      {intro && <p className="mt-3 max-w-prose text-lg text-ink-muted">{intro}</p>}
      {children}
    </header>
  );
}

/**
 * A section heading inside a page, with its optional intro line: the one size
 * for app sections (cheat sheet, profile, match detail), so pages share a
 * rhythm. `id` goes on the heading for `aria-labelledby`.
 */
export function SectionHeading({
  id,
  title,
  intro,
  aside,
  eyebrow,
  className = "",
}: {
  id?: string;
  title: ReactNode;
  intro?: ReactNode;
  /** A short note set to the right of the title on wide screens (a count, a summary). */
  aside?: ReactNode;
  /** A small line above the title that says what kind of section this is (the cheat sheet's `guide/SectionKind`). */
  eyebrow?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {eyebrow}
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-2xl sm:text-3xl">
          {title}
        </h2>
        {aside && <p className="text-base text-ink-muted">{aside}</p>}
      </div>
      {intro && <p className="mt-2 max-w-prose text-base text-ink-muted">{intro}</p>}
    </div>
  );
}
