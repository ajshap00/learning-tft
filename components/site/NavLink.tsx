"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Header link that marks itself as the current page. Underline plus weight, not colour alone. */
export function NavLink({
  href,
  match,
  children,
}: {
  href: string;
  /** Path prefix that counts as "this section". */
  match: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const current = pathname === match || pathname.startsWith(`${match}/`);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`inline-flex min-h-12 items-center whitespace-nowrap rounded-control px-3 text-base font-bold underline-offset-[6px] hover:bg-sunken ${
        current ? "text-ink underline decoration-primary decoration-[3px]" : "text-ink-muted hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
