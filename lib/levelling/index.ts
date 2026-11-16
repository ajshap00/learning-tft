// "When to reach each level": rules of thumb from a hand-written guide,
// stored in data/levelling.json with their source. Not game rules; the page
// labels them as a rough guide. Pure and synchronous.
import raw from "@/data/levelling.json";

export type LevelRow = { level: number; winning: string; mixed: string; losing: string };
/** `rollAt`: the round the row's own line says to roll at ("around 3-1"), when given. */
export type RerollRow = { cost: number; stayAt: number; when: string; rollAt?: string };
export type Levelling = { source: string; pageNote: string; normal: LevelRow[]; reroll: RerollRow[] };

/** A reroll carry from this cost is found at 2 stars before the slow roll; a cheaper one is slow rolled from the start (data/levelling.json `reroll` rows; docs/rules/spending.md rule 3). */
export const FIND_TWO_STAR_FROM_COST = 3;

/** "3-2" or "2-5 or 3-1". */
const ROUNDS = /^(\d)-(\d)( or (\d)-(\d))?$/;

/** Stage and round as one sortable number (first round when a cell gives a range). */
export function roundKey(cell: string): number {
  const m = ROUNDS.exec(cell);
  if (!m) throw new Error(`"${cell}" is not a stage-round like 3-2 or "2-5 or 3-1"`);
  return Number(m[1]) * 10 + Number(m[2]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Check the file: a source note; levels counting up by one; every cell a
 * stage-round (a range must go forward); each column never earlier than the
 * level before it; reroll rows with a known cost, a level to stay at and a line.
 */
export function validateLevelling(data: unknown): Levelling {
  if (!isRecord(data)) throw new Error("Levelling: must be an object");
  if (typeof data.source !== "string" || data.source.trim() === "") throw new Error("Levelling: needs a source note");
  if (typeof data.pageNote !== "string" || data.pageNote.trim() === "") throw new Error("Levelling: needs a page note");
  if (!Array.isArray(data.normal) || data.normal.length === 0) throw new Error("Levelling: needs normal rows");
  if (!Array.isArray(data.reroll)) throw new Error("Levelling: needs reroll rows");

  const columns = ["winning", "mixed", "losing"] as const;
  const normal = data.normal.map((row, i): LevelRow => {
    if (!isRecord(row) || typeof row.level !== "number") throw new Error(`Levelling: row ${i + 1} needs a level`);
    for (const col of columns) {
      const cell = row[col];
      if (typeof cell !== "string") throw new Error(`Levelling: level ${row.level} needs "${col}"`);
      const m = ROUNDS.exec(cell);
      if (!m) throw new Error(`Levelling: level ${row.level} ${col}: "${cell}" is not a stage-round`);
      if (m[3] && Number(m[4]) * 10 + Number(m[5]) <= roundKey(cell)) {
        throw new Error(`Levelling: level ${row.level} ${col}: "${cell}" goes backwards`);
      }
    }
    return { level: row.level, winning: row.winning as string, mixed: row.mixed as string, losing: row.losing as string };
  });
  normal.forEach((row, i) => {
    if (i === 0) return;
    const prev = normal[i - 1];
    if (row.level !== prev.level + 1) throw new Error(`Levelling: level ${row.level} should follow ${prev.level}`);
    for (const col of columns) {
      if (roundKey(row[col]) < roundKey(prev[col])) {
        throw new Error(`Levelling: level ${row.level} ${col} comes before level ${prev.level}`);
      }
    }
  });

  const reroll = data.reroll.map((row, i): RerollRow => {
    if (
      !isRecord(row) ||
      typeof row.cost !== "number" ||
      typeof row.stayAt !== "number" ||
      typeof row.when !== "string" ||
      row.when.trim() === ""
    ) {
      throw new Error(`Levelling: reroll row ${i + 1} needs cost, stayAt and when`);
    }
    if (row.rollAt !== undefined && (typeof row.rollAt !== "string" || !/^[1-9]-[1-7]$/.test(row.rollAt) || !row.when.includes(row.rollAt)))
      throw new Error(`Levelling: reroll row ${i + 1} rollAt must be a round its line names`);
    return { cost: row.cost, stayAt: row.stayAt, when: row.when, ...(row.rollAt ? { rollAt: row.rollAt } : {}) };
  });

  return { source: data.source, pageNote: data.pageNote, normal, reroll };
}

/**
 * Lesson placeholders for the usual level timings, so lessons and the cheat
 * sheet table share one source: {{level6Round}} is the "mixed results" cell
 * for level 6 ("3-2"), and so on for every row; {{level7RoundWinning}} and
 * {{level8RoundLosing}} name the streak cells. {{reroll3RollAt}} is the round
 * a reroll plan on 3-cost units starts rolling ("4-1"), and so on per cost.
 */
export function levelTimingPlaceholders(levelling: Levelling): Record<string, string> {
  return Object.fromEntries([
    ...levelling.normal.flatMap((row) => [
      [`level${row.level}Round`, row.mixed],
      [`level${row.level}RoundWinning`, row.winning],
      [`level${row.level}RoundLosing`, row.losing],
    ]),
    ...levelling.reroll.flatMap((row) => (row.rollAt ? [[`reroll${row.cost}RollAt`, row.rollAt]] : [])),
  ]);
}

let cached: Levelling | null = null;

export function getLevelling(): Levelling {
  cached ??= validateLevelling(raw);
  return cached;
}
