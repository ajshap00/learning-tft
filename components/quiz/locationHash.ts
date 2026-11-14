"use client";

import { useSyncExternalStore } from "react";

// The page's #hash as React state, for a link that opens a folded section and
// scrolls to it (Profile's "See every subject in the gradebook" lands on
// /quizzes#quiz-gradebook). The server and the first client render see "",
// so nothing mismatches; a client navigation to the hash is read when the
// page subscribes. Changes made here go through replaceState (no history
// entry, no jump) and tell the subscribers themselves, since replaceState
// fires no hashchange.

/** Where the quiz gradebook sheet sits on /quizzes, without the "#". */
export const GRADEBOOK_ID = "quiz-gradebook";

const EVENT = "learning-tft:hash";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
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

/** Put `id` in the address bar as the hash (or clear it with null), without a history entry or a scroll. */
export function setLocationHash(id: string | null) {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", `${pathname}${search}${id ? `#${id}` : ""}`);
  window.dispatchEvent(new Event(EVENT));
}
