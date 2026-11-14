/** The name in marquee capitals, with TFT on a lit lemon tile. The space between keeps the spoken name "Learning TFT". */
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-display text-base leading-none tracking-wide text-ink min-[400px]:text-xl sm:text-2xl">Learning</span>{" "}
      <span className="rounded-md bg-accent px-1.5 py-1 font-display text-xs leading-none text-on-accent shadow-glow min-[400px]:text-sm">
        TFT
      </span>
    </span>
  );
}
