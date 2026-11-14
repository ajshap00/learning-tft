import { QUIZ_SELECTION } from "@/config/quiz";
import { seededRng, type Rng } from "@/lib/game/sandbox";
import { MAKERS, allAugmentFit, allLevelOrRoll, scenarioPool, type Maker } from "./makers";
import type { TrackId } from "@/lib/lessons/types";
import {
  KIND_SUBJECT,
  MIX_CHOICES,
  QUIZ_SUBJECTS,
  SCENARIO_KINDS,
  SUBJECT_TRACK,
  TRACK_MIX,
  sectionOf,
  type Difficulty,
  type GeneratedKind,
  type MixChoice,
  type QuizAdvancedPart,
  type QuizKind,
  type QuizKit,
  type QuizQuestion,
  type QuizSection,
  type QuizSubject,
} from "./types";

/**
 * Question banks: one per kind (its learning objective), the single source an
 * attempt draws from (lib/quizzes/select.ts), for fundamentals and advanced
 * alike.
 *
 * - Authored banks list every question they hold: one per hand-made moment
 *   (level-or-roll.json, augment-examples.json quiz blocks,
 *   advanced-quiz.json scenarios).
 * - Generated banks make questions from the set's data with a maker. Their
 *   variants (every item, trait, unit, gold amount...) are many, so an
 *   attempt draws `QUIZ_SELECTION.samplesPerKind` fresh questions, and keeps
 *   drawing (up to `maxSamplesPerKind`) while it has found fewer unseen ones
 *   than the run needs. Keys name the variant, so two draws of one variant
 *   count as one question.
 *
 * A new kind: add it to MAKERS (generated) or AUTHORED below, to KIND_SUBJECT,
 * and to `QUIZ_SELECTION.kindDifficulty` when it is generated.
 */
export type QuestionBank =
  | { kind: QuizKind; source: "authored"; all: (kit: QuizKit, rng: Rng) => QuizQuestion[] }
  | { kind: QuizKind; source: "generated"; make: Maker };

/** A question offered to an attempt, tagged with its objective (kind), subject and difficulty. */
export type Candidate = { question: QuizQuestion; kind: QuizKind; subject: QuizSubject; difficulty: Difficulty };

const AUTHORED: Partial<Record<QuizKind, (kit: QuizKit, rng: Rng) => QuizQuestion[]>> = {
  "level-or-roll": (kit) => allLevelOrRoll(kit),
  "augment-fit": allAugmentFit,
  ...Object.fromEntries(SCENARIO_KINDS.map((kind) => [kind, scenarioPool(kind)])),
};

const KINDS: QuizKind[] = [...(Object.keys(MAKERS) as GeneratedKind[]), ...SCENARIO_KINDS];

export const BANKS: Record<QuizKind, QuestionBank> = Object.fromEntries(
  KINDS.map((kind): [QuizKind, QuestionBank] => {
    const all = AUTHORED[kind];
    return [kind, all ? { kind, source: "authored", all } : { kind, source: "generated", make: MAKERS[kind as GeneratedKind] }];
  }),
) as Record<QuizKind, QuestionBank>;

/** Seeds tried before a generated kind counts as unavailable (a maker can miss on one seed). */
const PROBE_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

/** Kinds this kit can make questions for (a set without saved item stats has no "who holds it"). */
export function availableKinds(kit: QuizKit): QuizKind[] {
  return KINDS.filter((kind) => {
    const bank = BANKS[kind];
    if (bank.source === "authored") return bank.all(kit, seededRng(1)).length > 0;
    return PROBE_SEEDS.some((seed) => bank.make(kit, seededRng(seed)) !== null);
  });
}

/** Kinds the home offers: those this kit can ask now, plus those whose banks load when their section starts. */
export function offeredKinds(kit: QuizKit): QuizKind[] {
  const now = availableKinds(kit);
  return [...now, ...(kit.deferredKinds ?? []).filter((k) => !now.includes(k))];
}

/**
 * The subjects the quizzes page can start, in gradebook order: those with an
 * offered kind (offeredKinds). The quizzes page and the learning report on
 * Profile both use it, so the report never suggests a subject the page cannot start.
 */
export function offeredSubjects(kit: QuizKit): QuizSubject[] {
  const kinds = offeredKinds(kit);
  return QUIZ_SUBJECTS.filter((s) => kinds.some((k) => KIND_SUBJECT[k] === s.id)).map((s) => s.id);
}

/** The page's kit with the advanced part loaded (lib/quizzes/kit.ts `splitQuizKit`); anything malformed in the part counts as empty. */
export function withPart(kit: QuizKit, part: Partial<QuizAdvancedPart> | null | undefined): QuizKit {
  const list = <T>(value: T[] | undefined, fallback: T[]): T[] => (Array.isArray(value) ? value : fallback);
  return {
    ...kit,
    augmentMoments: list(part?.augmentMoments, kit.augmentMoments),
    advanced: list(part?.advanced, kit.advanced),
    extraUnits: list(part?.extraUnits, kit.extraUnits),
    extraItems: list(part?.extraItems, kit.extraItems),
    deferredKinds: [],
  };
}

/** One subject, or a track's mix. */
export type RunChoice = QuizSubject | MixChoice;

export function isMix(choice: RunChoice): choice is MixChoice {
  return (MIX_CHOICES as readonly string[]).includes(choice);
}

/** The lesson track a run choice belongs to. */
export function choiceTrack(choice: RunChoice): TrackId {
  if (!isMix(choice)) return SUBJECT_TRACK[choice];
  return (Object.keys(TRACK_MIX) as TrackId[]).find((t) => TRACK_MIX[t] === choice)!;
}

/** The section a run choice draws from: a mix that holds any advanced subject counts as advanced (easiest first). */
export function choiceSection(choice: RunChoice): QuizSection {
  if (!isMix(choice)) return sectionOf(choice);
  const track = choiceTrack(choice);
  return QUIZ_SUBJECTS.some((s) => SUBJECT_TRACK[s.id] === track && s.section === "advanced") ? "advanced" : "fundamentals";
}

/** Whether a kind belongs in a run choice. */
export function kindInChoice(kind: QuizKind, choice: RunChoice): boolean {
  const subject = KIND_SUBJECT[kind];
  return isMix(choice) ? SUBJECT_TRACK[subject] === choiceTrack(choice) : subject === choice;
}

/** Whether a choice needs the banks the page loads later (GET /api/quizzes/advanced) before it can start. */
export function choiceNeedsPart(kit: QuizKit, choice: RunChoice): boolean {
  return (kit.deferredKinds ?? []).some((k) => kindInChoice(k, choice));
}

/** Question keys seen lately on this device, per subject, most recent first. */
export type SeenKeys = Partial<Record<QuizSubject, readonly string[]>>;

function candidate(kind: QuizKind, question: QuizQuestion): Candidate {
  const difficulty = question.difficulty ?? QUIZ_SELECTION.kindDifficulty[kind as GeneratedKind] ?? 2;
  return { question, kind, subject: question.subject, difficulty };
}

/**
 * The candidates the given kinds offer, one per key. `need` is the most
 * questions one kind could give the run: a generated kind keeps drawing while
 * it has fewer unseen candidates than that.
 */
export function drawCandidates(
  kit: QuizKit,
  kinds: readonly QuizKind[],
  { rng, seen = {}, need }: { rng: Rng; seen?: SeenKeys; need: number },
): Candidate[] {
  const out: Candidate[] = [];
  for (const kind of kinds) {
    const bank = BANKS[kind];
    const found = new Map<string, QuizQuestion>();
    if (bank.source === "authored") {
      for (const q of bank.all(kit, rng)) if (!found.has(q.key)) found.set(q.key, q);
    } else {
      const recent = new Set(seen[KIND_SUBJECT[kind]] ?? []);
      let unseen = 0;
      for (let draws = 0; draws < QUIZ_SELECTION.maxSamplesPerKind; draws++) {
        if (draws >= QUIZ_SELECTION.samplesPerKind && (unseen >= need || found.size === 0)) break;
        const q = bank.make(kit, rng);
        if (!q || found.has(q.key)) continue;
        found.set(q.key, q);
        if (!recent.has(q.key)) unseen++;
      }
    }
    for (const q of found.values()) out.push(candidate(kind, q));
  }
  return out;
}
