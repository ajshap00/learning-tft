import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/game/sandbox";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { makeAttempt, parseAttempt, serializeAttempt } from "@/lib/quizzes/attempt";
import { availableKinds, choiceNeedsPart, choiceSection, choiceTrack, isMix, kindInChoice, type RunChoice } from "@/lib/quizzes/bank";
import { emptyGradebook } from "@/lib/quizzes/gradebook";
import { addResult, emptyHistory, parseHistory, serializeHistory } from "@/lib/quizzes/history";
import { splitQuizKit } from "@/lib/quizzes/kit";
import { getQuizKit } from "@/lib/quizzes/load";
import { makeRun, runKinds } from "@/lib/quizzes/select";
import {
  KIND_LESSON,
  KIND_SUBJECT,
  MIX_CHOICES,
  QUIZ_SUBJECTS,
  SUBJECT_TRACK,
  TRACK_MIX,
  quizSubjectForLesson,
  type GeneratedKind,
  type QuizSubject,
} from "@/lib/quizzes/types";

const kit = getQuizKit()!;
/** Each authored scenario's subject and its own lesson's track (from its link, /lessons/<track>/<lesson>). */
const scenarios = kit.advanced.map((s) => ({ subject: s.subject, track: s.lesson.href.split("/")[2] as TrackId }));

/**
 * The rule SUBJECT_TRACK follows, worked out from the data: one vote per
 * generated kind (its KIND_LESSON track) and per authored scenario (its own
 * lesson's track); most votes wins, a tie goes to the earlier track.
 */
function derivedTrack(subject: QuizSubject): TrackId | undefined {
  const votes = new Map<TrackId, number>();
  const vote = (track: TrackId) => votes.set(track, (votes.get(track) ?? 0) + 1);
  for (const [kind, { track }] of Object.entries(KIND_LESSON) as [GeneratedKind, { track: TrackId }][]) if (KIND_SUBJECT[kind] === subject) vote(track);
  for (const s of scenarios) if (s.subject === subject) vote(s.track);
  let best: TrackId | undefined;
  for (const track of TRACK_IDS) if ((votes.get(track) ?? 0) > (best ? votes.get(best)! : 0)) best = track;
  return best;
}

describe("subjects by lesson track", () => {
  it("puts each subject under the track whose lessons its questions link to most (a tie goes to the earlier track)", () => {
    for (const { id } of QUIZ_SUBJECTS) expect(SUBJECT_TRACK[id], id).toBe(derivedTrack(id));
  });

  it("agrees with the lesson recap's quiz pointer: a lesson's subject is practiced under a track that teaches it", () => {
    for (const [kind, { track, id }] of Object.entries(KIND_LESSON) as [GeneratedKind, { track: TrackId; id: string }][]) {
      const subject = quizSubjectForLesson(id);
      expect(subject, kind).toBeDefined();
      // Some lesson of the subject's own track teaches it (it has a vote there).
      const home = SUBJECT_TRACK[subject!.id];
      const teaches = [...Object.entries(KIND_LESSON).filter(([k]) => KIND_SUBJECT[k as GeneratedKind] === subject!.id).map(([, l]) => l.track), ...scenarios.filter((s) => s.subject === subject!.id).map((s) => s.track)];
      expect(teaches, `${kind} (${track})`).toContain(home);
    }
  });

  it("gives every track a mix with its own id, keeping the stored ones", () => {
    expect(TRACK_MIX).toEqual({ "quick-start": "mixed", "next-steps": "mixed-intermediate", decisions: "mixed-advanced" });
    for (const track of TRACK_IDS) {
      expect(choiceTrack(TRACK_MIX[track])).toBe(track);
      expect(isMix(TRACK_MIX[track])).toBe(true);
    }
    for (const { id } of QUIZ_SUBJECTS) {
      expect(isMix(id)).toBe(false);
      expect(choiceTrack(id)).toBe(SUBJECT_TRACK[id]);
    }
  });

  it("each track's mix asks only that track's kinds, and every kind it can", () => {
    const kinds = availableKinds(kit);
    for (const track of TRACK_IDS) {
      const mix = TRACK_MIX[track];
      expect(runKinds(kit, mix).sort()).toEqual(kinds.filter((k) => SUBJECT_TRACK[KIND_SUBJECT[k]] === track).sort());
      for (const seed of [1, 2, 3, 4]) {
        const run = makeRun(kit, mix, seed);
        expect(run.length, `${mix} ${seed}`).toBeGreaterThan(0);
        for (const q of run) expect(SUBJECT_TRACK[q.subject], `${mix}: ${q.key}`).toBe(track);
      }
    }
  });

  it("the Intermediate mix holds the boards and the augments, so it loads the deferred banks first", () => {
    expect(runKinds(kit, "mixed-intermediate")).toEqual(expect.arrayContaining(["board-carry", "augment-fit"]));
    expect(choiceSection("mixed-intermediate")).toBe("advanced");
    expect(choiceSection("mixed")).toBe("fundamentals");
    const { base } = splitQuizKit(kit);
    expect(choiceNeedsPart(base, "mixed-intermediate")).toBe(true);
    expect(choiceNeedsPart(base, "mixed-advanced")).toBe(true);
    expect(choiceNeedsPart(base, "augments")).toBe(true);
    expect(choiceNeedsPart(base, "mixed")).toBe(false);
    expect(choiceNeedsPart(base, "boards")).toBe(false);
    expect(choiceNeedsPart(kit, "mixed-intermediate")).toBe(false);
  });

  it("a subject choice asks only its own subject", () => {
    for (const kind of availableKinds(kit)) {
      for (const choice of [...MIX_CHOICES, ...QUIZ_SUBJECTS.map((s) => s.id)] as RunChoice[]) {
        const expected = isMix(choice) ? SUBJECT_TRACK[KIND_SUBJECT[kind]] === choiceTrack(choice) : KIND_SUBJECT[kind] === choice;
        expect(kindInChoice(kind, choice), `${kind} in ${choice}`).toBe(expected);
      }
    }
  });

  it("a paused Intermediate mix and its results survive a reload", () => {
    const attempt = makeAttempt(kit, "mixed-intermediate", { rng: seededRng(9), now: 1_000, before: emptyGradebook() })!;
    expect(parseAttempt(serializeAttempt(attempt), 2_000)?.choice).toBe("mixed-intermediate");
    const history = addResult(emptyHistory(), "mixed-intermediate", { right: 3, total: 5, at: 1 });
    expect(parseHistory(serializeHistory(history)).results["mixed-intermediate"]).toEqual([{ right: 3, total: 5, at: 1 }]);
  });
});
