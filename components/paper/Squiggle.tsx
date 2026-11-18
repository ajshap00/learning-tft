/** A wavy pen underline for a handwritten heading. Decoration only. */
export function Squiggle({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 12" preserveAspectRatio="none" className={`h-3 ${className}`}>
      <path
        d="M2 7 Q 14 1, 27 6 T 52 6 T 77 6 T 102 6 T 127 6 T 152 6 T 177 6 T 198 5"
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={1}
        vectorEffect="non-scaling-stroke"
        className="animate-draw [animation-delay:var(--dur-slow)]"
      />
    </svg>
  );
}
