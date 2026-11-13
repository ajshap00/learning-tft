"use client";

// Who this browser is, as far as client components need to know: unknown
// until the header's account slot has streamed in, then a guest or a signed-in
// user. Prompts that only make sense for guests wait for "guest", so a signed-in
// player never sees them flash.
import { useSyncExternalStore } from "react";

export type AccountState = { status: "unknown" } | { status: "guest" } | { status: "signed-in"; userId: string };

const UNKNOWN: AccountState = { status: "unknown" };
let state: AccountState = UNKNOWN;
const listeners = new Set<() => void>();

export function setAccountState(next: AccountState) {
  const same =
    next.status === state.status && (next.status !== "signed-in" || (state.status === "signed-in" && state.userId === next.userId));
  if (same) return;
  state = next;
  for (const listener of listeners) listener();
}

/** The signed-in user's ID, or null (guest or not known yet). For code outside React. */
export function signedInUserId(): string | null {
  return state.status === "signed-in" ? state.userId : null;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function useAccountState(): AccountState {
  return useSyncExternalStore(subscribe, () => state, () => UNKNOWN);
}
