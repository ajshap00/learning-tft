import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { CheckIcon } from "@/components/lesson/icons";
import { getSessionUser } from "@/lib/player/session";
import { RISE } from "@/components/home/motion";

/*
 * The home page's "Free, no account needed." lines, for guests only. Reading
 * the session reads a cookie, so each streams in behind Suspense with the
 * guest version as the fallback (like the header's account corner): the
 * prerendered page shows the guest line, and a signed-in visitor's version
 * replaces it. A failed session read keeps the guest version.
 */

async function signedIn(): Promise<boolean> {
  try {
    return (await getSessionUser()) !== null;
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[visitor-lines] ${error instanceof Error ? error.name : "non-error thrown"}`);
    return false;
  }
}

const HERO_GUEST_TEXT = "Free, no account needed. Your progress stays in this browser.";

/** The tick, set inline at the start of the text so it stays beside the first word when the line is centred or wraps (2026-11-16). */
const TICK = <CheckIcon size={16} className="mr-1.5 inline-block -translate-y-px align-middle text-correct" />;

/**
 * The hero's line under its buttons, with a tick. A signed-in visitor's
 * shorter line sits over the guest's (kept invisible), so the swap after the
 * page loads never changes the hero's height on any screen.
 */
function HeroLine({ member = false }: { member?: boolean }) {
  return (
    <p className={`mt-5 ${RISE} text-center text-small text-ink-muted [animation-delay:var(--dur-slow)] lg:text-left`}>
      {member ? (
        <span className="grid">
          <span aria-hidden="true" className="invisible col-start-1 row-start-1">
            {TICK}
            {HERO_GUEST_TEXT}
          </span>
          <span className="col-start-1 row-start-1">
            {TICK}
            Your progress is saved to your account.
          </span>
        </span>
      ) : (
        <span>
          {TICK}
          {HERO_GUEST_TEXT}
        </span>
      )}
    </p>
  );
}

/** The hero line for this visitor (server part, streamed). */
export async function HeroLineContent() {
  return <HeroLine member={await signedIn()} />;
}

/** The hero's line: guests' version prerendered, a signed-in visitor's streamed in. */
export function HeroVisitorLine() {
  return (
    <Suspense fallback={<HeroLine />}>
      <HeroLineContent />
    </Suspense>
  );
}

const CLOSING_GUEST_LINE = <p className="m-0 mt-3 text-center text-small text-ink-muted">Free, no account needed.</p>;

/** The closing card's line for this visitor: nothing once signed in (below the fold, so it collapses unseen). */
export async function ClosingNoteContent() {
  return (await signedIn()) ? null : CLOSING_GUEST_LINE;
}

/** The closing card's line under its button, for guests only. */
export function ClosingVisitorNote() {
  return (
    <Suspense fallback={CLOSING_GUEST_LINE}>
      <ClosingNoteContent />
    </Suspense>
  );
}
