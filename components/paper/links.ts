/** Link style on paper: red pen for the lesson that matters, quiet ink for the rest. */
export function paperLinkClass(strong: boolean): string {
  return `inline-flex min-h-12 items-center text-base font-bold underline decoration-2 underline-offset-4 ${
    strong
      ? "text-pen hover:text-card-ink"
      : "text-card-muted decoration-card-ink/30 hover:text-card-ink hover:decoration-card-ink"
  }`;
}

/** The teacher's handwriting in the footer of a sheet: large enough to stay sharp. */
export const TEACHER_HAND = "font-hand text-xl leading-snug";
