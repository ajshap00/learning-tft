import type { ReactNode } from "react";

/*
 * Our own duotone icons for the cheat sheet's quick-jump links (atmosphere layer, 2026-11-18): a soft
 * filled shape in the section's accent behind a line drawing in the link's own text colour, so the
 * icon follows the link's muted and current states. Drawn on a 16-unit grid for this site; not taken
 * from any site or from the game. Decorative: the link's words name the section.
 */

/** The fill layer's accent, one per section (atmosphere only). */
const TONE = {
  yellow: "text-accent",
  sky: "text-sky",
  green: "text-correct",
  orange: "text-retry",
  pink: "text-primary",
} as const;

function Icon({ tone, fill, line }: { tone: keyof typeof TONE; fill: ReactNode; line: ReactNode }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
      <g className={TONE[tone]} fill="currentColor" opacity="0.45">
        {fill}
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {line}
      </g>
    </svg>
  );
}

/** Icons by section id (app/(app)/(player)/cheat-sheet/page.tsx SECTIONS). */
export const SECTION_ICONS: Record<string, ReactNode> = {
  // Two components over the finished item they make.
  items: (
    <Icon
      tone="yellow"
      fill={<rect x="2.5" y="8.5" width="11" height="6" rx="1.5" />}
      line={
        <>
          <circle cx="5" cy="4" r="2" />
          <circle cx="11" cy="4" r="2" />
          <path d="M5 6.5 8 9l3-2.5" />
        </>
      }
    />
  ),
  // A head and shoulders.
  units: (
    <Icon
      tone="sky"
      fill={<circle cx="8" cy="5.5" r="3.25" />}
      line={<path d="M2.5 14.5c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />}
    />
  ),
  // A hexagon with a hexagon inside.
  traits: (
    <Icon
      tone="green"
      fill={<path d="M8 1.5 13.6 4.75v6.5L8 14.5l-5.6-3.25v-6.5Z" />}
      line={<path d="M8 4.5 10.9 6.2v3.6L8 11.5 5.1 9.8V6.2Z" />}
    />
  ),
  // Rising steps on a base line.
  levels: (
    <Icon
      tone="orange"
      fill={<path d="M2 14V10h3v4ZM6.5 14V7h3v7ZM11 14V3.5h3V14Z" />}
      line={<path d="M1.5 14.5h13M3.5 8 7.5 5l3 1.5L13.5 2" />}
    />
  ),
  // A speech bubble with two lines of words.
  words: (
    <Icon
      tone="pink"
      fill={<path d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v6a1.5 1.5 0 0 1-1.5 1.5H7l-3 3v-3h-.5A1.5 1.5 0 0 1 2 9.5Z" />}
      line={<path d="M5 5.5h6M5 8h4" />}
    />
  ),
  // A four-point sparkle.
  radiant: (
    <Icon
      tone="yellow"
      fill={<path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" />}
      line={<circle cx="8" cy="8" r="1.5" />}
    />
  ),
  // A cut gem.
  artifacts: (
    <Icon
      tone="sky"
      fill={<path d="M4.5 2.5h7L14.5 6 8 14 1.5 6Z" />}
      line={<path d="M1.5 6h13M6.25 2.5 5.25 6 8 14l2.75-8-1-3.5" />}
    />
  ),
  // A round badge with a plus.
  new: (
    <Icon
      tone="green"
      fill={<circle cx="8" cy="8" r="6.5" />}
      line={<path d="M8 5v6M5 8h6" />}
    />
  ),
  // A screen on a stand.
  screen: (
    <Icon
      tone="orange"
      fill={<rect x="1.5" y="2.5" width="13" height="8.5" rx="1.25" />}
      line={<path d="M5.5 14.5h5M8 11v3.5M4 5h4" />}
    />
  ),
};
