import type { ComponentProps, ReactNode } from "react";

/**
 * A sheet of paper on the dark stage, outlined in pen like a cartoon drawing.
 * Slides up into place once. `envelope` tucks a manila envelope behind it
 * (the report card). Tilted slightly on wider screens only, so phones keep
 * straight text.
 */
export function Sheet({
  children,
  envelope = false,
  tilt = "left",
  className = "",
  ...rest
}: {
  children: ReactNode;
  envelope?: boolean;
  tilt?: "left" | "right";
  className?: string;
} & Omit<ComponentProps<"section">, "className" | "children">) {
  return (
    <div className={`relative ${envelope ? "pt-7 sm:pt-9 sm:pr-8" : ""} ${className}`}>
      {envelope && <Envelope />}
      <section
        {...rest}
        className={`paper-edge relative animate-slide-out [&_:focus-visible]:outline-card-ink border-[2.5px] border-card-ink bg-card text-card-ink shadow-lift ${
          tilt === "left" ? "sm:-rotate-[0.7deg]" : "sm:rotate-[0.5deg]"
        }`}
      >
        {children}
      </section>
    </div>
  );
}

/** The envelope the report card came in. Decoration only. */
function Envelope() {
  return (
    <div
      aria-hidden="true"
      className="paper-edge absolute top-0 right-0 h-3/4 max-h-96 w-3/5 rotate-[4deg] overflow-hidden border-[2.5px] border-card-ink bg-envelope"
    >
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-24 w-full">
        <polygon points="0,0 50,30 100,0" className="fill-envelope-shade" />
        <polyline
          points="0,0 50,30 100,0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          className="text-card-ink"
        />
      </svg>
    </div>
  );
}
