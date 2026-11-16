import type { BacklineShape, CarrySpot, FormationIntent, FrontShape } from "./positioning";

/**
 * data/sets/<set>/formation-intents.json: a board's formation in words
 * (owner, 2026-11-16), only where the general rules in lib/boards/positioning
 * (`formationOf`) would build a different shape than the board wants. Each
 * entry names a front shape, a carry spot and a back line from a small
 * vocabulary, plus the reason in our own words. Never a position: the engine
 * turns the words into hexes by its own rules.
 */

export type BoardIntent = Partial<FormationIntent> & { reason: string };
export type FormationIntentsFile = {
  patch: string;
  checkedOn: string;
  intents: Record<string, BoardIntent>;
};

const FRONTS: readonly FrontShape[] = ["wall", "lone", "split"];
const SPOTS: readonly CarrySpot[] = ["corner", "inner", "held-back", "back-corner"];
const BACKLINES: readonly BacklineShape[] = ["corner-pair", "spread"];
const KEYS = new Set(["front", "carrySpot", "backline", "reason"]);

/** Problems with the file: unknown boards, words outside the vocabulary, a missing reason, any other field (a position never belongs here). */
export function validateIntents(file: FormationIntentsFile, boardIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const [id, intent] of Object.entries(file.intents ?? {})) {
    if (!boardIds.has(id)) problems.push(`${id}: no saved board has this id`);
    for (const k of Object.keys(intent)) if (!KEYS.has(k)) problems.push(`${id}: unknown field "${k}"`);
    if (intent.front !== undefined && !FRONTS.includes(intent.front)) problems.push(`${id}: front "${intent.front}" is not one of ${FRONTS.join(", ")}`);
    if (intent.carrySpot !== undefined && !SPOTS.includes(intent.carrySpot)) problems.push(`${id}: carrySpot "${intent.carrySpot}" is not one of ${SPOTS.join(", ")}`);
    if (intent.backline !== undefined && intent.backline !== null && !BACKLINES.includes(intent.backline)) problems.push(`${id}: backline "${intent.backline}" is not one of ${BACKLINES.join(", ")}`);
    if (typeof intent.reason !== "string" || intent.reason.trim().length < 20) problems.push(`${id}: needs a reason in words`);
    if (intent.front === undefined && intent.carrySpot === undefined && intent.backline === undefined) problems.push(`${id}: sets nothing`);
  }
  return problems;
}

/** The intent the engine reads for a board (the reason stays in the file and the docs). */
export function intentFor(file: FormationIntentsFile | null, boardId: string): Partial<FormationIntent> | null {
  const entry = file?.intents[boardId];
  if (!entry) return null;
  return {
    ...(entry.front ? { front: entry.front } : {}),
    ...(entry.carrySpot ? { carrySpot: entry.carrySpot } : {}),
    ...(entry.backline ? { backline: entry.backline } : {}),
  };
}
