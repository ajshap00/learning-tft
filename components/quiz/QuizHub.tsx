"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { LaneGround } from "@/components/hub/Hub";
import { HubLinks } from "@/components/hub/HubLinks";
import { lookOf, type LaneLook } from "@/components/hub/looks";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon } from "@/components/lesson/icons";
import { useProgress } from "@/components/lesson/useProgress";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { LETTER_FILL, MarkerGrade } from "@/components/paper/MarkerGrade";
import { Sheet } from "@/components/paper/Sheet";
import { Button } from "@/components/ui/Button";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { listWords, timeAgo } from "@/lib/format";
import { isCompleted } from "@/lib/lessons/progress";
import { LESSONS_HREF, TRACK_IDS, type LessonIconName, type TrackId } from "@/lib/lessons/types";
import { attemptScore, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceSection, choiceTrack, isMix, type RunChoice } from "@/lib/quizzes/bank";
import type { Gradebook } from "@/lib/quizzes/gradebook";
import type { AttemptResult, QuizHistory } from "@/lib/quizzes/history";
import { quizHubState, type HubLane as Lane, type HubSubject } from "@/lib/quizzes/hub";
import { QUIZ_SUBJECTS, TRACK_MIX, type QuizSubject } from "@/lib/quizzes/types";
import { deviceStore, useDeviceRaw, useHydrated, useNow } from "./deviceStore";
import { FinalQuizzesGroup, type FinalTrackInfo } from "./final/FinalQuizzes";

/** Each subject's lesson icon (the icon of the lesson its questions link to most). */
export type SubjectIcons = Partial<Record<QuizSubject, LessonIconName>>;

/** A lesson track as the quizzes page shows it: its level, title and "best after" line, and its lessons for the final quiz. */
export type QuizTrackInfo = FinalTrackInfo & { title: string; needs?: string };

/** A quiz's name: the subject's, or "Mixed" for a track's mix (its level tag says which). */
export function choiceName(choice: RunChoice): string {
  if (isMix(choice)) return "Mixed";
  return QUIZ_SUBJECTS.find((s) => s.id === choice)?.name ?? choice;
}

const subjectOf = (id: QuizSubject) => QUIZ_SUBJECTS.find((s) => s.id === id)!;
/** A track's lane look, the same as on /lessons. */
const trackLook = (track: TrackId) => lookOf(TRACK_IDS.indexOf(track));
const ago = (at: number | null, now: number | null) => (at !== null && now !== null ? timeAgo(new Date(at), new Date(now)) : null);

/** A quiz's level as a small tag in its track's colour ("Intermediate"), on a run, its results and the waiting quiz. */
export function LevelTag({ choice, tracks }: { choice: RunChoice; tracks: readonly QuizTrackInfo[] }) {
  const track = choiceTrack(choice);
  const look = trackLook(track);
  return (
    <span className={`mr-1 inline-block shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${look.tint} ${look.text}`}>
      {tracks.find((t) => t.id === track)?.level ?? track}
      <span className="sr-only">:</span>
    </span>
  );
}

/** A mix's best and latest finished runs on this device ("Best 4/5 · last 2 days ago"), or nothing. */
function mixLine(results: AttemptResult[] | undefined, now: number | null): string | null {
  if (!results?.length) return null;
  const best = results.reduce((b, r) => (r.right / r.total > b.right / b.total ? r : b));
  const when = ago(results[0].at, now);
  return `Best ${best.right}/${best.total}${when ? ` · last ${when}` : ""}`;
}

/** Subject names as one list; an Oxford comma only when the last name has its own "and" ("gold, and health and spending"), as the style guide allows. */
function subjectList(names: string[]): string {
  if (names.length < 3 || !names[names.length - 1].includes(" and ")) return listWords(names);
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/** A subject row's line: "2 more for a grade" on the way to a letter, "A, Strong" after, with when it was last taken (the full count is on the gradebook). */
function subjectLine({ grade, lastAt }: HubSubject, now: number | null): string | null {
  if (grade.answered === 0) return null;
  const when = ago(lastAt, now);
  const what = grade.letter ? `${grade.letter}, ${LETTER_LABELS[grade.letter]}` : `${QUIZ.minAnswers - grade.answered} more for a grade`;
  return when ? `${what} · ${when}` : what;
}

/** Which sections of the page are open, as pressed on this device (key: a track id or "gradebook"). */
const openStore = deviceStore("learning-tft:quiz-sections:v1");

function parseOpen(raw: string | null): Record<string, boolean> {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter((e): e is [string, boolean] => typeof e[1] === "boolean"));
  } catch {
    return {};
  }
}

/**
 * The page's open-and-close state. By default only the player's current track
 * is open (the first with lessons left, from lesson progress; Fundamentals for
 * a new player; Advanced once every lesson is done) and the gradebook is
 * closed; a press is kept on this device. Until mount (server render and
 * hydration) the first track is open and nothing stored applies, so nothing
 * flashes for a new player.
 */
function useOpenSections(tracks: readonly QuizTrackInfo[]) {
  const mounted = useHydrated();
  const { progress, ready: progressReady } = useProgress();
  const raw = useDeviceRaw(openStore);
  const stored = useMemo(() => parseOpen(raw), [raw]);
  const current = useMemo(() => {
    if (!mounted || !progressReady) return tracks[0]?.id;
    return (tracks.find((t) => t.lessonIds.some((id) => !isCompleted(progress, id))) ?? tracks[tracks.length - 1])?.id;
  }, [mounted, progressReady, progress, tracks]);
  const isOpen = (id: string) => (mounted && id in stored ? stored[id] : id === current);
  const toggle = (id: string) => {
    openStore.write(JSON.stringify({ ...parseOpen(openStore.read()), [id]: !isOpen(id) }));
  };
  return { isOpen, toggle };
}

type Props = {
  /** The subjects that can ask questions now, in gradebook order. */
  subjects: QuizSubject[];
  book: Gradebook;
  history: QuizHistory;
  /** A paused, unfinished attempt: shown first, to carry on. */
  saved: QuizAttempt | null;
  ready: boolean;
  icons: SubjectIcons;
  /** The lesson tracks in course order: a practice section and a final quiz each. */
  tracks: QuizTrackInfo[];
  /** The quiz whose questions are loading, and the one that could not load. */
  busy: RunChoice | null;
  failed: RunChoice | null;
  onStart: (choice: RunChoice) => void;
  /** Start fetching the banks a choice needs (pointer over or focus on its button), so the start is quick. */
  onPrefetch: (choice: RunChoice) => void;
  onResume: () => void;
};

/**
 * The quizzes home, in four parts: a paused quiz to carry on (only when there
 * is one), then practice by lesson track (each track's mixed quiz as its one
 * big button, its subjects as smaller buttons), then the final quizzes, then
 * the gradebook with how grades work folded under it. Every start is one
 * press on one button; nothing else on the page starts the same quiz.
 * Progress comes from the gradebook after hydration, so lines wait for it.
 */
export function QuizHub(props: Props) {
  const { subjects, book, history, saved, ready, icons, tracks, busy, failed, onPrefetch } = props;
  const now = useNow();
  // Where the last start came from, so a load failure shows beside what was pressed.
  const [from, setFrom] = useState<"banner" | "track">("track");
  const onStart = (choice: RunChoice, where: "banner" | "track" = "track") => {
    setFrom(where);
    props.onStart(choice);
  };
  const shownFailed = busy ? null : failed;
  const hub = quizHubState(subjects, book);
  const started = hub.answered > 0;
  const { isOpen, toggle } = useOpenSections(tracks);

  return (
    <>
      {saved && ready && (
        <PausedBanner
          attempt={saved}
          tracks={tracks}
          busy={busy}
          failed={from === "banner" ? shownFailed : null}
          onResume={props.onResume}
          onStart={(c) => onStart(c, "banner")}
        />
      )}
      <div className={saved && ready ? "mt-8" : ""}>
        {tracks.map((track, t) => (
          <TrackPractice
            key={track.id}
            track={track}
            open={isOpen(track.id)}
            onToggle={() => toggle(track.id)}
            lane={hub.lanes.find((l) => l.track === track.id)}
            next={
              ready && started
                ? {
                    subject: hub.next.subject,
                    pill: hub.allGraded ? "Lowest grade" : "Up next",
                  }
                : null
            }
            startHere={ready && !started && t === 0}
            history={history}
            now={now}
            ready={ready}
            icons={icons}
            busy={busy}
            failed={from === "track" ? shownFailed : null}
            onStart={(c) => onStart(c, "track")}
            onPrefetch={onPrefetch}
          />
        ))}
      </div>
      <FinalQuizzesGroup tracks={tracks} />
      <GradebookPart hub={hub} ready={ready} now={now} tracks={tracks} open={isOpen("gradebook")} onToggle={() => toggle("gradebook")} />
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

/** A track's start button: filled in the track's colour with a darker key edge, pressed in on click. A link with `href`. */
function TrackButton({
  look,
  href,
  disabled = false,
  className = "",
  children,
  ...rest
}: {
  look: LaneLook;
  href?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  onPointerEnter?: () => void;
  onFocus?: () => void;
  "aria-busy"?: boolean;
}) {
  const cls = `inline-flex min-h-14 select-none items-center justify-center gap-2.5 rounded-control px-6 py-3 text-lg leading-tight font-bold no-underline transition-[translate,box-shadow,filter] duration-150 ease-snap ${
    disabled
      ? "cursor-not-allowed border-2 border-line-strong bg-sunken text-ink-muted"
      : `cursor-pointer ${look.bg} text-on-accent shadow-[0_4px_0_0_var(--key)] hover:brightness-110 active:translate-y-1 active:shadow-none`
  } ${className}`;
  const style = {
    "--key": `color-mix(in srgb, ${look.color} 50%, black)`,
  } as CSSProperties;
  if (href) {
    return (
      <Link href={href} className={cls} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" disabled={disabled} className={cls} style={style} {...rest}>
      {children}
    </button>
  );
}

/** A paused quiz, first on the page: carry on where it stopped, or start the same quiz over with new questions. */
function PausedBanner({
  attempt,
  tracks,
  busy,
  failed,
  onResume,
  onStart,
}: {
  attempt: QuizAttempt;
  tracks: readonly QuizTrackInfo[];
  busy: RunChoice | null;
  failed: RunChoice | null;
  onResume: () => void;
  onStart: (choice: RunChoice) => void;
}) {
  const { answered, total } = attemptScore(attempt);
  const t = TRACK_IDS.indexOf(choiceTrack(attempt.choice));
  const name = isMix(attempt.choice) ? "mixed" : choiceName(attempt.choice);
  return (
    <section aria-labelledby="quiz-paused-title" className="relative isolate animate-rise overflow-hidden rounded-card bg-raised p-5 shadow-lift sm:p-6">
      <LaneGround t={t} strong className="inset-0 -z-10" fade="120deg, black, transparent 40%" />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="min-w-0">
          <LevelTag choice={attempt.choice} tracks={tracks} />
          <h2 id="quiz-paused-title" className="mt-2 text-2xl leading-tight font-extrabold">
            Your {name} quiz is waiting
          </h2>
          <p className="mt-1 max-w-prose text-base leading-snug text-ink-muted">
            {answered} of {total} answered. Starting another quiz drops the rest of this one; the answers you gave still count.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <Button size="lg" className="w-full sm:w-auto" onClick={onResume}>
            Carry on
            <ArrowRightIcon size={20} />
          </Button>
          <Button variant="secondary" size="lg" className="w-full sm:w-auto" disabled={busy !== null} onClick={() => onStart(attempt.choice)}>
            {busy === attempt.choice ? "Loading the questions…" : "Start over"}
          </Button>
        </div>
      </div>
      {failed && <LoadFailed />}
    </section>
  );
}

/**
 * One lesson track's practice, folded to a single header row: its number and
 * level in the track colour, a short status, its mixed quiz as the one big
 * button (the only subject's quiz when it has one) and an open-and-close
 * chevron (the whole header toggles, except the start button). Open, it shows
 * the track title, what its quizzes cover, the "best after" line and each
 * subject as a smaller button that starts that subject's quiz.
 */
function TrackPractice({
  track,
  open,
  onToggle,
  startHere,
  lane,
  next,
  history,
  now,
  ready,
  icons,
  busy,
  failed,
  onStart,
  onPrefetch,
}: {
  track: QuizTrackInfo;
  open: boolean;
  onToggle: () => void;
  /** A new player: the first track says "Start here". */
  startHere: boolean;
  lane: Lane | undefined;
  /** The suggested subject (practiseNext) and its pill, once the gradebook has loaded. */
  next: { subject: QuizSubject; pill: string } | null;
  history: QuizHistory;
  now: number | null;
  ready: boolean;
  icons: SubjectIcons;
  busy: RunChoice | null;
  failed: RunChoice | null;
  onStart: (choice: RunChoice) => void;
  onPrefetch: (choice: RunChoice) => void;
}) {
  const t = TRACK_IDS.indexOf(track.id);
  const look = lookOf(t);
  const list = lane?.subjects ?? [];
  const names = list.map((s) => subjectOf(s.id).name.toLowerCase());
  // One subject: its own quiz is the big button and there is nothing to mix.
  const main: RunChoice | null = list.length > 1 ? TRACK_MIX[track.id] : (list[0]?.id ?? null);
  const loading = main !== null && busy === main;
  const line = main && isMix(main) ? mixLine(history.results[main], now) : null;
  const failedHere = failed !== null && choiceTrack(failed) === track.id ? failed : null;
  const id = `quiz-${track.id}`;
  const graded = lane?.graded ?? 0;
  const status =
    list.length === 0
      ? "No practice questions yet"
      : ready && graded > 0
        ? `${graded} of ${list.length} graded`
        : `${list.length} ${list.length === 1 ? "subject" : "subjects"}`;

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative isolate scroll-mt-6 border-t border-line first:border-t-0">
      <LaneGround t={t} strong={open} className="-inset-x-4 top-0 -z-10 h-28 rounded-t-card" />
      <header className="relative flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
        <h2 id={`${id}-title`} className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden="true"
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-control font-display text-xl shadow-card ${look.tint} ${look.text}`}
          >
            {t + 1}
          </span>
          <span className="min-w-0">
            <span className={`block font-display text-2xl leading-none font-normal ${look.text}`}>{track.level}</span>
            <span className="mt-1 block text-base leading-snug font-bold text-ink-muted tabular">
              {status}
              {startHere && <span className={look.text}> · Start here</span>}
            </span>
          </span>
        </h2>
        {main && (
          <TrackButton
            look={look}
            className="relative z-10 order-last w-full sm:order-none sm:w-auto"
            disabled={busy !== null}
            aria-busy={loading || undefined}
            onClick={() => onStart(main)}
            onPointerEnter={() => onPrefetch(main)}
            onFocus={() => onPrefetch(main)}
          >
            {loading ? "Loading the questions…" : isMix(main) ? "Start a mixed quiz" : `Start the ${choiceName(main)} quiz`}
            {!loading && <span className="sr-only">: {track.level}</span>}
            {!loading && <ArrowRightIcon size={20} />}
          </TrackButton>
        )}
        {/* The whole header opens and closes the track (the button's hit area covers it; the start button sits above). */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          aria-labelledby={`${id}-title`}
          onClick={onToggle}
          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors duration-150 after:absolute after:inset-0 after:rounded-card after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-solid"
        >
          <ChevronDownIcon size={22} className={`transition-transform duration-200 ease-snap ${open ? "rotate-180" : ""}`} />
        </button>
        {failedHere !== null && failedHere === main && <LoadFailed className="order-last basis-full" />}
      </header>
      <div id={`${id}-body`} hidden={!open} className="pb-8">
        <p className="max-w-prose text-base leading-relaxed text-ink-muted">
          <span className="font-bold text-ink">{track.title}.</span>
          {names.length > 0 && ` Covers ${subjectList(names)}.`} {track.needs}
        </p>
        {main && (
          <p className="mt-1 text-base leading-snug text-ink-muted tabular">
            The mixed quiz: {QUIZ.questionsPerRun} questions
            {isMix(main) ? ` from all ${list.length} subjects${choiceSection(main) === "advanced" ? ", easiest first" : ""}` : ""}
            {ready && line && <span className="font-bold"> · {line}</span>}
          </p>
        )}
        {list.length === 0 && (
          <p className="mt-3 max-w-prose text-base leading-snug text-ink">
            No practice questions for this level yet. Its{" "}
            <Link href={`/lessons/${track.id}`} className="font-bold text-primary underline underline-offset-4 hover:text-ink">
              lessons
            </Link>{" "}
            are ready, and its final quiz is below.
          </p>
        )}
        {list.length > 1 && (
          <>
            <h3 className="mt-5 text-base font-bold text-ink-muted">
              Or practice one subject
              <span className="sr-only"> from {track.level}</span>
            </h3>
            <ul className="m-0 mt-2 grid list-none gap-x-4 gap-y-1 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((s) => (
                <li key={s.id}>
                  <SubjectButton
                    subject={s}
                    look={look}
                    icon={icons[s.id]}
                    pill={next?.subject === s.id ? next.pill : undefined}
                    line={ready ? subjectLine(s, now) : null}
                    graded={ready && s.grade.letter !== null}
                    busy={busy}
                    onStart={onStart}
                    onPrefetch={onPrefetch}
                  />
                  {failedHere === s.id && <LoadFailed className="pl-14" />}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

/** One subject's quiz as a row button: icon tile, name, blurb and progress, a trailing arrow. */
function SubjectButton({
  subject,
  look,
  icon,
  pill,
  line,
  graded,
  busy,
  onStart,
  onPrefetch,
}: {
  subject: HubSubject;
  look: LaneLook;
  icon?: LessonIconName;
  pill?: string;
  line: string | null;
  graded: boolean;
  busy: RunChoice | null;
  onStart: (choice: RunChoice) => void;
  onPrefetch: (choice: RunChoice) => void;
}) {
  const { name, blurb } = subjectOf(subject.id);
  const loading = busy === subject.id;
  return (
    <button
      type="button"
      aria-busy={loading || undefined}
      disabled={busy !== null && !loading}
      onClick={() => onStart(subject.id)}
      onPointerEnter={() => onPrefetch(subject.id)}
      onFocus={() => onPrefetch(subject.id)}
      className="group grid min-h-14 w-full cursor-pointer grid-cols-[2.75rem_minmax(0,1fr)_1.25rem] items-start gap-x-3 rounded-control p-2 text-left text-ink transition-[background-color,translate] duration-150 ease-snap hover:translate-x-0.5 hover:bg-surface disabled:cursor-wait aria-busy:bg-surface"
    >
      <span className="relative mt-0.5">
        <span
          aria-hidden="true"
          className={`inline-flex size-11 items-center justify-center rounded-control transition-colors duration-150 ${
            graded ? `${look.tint} ${look.text}` : `bg-sunken text-ink-muted ring-1 ring-line ${look.hoverText}`
          }`}
        >
          {icon ? <LessonIcon name={icon} size={22} /> : <span className="font-display text-base">?</span>}
        </span>
        {graded && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-paper"
          >
            <CheckIcon size={11} />
          </span>
        )}
      </span>
      <span className="min-w-0 py-0.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-lg leading-tight font-extrabold">
            <span className="sr-only">Start quiz: </span>
            {name}
          </span>
          {pill && <span className={`rounded-full px-2 py-0.5 text-sm leading-tight font-bold text-on-accent ${look.bg}`}>{pill}</span>}
        </span>
        <span className="mt-0.5 block text-base leading-snug text-ink-muted">{blurb}</span>
        {loading ? (
          <span className="mt-1 block text-sm font-bold text-ink">Loading the questions…</span>
        ) : (
          line && <span className={`mt-1 flex items-center gap-1 text-sm font-bold tabular ${graded ? "text-correct" : "text-ink-muted"}`}>{line}</span>
        )}
      </span>
      <span
        aria-hidden="true"
        className="mt-3 text-ink-muted transition-[translate,color] duration-150 ease-snap group-hover:translate-x-0.5 group-hover:text-ink group-focus-visible:text-ink"
      >
        <ArrowRightIcon size={20} />
      </span>
    </button>
  );
}

/**
 * Every subject's grade on one sheet, folded by default to its header and a
 * one-line summary; open, a column per track from `lg`, then how grades work,
 * folded again.
 */
function GradebookPart({
  hub,
  ready,
  now,
  tracks,
  open,
  onToggle,
}: {
  hub: ReturnType<typeof quizHubState>;
  ready: boolean;
  now: number | null;
  tracks: readonly QuizTrackInfo[];
  open: boolean;
  onToggle: () => void;
}) {
  let index = 0;
  const summary = !ready
    ? ""
    : hub.answered === 0
      ? "Nothing yet"
      : `${hub.graded} of ${hub.total} subjects graded · ${hub.answered} ${hub.answered === 1 ? "answer" : "answers"}`;
  return (
    <div className="mt-8">
      <Sheet id="quiz-gradebook" aria-labelledby="quiz-gradebook-title" className="scroll-mt-6 px-5 sm:px-7">
        <header className="relative flex items-center gap-4 py-4">
          <h2 id="quiz-gradebook-title" className="min-w-0 flex-1 text-2xl leading-tight">
            Your gradebook
            <span className="mt-1 block min-h-6 font-sans text-base leading-snug font-bold text-ink-muted tabular">{summary}</span>
          </h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="quiz-gradebook-body"
            aria-labelledby="quiz-gradebook-title"
            onClick={onToggle}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors duration-150 after:absolute after:inset-0 after:rounded-card after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-solid"
          >
            <ChevronDownIcon size={22} className={`transition-transform duration-200 ease-snap ${open ? "rotate-180" : ""}`} />
          </button>
        </header>
        <div id="quiz-gradebook-body" hidden={!open} className="pb-5 sm:pb-7">
          {!ready ? null : hub.answered === 0 ? (
            <p className="max-w-prose text-base leading-snug font-bold text-ink">Nothing here yet. Take any quiz and its subject joins your gradebook.</p>
          ) : (
            <div className="grid gap-x-10 lg:grid-cols-3">
              {hub.lanes.map((lane) => {
                const taken = lane.subjects.filter((s) => s.grade.answered > 0);
                const waiting = lane.subjects.filter((s) => s.grade.answered === 0).map((s) => subjectOf(s.id).name);
                return (
                  <div key={lane.track} className="mt-4">
                    <h3 className={`text-base font-bold ${trackLook(lane.track).text}`}>{tracks.find((t) => t.id === lane.track)?.level ?? lane.track}</h3>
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
                                  {s.id === hub.next.subject && <span className="font-hand text-lg leading-tight text-marker">try this next!</span>}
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
              })}
            </div>
          )}
          <details className="group mt-4 max-w-prose">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control text-base font-bold text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
              <ArrowRightIcon size={16} className="transition-transform duration-150 group-open:rotate-90" />
              How quiz grades work
            </summary>
            <div className="mt-1 grid gap-2 pb-2 pl-6 text-base leading-snug text-ink-muted">
              <p>
                Your last {QUIZ.windowSize} answers in each subject count, so older misses fade out. A letter shows after {QUIZ.minAnswers} answers. A mixed
                quiz&apos;s answers count toward each subject it asked.
              </p>
              <p>Each quiz&apos;s last {QUIZ_SELECTION.resultsKept} scores are kept in this browser, for its best and latest.</p>
              <p>
                Quiz grades are private and never compared with anyone. They are separate from coaching grades, which are part of Riot-powered coaching for
                invited testers.
              </p>
            </div>
          </details>
        </div>
      </Sheet>
    </div>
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
