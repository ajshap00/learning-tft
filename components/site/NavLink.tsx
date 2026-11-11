"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

type NavLinkProps = {
  href: string;
  /** Path prefix that counts as "this section". */
  match: string;
  children: React.ReactNode;
};

/**
 * Header link that marks itself as the current page. Underline plus weight,
 * not colour alone. On pages with a dynamic address (like /matches/[id]) the
 * address is only known at request time, so the link first renders unmarked
 * inside Suspense and marks itself once the address is known.
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<NavAnchor {...props} current={false} />}>
      <CurrentNavLink {...props} />
    </Suspense>
  );
}

function CurrentNavLink(props: NavLinkProps) {
  const pathname = usePathname();
  const current = pathname === props.match || pathname.startsWith(`${props.match}/`);
  return <NavAnchor {...props} current={current} />;
}

function NavAnchor({ href, children, current }: NavLinkProps & { current: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`inline-flex min-h-12 items-center whitespace-nowrap rounded-control px-2 text-base sm:px-3 font-bold underline-offset-[8px] hover:bg-surface ${
        current ? "text-ink underline decoration-accent decoration-[3px]" : "text-ink-muted hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
