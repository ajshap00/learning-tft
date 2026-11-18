"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { GuestPrompt } from "@/components/account/GuestPrompt";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { paperLinkClass, SHEET_LABEL } from "@/components/paper/links";
import { Sheet } from "@/components/paper/Sheet";
import { SheetFigure } from "@/components/paper/SheetFigure";
import { Squiggle } from "@/components/paper/Squiggle";
import { SubjectRow, type SheetSubject } from "@/components/paper/SubjectRow";
import { Button } from "@/components/ui/Button";
import { Burst, CountUp, ScoreWash } from "@/components/ui/Celebrate";
import { PageHeader } from "@/components/ui/PageHeader";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { timeAgo } from "@/lib/format";
import { seededRng } from "@/lib/game/sandbox";
import { advance, attemptScore, makeAttempt, withPick, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceNeedsPart, isMix, offeredSubjects, withPart, type RunChoice } from "@/lib/quizzes/bank";
import { gradeBarScore, gradebookChanges, practiseNext, type Gradebook, type SubjectGrade } from "@/lib/quizzes/gradebook";
import { addResult, compareResults, markSeen, type AttemptResult } from "@/lib/quizzes/history";
import { practiceFromHash, runFromHash, runHash, type ReviewLessons } from "@/lib/quizzes/hub";
import { isLowScore, missedLessons } from "@/lib/quizzes/review";
import { seenWith } from "@/lib/quizzes/select";
import type { QuizKit, QuizQuestion, QuizSubject } from "@/lib/quizzes/types";
import { LessonTiles } from "./LessonTiles";
import { GRADEBOOK_ID, leaveLocationHash, pushLocationHash, setLocationHash, useLocationHash } from "./locationHash";
import { choiceLook, choiceName, LevelTag, LoadFailed, QuizHub, type QuizTrackInfo, type SubjectIcons } from "./QuizHub";
import { QuizQuestionView } from "./QuizQuestionView";
import { QuizReview } from "./QuizReview";
import { currentAttempt, deviceHistory, saveAttempt, saveDeviceHistory, useDeviceHistory, useSavedAttempt } from "./useAttempt";
import { currentGradebook, recordQuizAnswer, useGradebook } from "./useGradebook";

/** A finished attempt on its results screen, with this quiz's earlier results (most recent first). */
type Finished = { attempt: QuizAttempt; result: AttemptResult; earlier: AttemptResult[] };

/**
 * The quizzes screen. Home: the quizzes hub (./QuizHub: a paused quiz to
 * carry on, practice by lesson track with each track's mixed quiz and its
 * subjects, the final quizzes, and the gradebook). An attempt: up to five questions one at a time, made once
 * when it starts (lib/quizzes/attempt.ts) from questions this device has not
 * seen lately, and saved here, so a refresh or a later visit carries on at
 * the same question. A quiz in front of the hub is in the address bar as
 * #quiz=<choice> (hub.ts `runHash`), pushed as a history entry, so Back (or
 * "Pause the quiz") closes it to the hub with "Carry on" at the top, and
 * Forward opens it again; any other hash (#quiz-gradebook) shows the hub.
 * Then the results (RunResults): the score against last time,
 * how the gradebook moved, every question to review, the lessons behind the
 * misses, "Try again" (new questions), the next subject to practise and the
 * gradebook. Every answer counts toward its subject at once (stored on this
 * device), so leaving early keeps what was answered. Private: nothing is
 * compared with anyone.
 */
export function QuizHome({
  kit,
  icons = {},
  reviewLessons = {},
  tracks,
  header,
}: {
  kit: QuizKit;
  /** The page's header (PageHeader): shown over the hub only, never over a quiz or its results, so the questions and the score lead. */
  header?: ReactNode;
  icons?: SubjectIcons;
  /** Each subject's lesson to read again (hub.ts `reviewLessons`, from the full kit): the gradebook links it under a low grade. */
  reviewLessons?: ReviewLessons;
  tracks: QuizTrackInfo[];
}) {
  const { book, ready } = useGradebook();
  const { attempt: saved, ready: savedReady } = useSavedAttempt();
  const history = useDeviceHistory();
  const [finished, setFinished] = useState<Finished | null>(null);
  /** The quiz whose questions are loading, and the one whose questions could not load. */
  const [busy, setBusy] = useState<RunChoice | null>(null);
  const [failed, setFailed] = useState<RunChoice | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  /** The kit with the advanced banks, once fetched (shared by every later advanced start). */
  const advancedRef = useRef<Promise<QuizKit | null> | null>(null);
  const subjects = useMemo(() => offeredSubjects(kit), [kit]);
  const hash = useLocationHash();
  // The quiz in front (#quiz=<choice>): its saved attempt, or its results just after the last answer. Any other hash shows the hub.
  const run = runFromHash(hash);
  const showResults = finished !== null && run === finished.attempt.choice;
  const showQuiz = !showResults && saved !== null && run === saved.choice;
  // Opened at #practice-<subject> (a lesson's "Practice it in the … quiz"): that subject's quiz starts.
  const practice = practiceFromHash(hash);

  /** The kit a choice needs: the page's own, or, when the choice asks any deferred kind, with the banks fetched once (null when that fails). */
  function kitFor(next: RunChoice): Promise<QuizKit | null> {
    if (!choiceNeedsPart(kit, next)) return Promise.resolve(kit);
    advancedRef.current ??= fetch("/api/quizzes/advanced")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((part) => withPart(kit, part))
      .catch(() => {
        advancedRef.current = null;
        return null;
      });
    return advancedRef.current;
  }

  /** Pointer over or focus on a quiz that needs the deferred banks: start fetching them, so the start is quick. */
  function prefetch(next: RunChoice) {
    if (choiceNeedsPart(kit, next)) void kitFor(next);
  }

  function scrollTop() {
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: "start" }));
  }

  /**
   * Put a quiz in front: a new history entry from the hub (so Back returns there), or in place when a quiz or its
   * results are already in front ("Try again", "Next subject") or when the hash came from a link (`replace`).
   */
  function showRun(choice: RunChoice, replace = false) {
    if (replace || runFromHash(window.location.hash.replace(/^#/, ""))) setLocationHash(runHash(choice));
    else pushLocationHash(runHash(choice));
  }

  /** Make a new attempt (replacing any unfinished one, whose questions then count as just seen). */
  async function start(next: RunChoice, replace = false) {
    if (busy) return;
    setFailed(null);
    setBusy(next);
    const source = await kitFor(next);
    setBusy(null);
    if (!source) {
      setFailed(next);
      return;
    }
    const history = deviceHistory();
    const dropped = currentAttempt();
    const seen = dropped ? seenWith(history.seen, dropped.questions) : history.seen;
    const attempt = makeAttempt(source, next, { rng: seededRng(Math.floor(Math.random() * 2 ** 31)), seen, now: Date.now(), before: currentGradebook() });
    if (!attempt) return;
    saveAttempt(attempt);
    setFinished(null);
    showRun(next, replace);
    scrollTop();
  }

  /**
   * A #practice-<subject> link, once the gradebook and any saved attempt are read: the hash goes first (so it runs
   * once), then the subject's quiz starts. A paused quiz of that subject carries on instead, and a paused quiz of
   * another one is never dropped silently: the hub shows it to carry on, beside the subject's own button.
   */
  const openPractice = useEffectEvent((subject: NonNullable<typeof practice>) => {
    setLocationHash(null);
    if (!subjects.includes(subject)) return;
    // In place of the link's hash, so Back returns to the lesson that linked here.
    if (saved?.choice === subject) showRun(subject, true);
    else if (!saved) void start(subject, true);
  });
  useEffect(() => {
    if (!practice || !ready || !savedReady) return;
    // Next frame, outside the render that read the hash (a quick second render cancels it).
    const frame = requestAnimationFrame(() => openPractice(practice));
    return () => cancelAnimationFrame(frame);
  }, [practice, ready, savedReady]);

  /**
   * Once the saved attempt is read: a visit to plain /quizzes with an unfinished quiz carries on at once, as a new
   * entry so Back shows the hub (first look only: the hub reached by Back stays). A #quiz= hash with no quiz to show
   * (a finished one after a refresh, or an old link) is dropped, and the hub shows.
   */
  const firstLook = useRef(true);
  const settleHash = useEffectEvent(() => {
    const first = firstLook.current;
    firstLook.current = false;
    if (first && hash === "" && saved) pushLocationHash(runHash(saved.choice));
    else if (run && !showQuiz && !showResults) setLocationHash(null);
  });
  useEffect(() => {
    if (!savedReady) return;
    const frame = requestAnimationFrame(() => settleHash());
    return () => cancelAnimationFrame(frame);
  }, [savedReady, hash]);

  /** One answer: saved into the attempt first, so a refresh can never count it twice, then to the gradebook and the recent keys. */
  function answer(id: string, index: number, question: QuizQuestion, correct: boolean, picked: string) {
    const current = currentAttempt();
    if (!current || current.id !== id) return;
    const next = withPick(current, index, picked);
    if (!next) return;
    saveAttempt(next);
    recordQuizAnswer(question.subject, correct);
    saveDeviceHistory(markSeen(deviceHistory(), question.subject, question.key));
  }

  function next() {
    const current = currentAttempt();
    if (!current) return;
    const moved = advance(current);
    if (moved === current) return;
    if (moved) saveAttempt(moved);
    else {
      // Finished: keep the score with this quiz's earlier ones, then clear the attempt.
      const { right, total } = attemptScore(current);
      const result = { right, total, at: Date.now() };
      const history = deviceHistory();
      saveDeviceHistory(addResult(history, current.choice, result));
      saveAttempt(null);
      setFinished({ attempt: current, result, earlier: history.results[current.choice] ?? [] });
    }
    scrollTop();
  }

  /** "Pause the quiz" and "All quizzes": to the hub, by Back when the quiz was pushed (so history doesn't pile up). */
  function home() {
    leaveLocationHash();
    scrollTop();
  }

  /** From the results to the hub with the gradebook open (QuizHub opens it and scrolls to it for the hash). */
  function gradebook() {
    setLocationHash(GRADEBOOK_ID);
  }

  /** Back to the paused quiz. */
  function resume() {
    if (saved) showRun(saved.choice);
    scrollTop();
  }

  if (showResults && finished) {
    const { attempt } = finished;
    const suggestion = practiseNext(book, { among: subjects, exclude: isMix(attempt.choice) ? undefined : attempt.choice });
    return (
      <div ref={topRef} className="scroll-mt-4">
        <RunResults
          tracks={tracks}
          finished={finished}
          after={book}
          next={suggestion}
          busy={busy !== null}
          onAgain={() => start(attempt.choice)}
          onNext={() => start(suggestion)}
          onHome={home}
          onGradebook={gradebook}
        />
        {failed && <LoadFailed className="mx-auto max-w-3xl" />}
      </div>
    );
  }

  if (showQuiz && saved) {
    const q = saved.questions[saved.index];
    return (
      <div ref={topRef} className="mx-auto max-w-3xl scroll-mt-4">
        <div className="mb-5 flex items-center justify-between gap-3">
          {/* The page's heading while a quiz is in front (the page header steps aside): the level and the quiz, small. */}
          <h1 className="flex min-w-0 flex-col items-start gap-1 text-small font-bold text-ink-muted sm:flex-row sm:items-center sm:gap-2">
            <LevelTag choice={saved.choice} tracks={tracks} />
            <span>{choiceName(saved.choice)} quiz</span>
          </h1>
          <button
            type="button"
            onClick={home}
            className="inline-flex min-h-12 shrink-0 cursor-pointer items-center rounded-control bg-transparent px-3 text-small font-bold whitespace-nowrap text-ink-muted hover:bg-surface hover:text-ink"
          >
            Pause the quiz
          </button>
        </div>
        <QuizQuestionView
          key={`${saved.id}:${saved.index}`}
          question={q}
          number={saved.index + 1}
          total={saved.questions.length}
          answered={saved.picks[saved.index]}
          onAnswer={(correct, picked) => answer(saved.id, saved.index, q, correct, picked)}
          onNext={next}
        />
      </div>
    );
  }

  return (
    <div ref={topRef} className="scroll-mt-4">
      {header}
      <div className={header ? "mt-8" : undefined}>
      <QuizHub
        subjects={subjects}
        book={book}
        history={history}
        saved={saved}
        ready={ready}
        icons={icons}
        reviewLessons={reviewLessons}
        tracks={tracks}
        busy={busy}
        failed={failed}
        onStart={start}
        onPrefetch={prefetch}
        onResume={resume}
      />
      </div>
    </div>
  );
}


/** One line comparing this score with last time (runs can differ in length, so by share right). */
function progressLine(now: AttemptResult, last: AttemptResult | undefined): string | null {
  if (!last) return null;
  const was = `Last time ${last.right} of ${last.total}, this time ${now.right} of ${now.total}.`;
  const how = compareResults(now, last);
  if (how === "better") return `${was} That is the practice paying off.`;
  if (how === "same") return `${was} Same score, on new questions.`;
  return `${was} New questions this time, so a dip is normal.`;
}

/** How one subject's grade moved in this quiz, in words: "B to A", "First grade", or how many answers until the first. */
function changeLine(before: SubjectGrade, now: SubjectGrade): string {
  if (!now.letter) {
    const left = QUIZ.minAnswers - now.answered;
    return `${left} more ${left === 1 ? "answer" : "answers"} for a grade`;
  }
  if (!before.letter) return "First grade in this subject";
  if (before.letter !== now.letter) return `Was ${before.letter}, ${LETTER_LABELS[before.letter]}, before this quiz`;
  return "Same grade as before this quiz";
}

/**
 * A practice quiz's results, read in order of weight: a ruled sheet with
 * "<Quiz> quiz results", a line under it with the level tag and "Practice
 * quiz · counts toward your gradebook" (no label above the heading), the count right in
 * Bungee (no letter for one attempt: letters belong to subjects), a kind line
 * and "all 5 answered", last time against this time with the recent tries,
 * and each subject whose gradebook grade moved as a SubjectRow (its letter,
 * word, count and bar). Then "Review answers" (./QuizReview: every question,
 * misses first), then "What next": the lessons the misses link to (most
 * missed first, up to 5), "Try again" first after a low score (or when it
 * is the next subject anyway), else the next subject first, then the
 * gradebook and all quizzes. The line under the score names the same step.
 */
function RunResults({
  tracks,
  finished,
  after,
  next,
  busy,
  onAgain,
  onNext,
  onHome,
  onGradebook,
}: {
  tracks: QuizTrackInfo[];
  finished: Finished;
  after: Gradebook;
  next: QuizSubject;
  busy: boolean;
  onAgain: () => void;
  onNext: () => void;
  onHome: () => void;
  onGradebook: () => void;
}) {
  const run = finished.attempt;
  const { right, total } = finished.result;
  const missed = total - right;
  const changes = gradebookChanges(run.before, after);
  const lessons = missedLessons(run.questions, run.picks);
  const sameAsNext = run.choice === next;
  // A low score leads with "Try again" (the next subject waits as the second button), so the line and the main button agree.
  const againFirst = sameAsNext || isLowScore(right, total);
  const line =
    missed === 0
      ? "Every answer correct. Lovely work."
      : right === 0
        ? "None this time, and that is how learning starts. Read why each answer wins below, then go again."
        : `Look over the ${missed === 1 ? "one" : missed} below, then ${againFirst ? "go again" : "try the next subject"}.`;
  const name = choiceName(run.choice);
  const look = choiceLook(run.choice);
  // "See your score" leaves the page, so focus moves to the results heading instead of falling to the page.
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section aria-labelledby="run-score" className="mx-auto max-w-3xl">
      <Sheet className="px-5 pt-5 pb-6 shadow-lift sm:px-7 sm:pt-6 sm:pb-7">
        {/* The page's heading on the results (the page header steps aside); kept below the score's size so the score leads. */}
        <PageHeader size="h2" headingId="run-score" headingRef={headingRef} tabIndex={-1} title={`${name} quiz results`}>
          <Squiggle className="mt-1 w-24 text-marker sm:w-28" />
          <p className="m-0 mt-2 flex flex-wrap items-center gap-x-1 gap-y-1 text-small text-ink-muted">
            <LevelTag choice={run.choice} tracks={tracks} />
            <span>
              <span className="font-bold text-ink">Practice quiz</span> · counts toward your gradebook
            </span>
          </p>
        </PageHeader>

        <div className="relative isolate mt-5 grid gap-x-8 gap-y-3 border-t border-line pt-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
          {/* The quiz level's wash behind the score only (atmosphere), clear of the marker squiggle and grades. */}
          <ScoreWash wash={look.washStrong} />
          <dl className="m-0">
            <SheetFigure
              label="Correct"
              value={<CountUp value={right} />}
              of={total}
              tone="text-accent"
              decoration={missed === 0 ? <Burst tone={look.bg} className="-inset-10" delay={right * 120} /> : undefined}
            />
          </dl>
          <div className="min-w-0 sm:pb-1">
            <p className="m-0 max-w-prose text-lg leading-snug">{line}</p>
            <p className="m-0 mt-1 text-small text-ink-muted tabular">
              Finished · all {total} answered{missed > 0 ? ` · ${missed} not quite` : ""}
            </p>
          </div>
        </div>
        <RecentTries now={finished.result} earlier={finished.earlier} />

        {changes.length > 0 && (
          <section aria-labelledby="run-grades" className="mt-6">
            <h3 id="run-grades" className={SHEET_LABEL}>
              Your gradebook after this quiz
            </h3>
            <ul className="@container m-0 mt-1 list-none p-0">
              {changes.map(({ before, after: now }, i) => {
                const row: SheetSubject = {
                  key: now.subject,
                  name: choiceName(now.subject),
                  letter: now.letter,
                  score: gradeBarScore(now),
                  note: `${now.correct} of ${now.answered} right`,
                };
                return (
                  <li key={now.subject} style={{ "--d": `${350 + i * 120}ms` } as CSSProperties} className="border-t border-line py-2.5 first:border-t-0">
                    <SubjectRow subject={row} index={i} showAction={false} emptyLabel="No grade yet" />
                    <p className="mt-1 min-w-0 text-small leading-snug text-ink-muted sm:pl-15">
                      {changeLine(before, now)}
                      {now.letter && !before.letter && <CheckIcon size={14} className="ml-1.5 inline -translate-y-px text-correct" />}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </Sheet>

      <QuizReview className="mt-6" questions={run.questions} picks={run.picks} />

      <section aria-labelledby="run-next" className="mt-8">
        <h2 id="run-next" className="text-h2">
          What next
        </h2>
        {lessons.length > 0 && (
          <>
            <p className="mt-1 max-w-prose text-body leading-snug text-ink-muted">
              {`The ${lessons.length === 1 ? "lesson" : "lessons"} behind the ${missed === 1 ? "one" : "ones"} you missed:`}
            </p>
            <LessonTiles lessons={lessons} />
          </>
        )}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {againFirst ? (
            <>
              <Button size="lg" fullWidth className="sm:w-auto" disabled={busy} onClick={onAgain}>
                Try again: {name}
                <ArrowRightIcon />
              </Button>
              {!sameAsNext && (
                <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" disabled={busy} onClick={onNext}>
                  Next subject: {choiceName(next)}
                </Button>
              )}
            </>
          ) : (
            <>
              <Button size="lg" fullWidth className="sm:w-auto" disabled={busy} onClick={onNext}>
                Next subject: {choiceName(next)}
                <ArrowRightIcon />
              </Button>
              <Button size="lg" variant="secondary" fullWidth className="sm:w-auto" disabled={busy} onClick={onAgain}>
                Try again: {name}
              </Button>
            </>
          )}
        </div>
        <nav aria-label="After the quiz" className="mt-3 flex flex-wrap gap-x-6">
          <button type="button" onClick={onGradebook} className={`${paperLinkClass(false)} cursor-pointer bg-transparent`}>
            See your gradebook
          </button>
          <button type="button" onClick={onHome} className={`${paperLinkClass(false)} cursor-pointer bg-transparent`}>
            All quizzes
          </button>
        </nav>
      </section>
      <GuestPrompt text="Your quiz grades are saved in this browser only." className="mt-8 sm:justify-start" />
    </section>
  );
}

/** "Last time 3 of 5, this time 4 of 5" and this quiz's last few scores, newest first (kept on this device). */
function RecentTries({ now, earlier }: { now: AttemptResult; earlier: AttemptResult[] }) {
  const line = progressLine(now, earlier[0]);
  if (!line) return null;
  const tries = [now, ...earlier].slice(0, QUIZ_SELECTION.resultsKept);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="m-0 max-w-prose text-body font-bold">{line}</p>
      <ol className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Your recent tries, newest first">
        {tries.map((r, i) => (
          <li key={`${r.at}-${i}`} className={`rounded-control px-3 py-1.5 text-small ${i === 0 ? "bg-accent-tint font-bold text-ink" : "bg-sunken text-ink-muted"}`}>
            <span className="tabular">
              {r.right} of {r.total}
            </span>{" "}
            · {i === 0 ? "now" : timeAgo(new Date(r.at), new Date(now.at))}
          </li>
        ))}
      </ol>
    </div>
  );
}
