import type { ComponentProps, ReactNode } from "react";

/**
 * A school sheet on the Studio Board: a lit tile like every other card on the
 * site (same radius, hairline and shadow), with a faint squared ruling that
 * echoes the page's graph-paper ground. It rises into place once. The
 * report card, test results, gradebook and student card all sit on it, so
 * they read as the site's own paperwork rather than pale paper on a dark page.
 */
export function Sheet({
  children,
  className = "",
  ...rest
}: {
  children: ReactNode;
  className?: string;
} & Omit<ComponentProps<"section">, "className" | "children">) {
  return (
    <section {...rest} className={`ruled relative animate-rise rounded-card bg-surface text-ink shadow-card ${className}`}>
      {children}
    </section>
  );
}
