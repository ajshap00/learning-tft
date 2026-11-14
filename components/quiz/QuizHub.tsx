"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { HubLane, HubMeter, MeterDone, NextPanel, RailNode, RailSegment, RowText, railRowClass } from "@/components/hub/Hub";
import { HubLinks } from "@/components/hub/HubLinks";
import { lookOf, type LaneLook } from "@/components/hub/looks";
import { BookIcon, ArrowRightIcon } from "@/components/lesson/icons";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { LETTER_FILL, MarkerGrade } from "@/components/paper/MarkerGrade";
import { Sheet } from "@/components/paper/Sheet";
import { Button } from "@/components/ui/Button";
import { QUIZ } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { listWords, timeAgo } from "@/lib/format";
import { LESSONS_HREF, type LessonIconName } from "@/lib/lessons/types";
import { attemptScore, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceSection, type RunChoice } from "@/lib/quizzes/bank";
import type { Gradebook } from "@/lib/quizzes/gradebook";
import type { AttemptResult, QuizHistory } from "@/lib/quizzes/history";
import { quizHubState, type HubLane as Lane, type HubSubject } from "@/lib/quizzes/hub";
import { QUIZ_SECTIONS, QUIZ_SUBJECTS, type QuizSection, type QuizSubject } from "@/lib/quizzes/types";
import { useNow } from "./deviceStore";
import { FinalGradebookRows, FinalQuizzesGroup, type FinalTrackInfo } from "./final/FinalQuizzes";

/** The lessons a subject's questions come from, most linked first (the page sends the first), with each lesson's icon. */
export type HubLessons = Partial<Record<QuizSubject, { title: string; href: string; icon?: LessonIconName }[]>>;

export function choiceName(choice: RunChoice): string {
  if (choice === "mixed") return "Mixed";
  if (choice === "mixed-advanced") return "All advanced";
  return QUIZ_SUBJECTS.find((s) => s.id === choice)?.name ?? choice;
}

const SECTION_LANE: Record<QuizSection, number> = {
  fundamentals: 0,
  advanced: 1,
};
const subjectOf = (id: QuizSubject) => QUIZ_SUBJECTS.find((s) => s.id === id)!;
const sectionOf = (id: QuizSection) => QUIZ_SECTIONS.find((s) => s.id === id)!;
/** Each section's mix, shown when the section has more than one subject. */
const MIX: Record<QuizSection, { id: RunChoice; name: string; blurb: (n: number) => string }> = {
  fundamentals: {
    id: "mixed",
    name: "Mixed",
    blurb: (n) => `A bit of all ${n} subjects.`,
  },
  advanced: {
    id: "mixed-advanced",
    name: "All advanced",
    blurb: () => "A bit of each, easiest first.",
  },
};
/** What each lane says about itself beyond the section's blurb. */
const LANE_COPY: Record<QuizSection, { title: string; needs?: string }> = {
  fundamentals: { title: "How the game works" },
  advanced: {
    title: "Real game moments",
    needs: "Best after a few games of your own.",
  },
};

/** A row's line under its blurb: "2 of 3 right · 2 more for a grade" on the way to a letter (the letter itself is on the gradebook sheet). */
function progressLine({ grade }: HubSubject): string | null {
  if (grade.answered === 0 || grade.letter) return null;
  return `${grade.correct} of ${grade.answered} right · ${QUIZ.minAnswers - grade.answered} more for a grade`;
}

const ago = (at: number | null, now: number | null) => (at !== null && now !== null ? timeAgo(new Date(at), new Date(now)) : null);

/** A mix's best and latest finished runs on this device ("Best 4/5 · 2 days ago"), or nothing. */
function mixLine(results: AttemptResult[] | undefined, now: number | null): string | null {
  if (!results?.length) return null;
  const best = results.reduce((b, r) => (r.right / r.total > b.right / b.total ? r : b));
  const when = ago(results[0].at, now);
  return `Best ${best.right}/${best.total}${when ? ` · last ${when}` : ""}`;
}

type Props = {
  /** The subjects that can ask questions now, in gradebook order. */
  subjects: QuizSubject[];
  book: Gradebook;
  history: QuizHistory;
  /** A paused, unfinished attempt: it takes over the next-up panel. */
  saved: QuizAttempt | null;
  ready: boolean;
  lessons: HubLessons;
  /** The quiz whose questions are loading, and the one that could not load. */
  busy: RunChoice | null;
  failed: RunChoice | null;
  onStart: (choice: RunChoice) => void;
  /** Start fetching an advanced quiz's banks (pointer over or focus on its row), so the start is quick. */
  onPrefetch: (choice: RunChoice) => void;
  onResume: () => void;
  /** Each lesson level's final quiz, listed in their own group and on the gradebook sheet. */
  finals?: FinalTrackInfo[];
};

/**
 * The quizzes hub, a sibling of the lessons hub: the quiz to take next (or
 * the paused one) with the page's one yellow button, a meter of graded
 * subjects, then the two sections as lanes of subjects on a rail in teaching
 * order, each a button that starts that quiz, with its mix under the rail;
 * then the gradebook sheet (the marker letters live only there). Graded
 * subjects are checked and light the rail between them; the suggested one
 * (practiseNext, as on the results screen) is lit. Progress comes from the
 * gradebook after hydration, so the panel and meter wait for it.
 */
export function QuizHub(props: Props) {
  const { subjects, book, history, saved, ready, lessons, busy, failed, onPrefetch, finals = [] } = props;
  const now = useNow();
  // Where the last start came from, so a load failure shows beside what was tapped.
  const [from, setFrom] = useState<"panel" | "row">("row");
  const onStart = (choice: RunChoice, where: "panel" | "row" = "row") => {
    setFrom(where);
    props.onStart(choice);
  };
  const panelFailed = failed !== null && !busy && from === "panel";
  const rowFailed = from === "row" && !busy ? failed : null;
  const hub = quizHubState(subjects, book);
  const started = hub.answered > 0;
  const iconFor = (id: QuizSubject) => lessons[id]?.[0]?.icon;
  const shared = {
    hub,
    ready,
    lessons,
    busy,
    failed: rowFailed,
    onStart,
    onPrefetch,
    iconFor,
  };

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
        {saved && ready ? (
          <PausedPanel attempt={saved} iconFor={iconFor} busy={busy} onResume={props.onResume} onStart={(c) => onStart(c, "panel")} />
        ) : (
          <NextUp {...shared} started={started} />
        )}
        <HubMeter
          ready={ready}
          // Nothing graded yet: how many subjects there are, not a score of zero.
          count={hub.graded === 0 ? hub.total : hub.graded}
          label={hub.graded === 0 ? `quiz subjects, each graded after ${QUIZ.minAnswers} answers` : `of ${hub.total} subjects graded`}
          rows={[
            ...hub.lanes.map((lane, t) => ({
              id: lane.section,
              href: `#quiz-${lane.section}`,
              label: sectionOf(lane.section).name,
              t,
              status: lane.graded === lane.total ? <MeterDone>All graded</MeterDone> : `${lane.graded} of ${lane.total} graded`,
              pips: lane.subjects.map((s) => ({
                id: s.id,
                lit: ready && s.grade.letter !== null,
                next: ready && s.id === hub.next.subject,
              })),
            })),
            {
              id: "gradebook",
              href: "#quiz-gradebook",
              label: "Your gradebook",
              t: 0,
              mark: <BookIcon size={18} />,
              status: `${hub.answered} ${hub.answered === 1 ? "answer" : "answers"}`,
            },
          ]}
        />
      </div>
      {panelFailed && <LoadFailed />}

      {/* Wide screens: Fundamentals on the left; the shorter Advanced lane and the gradebook share the right column, headers aligned. */}
      <div className="mt-14 grid gap-y-14 sm:mt-16 lg:grid-cols-2 lg:grid-rows-[auto_auto_1fr] lg:gap-x-8 lg:gap-y-0">
        {hub.lanes.map((lane, t) => (
          <SubjectLane
            key={lane.section}
            lane={lane}
            t={t}
            last={t === hub.lanes.length - 1}
            rows={t === 0 ? 3 : 2}
            history={history}
            now={now}
            started={started}
            {...shared}
          />
        ))}
        <Gradebook hub={hub} ready={ready} now={now} finals={finals} />
      </div>
      <FinalQuizzesGroup tracks={finals} />
      <HubLinks
        links={[
          {
            href: LESSONS_HREF,
            title: "Read a lesson",
            line: "Missed a question? Every lesson is there to read again.",
          },
          {
            href: "/cheat-sheet",
            title: "Open the cheat sheet",
            line: "Need to look something up? A map of the game screen, item recipes, traits and units.",
          },
        ]}
      />
    </>
  );
}

type Shared = Pick<Props, "ready" | "lessons" | "busy" | "failed" | "onPrefetch"> & {
  onStart: (choice: RunChoice, where?: "panel" | "row") => void;
  hub: ReturnType<typeof quizHubState>;
  iconFor: (id: QuizSubject) => LessonIconName | undefined;
};

function SubjectIcon({ icon, size, className }: { icon?: LessonIconName; size: number; className?: string }) {
  return icon ? <LessonIcon name={icon} size={size} className={className} /> : <span className="font-display text-base">?</span>;
}

/** "From lessons: Combine parts into finished items", one quiet link (a 44px target) to the lesson a subject's questions link to most. */
function FromLessons({ links, className = "" }: { links: HubLessons[QuizSubject]; className?: string }) {
  const lesson = links?.[0];
  if (!lesson) return null;
  return (
    <Link
      href={lesson.href}
      className={`group/from flex w-fit min-h-11 items-center py-2 text-base leading-snug text-ink-muted no-underline transition-colors duration-150 hover:text-ink ${className}`}
    >
      <span>
        From lessons: <span className="font-bold underline decoration-line-strong underline-offset-4 group-hover/from:decoration-ink">{lesson.title}</span>
      </span>
    </Link>
  );
}

/** The subject to practise next, big, with the one yellow Start button. */
function NextUp({ hub, ready, lessons, busy, onStart, onPrefetch, iconFor, started }: Shared & { started: boolean }) {
  const { lane: t, index, subject } = hub.next;
  const lane = hub.lanes[t];
  const s = subjectOf(subject);
  const look = lookOf(t);
  const loading = busy === subject;
  return (
    <NextPanel
      ready={ready}
      ground={t}
      srTitle={!started ? "Start here" : hub.allGraded ? "Practice your lowest grade" : "Your next quiz"}
      iconClass={`${look.tint} ${look.text}`}
      icon={<SubjectIcon icon={iconFor(subject)} size={40} className="sm:size-14" />}
      title={s.name}
      subtitle={hub.allGraded ? `${s.blurb} Every subject has a grade, and this one is your lowest right now.` : s.blurb}
    >
      <Button
        variant="advance"
        size="lg"
        className="w-full sm:w-auto"
        disabled={busy !== null}
        aria-busy={loading || undefined}
        onClick={() => onStart(subject, "panel")}
        onPointerEnter={() => onPrefetch(subject)}
        onFocus={() => onPrefetch(subject)}
      >
        {loading ? "Loading the questions…" : started ? "Start quiz" : "Start here"}
        {!loading && <span className="sr-only">: {s.name}</span>}
        <ArrowRightIcon size={20} />
      </Button>
      <p className="text-base font-bold text-ink-muted tabular">
        {sectionOf(lane.section).name} · Subject {index + 1} of {lane.total}
      </p>
      <FromLessons links={lessons[subject]} className="-mt-2 basis-full" />
    </NextPanel>
  );
}

/** A paused quiz takes the panel: carry on where it stopped, or start the same quiz over with new questions. */
function PausedPanel({
  attempt,
  iconFor,
  busy,
  onResume,
  onStart,
}: {
  attempt: QuizAttempt;
  iconFor: Shared["iconFor"];
  busy: RunChoice | null;
  onResume: () => void;
  onStart: (choice: RunChoice) => void;
}) {
  const { answered, total } = attemptScore(attempt);
  const section = choiceSection(attempt.choice);
  const t = SECTION_LANE[section];
  const look = lookOf(t);
  const mix = attempt.choice === "mixed" || attempt.choice === "mixed-advanced";
  return (
    <NextPanel
      ready
      ground={t}
      srTitle="Your quiz is waiting"
      iconClass={`${look.tint} ${look.text}`}
      icon={
        mix ? (
          <span className="font-display text-xl sm:text-3xl">Mix</span>
        ) : (
          <SubjectIcon icon={iconFor(attempt.choice as QuizSubject)} size={40} className="sm:size-14" />
        )
      }
      title={`Your ${choiceName(attempt.choice)} quiz is waiting`}
      subtitle={`${answered} of ${total} answered. Starting another quiz drops the rest of this one; the answers you gave still count.`}
    >
      <Button variant="advance" size="lg" className="w-full sm:w-auto" onClick={onResume}>
        Carry on
        <ArrowRightIcon size={20} />
      </Button>
      <Button variant="secondary" size="lg" className="w-full sm:w-auto" disabled={busy !== null} onClick={() => onStart(attempt.choice)}>
        {busy === attempt.choice ? "Loading the questions…" : "Start over"}
      </Button>
      <p className="text-base font-bold text-ink-muted tabular">
        {sectionOf(section).name} · Question {attempt.index + 1} of {total}
      </p>
    </NextPanel>
  );
}

/** One section: its heading on its own ground, its subjects on a rail (each starts its quiz), then its mix. */
function SubjectLane({
  lane,
  t,
  last,
  rows,
  history,
  now,
  started,
  hub,
  ready,
  lessons,
  busy,
  failed,
  onStart,
  onPrefetch,
  iconFor,
}: Shared & {
  lane: Lane;
  t: number;
  last: boolean;
  rows: 2 | 3;
  history: QuizHistory;
  now: number | null;
  started: boolean;
}) {
  const look = lookOf(t);
  const section = sectionOf(lane.section);
  const copy = LANE_COPY[lane.section];
  const current = t === hub.next.lane;
  const mix = MIX[lane.section];
  const graded = (s: HubSubject | undefined) => ready && s?.grade.letter != null;
  return (
    <HubLane
      id={`quiz-${lane.section}`}
      t={t}
      level={section.name}
      title={copy.title}
      description={section.blurb}
      needs={copy.needs}
      count={`${lane.graded} of ${lane.total} graded`}
      last={last}
      current={current && ready && !hub.allGraded}
      // The first lane spans the right column's lane and the gradebook under it, so its rows run on past the second lane's.
      className={`relative isolate scroll-mt-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:gap-x-8 lg:grid-cols-1 lg:grid-rows-subgrid ${rows === 3 ? "lg:row-span-3" : "lg:row-span-2"}`}
      groundClassName="-inset-x-3 top-0 -z-10 h-28 rounded-t-card md:right-auto md:w-[17rem] lg:-right-3 lg:w-auto"
    >
      <div className={`mt-6 md:mt-0 ${rows === 3 ? "lg:row-span-2" : ""}`}>
        <ol className="m-0 list-none p-0">
          {lane.subjects.map((s, i) => {
            const subject = subjectOf(s.id);
            const isDone = graded(s);
            const isNext = ready && s.id === hub.next.subject;
            const lit = isNext && current;
            const when = ago(s.lastAt, now);
            const line = progressLine(s) ?? (isDone && when ? `Last taken ${when}` : null);
            return (
              <li key={s.id} className="relative pb-2 last:pb-0">
                {i < lane.subjects.length - 1 && (
                  <RailSegment look={look} joined={isDone && graded(lane.subjects[i + 1])} delay={`${150 + t * 120 + i * 55}ms`} />
                )}
                <QuizRowButton look={look} lit={lit} choice={s.id} busy={busy} onStart={onStart} onPrefetch={onPrefetch}>
                  <RailNode look={look} lit={lit} done={isDone} next={isNext}>
                    <SubjectIcon icon={iconFor(s.id)} size={24} />
                  </RailNode>
                  <RowText
                    i={i}
                    look={look}
                    done={isDone}
                    doneLabel="Graded"
                    dim={false}
                    pill={lit ? (hub.allGraded ? "Lowest grade" : started ? "Up next" : "Start here") : undefined}
                    title={subject.name}
                    subtitle={subject.blurb}
                  >
                    {busy === s.id ? (
                      <span className="mt-1.5 block text-sm font-bold text-ink">Loading the questions…</span>
                    ) : (
                      ready &&
                      line && (
                        <span className="mt-1.5 block text-sm font-bold text-ink-muted tabular">
                          {line}
                          {!isDone && line && when && ` · ${when}`}
                        </span>
                      )
                    )}
                  </RowText>
                </QuizRowButton>
                {lit && <FromLessons links={lessons[s.id]} className="-mt-1 pl-[4.25rem]" />}
                {failed === s.id && <LoadFailed className="pl-[4.25rem]" />}
              </li>
            );
          })}
        </ol>
        {lane.subjects.length > 1 && (
          <div className="mt-4 border-t border-dashed border-line-strong/60 pt-4">
            <QuizRowButton look={look} lit={false} choice={mix.id} busy={busy} onStart={onStart} onPrefetch={onPrefetch}>
              <span
                aria-hidden="true"
                className={`ruled inline-flex size-12 items-center justify-center rounded-control bg-sunken font-display text-base ring-1 ring-line ${look.text}`}
              >
                Mix
              </span>
              <span className="min-w-0 py-1">
                <span className="block text-lg leading-tight font-extrabold text-ink">{mix.name}</span>
                <span className="mt-0.5 block text-base leading-snug text-ink-muted">{mix.blurb(lane.subjects.length)}</span>
                {busy === mix.id ? (
                  <span className="mt-1.5 block text-sm font-bold text-ink">Loading the questions…</span>
                ) : (
                  ready &&
                  mixLine(history.results[mix.id], now) && (
                    <span className="mt-1.5 block text-sm font-bold text-ink-muted tabular">{mixLine(history.results[mix.id], now)}</span>
                  )
                )}
              </span>
            </QuizRowButton>
            {failed === mix.id && <LoadFailed className="pl-[4.25rem]" />}
          </div>
        )}
      </div>
    </HubLane>
  );
}

/** A row that starts its quiz: the rail row's look as a button. */
function QuizRowButton({
  look,
  lit,
  choice,
  busy,
  onStart,
  onPrefetch,
  children,
}: {
  look: LaneLook;
  lit: boolean;
  choice: RunChoice;
  busy: RunChoice | null;
  onStart: (choice: RunChoice) => void;
  onPrefetch: (choice: RunChoice) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={lit ? "step" : undefined}
      aria-busy={busy === choice || undefined}
      onClick={() => onStart(choice)}
      onPointerEnter={() => onPrefetch(choice)}
      onFocus={() => onPrefetch(choice)}
      className={`${railRowClass(look, lit)} relative w-full cursor-pointer pr-11 text-left`}
    >
      <span className="sr-only">Start quiz: </span>
      {children}
      {/* The start cue: a row starts its quiz, it does not open a page about it. */}
      <span
        aria-hidden="true"
        className={`absolute top-1/2 right-3 -translate-y-1/2 transition-[translate,color] duration-150 ease-snap group-hover:translate-x-0.5 group-hover:text-ink group-focus-visible:text-ink ${
          lit ? look.text : "text-ink-muted"
        }`}
      >
        <ArrowRightIcon size={20} />
      </span>
    </button>
  );
}

/** Every subject's grade on one sheet: the teacher's marker letter, its word and share right, "try this next!" on the suggested one. */
function Gradebook({ hub, ready, now, finals }: { hub: ReturnType<typeof quizHubState>; ready: boolean; now: number | null; finals: FinalTrackInfo[] }) {
  let index = 0;
  return (
    <Sheet id="quiz-gradebook" aria-labelledby="quiz-gradebook-title" className="scroll-mt-6 self-start p-5 sm:p-7 lg:col-start-2 lg:row-start-3 lg:mt-14">
      <h2 id="quiz-gradebook-title" className="text-2xl leading-tight">
        Your gradebook
      </h2>
      <p className="mt-1.5 max-w-prose text-base leading-snug text-ink-muted">
        Your last {QUIZ.windowSize} answers in each subject count, and a letter shows after {QUIZ.minAnswers}.
      </p>
      {!ready ? null : hub.answered === 0 ? (
        <p className="mt-5 max-w-prose text-base leading-snug font-bold text-ink">Nothing here yet. Take any quiz and its subject joins your gradebook.</p>
      ) : (
        hub.lanes.map((lane, t) => {
          const taken = lane.subjects.filter((s) => s.grade.answered > 0);
          const waiting = lane.subjects.filter((s) => s.grade.answered === 0).map((s) => subjectOf(s.id).name);
          return (
            <div key={lane.section} className="mt-5">
              <h3 className={`text-base font-bold ${lookOf(t).text}`}>{sectionOf(lane.section).name}</h3>
              {taken.length > 0 && (
                <ul className="m-0 mt-1 list-none divide-y divide-line p-0">
                  {taken.map((s) => {
                    const { grade } = s;
                    const when = ago(s.lastAt, now);
                    return (
                      <li key={s.id} className="flex items-center gap-3 py-2.5">
                        <MarkerGrade letter={grade.letter} index={index++} label={false} />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-base leading-tight font-extrabold">{subjectOf(s.id).name}</span>
                            {ready && s.id === hub.next.subject && <span className="font-hand text-lg leading-tight text-marker">try this next!</span>}
                          </span>
                          <span className="mt-0.5 block text-sm text-ink-muted">
                            {grade.letter ? (
                              <>
                                <span className="font-bold text-ink">{LETTER_LABELS[grade.letter]}</span>
                                <span className="sr-only"> (quiz grade {grade.letter})</span> · {grade.correct} of {grade.answered} right
                              </>
                            ) : (
                              `${grade.correct} of ${grade.answered} right · ${QUIZ.minAnswers - grade.answered} more for a grade`
                            )}
                            {when && ` · ${when}`}
                          </span>
                          <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-sunken">
                            <span
                              className={`block h-full origin-left animate-fill rounded-full ${grade.letter ? LETTER_FILL[grade.letter] : "bg-accent"}`}
                              style={{
                                width: `${Math.max((grade.share ?? 0) * 100, 4)}%`,
                              }}
                            />
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {waiting.length > 0 && <p className="mt-1.5 text-sm leading-snug text-ink-muted">Not taken yet: {listWords(waiting)}.</p>}
            </div>
          );
        })
      )}
      <FinalGradebookRows tracks={finals} />
      <p className="mt-5 max-w-prose text-base leading-snug text-ink-muted">
        Quiz grades are private and never compared with anyone. They are separate from coaching grades, which are part of Riot-powered coaching for invited
        testers.
      </p>
    </Sheet>
  );
}

/** Shown when the advanced questions could not be fetched. */
export function LoadFailed({ className = "" }: { className?: string }) {
  return (
    <p role="alert" className={`mt-2 text-base font-bold text-retry ${className}`}>
      We couldn&apos;t load those questions. Check your connection and try again.
    </p>
  );
}
