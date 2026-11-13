import { ViewTransition } from "react";

/**
 * The page change: the old page fades out and the new one fades in, in about
 * a fifth of a second (the `page-out` and `page-in` rules in globals.css). Used
 * by each route folder's template.tsx, which Next.js remounts when the page
 * under it changes, so this enters and exits on navigation only. In-page
 * updates (answering a check, a list refreshing) never trigger it
 * (`default="none"`). Header and footer sit outside, so they stay put.
 * Browsers without view transitions, and reduced motion, just swap pages.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
