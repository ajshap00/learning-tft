import type { ReactNode, Ref } from "react";

/**
 * The top of a page, built the same way everywhere: the title (Headline type,
 * Bricolage 800), an optional intro line held to reading width, then
 * anything the page adds under it (a status line, a section nav).
 *
 * `size="h2"` is for a results screen whose score must stay the biggest thing
 * (a quiz's or final quiz's results). `headingId`, `headingRef` and
 * `tabIndex={-1}` let a screen that appears in place label its section with the
 * heading and move focus to it.
 */
export function PageHeader({
  title,
  intro,
  children,
  className = "",
  size = "h1",
  headingId,
  headingRef,
  tabIndex,
}: {
  title: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
  className?: string;
  size?: "h1" | "h2";
  headingId?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  tabIndex?: number;
}) {
  return (
    <header className={className}>
      <h1
        id={headingId}
        ref={headingRef}
        tabIndex={tabIndex}
        className={`${size === "h2" ? "text-h2" : "text-h1"}${tabIndex !== undefined ? " outline-none" : ""}`}
      >
        {title}
      </h1>
      {intro && <p className="mt-3 max-w-prose text-body text-ink-muted">{intro}</p>}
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
  className = "",
}: {
  id?: string;
  title: ReactNode;
  intro?: ReactNode;
  /** A short note set to the right of the title on wide screens (a count, a summary). */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-h2">
          {title}
        </h2>
        {aside && <p className="text-small text-ink-muted">{aside}</p>}
      </div>
      {intro && <p className="mt-2 max-w-prose text-body text-ink-muted">{intro}</p>}
    </div>
  );
}
