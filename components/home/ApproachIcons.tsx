import type { ReactNode } from "react";

/*
 * The "Built for new players" icons: our own simple duotone drawings
 * (2026-11-18 polish brief), not taken from any site or the game. Each is a
 * cream outline (currentColor) over a soft accent shape at 40%: atmosphere
 * only, so the colour never stands for a state. Decorative: the heading
 * beside each says what it is.
 */

function Duo({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={26}
      height={26}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

const SOFT = 0.4;

export const APPROACH_ICONS = {
  /** One idea at a time: a single card with one bright idea on it. */
  idea: (
    <Duo>
      <circle cx="12" cy="10" r="4" className="fill-accent" fillOpacity={SOFT} stroke="none" />
      <rect x="4.5" y="3" width="15" height="18" rx="3" />
      <path d="M12 7.5v3l1.5 1" />
      <path d="M8.5 17h7" />
    </Duo>
  ),
  /** Game words, explained: a speech bubble with a word and its meaning. */
  words: (
    <Duo>
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-8l-4 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" className="fill-sky" fillOpacity={SOFT} stroke="none" />
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-8l-4 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z" />
      <path d="M7.5 9.5h4" />
      <path d="M7.5 12.5h9" />
    </Duo>
  ),
  /** Real examples: a picture frame with a small hill and a sun. */
  examples: (
    <Duo>
      <path d="M3.5 16 9 10.5l3.5 3.5 2.5-2.5 5.5 4.5V17a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17Z" className="fill-retry" fillOpacity={SOFT} stroke="none" />
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 16 9 10.5l3.5 3.5 2.5-2.5 5.5 4.5" />
      <circle cx="15.5" cy="8.5" r="1.75" />
    </Duo>
  ),
  /** Kind feedback: a heart. */
  feedback: (
    <Duo>
      <path d="M12 20s-7.5-4.6-7.5-10A4.25 4.25 0 0 1 12 7.4 4.25 4.25 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" className="fill-primary" fillOpacity={SOFT} stroke="none" />
      <path d="M12 20s-7.5-4.6-7.5-10A4.25 4.25 0 0 1 12 7.4 4.25 4.25 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" />
    </Duo>
  ),
} satisfies Record<string, ReactNode>;
