import type { StorageLike } from "@/lib/lessons/progress";

/**
 * `learning-tft:account:v1 = { userId }`: set once this browser's lessons and
 * quiz answers have been uploaded to that account. While it matches the
 * signed-in user, the browser never uploads everything again; it is cleared on
 * sign out, when a page sees no session, and when a change fails to reach the
 * server (so the next page load uploads again and carries the missed change).
 */
export const ACCOUNT_MARKER_KEY = "learning-tft:account:v1";

export function readMarker(storage: StorageLike | null | undefined): string | null {
  try {
    const raw = storage?.getItem(ACCOUNT_MARKER_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    const userId = typeof data === "object" && data !== null ? (data as { userId?: unknown }).userId : undefined;
    return typeof userId === "string" && userId.length > 0 ? userId : null;
  } catch {
    return null;
  }
}

export function writeMarker(storage: StorageLike | null | undefined, userId: string): void {
  try {
    storage?.setItem(ACCOUNT_MARKER_KEY, JSON.stringify({ userId }));
  } catch {
    // Without storage the next page load simply uploads again.
  }
}

export function clearMarker(storage: StorageLike | null | undefined): void {
  try {
    storage?.removeItem(ACCOUNT_MARKER_KEY);
  } catch {
    // Nothing to clear.
  }
}
