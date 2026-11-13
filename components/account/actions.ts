"use server";

import { signOut } from "@/lib/auth";
import { clearClaimNote } from "@/lib/player/cookies";
import { getSessionUser } from "@/lib/player/session";

/**
 * Sign out on this device: Auth.js deletes this browser's Session row and
 * cookie, then goes home. The form's client side has already cleared this
 * browser's lesson and quiz copies (components/account/localData.ts).
 */
export async function signOutAction() {
  await clearClaimNote();
  await signOut({ redirectTo: "/" });
}

/** Profile has shown the one-time claim note; forget it. Only for a signed-in player. */
export async function dismissClaimNote() {
  if (!(await getSessionUser())) return;
  await clearClaimNote();
}
