// One small original line glyph per lesson subject, shown on the lessons page
// rows (18px), the Continue panel (40-56px) and the final quiz (the flag).
// 24px grid, 2px round strokes in currentColor, kept simple to read at 18px.
// Decorative: the tile's title carries the meaning.
import type { ReactNode } from "react";
import type { LessonIconName } from "@/lib/lessons/types";

const dot = (cx: number, cy: number, r = 1.6) => <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />;

const GLYPHS: Record<LessonIconName, ReactNode> = {
  /** How you win: a heart, your health. */
  health: <path d="M12 20s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.2a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z" />,
  /** Game flow: stage pips along a track, the first ones passed. */
  stages: (
    <>
      <circle cx="4.5" cy="12" r="2.2" fill="currentColor" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <circle cx="19.5" cy="12" r="2.2" />
      <path d="M6.7 12h3.1M14.2 12h3.1" />
    </>
  ),
  /** Gold: a coin earning a little extra. */
  interest: (
    <>
      <circle cx="9.5" cy="14.5" r="6.5" />
      <circle cx="9.5" cy="14.5" r="2.6" />
      <path d="M18.5 3v6M15.5 6h6" />
    </>
  ),
  /** Shop and upgrades: a small star growing into a bigger one. */
  stars: (
    <>
      <path d="M7.5 10l1.3 3.2 3.5.3-2.7 2.2.8 3.3-2.9-1.8-2.9 1.8.8-3.3-2.7-2.2 3.5-.3z" />
      <path d="M16.5 3l1.4 3.6 3.8.2-2.9 2.4.9 3.7-3.2-2-3.2 2 .9-3.7-2.9-2.4 3.8-.2z" />
    </>
  ),
  /** Traits: three hexagons locked together. */
  "trait-link": (
    <>
      <path d="M8.28 4.3L12 6.45v4.3L8.28 12.9 4.55 10.75v-4.3z" />
      <path d="M15.72 4.3l3.73 2.15v4.3L15.72 12.9 12 10.75v-4.3z" />
      <path d="M12 10.75l3.72 2.15v4.3L12 19.35 8.28 17.2v-4.3z" />
    </>
  ),
  /** Items: two parts coming together into one. */
  combine: (
    <>
      <rect x="2.5" y="3" width="6" height="6" rx="1.5" />
      <rect x="2.5" y="15" width="6" height="6" rx="1.5" />
      <path d="M8.5 6c2.5 0 3.5 2.4 5 5M8.5 18c2.5 0 3.5-2.4 5-5" />
      <path d="M17.5 7.5l4 4.5-4 4.5-4-4.5z" />
    </>
  ),
  /** Level or reroll: an up arrow beside a refresh arrow. */
  "level-or-reroll": (
    <>
      <path d="M6 20V5M2.5 8.5L6 5l3.5 3.5" />
      <path d="M21 13a4.5 4.5 0 1 1-1.3-3.2" />
      <path d="M20.5 6.5v3.5H17" />
    </>
  ),
  /** Positioning: rows on the board, the front row filled in. */
  "board-rows": (
    <>
      <path d="M3 4h18" />
      {dot(5.5, 10, 2.2)}
      {dot(12, 10, 2.2)}
      {dot(18.5, 10, 2.2)}
      <circle cx="8.75" cy="17.5" r="2.2" />
      <circle cx="15.25" cy="17.5" r="2.2" />
    </>
  ),
  /** First game plan: a checklist, two done and one to go. */
  checklist: (
    <>
      <path d="M3.5 6l1.8 1.8L8.5 4.5M3.5 12.5l1.8 1.8L8.5 11" />
      <circle cx="6" cy="19" r="2" />
      <path d="M12 6h8.5M12 12.5h8.5M12 19h6" />
    </>
  ),
  /** Starter boards: two boards, each with its front row set, the few you learn well. */
  "two-boards": (
    <>
      <rect x="2.5" y="4.5" width="8.5" height="15" rx="2" />
      <rect x="13" y="4.5" width="8.5" height="15" rx="2" />
      {dot(6.75, 9.5)}
      {dot(17.25, 9.5)}
      <path d="M5 15h3.5M15.5 15h3.5" />
    </>
  ),
  /** Board transitions: a small board becoming a bigger one. */
  transition: (
    <>
      <rect x="2.5" y="8.5" width="6" height="7" rx="1.5" />
      <rect x="14.5" y="4" width="7" height="16" rx="1.5" />
      <path d="M10.5 12h2.5M11.5 10l2 2-2 2" />
    </>
  ),
  /** Streaks: a flame. */
  streak: (
    <path d="M12.5 3c.6 3.2-1.4 4.9-3 6.7C8 11.4 6.5 13.2 6.5 15.6c0 3.3 2.5 5.4 5.5 5.4s5.5-2.1 5.5-5.4c0-2.5-1.2-4.1-2.2-5.5-.3 1.4-1 2.4-2 2.8.5-3.5-.3-7.2-.8-9.9z" />
  ),
  /** Tempo: a stopwatch. */
  tempo: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6M18.2 6.3l1.6-1.6" />
    </>
  ),
  /** Unit classes: a role card, a face and its job. */
  role: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <circle cx="8.5" cy="10.5" r="2.2" />
      <path d="M5.5 16c.5-1.4 1.6-2.2 3-2.2s2.5.8 3 2.2M14.5 10h4M14.5 14h3" />
    </>
  ),
  /** Who gets the item: an item passed to one unit. */
  handout: (
    <>
      <rect x="2.5" y="9" width="6" height="6" rx="1.5" />
      <path d="M10.5 12h3M12 10l2 2-2 2" />
      <circle cx="18" cy="8" r="2.5" />
      <path d="M14.5 19.5c0-2.6 1.5-4.5 3.5-4.5s3.5 1.9 3.5 4.5" />
    </>
  ),
  /** Frontline or backline: a sturdy front row, the carry kept safe behind. */
  "front-back": (
    <>
      <rect x="2.5" y="3.5" width="5" height="5" rx="1.2" />
      <rect x="9.5" y="3.5" width="5" height="5" rx="1.2" />
      <rect x="16.5" y="3.5" width="5" height="5" rx="1.2" />
      <circle cx="12" cy="16.5" r="4" />
      {dot(12, 16.5, 1.3)}
    </>
  ),
  /** Shop odds: bars of different heights, one per cost. */
  odds: <path d="M4 20v-3M8 20v-7M12 20V5M16 20v-9M20 20v-5" />,
  /** Augments: a hex core with a spark inside. */
  hexcore: (
    <>
      <path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" />
      <path d="M12 7.5c.5 3.5 1 4 4.5 4.5-3.5.5-4 1-4.5 4.5-.5-3.5-1-4-4.5-4.5 3.5-.5 4-1 4.5-4.5z" />
    </>
  ),
  /** Scouting: an eye. */
  scout: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  /** Spend or save: a balance scale. */
  scales: (
    <>
      <path d="M12 4v16M8 20h8M5 7h14M12 4l-1 3M12 4l1 3" />
      <path d="M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z" />
    </>
  ),
  /** Team strength: a shield bearing a sword. */
  strength: (
    <>
      <path d="M12 2.5l8 3v5.8c0 4.8-3.4 8.4-8 10.2-4.6-1.8-8-5.4-8-10.2V5.5z" />
      <path d="M12 6l1.4 2.2v5.8h-2.8V8.2zM8.8 14h6.4M12 14v3.5" />
    </>
  ),
  /** The final quiz: a flag at the finish line (components/quiz/final; no lesson uses it). */
  flag: (
    <>
      <path d="M5.5 21V3.5" />
      <path d="M5.5 4h12l-2.5 4 2.5 4h-12" />
    </>
  ),
  /** Your opening: the sun coming up over the horizon, the start of the game. */
  dawn: (
    <>
      <path d="M2.5 18.5h19" />
      <path d="M6.5 18.5a5.5 5.5 0 0 1 11 0" />
      <path d="M12 5v3M5.6 8.1l2 2M18.4 8.1l-2 2M2.5 13.5h2M19.5 13.5h2" />
    </>
  ),
  /** Roll now or keep saving: a refresh arrow over a falling coin pile. */
  "roll-down": (
    <>
      <path d="M19 8.5A7 7 0 0 0 6 6.5" />
      <path d="M5.5 2.5v4.2h4.2" />
      <ellipse cx="12" cy="14" rx="6" ry="2.2" />
      <path d="M6 14v3.5c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2V14" />
    </>
  ),
  /** Keep the streak or stabilise: a shield over a rising line. */
  "streak-shield": (
    <>
      <path d="M12 2.5l7.5 2.8v5.5c0 4.6-3.2 8.1-7.5 9.8-4.3-1.7-7.5-5.2-7.5-9.8V5.3z" />
      <path d="M8 13.5l2.7-2.7 2 2 3.3-3.6" />
    </>
  ),
  /** Swap holders: two spaces with arrows passing items between them. */
  "holder-swap": (
    <>
      <path d="M6.5 3l3.9 2.25v4.5L6.5 12 2.6 9.75v-4.5z" />
      <path d="M17.5 12l3.9 2.25v4.5L17.5 21l-3.9-2.25v-4.5z" />
      <path d="M12.5 6.5h4.5l-1.8-1.8M11.5 17.5H7l1.8 1.8" />
    </>
  ),
  /** Item calls: a finished item with a tick beside it. */
  "item-call": (
    <>
      <rect x="2.5" y="6" width="11" height="11" rx="2" />
      <path d="M8 8.8l2.4 2.7L8 14.2l-2.4-2.7z" />
      <path d="M15.5 12.5l2.3 2.3 4-4.8" />
    </>
  ),
  /** Contested boards: two arrows reaching for the same unit. */
  contested: (
    <>
      <circle cx="12" cy="12" r="3.6" />
      <path d="M2.5 12h4.6M4.8 9.7L7.1 12l-2.3 2.3M21.5 12h-4.6M19.2 9.7L16.9 12l2.3 2.3" />
      <path d="M12 3v2.5M12 18.5V21" />
    </>
  ),
  /** Augments in context: an augment's hexagon slotting into place. */
  "augment-fit": (
    <>
      <path d="M12 2.5l7.8 4.5v9L12 20.5 4.2 16V7z" />
      <path d="M12 7.5v4.5l3.9 2.25M12 12l-3.9 2.25" />
    </>
  ),
  /** The late game: a crown for the board that finishes first. */
  crown: (
    <>
      <path d="M3.5 8l4 3.5L12 5l4.5 6.5 4-3.5-1.8 10H5.3z" />
      <path d="M6 20.5h12" />
    </>
  ),
};

export function LessonIcon({ name, size = 24, className }: { name: LessonIconName; size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {GLYPHS[name]}
    </svg>
  );
}
