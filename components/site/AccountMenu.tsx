"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { signOutAction, signOutEverywhereAction } from "@/components/account/actions";
import { clearLocalLearningData } from "@/components/account/localData";

/** "Sign in" for guests, coming back to this page afterwards. From `sm`; on phones it is in the Menu panel. */
export function SignInLink() {
  const pathname = usePathname();
  const here = pathname === "/sign-in";
  const href = here || !pathname || pathname === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(pathname)}`;
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      className="hidden min-h-12 items-center rounded-control px-4 text-base font-bold whitespace-nowrap text-primary no-underline underline-offset-4 transition-colors duration-150 hover:bg-primary-tint hover:underline sm:inline-flex"
    >
      Sign in
    </Link>
  );
}

const ITEMS = [
  { href: "/matches", label: "Profile" },
  { href: "/settings", label: "Settings" },
] as const;

/**
 * The signed-in player's menu: Profile, Settings, Sign out. Behaves like the
 * main navigation's phone panel: Escape closes it and returns focus to the
 * button, a tap outside closes it, and moving to another page closes it.
 */
export function AccountMenu({ email }: { email: string | null }) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null | undefined>(undefined);
  const open = openOn !== undefined && openOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const initial = (email?.trim()[0] ?? "?").toUpperCase();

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
    <div className="relative" onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Account"
        onClick={() => (open ? close(false) : setOpenOn(pathname))}
        className={`inline-flex size-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface text-base font-bold text-ink shadow-card transition-colors duration-150 hover:bg-raised sm:w-auto sm:rounded-control sm:px-4 ${
          open ? "bg-raised" : ""
        }`}
      >
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-full bg-accent font-display text-sm leading-none text-on-accent"
        >
          {initial}
        </span>
        <span aria-hidden="true" className="hidden sm:inline">
          Account
        </span>
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className="absolute top-full right-0 z-40 w-72 max-w-[calc(100vw-2.5rem)] pt-2 motion-safe:animate-rise motion-safe:[animation-duration:180ms]"
      >
        <div className="rounded-card bg-surface p-2 shadow-lift">
          {email && (
            <p className="m-0 px-4 pt-2 pb-3 text-sm text-ink-muted">
              Signed in as
              <span className="block truncate text-base font-bold text-ink" title={email}>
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
                    className={`flex min-h-12 items-center rounded-control px-4 text-lg font-bold no-underline transition-colors duration-150 ${
                      current ? "bg-accent text-on-accent" : "text-ink hover:bg-raised"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <SignOutButton className="flex min-h-12 w-full cursor-pointer items-center rounded-control px-4 text-left text-lg font-bold text-ink transition-colors duration-150 hover:bg-raised" />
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
