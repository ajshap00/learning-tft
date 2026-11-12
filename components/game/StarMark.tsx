/** The game's star colours: silver for 2 stars, gold for 3 (and beyond). */
const TONE: Record<number, string> = { 2: "text-game-tier-silver", 3: "text-game-tier-gold" };

const STAR = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";

/**
 * A unit's star level as one compact mark: the stars drawn tight together,
 * slightly overlapping, each with a dark outline so the mark reads over any
 * portrait. It is sized in em, so the caller sets `font-size` to the height
 * of one star (the hex board ties it to the space's width). `quiet` dims a
 * 2-star mark (the lobby, where 2-stars are common). Decorative: callers
 * say the star level in words.
 */
export function StarMark({ stars, quiet = false, className = "" }: { stars: number; quiet?: boolean; className?: string }) {
  const count = Math.min(Math.max(stars, 1), 4);
  const tone = TONE[Math.min(count, 3)] ?? "text-game-tier-bronze";
  return (
    <span aria-hidden="true" className={`inline-flex items-center ${tone} ${quiet && count < 3 ? "opacity-80" : ""} ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          style={{ width: "1em", height: "1em", marginLeft: i > 0 ? "-0.22em" : 0 }}
          className="block shrink-0 overflow-visible"
        >
          <path d={STAR} fill="currentColor" stroke="var(--color-game-deep)" strokeWidth="2.6" strokeLinejoin="round" paintOrder="stroke" />
        </svg>
      ))}
    </span>
  );
}
