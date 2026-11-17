/**
 * The name in marquee capitals, with TFT on a lit lemon tile. The drawn name
 * is hidden from screen readers and spoken from plain text instead, because
 * the gap between its two parts is layout, not a space ("LearningTFT").
 */
export function Wordmark({ spoken = "Learning TFT" }: { spoken?: string }) {
  return (
    <>
      <span aria-hidden="true" className="inline-flex items-center gap-2">
        <span className="font-display text-body leading-none font-normal tracking-wide text-ink min-[400px]:text-h3 sm:text-2xl">Learning</span>
        <span className="rounded-md bg-accent px-1.5 py-1 font-display text-xs leading-none text-on-accent shadow-glow min-[400px]:text-sm">
          TFT
        </span>
      </span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}
