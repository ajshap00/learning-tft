/** Lets keyboard users jump past the header to `#main`. Hidden until it receives focus. */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-control bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:shadow-card"
    >
      Skip to content
    </a>
  );
}
