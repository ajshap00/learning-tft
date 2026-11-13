"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth";
import { getPrisma } from "@/lib/db/prisma";
import { clearClaimNote, clearSessionCookies } from "@/lib/player/cookies";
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

/**
 * Sign out on every device: deletes all of this user's Session rows, so
 * every phone and computer signed in as them is signed out at once, then
 * clears this browser's cookie. The form's client side has already cleared
 * this browser's lesson and quiz copies.
 */
export async function signOutEverywhereAction() {
  const user = await getSessionUser();
  if (user) await getPrisma().session.deleteMany({ where: { userId: user.id } });
  await clearSessionCookies();
  await clearClaimNote();
  redirect("/");
}
