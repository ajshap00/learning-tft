"use client";

import { useState } from "react";
import { LevelGround } from "@/components/hub/Hub";
import { lookOf } from "@/components/hub/looks";
import { Burst, CountUp } from "@/components/ui/Celebrate";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useProgress } from "./useProgress";

/** How recently the lesson must have been marked done for this visit to count as finishing it now. */
const FRESH_MS = 15_000;

/**
 * "Lesson done", shown by LessonCheck under the last right answer: a short burst in the level's colour, the
 * level's lessons done counting up by one (Bungee, a celebration moment), the level's bar filling, then a
 * quiet "Up next" tile naming the next lesson (the sticky button under it is the way on, so the tile is not
 * a second button). A lesson finished before (opened again from the list) shows the count without the burst
 * or count-up. Atmosphere only: the words carry the meaning.
 */
export function LessonDone({
  lessonId,
  t,
  level,
  lessonIds,
  next,
}: {
  lessonId: string;
  /** The level's position (its colour). */
  t: number;
  level: string;
  /** Every lesson in this level, in order. */
  lessonIds: string[];
  /** The next lesson's number and title, or none on the level's last lesson. */
  next?: { number: number; title: string };
}) {
  const { progress } = useProgress();
  const look = lookOf(t);
  const done = lessonIds.filter((id) => progress.completed[id]).length;
  const total = lessonIds.length;
  // Decided once, when the tile appears: was the lesson marked done just now?
  const [fresh] = useState(() => {
    const at = progress.completed[lessonId]?.at;
    return typeof at === "number" && Date.now() - at < FRESH_MS;
  });
  return (
    <section aria-label="Lesson done" className={`gloss mt-5 animate-rise rounded-card border-t-3 bg-surface px-4 pt-4 pb-4 sm:px-5 ${look.edge}`}>
      <LevelGround t={t} />
      <div className="flex items-center gap-4">
        <p className="relative m-0 shrink-0 font-display text-4xl leading-none text-ink">
          {fresh && <Burst tone={look.bg} className="-inset-10" />}
          <CountUp value={done} from={fresh ? done - 1 : done} delay={120} />
        </p>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-body leading-snug font-bold">
            of {total} <span className={look.text}>{level}</span> lessons done
          </p>
          <ProgressBar share={total > 0 ? done / total : 0} fill={done === total ? "bg-correct" : look.bg} className="mt-2 h-2" />
        </div>
      </div>
      <div className={`mt-4 animate-rise rounded-control bg-raised bg-linear-135 to-transparent to-80% px-4 py-3 ring-2 ring-accent [animation-delay:calc(var(--dur-slow)*2)] ${look.washStrong}`}
      >
        <p className="m-0 text-small font-bold text-ink-muted">Up next</p>
        <p className="m-0 mt-0.5 text-body leading-snug font-bold text-ink">
          {next ? (
            <>
              Lesson {next.number}: {next.title}
            </>
          ) : (
            <>The {level} finish line and its final quiz</>
          )}
        </p>
      </div>
    </section>
  );
}
