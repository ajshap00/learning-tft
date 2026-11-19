/** The magnifier every search field draws (decorative: the field has its own label). */
export function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="m12.5 12.5 3.5 3.5" />
    </svg>
  );
}
