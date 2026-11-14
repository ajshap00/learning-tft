import Link from "next/link";
import { ArrowRightIcon } from "@/components/lesson/icons";

/** Ways to keep going under a hub's lanes: lit tiles with a 56px target, quieter than the page's yellow button. */
export function HubLinks({ links }: { links: { href: string; title: string; line: string }[] }) {
  return (
    <ul className="m-0 mt-12 grid list-none gap-3 p-0 sm:grid-cols-2">
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="group flex min-h-14 items-center justify-between gap-4 rounded-card bg-surface px-5 py-4 text-ink no-underline shadow-card transition-colors duration-150 hover:bg-raised"
          >
            <span>
              <span className="block text-lg leading-tight font-bold">{link.title}</span>
              <span className="mt-1 block text-base leading-snug text-ink-muted">{link.line}</span>
            </span>
            <span
              aria-hidden="true"
              className="shrink-0 text-ink-muted transition-[translate,color] duration-150 ease-snap group-hover:translate-x-1 group-hover:text-ink"
            >
              <ArrowRightIcon size={20} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
