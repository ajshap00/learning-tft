"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction, signOutEverywhereAction } from "@/components/account/actions";
import { clearLocalLearningData } from "@/components/account/localData";
import { PANEL_ITEM_CURRENT, useDropPanel } from "./useDropPanel";

/**
 * "Sign in" for guests, coming back to this page afterwards. From `sm`; on phones it is in the Menu panel.
 * Muted like the nav links (2026-11-16: pink is kept for the page's one action), with the same hover
 * underline. Its text ends at the header's right edge, where the Account button's edge sits once signed in,
 * so the corner never moves between the two states.
 */
export function SignInLink() {
  const pathname = usePathname();
  const here = pathname === "/sign-in";
  const href = here || !pathname || pathname === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(pathname)}`;
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      className="hidden min-h-12 items-center rounded-control pl-3 text-body font-bold whitespace-nowrap text-ink-muted no-underline decoration-line-strong decoration-[3px] underline-offset-[8px] transition-colors duration-fast hover:text-ink hover:underline focus-visible:text-ink focus-visible:underline sm:inline-flex"
    >
      Sign in
    </Link>
  );
}

const ITEMS = [
  { href: "/matches", label: "My progress" },
  { href: "/settings", label: "Settings" },
] as const;

/**
 * The signed-in player's menu: My progress, Settings, Sign out. Behaves like the
 * main navigation's phone panel: Escape closes it and returns focus to the
 * button, a tap outside or tabbing away closes it, and moving to another page
 * closes it (`useDropPanel`).
 */
export function AccountMenu({ email }: { email: string | null }) {
  const pathname = usePathname();
  const { open, button, panel, panelId, close, toggle, onKeyDown, onBlur } = useDropPanel(pathname);
  const initial = (email?.trim()[0] ?? "?").toUpperCase();

  return (
    // On phones the button sits left of Menu, so the panel hangs from the header across the width (like the Menu panel) instead of off the screen's left edge.
    <div className="relative max-sm:static" onKeyDown={onKeyDown} onBlur={onBlur}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        className={`inline-flex size-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface text-body font-bold text-ink shadow-card transition-colors duration-fast hover:bg-raised sm:w-auto sm:rounded-control sm:px-4 ${
          open ? "bg-raised" : ""
        }`}
      >
        {/* The initial is spoken too, so the button's name holds all of its visible text ("A Account"). */}
        <span className="flex size-7 items-center justify-center rounded-full bg-accent font-display text-small leading-none font-normal text-on-accent">
          {initial}
        </span>
        <span className="sr-only sm:not-sr-only">Account</span>
      </button>
      <div
        ref={panel}
        id={panelId}
        data-state={open ? "open" : "closed"}
        inert={!open}
        className="motion-pop absolute top-full right-0 z-40 w-72 max-w-[calc(100vw-2.5rem)] origin-top-right pt-2 max-sm:inset-x-0 max-sm:w-auto max-sm:max-w-none max-sm:px-5"
      >
        <div className="rounded-card bg-surface p-2 shadow-lift">
          {email && (
            <p className="m-0 px-4 pt-2 pb-3 text-small text-ink-muted">
              Signed in as
              <span className="block truncate text-body font-bold text-ink" title={email}>
                {email}
              </span>
            </p>
          )}
          <ul className="m-0 list-none space-y-1 border-t border-line p-0 pt-2">
            {ITEMS.map((item) => {
              const current = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    onClick={() => close(true)}
                    className={`flex min-h-12 items-center justify-between rounded-control px-4 text-body font-bold no-underline transition-colors duration-fast ${
                      current ? PANEL_ITEM_CURRENT : "text-ink hover:bg-raised"
                    }`}
                  >
                    {item.label}
                    {/* Said in words too, as in the Menu panel, so the current page never rests on color alone. */}
                    {current && (
                      <span aria-hidden="true" className="text-small font-bold text-ink-muted">
                        You are here
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
            <li>
              <SignOutButton className="flex min-h-12 w-full cursor-pointer items-center rounded-control px-4 text-left text-body font-bold text-ink transition-colors duration-fast hover:bg-raised" />
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/**
 * Sign out on this device. A POST form (a server action), never a link. This
 * browser's lesson and quiz copies are cleared first, so the next person on
 * a shared computer starts fresh.
 */
export function SignOutButton({
  className,
  label = "Sign out",
  everywhere = false,
}: {
  className: string;
  label?: string;
  /** Sign out on every device (Settings), not only this one. */
  everywhere?: boolean;
}) {
  return (
    <form action={everywhere ? signOutEverywhereAction : signOutAction} onSubmit={() => clearLocalLearningData()}>
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
