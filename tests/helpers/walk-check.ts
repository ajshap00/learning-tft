import type { BoardView } from "@/lib/boards/derive";
import { clauseFacts, type TipFact } from "@/lib/boards/tips";

/**
 * The /boards card's stage walk read back from the card itself (the facts on
 * each sentence of `BoardView.steps`), independently of lib/boards/examples,
 * so a partial example board can be compared with the plan the card prints.
 *
 * Stages are indexes: 0 "Stages 1-2", 1 "Stage 3", 2 "Stage 4", 3 "Stage 5 and later".
 * - A unit arrives in the first sentence that adds it: a unit fact in a sentence that is not a
 *   hint about it (the "holds items until you find" line names the carry, swaps and backups name
 *   alternatives, a "shops offer more" goal names examples, an "extra room" line names a unit off
 *   the board, a fallback names the carry). A sentence's level is the highest level it states. A
 *   bullet joined from several (`clauses`) counts as its parts.
 * - A unit leaves in the stage whose sentence lists it as leaving.
 * - A roll target or key unit at N stars reaches N stars after its stage.
 */

export const STAGE_OF_LABEL: Record<string, number> = { "Stages 1-2": 0, "Stage 3": 1, "Stage 4": 2, "Stage 5 and later": 3 };
const STAGE_KEY_INDEX: Record<string, number> = { "1-2": 0, "3": 1, "4": 2, "5+": 3 };

export type WalkEvent = { id: string; kind: "in" | "out"; stage: number; level: number };
export type Walk = {
  boardId: string;
  events: WalkEvent[];
  targets: { id: string; stars: number; stage: number }[];
  /** Levels the walk reaches, with the stage and round when it says. */
  levels: { level: number; stage: number; round?: string }[];
};

const HINT_KINDS = new Set<TipFact["kind"]>(["holds", "swap", "backup", "fallback"]);

export function walkOf(view: BoardView): Walk | null {
  const events: WalkEvent[] = [];
  const targets: Walk["targets"] = [];
  const levels: Walk["levels"] = [];
  let staged = false;
  for (const step of view.steps) {
    const stage = STAGE_OF_LABEL[step.label];
    if (stage === undefined) continue;
    staged = true;
    // A bullet joined from two moves ("Play A early; A holds items until you find B") is read part by part.
    for (const facts of step.sentences.flatMap((s) => clauseFacts(s))) {
      for (const f of facts) {
        if (f.kind === "timing") levels.push({ level: f.level, stage: STAGE_KEY_INDEX[f.stage], ...(f.round ? { round: f.round } : {}) });
        if (f.kind === "room") levels.push({ level: f.level, stage });
      }
      const hint =
        facts.some((f) => HINT_KINDS.has(f.kind)) ||
        facts.some((f) => f.kind === "goal" && f.shops) ||
        facts.some((f) => f.kind === "level" && f.is === "extra");
      const leaving = new Set(facts.flatMap((f) => (f.kind === "leaves" ? f.ids : [])));
      const level = Math.max(0, ...facts.flatMap((f) => (f.kind === "timing" || f.kind === "room" || f.kind === "roll" ? [f.level] : [])));
      for (const id of leaving) events.push({ id, kind: "out", stage, level });
      if (hint) continue;
      for (const f of facts) {
        if (f.kind === "unit" && !leaving.has(f.id)) events.push({ id: f.id, kind: "in", stage, level });
        if (f.kind === "target") targets.push({ id: f.id, stars: f.stars, stage });
      }
    }
  }
  return staged ? { boardId: view.id, events, targets, levels } : null;
}

/** Whether the board can be at `level` during `stage`, by the walk's level timings. */
export function levelHeldIn(walk: Walk, level: number, stage: number): boolean {
  const reached = walk.levels.filter((l) => l.level >= level).map((l) => l.stage);
  const reachedBy = level <= 3 || reached.length === 0 ? 0 : Math.min(...reached);
  const next = walk.levels.filter((l) => l.level > level);
  // The next level, reached in the first round of stage 3, 4 or 5 ("4-1"), ends this level before that stage really starts.
  const startsStage = (round?: string) => !!round && /^[3-9]-1$/.test(round);
  const ends = next.length === 0 ? Infinity : Math.min(...next.map((l) => (startsStage(l.round) ? l.stage - 1 : l.stage)));
  return stage >= reachedBy && stage <= ends;
}

/** "no": not on the board at that moment; "may": arriving or leaving in that stage; "must": arrived before and still there. */
export function presence(walk: Walk, id: string, stage: number, level: number): "no" | "may" | "must" {
  let state: "no" | "may" | "must" = "no";
  for (const e of walk.events.filter((x) => x.id === id)) {
    if (e.kind === "in" && (e.stage < stage || (e.stage === stage && e.level <= level))) state = e.stage < stage ? "must" : "may";
    if (e.kind === "out" && e.stage <= stage && state !== "no") state = e.stage < stage ? "no" : "may";
  }
  return state;
}

/** Most stars the walk allows a unit at a stage: its roll targets reached in earlier stages, below its next target; null when the walk sets none. */
export function starsAllowed(walk: Walk, id: string, stage: number): number | null {
  const list = walk.targets.filter((t) => t.id === id);
  if (list.length === 0) return null;
  const done = Math.max(1, ...list.filter((t) => t.stage < stage).map((t) => t.stars));
  const pending = list.filter((t) => t.stage >= stage).map((t) => t.stars);
  return pending.length > 0 ? Math.max(done, Math.min(...pending) - 1) : done;
}

export type CheckedStep = {
  label: string;
  level: number;
  /** The stage the picture says it shows; without one, any stage the walk holds that level in. */
  stage?: number;
  /** The step is the end of its stage: that stage's rolls are done (star goals met). */
  settled?: boolean;
  pieces: { id: string; name: string; cost: number; stars: number }[];
};

/** What is wrong with a step against the walk at one stage. */
function problemsAt(walk: Walk, step: CheckedStep, stage: number): string[] {
  const out: string[] = [];
  if (step.pieces.length > step.level) out.push(`${step.pieces.length} units at level ${step.level}`);
  const shown = new Set(step.pieces.map((p) => p.id));
  const ids = new Set(walk.events.map((e) => e.id));
  for (const p of step.pieces) {
    const here = presence(walk, p.id, stage, step.level);
    if (here === "no") {
      const left = walk.events.some((e) => e.id === p.id && e.kind === "out" && e.stage < stage);
      out.push(left ? `${p.name} was swapped out before this stage` : `${p.name} (${p.cost}-cost) is not added yet`);
    }
    const stars = starsAllowed(walk, p.id, step.settled ? stage + 1 : stage);
    if (stars !== null && p.stars > stars) out.push(`${p.name} is ${p.stars}-star before the walk rolls for it`);
  }
  // A unit the walk still has is missing while there is room, or while a unit it has not settled on (or not added) takes its space.
  const otherShown = step.pieces.some((p) => presence(walk, p.id, stage, step.level) !== "must");
  for (const id of ids) {
    if (shown.has(id) || presence(walk, id, stage, step.level) !== "must") continue;
    if (step.pieces.length < step.level || otherShown) out.push(`${id} dropped before the walk swaps it out`);
  }
  return out;
}

/** The step's problems against the walk, or [] when some stage holding its level (or its stated stage) accepts it. */
export function walkProblems(walk: Walk, step: CheckedStep): string[] {
  const stages = step.stage !== undefined ? [step.stage] : [0, 1, 2, 3].filter((s) => levelHeldIn(walk, step.level, s));
  if (stages.length === 0) return [`level ${step.level} is never held`];
  if (step.stage !== undefined && !levelHeldIn(walk, step.level, step.stage)) return [`level ${step.level} is not held in stage index ${step.stage}`];
  let best: string[] | null = null;
  for (const s of stages) {
    const p = problemsAt(walk, step, s);
    if (p.length === 0) return [];
    if (!best || p.length < best.length) best = p.map((x) => `${x} (stage index ${s})`);
  }
  return best ?? [];
}
