import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { AccountSync } from "@/components/account/AccountSync";
import { getSessionUser, type SessionUser } from "@/lib/player/session";
import { AccountMenu, SignInLink } from "./AccountMenu";

/**
 * Same box while loading and after, so the header never shifts: 48px on
 * phones (a guest's "Sign in" is in the Menu panel there), 9rem from `sm`.
 * Below laptop width it sits left of Menu, so Menu keeps the header's right
 * edge and "Sign in" or Account sits right beside it; from `lg` it follows
 * the inline navigation.
 */
const SLOT = "order-first flex h-12 w-12 shrink-0 items-center justify-end sm:w-36 lg:order-last";

/**
 * The account corner of the header on every page: "Sign in" for guests, the
 * Account menu once signed in. Reading the session reads a cookie, so it
 * streams in behind Suspense and the page around it stays prerendered.
 * Also mounts AccountSync, which keeps this browser's lessons and quiz
 * answers in step with the account.
 */
export function AccountSlot() {
  return (
    <Suspense fallback={<div aria-hidden="true" className={SLOT} />}>
      <AccountSlotContent />
    </Suspense>
  );
}

async function AccountSlotContent() {
  let user: SessionUser | null = null;
  try {
    user = await getSessionUser();
  } catch (error) {
    // Next's own signals pass through; a failed session read shows "Sign in" rather than breaking every page.
    unstable_rethrow(error);
    console.error(`[account-slot] ${error instanceof Error ? error.name : "non-error thrown"}`);
  }
  return (
    <div className={SLOT}>
      <AccountSync userId={user?.id ?? null} />
      {user ? <AccountMenu email={user.email} /> : <SignInLink />}
    </div>
  );
}
