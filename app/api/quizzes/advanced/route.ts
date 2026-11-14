import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";

/**
 * GET /api/quizzes/advanced
 * The advanced section's question banks (augment moments, authored scenarios,
 * the units and items they picture), fetched when an advanced quiz starts so
 * the quizzes page stays small. Static teaching data; no account needed.
 */
export function GET() {
  const kit = getQuizKit();
  if (!kit) return Response.json({ error: { code: "no-set-data" } }, { status: 404 });
  return Response.json(splitQuizKit(kit).part);
}
