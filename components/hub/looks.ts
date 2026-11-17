/**
 * The hub pages' lane looks (lessons and quizzes), by lane position: one
 * level colour (the level-1..3 tokens: the yellow, sky and orange hues, named for
 * their own role; green and pink are left out, they mean "done" and "the action") and one ground texture drawn in CSS: a dot grid for the
 * foundations, diagonal links for how things connect, contour rings for
 * reading a situation. Full class strings so Tailwind sees them.
 */
export const LANE_LOOKS = [
  {
    text: "text-level-1",
    bg: "bg-level-1",
    tint: "bg-level-1-tint",
    ring: "ring-level-1",
    /** A soft ring for the recommended card or row: the level colour at 45%. */
    ringSoft: "ring-level-1/45",
    hoverText: "group-hover:text-level-1",
    color: "var(--color-level-1)",
    texture: "radial-gradient(circle, var(--c) 1.3px, transparent 1.8px) 0 0 / 22px 22px",
  },
  {
    text: "text-level-2",
    bg: "bg-level-2",
    tint: "bg-level-2-tint",
    ring: "ring-level-2",
    /** A soft ring for the recommended card or row: the level colour at 45%. */
    ringSoft: "ring-level-2/45",
    hoverText: "group-hover:text-level-2",
    color: "var(--color-level-2)",
    texture: "repeating-linear-gradient(135deg, var(--c) 0 1px, transparent 1px 15px)",
  },
  {
    text: "text-level-3",
    bg: "bg-level-3",
    tint: "bg-level-3-tint",
    ring: "ring-level-3",
    /** A soft ring for the recommended card or row: the level colour at 45%. */
    ringSoft: "ring-level-3/45",
    hoverText: "group-hover:text-level-3",
    color: "var(--color-level-3)",
    texture: "repeating-radial-gradient(circle at 100% 0%, transparent 0 15px, var(--c) 15px 16px)",
  },
] as const;

export type LaneLook = (typeof LANE_LOOKS)[number];

export const lookOf = (t: number): LaneLook => LANE_LOOKS[t % LANE_LOOKS.length];

/** A row's number on a lane, "01", "02"... */
export const rowNumber = (i: number) => String(i + 1).padStart(2, "0");
