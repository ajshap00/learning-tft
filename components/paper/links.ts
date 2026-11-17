/** Link style on a school sheet: the site's pink link for the lesson that matters, quiet cream for the rest. */
export function paperLinkClass(strong: boolean): string {
  return `inline-flex min-h-12 items-center text-body font-bold underline decoration-2 underline-offset-4 ${
    strong
      ? "text-primary hover:text-ink"
      : "text-ink-muted decoration-ink/30 hover:text-ink hover:decoration-ink"
  }`;
}

/** The teacher's handwriting on a sheet: large enough to stay sharp. */
export const TEACHER_HAND = "font-hand text-xl leading-snug font-normal";

/**
 * Small printed label on a sheet: crisp capitals in the body face. Kept here,
 * not in the client SubjectSheet, so server components (the student card, the
 * test paper's notes) can use the string.
 */
export const SHEET_LABEL = "text-small font-bold tracking-[0.1em] text-ink-muted uppercase";
