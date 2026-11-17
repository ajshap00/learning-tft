import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon } from "@/components/lesson/icons";

/**
 * Ways to keep going under a hub's lanes: compact outlined tiles, visibly
 * secondary to the course above (no fill until hovered), each with a small
 * icon, a title, one line and a trailing arrow. The whole tile is the link
 * (at least 56px tall); hover lifts it 2px and lights it.
 */
export function HubLinks({ links }: { links: { href: string; title: string; line: string; icon: ReactNode }[] }) {
  return (
    <ul className="m-0 mt-10 grid list-none gap-3 p-0 sm:grid-cols-2">
      {links.map((link) => (
        <li key={link.href} className="flex">
          <Link
            href={link.href}
            className="group grid min-h-14 w-full grid-cols-[2.5rem_minmax(0,1fr)_1.25rem] items-center gap-x-3.5 rounded-card px-4 py-3 text-ink no-underline ring-1 ring-line transition-[background-color,box-shadow,translate] duration-fast ease-snap hover:-translate-y-0.5 hover:bg-surface hover:shadow-card hover:ring-line-strong active:translate-y-0"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-10 items-center justify-center rounded-control bg-surface text-ink-muted ring-1 ring-line transition-colors duration-fast group-hover:bg-raised group-hover:text-ink"
            >
              {link.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-body leading-tight font-bold">{link.title}</span>
              <span className="mt-0.5 block text-small leading-snug text-ink-muted">{link.line}</span>
            </span>
            <span aria-hidden="true" className="text-ink-muted transition-[translate,color] duration-fast ease-snap group-hover:translate-x-1 group-hover:text-ink">
              <ArrowRightIcon size={18} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
