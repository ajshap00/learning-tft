import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/game/sandbox";
import { TRACK_IDS, type TrackId } from "@/lib/lessons/types";
import { makeAttempt, parseAttempt, serializeAttempt } from "@/lib/quizzes/attempt";
import { availableKinds, choiceNeedsPart, choiceSection, choiceTrack, isMix, kindInChoice, type RunChoice } from "@/lib/quizzes/bank";
import { emptyGradebook, recordAnswer, subjectGrade } from "@/lib/quizzes/gradebook";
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
  type GeneratedKind,
} from "@/lib/quizzes/types";
import { lessonQuizPointer, practiceFromHash, practiceHref, subjectLessons } from "@/lib/quizzes/hub";
import { getLessons } from "@/lib/lessons";
import { offeredSubjects } from "@/lib/quizzes/bank";

const kit = getQuizKit()!;
/** Each authored scenario's subject and its own lesson's track (from its link, /lessons/<track>/<lesson>). */
const scenarios = kit.advanced.map((s) => ({ subject: s.subject, track: s.lesson.href.split("/")[2] as TrackId }));
const trackIndex = (track: TrackId) => TRACK_IDS.indexOf(track);
/** Every lesson's link in course order, track by track. */
const courseOrder = TRACK_IDS.flatMap((track) => getLessons(track).map((l) => `/lessons/${track}/${l.id}`));

describe("subjects by lesson track", () => {
  it("each generated kind reviews a lesson of the track its subject is practiced under", () => {
    for (const [kind, { track }] of Object.entries(KIND_LESSON) as [GeneratedKind, { track: TrackId }][]) {
      expect(SUBJECT_TRACK[KIND_SUBJECT[kind]], kind).toBe(track);
    }
  });

  it("each authored scenario links to a lesson of its subject's track or an earlier one, never a later one", () => {
    for (const s of scenarios) expect(trackIndex(s.track), `${s.subject} -> ${s.track}`).toBeLessThanOrEqual(trackIndex(SUBJECT_TRACK[s.subject]));
  });

  it("the moved kinds sit with their lessons: shop odds and who holds an item in Intermediate, spend or save in Advanced", () => {
    expect(KIND_SUBJECT["common-cost"]).toBe("shop-odds");
    expect(KIND_SUBJECT["who-holds-it"]).toBe("boards");
    expect(SUBJECT_TRACK["shop-odds"]).toBe("next-steps");
    expect(KIND_SUBJECT["spend-or-save"]).toBe("game-decisions");
    for (const kind of ["where-stands", "streak-gold"] as const) expect(KIND_LESSON[kind].track, kind).toBe("quick-start");
  });

  it("asks unit roles and the middle streak steps in Intermediate, under the lessons that teach them", () => {
    expect(KIND_LESSON["role-stands"]).toEqual({ track: "next-steps", id: "unit-classes" });
    expect(KIND_LESSON["streak-steps"]).toEqual({ track: "next-steps", id: "streaks" });
    const steps = kit.rules.streakSteps;
    const middle = steps.slice(0, -1).map((step) => `g${step.gold}`);
    const roles = Array.from({ length: 60 }, (_, i) => makeRun(kit, "roles", i + 1)).flat();
    const streaks = Array.from({ length: 60 }, (_, i) => makeRun(kit, "streaks", i + 1)).flat();
    for (const q of [...roles, ...streaks]) expect(q.lesson?.href, q.key).toMatch(/^\/lessons\/next-steps\/(unit-classes|streaks)$/);
    // Assassins have no single place (it depends on the unit's ability; owner, 2026-11-15), so the
    // one-right-row question never asks them, and nothing teaches a corner.
    expect(roles.length).toBeGreaterThan(0);
    for (const q of roles) {
      if (q.picture?.type === "rows") expect(q.picture.unit.role?.job, q.key).not.toBe("assassin");
      expect(`${q.explanation} ${Object.values(q.optionNotes ?? {}).join(" ")} ${q.takeaway ?? ""}`, q.key).not.toMatch(/corner/i);
    }
    // Every step is asked, each answer from rules.json: streak gold for n in a row is the last step reached.
    for (const g of middle) expect(streaks.some((q) => q.correctOptionId === g), g).toBe(true);
    // Streaks asks only broken streaks: the run at the end, after one result of the other kind, decides the gold.
    for (const q of streaks) {
      const m = /^streak-steps:(win|loss)(\d+)-(win|loss)(\d+)$/.exec(q.key);
      expect(m, q.key).not.toBeNull();
      expect(m![1], q.key).not.toBe(m![3]);
      const n = Number(m![4]);
      const gold = steps.filter((st) => n >= st.from).at(-1)?.gold ?? 0;
      expect(q.correctOptionId, q.key).toBe(`g${gold}`);
    }
  });

  it("the Fundamentals mixed quiz only links to Fundamentals lessons, and never asks about assassins or the middle streak steps", () => {
    const middle = kit.rules.streakSteps.slice(1, -1).map((step) => step.gold);
    for (let seed = 1; seed <= 200; seed++) {
      for (const q of makeRun(kit, "mixed", seed)) {
        expect(q.lesson?.href, `${seed}: ${q.key}`).toMatch(/^\/lessons\/quick-start\//);
        expect(SUBJECT_TRACK[q.subject], `${seed}: ${q.key}`).toBe("quick-start");
        expect(`${q.context ?? ""} ${q.takeaway ?? ""}`, `${seed}: ${q.key}`).not.toMatch(/assassin/i);
        if (q.kind === "streak-gold") expect(middle.map((g) => `g${g}`), q.key).not.toContain(q.correctOptionId);
      }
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

  it("an attempt saved before a kind changed subject still loads, and its answers count where they were asked", () => {
    const attempt = makeAttempt(kit, "shop-odds", { rng: seededRng(9), now: 1_000, before: emptyGradebook() })!;
    expect(attempt.questions.length).toBeGreaterThan(0);
    const old = { ...attempt, questions: attempt.questions.map((q) => ({ ...q, subject: "shop" as const })) };
    const back = parseAttempt(serializeAttempt(old), 2_000)!;
    expect(back.questions.every((q) => q.subject === "shop")).toBe(true);
    expect(subjectGrade(recordAnswer(emptyGradebook(), back.questions[0].subject, true), "shop").answered).toBe(1);
  });

  it("a paused Intermediate mix and its results survive a reload", () => {
    const attempt = makeAttempt(kit, "mixed-intermediate", { rng: seededRng(9), now: 1_000, before: emptyGradebook() })!;
    expect(parseAttempt(serializeAttempt(attempt), 2_000)?.choice).toBe("mixed-intermediate");
    const history = addResult(emptyHistory(), "mixed-intermediate", { right: 3, total: 5, at: 1 });
    expect(parseHistory(serializeHistory(history)).results["mixed-intermediate"]).toEqual([{ right: 3, total: 5, at: 1 }]);
  });
});

describe("the quiz link at the end of a lesson", () => {
  const bySubject = subjectLessons(kit);
  const offered = offeredSubjects(kit);
  const pointer = (track: TrackId, id: string) => lessonQuizPointer(`/lessons/${track}/${id}`, bySubject, courseOrder, offered);

  it("shows only where every lesson the subject asks about comes at or before this one", () => {
    for (const href of courseOrder) {
      const subject = lessonQuizPointer(href, bySubject, courseOrder, offered);
      if (!subject) continue;
      const lessons = bySubject[subject]!.map((l) => l.href);
      expect(lessons, href).toContain(href);
      for (const l of lessons) expect(courseOrder.indexOf(l), `${subject}: ${l} after ${href}`).toBeLessThanOrEqual(courseOrder.indexOf(href));
    }
  });

  it("points Fundamentals lessons at their own subjects, and hides it before a subject's last lesson", () => {
    expect(pointer("quick-start", "how-you-win")).toBe("decisions");
    expect(pointer("quick-start", "gold")).toBe("gold");
    expect(pointer("quick-start", "shop-and-upgrades")).toBe("shop");
    expect(pointer("quick-start", "first-game-plan")).toBeUndefined();
    // Boards also asks about "Who gets the item", a later Intermediate lesson; shop odds has its own lesson.
    expect(pointer("next-steps", "starter-boards")).toBeUndefined();
    expect(pointer("next-steps", "shop-odds")).toBe("shop-odds");
    expect(pointer("next-steps", "unit-classes")).toBe("roles");
    expect(pointer("next-steps", "streaks")).toBe("streaks");
    // Game decisions draws on Advanced lessons up to the last one.
    expect(pointer("decisions", "spend-or-save")).toBeUndefined();
    expect(pointer("decisions", "late-game-cap-out")).toBe("game-decisions");
  });

  it("opens the subject's quiz through its own hash, apart from the track sections' ids", () => {
    for (const { id } of QUIZ_SUBJECTS) {
      const href = practiceHref(id);
      expect(href.startsWith("/quizzes#")).toBe(true);
      const hash = href.split("#")[1];
      expect(practiceFromHash(hash)).toBe(id);
      expect(TRACK_IDS.map((t) => `quiz-${t}`)).not.toContain(hash);
    }
    expect(practiceFromHash("quiz-gradebook")).toBeUndefined();
    expect(practiceFromHash("practice-nope")).toBeUndefined();
    expect(practiceFromHash("")).toBeUndefined();
  });
});
