"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LaneGround } from "@/components/hub/Hub";
import { MeterDone, ProgressBar } from "@/components/hub/Hub";
import { HubLinks } from "@/components/hub/HubLinks";
import { lookOf, type LaneLook } from "@/components/hub/looks";
import { ArrowRightIcon, BookIcon, CheckIcon, ChevronDownIcon, RetryIcon, SheetIcon } from "@/components/lesson/icons";
import { useProgress } from "@/components/lesson/useProgress";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { paperLinkClass } from "@/components/paper/links";
import { Sheet } from "@/components/paper/Sheet";
import { SheetFigure } from "@/components/paper/SheetFigure";
import { SubjectMark } from "@/components/paper/SubjectMark";
import { SubjectRow, type SheetSubject } from "@/components/paper/SubjectRow";
import { Button } from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Collapse";
import { QUIZ, QUIZ_SELECTION } from "@/config/quiz";
import { LETTER_LABELS } from "@/content/grading";
import { listWords, timeAgo } from "@/lib/format";
import { hubState, levelProgress } from "@/lib/lessons/hub";
import { isCompleted } from "@/lib/lessons/progress";
import { LESSONS_HREF, TRACK_IDS, type LessonIconName, type TrackId } from "@/lib/lessons/types";
import { attemptScore, type QuizAttempt } from "@/lib/quizzes/attempt";
import { choiceSection, choiceTrack, isMix, type RunChoice } from "@/lib/quizzes/bank";
import { gradeBarScore, needsReview, type Gradebook } from "@/lib/quizzes/gradebook";
import type { AttemptResult, QuizHistory } from "@/lib/quizzes/history";
import { gradebookSummary, quizHubState, type HubLane as Lane, type HubSubject, type ReviewLessons } from "@/lib/quizzes/hub";
import { recentTrend, trendWords } from "@/lib/quizzes/review";
import { QUIZ_SUBJECTS, TRACK_MIX, type QuizSubject } from "@/lib/quizzes/types";
import { deviceStore, useDeviceRaw, useHydrated, useNow } from "./deviceStore";
import { GRADEBOOK_ID, setLocationHash, useLocationHash } from "./locationHash";
import { ReadAgain } from "./ReadAgain";
import { FinalQuizzesGroup, type FinalTrackInfo } from "./final/FinalQuizzes";

/** The learning report card on Profile, which links here (to #quiz-gradebook) in turn. */
const REPORT_HREF = "/matches#learning-report";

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
  const set = (id: string, open: boolean) => {
    openStore.write(JSON.stringify({ ...parseOpen(openStore.read()), [id]: open }));
  };
  const toggle = (id: string) => set(id, !isOpen(id));
  /** The default sections are known (after mount and lesson progress), so the layout above the gradebook has settled. */
  const settled = mounted && progressReady;
  return { isOpen, set, toggle, settled, current, progress };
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
  /** Each subject's lesson to read again, linked under a "Getting there" or "Room to grow" grade. */
  reviewLessons: ReviewLessons;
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
 * press on one button; the gradebook's "Practice" buttons start the same
 * subject quizzes as the tracks, for a player reading their grades.
 * Progress comes from the gradebook after hydration, so lines wait for it.
 */
export function QuizHub(props: Props) {
  const { subjects, book, history, saved, ready, icons, reviewLessons, tracks, busy, failed, onPrefetch } = props;
  const now = useNow();
  // Where the last start came from, so a load failure shows beside what was pressed.
  const [from, setFrom] = useState<"banner" | "track" | "gradebook">("track");
  const onStart = (choice: RunChoice, where: "banner" | "track" | "gradebook" = "track") => {
    setFrom(where);
    props.onStart(choice);
  };
  const shownFailed = busy ? null : failed;
  const hub = quizHubState(subjects, book);
  const started = hub.answered > 0;
  const { isOpen, set, toggle, settled, current, progress } = useOpenSections(tracks);
  // Each level's lessons done (what opens its final quiz), for its meter; the recommended level is the open-by-default one, unless it is complete.
  const lessonHub = hubState(
    tracks.map((t) => ({ id: t.id, lessonIds: t.lessonIds })),
    progress,
  );
  // Opened at #quiz-gradebook: the gradebook opens over a stored "closed" and comes into view once the page has settled.
  const hashOpen = useLocationHash() === GRADEBOOK_ID;
  const gradebookOpen = hashOpen || isOpen("gradebook");
  const scrolled = useRef(false);
  useEffect(() => {
    if (!hashOpen) {
      scrolled.current = false;
      return;
    }
    if (!ready || !settled || scrolled.current) return;
    scrolled.current = true;
    // Focus goes to the gradebook's toggle too, so keyboard and screen reader users land where the page scrolled (the results they came from are gone).
    requestAnimationFrame(() => {
      document.getElementById(GRADEBOOK_ID)?.scrollIntoView({ block: "start" });
      document.querySelector<HTMLElement>('[aria-controls="quiz-gradebook-body"]')?.focus({ preventScroll: true });
    });
  }, [hashOpen, ready, settled]);
  /** The chevron: closing a gradebook the hash opened drops the hash and keeps it closed. */
  const toggleGradebook = () => {
    if (hashOpen) {
      setLocationHash(null);
      set("gradebook", false);
    } else toggle("gradebook");
  };

  return (
    <>
      {/* The banner is known only once this browser's storage is read, so it grows in rather than pushing the page down at once. */}
      <Collapse open={Boolean(saved && ready)} className="pb-8">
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
      </Collapse>
      <div className="grid gap-3">
        {tracks.map((track, t) => {
          const level = levelProgress(lessonHub.tracks[t]);
          const recommended = settled && track.id === current && level.state !== "complete";
          return (
          <TrackPractice
            key={track.id}
            track={track}
            pill={recommended ? "Up next" : null}
            open={isOpen(track.id)}
            instant={!settled}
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
            history={history}
            now={now}
            ready={ready}
            icons={icons}
            busy={busy}
            failed={from === "track" ? shownFailed : null}
            onStart={(c) => onStart(c, "track")}
            onPrefetch={onPrefetch}
          />
          );
        })}
      </div>
      <FinalQuizzesGroup tracks={tracks} />
      <GradebookPart
        hub={hub}
        history={history}
        reviewLessons={reviewLessons}
        ready={ready}
        now={now}
        tracks={tracks}
        open={gradebookOpen}
        instant={hashOpen}
        busy={busy}
        failed={from === "gradebook" ? shownFailed : null}
        onToggle={toggleGradebook}
        onStart={(c) => onStart(c, "gradebook")}
      />
      <HubLinks
        links={[
          {
            href: LESSONS_HREF,
            title: "Read a lesson",
            line: "Missed a question? Every lesson is there to read again.",
            icon: <BookIcon size={20} />,
          },
          {
            href: "/cheat-sheet",
            title: "Open the cheat sheet",
            line: "Look something up: the game screen, item recipes, traits and units.",
            icon: <SheetIcon size={20} />,
          },
        ]}
      />
    </>
  );
}

/**
 * A track's start button, the same width in every level row so the three line up: one quiet style for every
 * level (the site's secondary press look), with the level's colour only as an edge on its left side, so the
 * colour names the level and never reads as a status. Pressed in on click. A link with `href`.
 */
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
  const cls = `inline-flex min-h-14 select-none items-center justify-center gap-2.5 rounded-control border-2 border-l-[6px] px-5 py-3 text-lg leading-tight font-bold no-underline transition-[translate,box-shadow,border-color,background-color] duration-fast ease-snap ${
    disabled
      ? "cursor-not-allowed border-line-strong bg-sunken text-ink-muted"
      : "cursor-pointer border-line-strong bg-surface text-ink shadow-press-quiet hover:border-ink-muted hover:bg-raised active:translate-y-[3px] active:shadow-none"
  } ${className}`;
  // The left edge keeps the level's colour on hover; disabled, it goes grey with the rest.
  const style = disabled ? undefined : ({ borderLeftColor: look.color } as CSSProperties);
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
    <section aria-labelledby="quiz-paused-title" className="relative isolate overflow-hidden rounded-card bg-raised p-5 shadow-lift sm:p-6">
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
 * One lesson track's practice as a card. Folded, its header reads in one
 * line on wide screens: the number tile, the level in its colour with an
 * "Up next" pill on the recommended level (from lesson progress), the level's
 * subjects-graded meter (a check on the tile once every subject has a grade)
 * under it, the main quiz button in a fixed-width column (the same place on
 * every card) and the open-and-close chevron (the whole header toggles,
 * except the start button). The recommended level gets a soft ring in its
 * colour and a faint ground; every level's button has the same quiet look
 * ("Take it again" once that quiz was taken on this device). Open, it shows the track title, what its quizzes cover, the "best
 * after" line and each subject as a smaller button that starts that
 * subject's quiz.
 */
function TrackPractice({
  track,
  pill,
  open,
  instant,
  onToggle,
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
  /** "Up next" on the recommended level (as on /lessons), else null. */
  pill: string | null;
  open: boolean;
  /** Before the stored open sections are known: a track opening then does so without animation. */
  instant: boolean;
  onToggle: () => void;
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
  const recommended = pill !== null;
  // The level's quiz status: its subjects with a grade (lessons done shows on /lessons, not here).
  const graded = lane?.graded ?? 0;
  const allGraded = ready && list.length > 0 && graded === list.length;
  // "Again" only when this quiz really was taken before on this device.
  const takenBefore = ready && main !== null && (history.results[main]?.length ?? 0) > 0;
  const label = main === null ? "" : takenBefore ? "Take it again" : isMix(main) ? "Start a mixed quiz" : `Start the ${choiceName(main)} quiz`;

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`relative isolate scroll-mt-6 overflow-hidden rounded-card bg-surface shadow-card ring-1 transition-[box-shadow] duration-fast ease-snap hover:shadow-lift ${
        recommended ? `ring-2 ${look.ringSoft}` : "ring-line hover:ring-line-strong"
      }`}
    >
      {recommended && <LaneGround t={t} strong={false} className="inset-x-0 top-0 -z-10 h-24" />}
      <header className="relative grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-3 gap-y-3 p-4 sm:grid-cols-[minmax(0,1fr)_15.5rem_2.75rem] sm:gap-x-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-control font-display text-xl ${look.tint} ${look.text}`}
          >
            {t + 1}
            {allGraded && (
              <span className="absolute -right-1.5 -bottom-1.5 inline-flex size-5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-surface">
                <CheckIcon size={11} />
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className={`font-display text-2xl leading-none font-normal ${look.text}`}>{track.level}</span>
              {pill && <span className={`rounded-full px-2 py-0.5 font-sans text-sm leading-tight font-bold text-on-accent ${look.bg}`}>{pill}</span>}
            </h2>
            <SubjectsMeter t={t} graded={graded} total={list.length} ready={ready} className="mt-2" />
          </div>
        </div>
        {main && (
          <TrackButton
            look={look}
            className="relative z-10 order-last col-span-2 w-full sm:order-none sm:col-span-1"
            disabled={busy !== null}
            aria-busy={loading || undefined}
            onClick={() => onStart(main)}
            onPointerEnter={() => onPrefetch(main)}
            onFocus={() => onPrefetch(main)}
          >
            {!loading && label === "Take it again" && <RetryIcon size={18} />}
            {loading ? "Loading the questions…" : label}
            {!loading && <span className="sr-only">: {track.level}</span>}
            {!loading && label !== "Take it again" && <ArrowRightIcon size={20} />}
          </TrackButton>
        )}
        {/* The whole header opens and closes the track (the button's hit area covers it; the start button sits above). */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          aria-labelledby={`${id}-title`}
          onClick={onToggle}
          className={`inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors duration-fast after:absolute after:inset-0 after:content-[''] hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-[-3px] focus-visible:after:outline-focus focus-visible:after:outline-solid ${
            main ? "" : "col-start-2 sm:col-start-3"
          }`}
        >
          <ChevronDownIcon size={22} className={`transition-transform duration-base ease-snap ${open ? "rotate-180" : ""}`} />
        </button>
        {failedHere !== null && failedHere === main && <LoadFailed className="order-last col-span-full mt-0" />}
      </header>
      <Collapse open={open} instant={instant} id={`${id}-body`} className="px-4 pb-5 sm:px-5">
        <div className="border-t border-line pt-4">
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
      </Collapse>
    </section>
  );
}

/**
 * A level's quiz status as a bar in its accent and a short count: "No grades yet · 7 subjects", "2 of 7
 * subjects graded", or a green check with "All 7 subjects graded". Blank, at its height, until the gradebook is read.
 */
function SubjectsMeter({ t, graded, total, ready, className = "" }: { t: number; graded: number; total: number; ready: boolean; className?: string }) {
  if (total === 0) return null;
  const subjects = `${total} ${total === 1 ? "subject" : "subjects"}`;
  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 ${className}`}>
      <ProgressBar share={graded / total} fill={lookOf(t).bg} ready={ready} className="w-20 shrink-0 sm:w-32" />
      <span className="min-h-5 text-sm leading-tight font-bold whitespace-nowrap text-ink-muted tabular">
        {!ready ? "" : graded === total ? <MeterDone>All {subjects} graded</MeterDone> : graded > 0 ? `${graded} of ${subjects} graded` : `No grades yet · ${subjects}`}
      </span>
    </span>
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
      className="group grid min-h-14 w-full cursor-pointer grid-cols-[2.75rem_minmax(0,1fr)_1.25rem] items-start gap-x-3 rounded-control p-2 text-left text-ink transition-[background-color,translate] duration-150 ease-snap hover:translate-x-0.5 hover:bg-raised active:translate-x-0 disabled:cursor-wait aria-busy:bg-raised"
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
            className="absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full bg-correct text-on-accent ring-2 ring-surface"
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

/** A quiz's last few finished scores, newest first ("4 of 5, 3 of 5"), from this device's history, or null. */
function recentScores(results: AttemptResult[] | undefined): string | null {
  if (!results?.length) return null;
  return results
    .slice(0, RECENT_SHOWN)
    .map((r) => `${r.right} of ${r.total}`)
    .join(", ");
}

/** How many of a quiz's kept results the gradebook names (the rest stay in history for best and latest). */
const RECENT_SHOWN = 3;

/** A quiz's recent scores and, only when the last two can be compared, "improving", "same as before" or "lower than before". */
function RecentLine({ label, results }: { label: string; results: AttemptResult[] | undefined }) {
  const scores = recentScores(results);
  if (!scores) return null;
  const trend = trendWords(recentTrend(results));
  return (
    <>
      <span className="font-bold text-ink">{label}</span> <span className="tabular">{scores}</span>
      <span className="sr-only">, newest first</span>
      {trend && <span className={recentTrend(results) === "better" ? "font-bold text-correct" : ""}> · {trend}</span>}
    </>
  );
}

/**
 * The gradebook: how practice is going across every subject, on one ruled
 * sheet folded by default to its header and a one-line summary (opened and
 * scrolled to when the page is opened at #quiz-gradebook). Open: two real
 * counts (subjects graded, recent answers right; no overall grade), then a
 * group per lesson level with each subject taken so far as a SubjectRow (its
 * letter, word, count and bar; "Strongest", "Lowest grade" and "try this
 * next!" as on the report card), its last few scores with a quiet trend, and
 * a button that starts its quiz, and under a "Getting there" or "Room to
 * grow" grade a "Read again" link to the lesson its questions link to most;
 * the level's mixed quiz scores and the
 * subjects not taken yet (each a start button) under it. Then how grades
 * work, folded again, and a link to the report card on Profile.
 */
function GradebookPart({
  hub,
  history,
  reviewLessons,
  ready,
  now,
  tracks,
  open,
  instant,
  busy,
  failed,
  onToggle,
  onStart,
}: {
  hub: ReturnType<typeof quizHubState>;
  history: QuizHistory;
  reviewLessons: ReviewLessons;
  ready: boolean;
  now: number | null;
  tracks: readonly QuizTrackInfo[];
  open: boolean;
  /** Opened by the page (#quiz-gradebook) before it scrolls here: no animation, so the scroll lands on the final layout. */
  instant: boolean;
  busy: RunChoice | null;
  failed: RunChoice | null;
  onToggle: () => void;
  onStart: (choice: RunChoice) => void;
}) {
  // Each open remounts the rows, so their marks land and their circles draw again.
  const [round, setRound] = useState(0);
  const toggle = () => {
    if (!open) setRound((r) => r + 1);
    onToggle();
  };
  let index = 0;
  const sum = gradebookSummary(hub);
  return (
    <div className="mt-8">
      <Sheet id={GRADEBOOK_ID} aria-labelledby="quiz-gradebook-title" className="scroll-mt-6 px-5 sm:px-7">
        <header className="relative flex items-center gap-4 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="quiz-gradebook-title" className="text-2xl leading-tight">
              Your gradebook
            </h2>
            {/* The folded preview: share of recent answers right, subjects graded, and a bar for the graded share. */}
            <p className="m-0 mt-1.5 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-1.5 text-base leading-snug font-bold text-ink-muted tabular">
              <span className="sr-only">Practice quizzes: </span>
              {!ready ? null : sum.accuracy === null ? (
                "Nothing yet"
              ) : (
                <>
                  <span>
                    <span className="text-ink">{sum.accuracy}%</span> of recent answers right
                  </span>
                  <span aria-hidden="true" className="max-sm:hidden">
                    ·
                  </span>
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    {sum.graded} of {sum.total} subjects graded
                    <ProgressBar share={sum.gradedShare} fill="bg-ink" ready={ready} className="w-20 sm:w-28" />
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="quiz-gradebook-body"
            aria-labelledby="quiz-gradebook-title"
            onClick={toggle}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors after:absolute after:inset-0 after:rounded-card after:content-[''] hover:text-ink focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-solid"
          >
            <ChevronDownIcon size={22} className={`transition-transform duration-base ease-snap ${open ? "rotate-180" : ""}`} />
          </button>
        </header>
        <Collapse open={open} id="quiz-gradebook-body" instant={instant} className="pb-5 sm:pb-7">
          {!ready ? null : hub.answered === 0 ? (
            <p className="max-w-prose border-t border-line pt-4 text-base leading-snug font-bold text-ink">
              Nothing here yet. Take any practice quiz and its subject joins your gradebook.
            </p>
          ) : (
            <div key={round}>
              <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:max-w-xl">
                <SheetFigure label="Subjects graded" value={hub.graded} of={hub.total} note={`A letter after ${QUIZ.minAnswers} answers`} />
                <SheetFigure label="Recent answers right" value={hub.correct} of={hub.answered} note={`Each subject's last ${QUIZ.windowSize} count`} />
              </dl>
              {hub.lanes.map((lane) => {
                const taken = lane.subjects.filter((s) => s.grade.answered > 0);
                const waiting = lane.subjects.filter((s) => s.grade.answered === 0);
                const level = tracks.find((t) => t.id === lane.track)?.level ?? lane.track;
                const mix = lane.subjects.length > 1 ? TRACK_MIX[lane.track] : null;
                return (
                  <section key={lane.track} aria-labelledby={`gradebook-${lane.track}`} className="mt-6">
                    <h3 id={`gradebook-${lane.track}`} className="flex flex-wrap items-baseline gap-x-3 border-b border-line-strong pb-1.5">
                      <span className={`font-display text-xl leading-none font-normal ${trackLook(lane.track).text}`}>{level}</span>
                      <span className="text-sm font-bold text-ink-muted tabular">
                        {lane.graded} of {lane.total} graded
                      </span>
                    </h3>
                    {taken.length > 0 && (
                      <ul className="@container m-0 list-none p-0">
                        {taken.map((s) => {
                          const i = index++;
                          const when = ago(s.lastAt, now);
                          const name = subjectOf(s.id).name;
                          const row: SheetSubject = {
                            key: s.id,
                            name,
                            letter: s.grade.letter,
                            score: gradeBarScore(s.grade),
                            note: `${s.grade.correct} of ${s.grade.answered} right`,
                            strongest: hub.strongest === s.id,
                            lowest: hub.lowest === s.id,
                            focus: hub.next.subject === s.id,
                            action: {
                              label: busy === s.id ? "Loading…" : "Practice",
                              srLabel: `Start the ${name} quiz`,
                              onClick: () => onStart(s.id),
                              disabled: busy !== null,
                            },
                          };
                          const recent = history.results[s.id];
                          const review = needsReview(s.grade.letter) ? reviewLessons[s.id] : undefined;
                          return (
                            // Phones: the row's own "Practice" would squeeze the name, so it hides and one sits under the row instead.
                            <li
                              key={s.id}
                              style={{ "--d": `${350 + i * 120}ms` } as CSSProperties}
                              className="border-b border-line py-2.5 last:border-b-0 max-sm:[&>div:first-child>button]:hidden"
                            >
                              <SubjectRow subject={row} index={i} emptyLabel={`${QUIZ.minAnswers - s.grade.answered} more for a grade`} />
                              <div className="mt-1 flex items-start gap-2 pl-[3.75rem]">
                                {(recent?.length || when) && (
                                  <p className="m-0 min-w-0 flex-1 text-sm leading-snug text-ink-muted max-sm:pt-3">
                                    <RecentLine label="Recent quizzes" results={recent} />
                                    {recent?.length && when ? " · " : ""}
                                    {when && `answered ${when}`}
                                  </p>
                                )}
                                <button
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() => onStart(s.id)}
                                  className="ml-auto inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-control px-2.5 text-sm font-bold text-ink-muted transition-colors hover:bg-raised hover:text-ink disabled:cursor-wait disabled:opacity-60 sm:hidden"
                                >
                                  <span aria-hidden="true">{busy === s.id ? "Loading…" : "Practice"}</span>
                                  <span className="sr-only">Start the {name} quiz</span>
                                  <ArrowRightIcon size={14} />
                                </button>
                              </div>
                              {review && <ReadAgain lesson={review} className="pl-[3.75rem]" />}
                              {failed === s.id && <LoadFailed className="sm:pl-[3.75rem]" />}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {(waiting.length > 0 || (mix && history.results[mix]?.length)) && (
                      <div className="mt-2 grid gap-1 text-sm leading-snug text-ink-muted">
                        {mix && history.results[mix]?.length ? (
                          <p className="m-0">
                            <RecentLine label="Mixed quiz" results={history.results[mix]} />
                          </p>
                        ) : null}
                        {waiting.length > 0 && (
                          <div className="flex flex-wrap items-center gap-x-1">
                            <span>Not taken yet:</span>
                            {waiting.map((s) => (
                              <span key={s.id} className="inline-flex items-center">
                                <button
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() => onStart(s.id)}
                                  className="inline-flex min-h-11 cursor-pointer items-center rounded-control px-1.5 font-bold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink disabled:cursor-wait"
                                >
                                  <span className="sr-only">Start the </span>
                                  {subjectOf(s.id).name}
                                  <span className="sr-only"> quiz</span>
                                </button>
                                {hub.next.subject === s.id && <SubjectMark kind="practice" />}
                              </span>
                            ))}
                          </div>
                        )}
                        {failed !== null && waiting.some((s) => s.id === failed) && <LoadFailed />}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
          <details className="group motion-details mt-5 max-w-prose">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control text-base font-bold text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
              <ArrowRightIcon size={16} className="transition-transform duration-fast ease-snap group-open:rotate-90" />
              How quiz grades work
            </summary>
            <div className="mt-1 grid gap-2 pb-2 pl-6 text-base leading-snug text-ink-muted">
              <p>
                Your last {QUIZ.windowSize} answers in each subject count, so older misses fade out. A letter shows after {QUIZ.minAnswers} answers. A mixed
                quiz&apos;s answers count toward each subject it asked.
              </p>
              <p>
                Each quiz&apos;s last {QUIZ_SELECTION.resultsKept} scores are kept in this browser. &ldquo;Improving&rdquo; or &ldquo;lower than before&rdquo;
                compares a quiz&apos;s latest score with the one before it.
              </p>
              <p>Final quizzes are separate: you pass one or not yet, they never get a letter, and they don&apos;t change this gradebook.</p>
              <p>
                Quiz grades are private and never compared with anyone. They are separate from coaching grades, which are part of Riot-powered coaching for
                invited testers.
              </p>
            </div>
          </details>
          <p className="m-0 mt-1">
            <Link href={REPORT_HREF} className={paperLinkClass(false)}>
              See your report card
            </Link>
          </p>
        </Collapse>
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
