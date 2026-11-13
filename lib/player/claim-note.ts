import type { ClaimResult } from "./claim";

/**
 * The one-time note about what happened to this browser's guest data when
 * its player signed in, kept in a short-lived cookie until Profile shows it.
 */
export type ClaimNote =
  | { outcome: "moved" | "merged-same" }
  | { outcome: "kept-account"; dropped: string };

/** The cookie value for a claim, or null when nothing moved (no note to show). */
export function encodeClaimNote(result: ClaimResult): string | null {
  switch (result.outcome) {
    case "moved":
    case "merged-same":
      return JSON.stringify({ outcome: result.outcome });
    case "kept-account": {
      const dropped = result.droppedRiotId;
      return JSON.stringify({ outcome: "kept-account", dropped: dropped ? `${dropped.gameName}#${dropped.tagLine}` : "" });
    }
    default:
      return null;
  }
}

/** Reads a cookie value back; anything unexpected gives null (no note). */
export function decodeClaimNote(value: string | null | undefined): ClaimNote | null {
  if (!value || value.length > 400) return null;
  let data: unknown;
  try {
    data = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { outcome, dropped } = data as Record<string, unknown>;
  if (outcome === "moved" || outcome === "merged-same") return { outcome };
  if (outcome === "kept-account" && typeof dropped === "string") return { outcome, dropped };
  return null;
}

/** The note in plain words. `accountRiotId` is the Riot ID the account has now ("Name#TAG"), when there is one. */
export function claimNoteText(note: ClaimNote, accountRiotId: string | null): string {
  switch (note.outcome) {
    case "moved":
      return "The Riot ID and games from this browser are now saved to your account.";
    case "merged-same":
      return "Games from this browser that your account did not have yet were added to it.";
    case "kept-account": {
      const had = note.dropped ? `This browser had ${note.dropped} linked.` : "This browser had another Riot ID linked.";
      const keeps = accountRiotId ? `Your account keeps ${accountRiotId}.` : "Your account keeps its own Riot ID.";
      return `${had} ${keeps} You can change it on the Riot ID page.`;
    }
  }
}
