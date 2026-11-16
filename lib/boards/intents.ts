import { SCREEN_DIRECTIONS, type BacklineShape, type CarrySpot, type FormationIntent, type FrontShape, type LayoutOptions, type OwnerMove } from "./positioning";

/**
 * data/sets/<set>/formation-intents.json: a board's formation in words
 * (owner, 2026-11-16), only where the general rules in lib/boards/positioning
 * (`formationOf`) would build a different shape than the board wants. Each
 * entry names a front shape, a carry spot and a back line from a small
 * vocabulary, plus the reason in our own words. Never a position: the engine
 * turns the words into hexes by its own rules.
 *
 * One exception, the owner's own hand (owner, 2026-11-16): `ownerMoves` moves
 * a unit one hex in a direction on the picture, from its own spot or from
 * another unit's, after the engine has placed the board. It is never filled
 * from a source, and it holds directions, not coordinates; the result must
 * keep every hard rule (`applyOwnerMoves`).
 */

export type OwnerMoves = { reason: string; moves: OwnerMove[] };
export type BoardIntent = Partial<FormationIntent> & { reason: string; ownerMoves?: OwnerMoves };
export type FormationIntentsFile = {
  patch: string;
  checkedOn: string;
  intents: Record<string, BoardIntent>;
};

const FRONTS: readonly FrontShape[] = ["wall", "lone", "split"];
const SPOTS: readonly CarrySpot[] = ["corner", "inner", "held-back", "back-corner"];
const BACKLINES: readonly BacklineShape[] = ["corner-pair", "spread"];
const KEYS = new Set(["front", "carrySpot", "backline", "reason", "ownerMoves"]);
const MOVE_KEYS = new Set(["unit", "of", "to"]);

/** Problems with an `ownerMoves` entry: a reason that names the owner and the date, and moves of the right shape only. */
function ownerMoveProblems(id: string, entry: unknown): string[] {
  const at = `${id}.ownerMoves`;
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [`${at}: must be an object with a reason and moves`];
  const { reason, moves, ...rest } = entry as Record<string, unknown>;
  const problems = Object.keys(rest).map((k) => `${at}: unknown field "${k}"`);
  if (typeof reason !== "string" || !/\bowner, \d{4}-\d{2}-\d{2}\b/.test(reason)) problems.push(`${at}: the reason must say "owner, <date>"`);
  if (!Array.isArray(moves) || moves.length === 0) return [...problems, `${at}: needs at least one move`];
  moves.forEach((m: Record<string, unknown>, i) => {
    for (const k of Object.keys(m ?? {})) if (!MOVE_KEYS.has(k)) problems.push(`${at}[${i}]: unknown field "${k}"`);
    if (typeof m?.unit !== "string") problems.push(`${at}[${i}]: needs a unit`);
    if (m?.of !== undefined && typeof m.of !== "string") problems.push(`${at}[${i}]: "of" must name a unit`);
    if (!SCREEN_DIRECTIONS.includes(m?.to as never)) problems.push(`${at}[${i}]: "to" is not one of ${SCREEN_DIRECTIONS.join(", ")}`);
  });
  return problems;
}

/** Problems with the file: unknown boards, words outside the vocabulary, a missing reason, a malformed owner move, any other field (a position never belongs here). */
export function validateIntents(file: FormationIntentsFile, boardIds: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const [id, intent] of Object.entries(file.intents ?? {})) {
    if (!boardIds.has(id)) problems.push(`${id}: no saved board has this id`);
    for (const k of Object.keys(intent)) if (!KEYS.has(k)) problems.push(`${id}: unknown field "${k}"`);
    if (intent.front !== undefined && !FRONTS.includes(intent.front)) problems.push(`${id}: front "${intent.front}" is not one of ${FRONTS.join(", ")}`);
    if (intent.carrySpot !== undefined && !SPOTS.includes(intent.carrySpot)) problems.push(`${id}: carrySpot "${intent.carrySpot}" is not one of ${SPOTS.join(", ")}`);
    if (intent.backline !== undefined && intent.backline !== null && !BACKLINES.includes(intent.backline)) problems.push(`${id}: backline "${intent.backline}" is not one of ${BACKLINES.join(", ")}`);
    if (typeof intent.reason !== "string" || intent.reason.trim().length < 20) problems.push(`${id}: needs a reason in words`);
    if (intent.ownerMoves !== undefined) problems.push(...ownerMoveProblems(id, intent.ownerMoves));
    if (intent.front === undefined && intent.carrySpot === undefined && intent.backline === undefined && intent.ownerMoves === undefined) problems.push(`${id}: sets nothing`);
  }
  return problems;
}

/** The layout options a saved board's entry gives the engine: its intent and the owner's moves (the reasons stay in the file and the docs). */
export function boardLayoutOptions(file: FormationIntentsFile | null, boardId: string): Pick<LayoutOptions, "intent" | "ownerMoves"> {
  const entry = file?.intents[boardId];
  if (!entry) return { intent: null };
  return {
    intent: {
      ...(entry.front ? { front: entry.front } : {}),
      ...(entry.carrySpot ? { carrySpot: entry.carrySpot } : {}),
      ...(entry.backline ? { backline: entry.backline } : {}),
    },
    ...(entry.ownerMoves ? { ownerMoves: entry.ownerMoves.moves } : {}),
  };
}
