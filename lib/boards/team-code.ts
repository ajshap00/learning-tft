/**
 * The team code a player pastes into the game's Team Planner (Import): "02",
 * then ten slots of each unit's planner code as three lower-case hex digits
 * ("000" for an empty slot), then the set's planner key ("TFTSet18"). Units
 * only: no stars, items or positions. The codes and the set key come from the
 * set data (lib/sets/lookup `teamPlanner`), never from code. Pure.
 */

const VERSION = "02";
/** Team Planner slots in one code. */
export const TEAM_CODE_SLOTS = 10;
const MAX_UNIT_CODE = 0xfff;

/**
 * The team code for these units (each listed once, first order kept), or null
 * when any unit has no usable planner code or there are more units than slots:
 * never a partial or cut-short code.
 */
export function teamPlannerCode(unitIds: readonly string[], codes: Readonly<Record<string, number>>, setKey: string): string | null {
  const ids = [...new Set(unitIds)];
  if (ids.length > TEAM_CODE_SLOTS || !setKey) return null;
  const slots: string[] = [];
  for (const id of ids) {
    const code = codes[id];
    if (!Number.isInteger(code) || code < 1 || code > MAX_UNIT_CODE) return null;
    slots.push(code.toString(16).padStart(3, "0"));
  }
  while (slots.length < TEAM_CODE_SLOTS) slots.push("000");
  return `${VERSION}${slots.join("")}${setKey}`;
}
