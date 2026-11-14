"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useAccountState } from "@/components/account/accountState";
import { LESSONS_HREF } from "@/lib/lessons/types";

/** The five sections, in order. Every page offers all five. */
const SECTIONS = [
  { href: LESSONS_HREF, match: "/lessons", label: "Lessons", short: "Lessons" },
  { href: "/matches", match: "/matches", label: "Profile", short: "Profile" },
  { href: "/quizzes", match: "/quizzes", label: "Quizzes", short: "Quizzes" },
  { href: "/cheat-sheet", match: "/cheat-sheet", label: "Cheat sheet", short: "Cheat sheet" },
  { href: "/boards", match: "/boards", label: "Boards", short: "Boards" },
] as const;

function isCurrent(pathname: string | null, match: string) {
  return pathname !== null && (pathname === match || pathname.startsWith(`${match}/`));
}

/**
 * The main navigation, the same on every page. From laptop width the five
 * links sit inline; below that a "Menu" button opens a panel listing them
 * (plus "Sign in" for a guest on a phone, where the header has no room for it).
 * The current section is marked with an underline and `aria-current`. On
 * pages with a dynamic address the address is only known at request time,
 * so the links first render unmarked inside Suspense and mark themselves
 * once it is known.
 */
export function MainNav() {
  return (
    <Suspense fallback={<NavView pathname={null} />}>
      <CurrentNav />
    </Suspense>
  );
}

function CurrentNav() {
  return <NavView pathname={usePathname()} />;
}

function NavView({ pathname }: { pathname: string | null }) {
  // The menu is open for the address it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null | undefined>(undefined);
  const open = openOn !== undefined && openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  // Phones have no room for "Sign in" beside Menu, so a guest finds it in the panel.
  const guest = useAccountState().status === "guest";

  // A tap or click anywhere outside the panel and the button closes it. The tap still reaches what it hit.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (target && (panel.current?.contains(target) || button.current?.contains(target))) return;
      setOpenOn(undefined);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(refocus: boolean) {
    setOpenOn(undefined);
    if (refocus) button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      close(true);
    }
  }

  return (
    <nav aria-label="Main" onKeyDown={onKeyDown}>
      {/* Laptop and up: all five inline (the account corner sits beside them). */}
      <ul className="m-0 hidden list-none items-center gap-1 p-0 lg:flex">
        {SECTIONS.map((s) => {
          const current = isCurrent(pathname, s.match);
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-12 items-center rounded-control px-3 text-base font-bold whitespace-nowrap no-underline underline-offset-[8px] transition-colors duration-150 hover:bg-surface ${
                  current ? "text-ink underline decoration-accent decoration-[3px]" : "text-ink-muted hover:text-ink"
                }`}
              >
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Phones: a Menu button and a panel that drops over the page (no layout shift). */}
      <div className="lg:hidden">
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => (open ? close(false) : setOpenOn(pathname))}
          className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-surface px-4 text-base font-bold text-ink shadow-card transition-colors duration-150 hover:bg-raised max-[359px]:px-0"
        >
          <MenuGlyph open={open} />
          <span className="max-[359px]:sr-only">Menu</span>
        </button>
        <div
          ref={panel}
          id={panelId}
          hidden={!open}
          className="absolute inset-x-0 top-full z-40 px-5 pt-1 sm:px-8 motion-safe:animate-rise motion-safe:[animation-duration:180ms]"
        >
          <ul className="m-0 list-none space-y-1 rounded-card bg-surface p-2 shadow-lift">
            {SECTIONS.map((s) => {
              const current = isCurrent(pathname, s.match);
              return (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => close(true)}
                    className={`flex min-h-14 items-center justify-between rounded-control px-4 text-lg font-bold no-underline transition-colors duration-150 ${
                      current ? "bg-accent text-on-accent" : "text-ink hover:bg-raised"
                    }`}
                  >
                    {s.label}
                    {current && (
                      <span aria-hidden="true" className="text-sm font-bold">
                        You are here
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
            {guest && (
              <li className="border-t border-line pt-1 sm:hidden">
                <Link
                  href={pathname && pathname !== "/" && pathname !== "/sign-in" ? `/sign-in?next=${encodeURIComponent(pathname)}` : "/sign-in"}
                  onClick={() => close(true)}
                  className="flex min-h-14 items-center rounded-control px-4 text-lg font-bold text-primary no-underline transition-colors duration-150 hover:bg-raised"
                >
                  Sign in
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}

/** Three lines, or a cross while the menu is open. */
function MenuGlyph({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      {open ? (
        <path d="M4 4l10 10M14 4L4 14" />
      ) : (
        <path d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13" />
      )}
    </svg>
  );
}
