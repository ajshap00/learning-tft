// Small pure helpers for the Profile page (route /matches): which tab a link's
// hash opens, and the signed-in email as shown on screen. Safe for client
// components.

/** The two Profile tabs. "games" is Riot-powered coaching, for invited testers only. */
export type ProfileTab = "learning" | "games";

/** The hash each tab writes, so a refresh or a shared link opens the same tab. */
export const TAB_HASH: Record<ProfileTab, string> = { learning: "learning", games: "games" };

/** Older anchors that point into each tab (kept so every existing link still lands in the right place). */
const ANCHOR_TAB: Record<string, ProfileTab> = {
  learning: "learning",
  "learning-report": "learning",
  games: "games",
  "games-heading": "games",
  "coaching-heading": "games",
  "report-heading": "games",
};

/**
 * The tab a hash opens ("#games", or an anchor inside a tab such as
 * "#report-heading"), or "learning" for anything else. A player who is not an
 * invited tester has no games tab, so every hash opens Learning for them.
 */
export function tabForHash(hash: string, tester: boolean): ProfileTab {
  const tab = ANCHOR_TAB[decodeURIComponent(hash.replace(/^#/, ""))] ?? "learning";
  return tab === "games" && !tester ? "learning" : tab;
}

/** True when the hash names an element inside a tab (not the tab itself), so the page should scroll to it. */
export function isInnerAnchor(hash: string): boolean {
  const id = hash.replace(/^#/, "");
  return id in ANCHOR_TAB && id !== TAB_HASH.learning && id !== TAB_HASH.games;
}

/**
 * The email with most of its name hidden, for showing on screen: the first
 * three characters (fewer for a short name) then "•••", and the domain kept
 * ("ajs•••@gmail.com"). Display only: the stored email never changes.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "•••";
  const name = email.slice(0, at);
  const keep = name.length <= 3 ? 1 : 3;
  return `${name.slice(0, keep)}•••${email.slice(at)}`;
}
