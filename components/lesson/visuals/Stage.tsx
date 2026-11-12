import type { ReactNode } from "react";

/**
 * Frame for an interactive lesson visual: a lit panel, the visual, then a
 * caption that updates as the player plays with it (read out politely).
 * `alt` describes the idea for anyone who cannot see the visual. `picture`
 * adds the small label that marks a picture drawn to look like the game
 * (a made-up example built from set data), so it is not mistaken for our
 * own controls.
 */
export function Stage({
  alt,
  caption,
  children,
  controls,
  picture,
}: {
  alt: string;
  /** Label the visual as a picture of the game; a string replaces the default words. */
  picture?: boolean | string;
  /** Live caption, updated by the visual. */
  caption?: ReactNode;
  children: ReactNode;
  /** Buttons and inputs under the visual. */
  controls?: ReactNode;
}) {
  return (
    <figure className="m-0 rounded-card bg-surface p-4 shadow-lift sm:p-6">
      <p className="sr-only">{alt}</p>
      {picture && <PictureLabel text={typeof picture === "string" ? picture : undefined} />}
      <div>{children}</div>
      {controls && <div className="mt-5 flex flex-wrap items-center gap-3">{controls}</div>}
      {caption && (
        <figcaption aria-live="polite" className="mt-4 rounded-control bg-sunken px-4 py-3 text-base">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

/** A small pill button used inside visuals. */
export function StageButton({
  children,
  onClick,
  disabled,
  tone = "primary",
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "primary" | "quiet";
}) {
  const look =
    tone === "primary"
      ? "bg-raised text-ink shadow-press-quiet ring-2 ring-accent/70 hover:bg-line-strong"
      : "bg-sunken text-ink hover:bg-raised";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-base font-bold transition-[transform,background-color] duration-150 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${look}`}
    >
      {children}
    </button>
  );
}

/** "Picture of the game" tag over a game-look visual. */
export function PictureLabel({ text = "Picture of the game · made-up example" }: { text?: string }) {
  return (
    <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs font-bold text-ink-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-game-timer" />
      {text}
    </p>
  );
}
