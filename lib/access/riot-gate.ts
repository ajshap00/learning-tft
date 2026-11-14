import "server-only";

import { errorResponse } from "@/lib/api/respond";
import { getSessionUser, type SessionUser } from "@/lib/player/session";
import { canUseRiot } from "./riot-testers";

/**
 * The server-side gate for every Riot-powered route and page. Checked first,
 * before reading the body, the guest cookie or the database, so a guest or a
 * signed-in non-tester can neither trigger a Riot call nor read stored Riot
 * data (their own or a shared match).
 */

/** The signed-in user when they are on RIOT_TESTERS, otherwise null (guests always null). */
export async function getRiotTester(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  return user && canUseRiot(user) ? user : null;
}

export const RIOT_PRIVATE_TEST_CODE = "riot-private-test";

export const RIOT_PRIVATE_TEST_MESSAGE =
  "Riot-powered coaching is for invited testers for now. Lessons, quizzes, the cheat sheet with its practice round, and boards are open to everyone.";

/** The API answer for anyone who is not a tester. */
export function riotPrivateTestResponse() {
  return errorResponse(RIOT_PRIVATE_TEST_CODE, RIOT_PRIVATE_TEST_MESSAGE, 403);
}
