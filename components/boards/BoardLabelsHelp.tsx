import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/lesson/icons";

/**
 * "What do the labels mean?": the play-style words on the board tiles (Fast 8 and Fast 9, reroll) in a small
 * quiet disclosure, closed at first (2026-11-16 visual audit: the definitions no longer push the boards down).
 * No fill of its own, so it sits on any ground (the boards page, a band on the home page), and no client code.
 * Every prop is optional: `fastHref` and `rerollHref` link the two words to their meaning on the cheat sheet,
 * `rerollExample` names a reroll style from the shown tiles ("Level 7 reroll"); without them the words are
 * plain bold text.
 */
export function BoardLabelsHelp({
  fastHref,
  rerollHref,
  rerollExample,
  className = "",
}: {
  fastHref?: string;
  rerollHref?: string;
  rerollExample?: string;
  className?: string;
}) {
  const word = (text: string, href?: string): ReactNode =>
    href ? (
      <Link href={href} className="font-bold text-ink underline decoration-ink-muted underline-offset-4 hover:decoration-ink">
        {text}
      </Link>
    ) : (
      <strong className="font-bold text-ink">{text}</strong>
    );
  return (
    <details className={`motion-details group/labels max-w-prose ${className}`}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control text-small font-bold text-ink-muted underline decoration-line-strong underline-offset-4 transition-colors duration-fast hover:text-ink hover:decoration-ink [&::-webkit-details-marker]:hidden">
        What do the labels mean?
        <ChevronDownIcon size={16} className="shrink-0 transition-transform duration-fast ease-snap group-open/labels:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ul className="m-0 mt-1 list-none space-y-2 p-0 text-body text-ink-muted">
        <li>
          {word("Fast 8", fastHref)} and {word("Fast 9", fastHref)} boards level up quickly to find the expensive units the board is
          built around.
        </li>
        <li>
          {word("Reroll", rerollHref)} boards{rerollExample ? <> (&ldquo;{rerollExample}&rdquo;)</> : null} stay at the same level and
          refresh the shop for copies of cheaper units, to upgrade them to 3 stars.
        </li>
      </ul>
    </details>
  );
}
