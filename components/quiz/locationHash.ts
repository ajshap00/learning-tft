"use client";

import { useSyncExternalStore } from "react";

// The page's #hash as React state, for a link that opens a folded section and
// scrolls to it (Profile's "See every subject in the gradebook" lands on
// /quizzes#quiz-gradebook). The server and the first client render see "",
// so nothing mismatches; a client navigation to the hash is read when the
// page subscribes. Changes made here go through replaceState (no history
// entry, no jump) or, for a view Back should close (a quiz in front of the
// hub), pushState; both tell the subscribers themselves, since neither fires
// hashchange. Back and Forward fire popstate, which the subscribers hear too.

/** Where the quiz gradebook sheet sits on /quizzes, without the "#". */
export const GRADEBOOK_ID = "quiz-gradebook";

const EVENT = "learning-tft:hash";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** The current hash without the "#" ("" on the server and before hydration). */
export function useLocationHash(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash.replace(/^#/, ""),
    () => "",
  );
}

/** Marks a history entry this page pushed, so leaving it can go Back instead of piling up entries. */
const PUSHED = "learningTftPushedHash";

const urlWith = (id: string | null) => `${window.location.pathname}${window.location.search}${id ? `#${id}` : ""}`;

/** Put `id` in the address bar as the hash (or clear it with null), without a history entry or a scroll. */
export function setLocationHash(id: string | null) {
  window.history.replaceState(window.history.state, "", urlWith(id));
  window.dispatchEvent(new Event(EVENT));
}

/** Put `id` in the address bar as a new history entry (no scroll), so Back returns to the page as it was. */
export function pushLocationHash(id: string) {
  // The current entry's state is carried over (Next.js keeps its router state there); the mark says this page pushed it.
  window.history.pushState({ ...(window.history.state ?? {}), [PUSHED]: true }, "", urlWith(id));
  window.dispatchEvent(new Event(EVENT));
}

/** Leave a hash: Back when pushLocationHash made this entry (Forward then returns to it), else clear it in place. */
export function leaveLocationHash() {
  if ((window.history.state as Record<string, unknown> | null)?.[PUSHED]) window.history.back();
  else setLocationHash(null);
}
