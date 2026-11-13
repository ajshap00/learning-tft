import { signedOutResponse } from "@/lib/api/respond";
import { clearClaimNote } from "@/lib/player/cookies";
import { getSessionUser } from "@/lib/player/session";

/**
 * DELETE /api/account/claim-note (signed in)
 * Profile has shown the one-time note about what moved into the account;
 * forget it. A plain route rather than a server action, because a server
 * action that changes cookies re-renders the page and would hide the note
 * the moment it appeared.
 */
export async function DELETE() {
  if (!(await getSessionUser())) return signedOutResponse();
  await clearClaimNote();
  return new Response(null, { status: 204 });
}
