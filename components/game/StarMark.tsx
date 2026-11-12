import { useId } from "react";

const STAR =
  "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";

/** The game's star colours: silver for 2 stars, gold for 3 (and beyond). Each star is lit from the top. */
const TONE = {
  bronze: {
    top: "var(--color-game-tier-bronze)",
    bottom: "var(--color-game-tier-bronze-deep)",
  },
  silver: {
    top: "var(--color-game-tier-silver)",
    bottom: "var(--color-game-tier-silver-deep)",
  },
  gold: {
    top: "var(--color-game-tier-gold)",
    bottom: "var(--color-game-tier-gold-deep)",
  },
} as const;

/**
 * A unit's star level as one compact mark. A 3-star is the one that matters,
 * so it gets the full treatment: three gold stars lit from the top, the
 * middle one a little larger and raised, on a small dark plate with a gold
 * hairline and a soft glow. A 2-star is a quieter silver pair on a plain
 * plate; `quiet` (the lobby, where 2-stars are common) drops the plate and
 * dims it. Sized in em: the caller sets `font-size` to the height of one
 * star (the hex board ties it to the space's width). Decorative: callers say
 * the star level in words.
 */
export function StarMark({
  stars,
  quiet = false,
  plain = false,
  className = "",
}: {
  stars: number;
  quiet?: boolean;
  /** Stars only, no plate or glow: for labels such as a table's column headers. */
  plain?: boolean;
  className?: string;
}) {
  const id = useId();
  const count = Math.min(Math.max(stars, 1), 4);
  const tone = count >= 3 ? TONE.gold : count === 2 ? TONE.silver : TONE.bronze;
  const gold = count >= 3;
  const bare = quiet && !gold;
  const plate = plain
    ? ""
    : bare
      ? "opacity-80"
      : gold
        ? "rounded-full bg-game-deep/90 px-[0.28em] py-[0.14em] ring-1 ring-game-tier-gold/70 shadow-[0_0_0.55em_color-mix(in_srgb,var(--color-game-tier-gold)_55%,transparent)]"
        : "rounded-full bg-game-deep/85 px-[0.24em] py-[0.1em] ring-1 ring-game-tier-silver/35";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center gap-[0.04em] ${plate} ${className}`}
    >
      <svg width="0" height="0" className="absolute" focusable="false">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: tone.top }} />
            <stop offset="100%" style={{ stopColor: tone.bottom }} />
          </linearGradient>
        </defs>
      </svg>
      {Array.from({ length: count }, (_, i) => {
        // The middle star of three stands a little taller, as in the game.
        const middle = gold && count === 3 && i === 1;
        return (
          <svg
            key={i}
            viewBox="0 0 24 24"
            style={{
              width: middle ? "1.2em" : "1em",
              height: middle ? "1.2em" : "1em",
              marginTop: middle ? "-0.16em" : 0,
            }}
            className="block shrink-0 overflow-visible"
          >
            <path
              d={STAR}
              fill={`url(#${id})`}
              stroke="var(--color-game-deep)"
              strokeWidth="2.2"
              strokeLinejoin="round"
              paintOrder="stroke"
            />
          </svg>
        );
      })}
    </span>
  );
}
