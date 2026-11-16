"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAccountState } from "@/components/account/accountState";
import { Bone, Skeleton } from "@/components/ui/Skeleton";
import { isCompleted } from "@/lib/lessons/progress";
import { replayDecision, replayedLine } from "@/lib/lessons/replay-store";
import type { LessonLink, LessonSection, LessonTerm } from "@/lib/lessons/types";
import { IdeaCards } from "./IdeaCards";
import { PracticeRoundContext } from "./practice-round";
import { LessonSteps, type LessonStep } from "./LessonSteps";
import type { PictureFocus } from "./PictureGuide";
import { Refresher } from "./Refresher";
import { REPLAY_CHANGE_EVENT, nextStoredReplay, openStoredReplay, storedReplayCount } from "./replayStorage";
import { RetryIcon } from "./icons";
import { useProgress, useProgressSyncedFor } from "./useProgress";

/** One replay of the lesson, worked out on the server: only what differs from the lesson itself. */
export type ReplayVariant = {
  id: string;
  label: string;
  /** A fresh small picture for a card, by section, or null where the card keeps its own. */
  figures: (ReactNode | null)[];
  /** The replay's situations (components/lesson/ScenarioWalk) with their intro line. */
  practice: ReactNode;
  /** The replay's quick check. */
  check: ReactNode;
};

type LessonPlayerProps = {
  lessonId: string;
  /** The idea step's parts, shared by the lesson and its replays' refresher. */
  idea: {
    sections: LessonSection[];
    terms?: LessonTerm[];
    seeAlso?: LessonLink;
    figures: (ReactNode | null)[];
    picture: ReactNode | null;
    guide?: { task: string; focus: (PictureFocus | null)[] };
    wide: boolean;
  };
  /** The lesson's own Situations step, when it has one. */
  situations: ReactNode | null;
  tryIt: ReactNode | null;
  check: ReactNode;
  more: ReactNode;
  replays: ReplayVariant[];
};

type View = { kind: "lesson" } | { kind: "replay"; id: string; original: boolean; startAt?: string };

/** How long a visit waits for the account (and, signed in, its progress) before choosing without it. */
const SYNC_WAIT_MS = 4000;

/**
 * A lesson's steps, or one of its replays. The first visit, and any lesson
 * not finished yet, is the lesson itself. When a finished lesson is opened, a
 * replay is picked once, right then (never on render), from this device's
 * history (components/lesson/replayStorage): the same idea through fresh
 * situations and questions, with the cards folded into a refresher. A quiet
 * bar names the replay and offers another situation or the original lesson.
 * The server renders the lesson itself, so the page works before (and
 * without) scripts. Signed in, a lesson not finished on this device waits
 * (behind a placeholder, at most SYNC_WAIT_MS) for the account's progress, so
 * a second device opens the replay at once instead of the lesson. Guests
 * never wait (lib/lessons/replay-store replayDecision).
 */
export function LessonPlayer({ lessonId, idea, situations, tryIt, check, more, replays }: LessonPlayerProps) {
  const { progress, ready } = useProgress();
  const account = useAccountState();
  const syncedFor = useProgressSyncedFor();
  const [timedOut, setTimedOut] = useState(false);
  const [view, setView] = useState<View>({ kind: "lesson" });
  const [done, setDone] = useState(0);
  const [announce, setAnnounce] = useState("");
  // Decided once per visit: finishing the lesson's check now must not swap the page for a replay.
  const [decided, setDecided] = useState(false);
  const replayIds = replays.map((r) => r.id).join("|");

  // No replays: nothing can switch, so nothing waits.
  const decision =
    decided || !replayIds
      ? "now"
      : replayDecision({ hydrated: ready, completedHere: isCompleted(progress, lessonId), account, syncedFor, timedOut });

  useEffect(() => {
    // Also while the account is still unknown, so the choice is always made before the lesson's check can finish it.
    if (decision === "now") return;
    const timer = window.setTimeout(() => setTimedOut(true), SYNC_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [decision]);

  useEffect(() => {
    if (decision !== "now" || decided) return;
    // A one-time choice after reading this device's storage, which the server cannot see.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDecided(true);
    if (!isCompleted(progress, lessonId) || !replayIds) return;
    const opened = openStoredReplay(lessonId, replayIds.split("|"));
    if (!opened.replayId) return;
    setView({ kind: "replay", id: opened.replayId, original: false });
    setDone(opened.done);
  }, [decision, decided, progress, lessonId, replayIds]);

  useEffect(() => {
    const onChange = () => setDone(storedReplayCount(lessonId));
    window.addEventListener(REPLAY_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(REPLAY_CHANGE_EVENT, onChange);
  }, [lessonId]);

  const replay = view.kind === "replay" ? replays.find((r) => r.id === view.id) : undefined;
  const showReplay = Boolean(replay) && view.kind === "replay" && !view.original;

  const steps: LessonStep[] = [];
  if (replay && showReplay) {
    const figures = idea.figures.map((figure, i) => replay.figures[i] ?? figure);
    steps.push(
      {
        id: "refresher",
        label: "Refresher",
        shortLabel: "Recap",
        content: (
          <Refresher
            sections={idea.sections}
            terms={idea.terms}
            figures={figures}
            fresh={replay.figures.map(Boolean)}
            picture={idea.picture}
            guide={idea.guide}
            wide={idea.wide}
          />
        ),
      },
      // The second step is "Try it" in every lesson; a replay that also has the practice round calls its situations "Situations".
      { id: "practice", label: tryIt ? "Situations" : "Try it", shortLabel: tryIt ? "Situations" : "Try it", content: replay.practice, waitsForReady: true },
    );
    if (tryIt) steps.push({ id: "try", label: "Try it", shortLabel: "Try it", content: tryIt, waitsForReady: true });
    steps.push({ id: "check", label: "Quick check", shortLabel: "Check", content: replay.check, waitsForReady: true });
  } else {
    steps.push({
      id: "idea",
      label: "The idea",
      shortLabel: "Idea",
      content: (
        <IdeaCards
          sections={idea.sections}
          figures={idea.figures}
          terms={idea.terms}
          seeAlso={idea.seeAlso}
          wide={idea.wide}
          picture={idea.picture}
          guide={idea.guide}
        />
      ),
      nextInContent: true,
    });
    // Situations or the practice round: either way the second step is "Try it" (a lesson has one or the other, or neither).
    if (situations) steps.push({ id: "situations", label: "Try it", shortLabel: "Try it", content: situations, waitsForReady: true });
    if (tryIt) steps.push({ id: "try", label: "Try it", shortLabel: "Try it", content: tryIt, waitsForReady: true });
    steps.push({ id: "check", label: "Quick check", shortLabel: "Check", content: check, waitsForReady: true });
  }
  steps.push({ id: "more", label: "Read more", shortLabel: "More", content: more, optional: true });

  function anotherSituation() {
    const id = nextStoredReplay(lessonId, replays.map((r) => r.id));
    const next = replays.find((r) => r.id === id);
    if (!next) return;
    setView({ kind: "replay", id: next.id, original: false, startAt: "practice" });
    setAnnounce(`Replay: ${next.label}.`);
  }

  function showOriginal(original: boolean) {
    if (view.kind !== "replay") return;
    setView({ ...view, original, startAt: undefined });
    setAnnounce(original ? "Showing the original lesson." : `Back to the replay: ${replay?.label ?? ""}.`);
  }

  const replayed = replayedLine(done);
  const stepsKey = view.kind === "replay" ? `${view.id}:${view.original ? "original" : "replay"}` : "lesson";

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {view.kind === "replay" && replay && (
        <div className="mb-4 flex animate-rise flex-col gap-1 rounded-control bg-surface px-4 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:py-1.5">
          <p className="m-0 flex min-w-0 flex-1 items-start gap-2.5 text-base leading-snug sm:items-center">
            <span aria-hidden="true" className="mt-0.5 shrink-0 text-accent sm:mt-0">
              <RetryIcon size={18} />
            </span>
            {view.original ? (
              <span>
                <span className="font-bold">The original lesson.</span> <span className="text-ink-muted">Your replay is waiting.</span>
              </span>
            ) : (
              <span>
                <span className="font-bold">Replay</span>
                <span aria-hidden="true" className="text-ink-muted"> · </span>
                <span className="sr-only">: </span>
                {replay.label.replace(/^new situations?:\s*/i, "")}
                {replayed && <span className="text-ink-muted"> · {replayed}</span>}
              </span>
            )}
          </p>
          <div className="-mx-3 flex flex-nowrap items-center sm:mx-0 sm:shrink-0">
            {!view.original && replays.length > 1 && (
              <button type="button" onClick={anotherSituation} className={QUIET}>
                <span className="sm:hidden">Another situation</span>
                <span className="hidden sm:inline">Try another situation</span>
              </button>
            )}
            <button type="button" onClick={() => showOriginal(!view.original)} className={QUIET}>
              {view.original ? (
                "Back to the replay"
              ) : (
                <>
                  <span className="sm:hidden">Original lesson</span>
                  <span className="hidden sm:inline">See the original lesson</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
      {decision === "hold" ? (
        // The steps bar, the "1 of 5" line and the first card, as in LessonSkeleton.
        <Skeleton label="Loading your progress…">
          <Bone className="h-[3.75rem] rounded-card" />
          <Bone className="mt-5 h-11 w-56 rounded-card" />
          <Bone className="mt-5 h-80 rounded-card" />
        </Skeleton>
      ) : (
        // Each replay is another pass through the Try it: lesson 9's practice game varies its moments by it.
        <PracticeRoundContext.Provider value={replay && showReplay ? replays.indexOf(replay) + 1 : 0}>
          <LessonSteps key={stepsKey} steps={steps} initialStepId={view.kind === "replay" ? view.startAt : undefined} />
        </PracticeRoundContext.Provider>
      )}
    </>
  );
}

/** The replay bar's two quiet controls: underlined words in a 44px row, lit on hover. */
const QUIET =
  "inline-flex min-h-11 cursor-pointer items-center rounded-control bg-transparent px-3 text-base font-bold text-ink-muted underline underline-offset-4 hover:bg-raised hover:text-ink";
