/**
 * The hub pages' lane looks (lessons and quizzes), by lane position: one
 * accent (yellow, sky, orange; green and pink are left out, they mean "done"
 * and "the action") and one ground texture drawn in CSS: a dot grid for the
 * foundations, diagonal links for how things connect, contour rings for
 * reading a situation. Full class strings so Tailwind sees them.
 */
export const LANE_LOOKS = [
  {
    text: "text-accent",
    bg: "bg-accent",
    tint: "bg-accent-tint",
    ring: "ring-accent",
    /** A soft ring for the recommended card or row: the accent at 45%. */
    ringSoft: "ring-accent/45",
    hoverText: "group-hover:text-accent",
    color: "var(--color-accent)",
    texture: "radial-gradient(circle, var(--c) 1.3px, transparent 1.8px) 0 0 / 22px 22px",
  },
  {
    text: "text-sky",
    bg: "bg-sky",
    tint: "bg-sky-tint",
    ring: "ring-sky",
    /** A soft ring for the recommended card or row: the accent at 45%. */
    ringSoft: "ring-sky/45",
    hoverText: "group-hover:text-sky",
    color: "var(--color-sky)",
    texture: "repeating-linear-gradient(135deg, var(--c) 0 1px, transparent 1px 15px)",
  },
  {
    text: "text-retry",
    bg: "bg-retry",
    tint: "bg-retry-tint",
    ring: "ring-retry",
    /** A soft ring for the recommended card or row: the accent at 45%. */
    ringSoft: "ring-retry/45",
    hoverText: "group-hover:text-retry",
    color: "var(--color-retry)",
    texture: "repeating-radial-gradient(circle at 100% 0%, transparent 0 15px, var(--c) 15px 16px)",
  },
] as const;

export type LaneLook = (typeof LANE_LOOKS)[number];

export const lookOf = (t: number): LaneLook => LANE_LOOKS[t % LANE_LOOKS.length];

/** A row's number on a lane, "01", "02"... */
export const rowNumber = (i: number) => String(i + 1).padStart(2, "0");
