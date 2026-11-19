import type { ReactNode } from "react";
import { CoachingPeek, PlanPeek } from "@/components/home/Peeks";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HomeButton } from "@/components/home/HomeButton";
import { getRiotTester } from "@/lib/access/riot-gate";
import { TRACK_IDS, type Lesson } from "@/lib/lessons";

/*
 * The home page's "How it works" step parts: the step head, its button, the
 * text-beside-picture cells, and step 3, the one per-visitor step.
 */

/** A Fundamentals lesson's page. */
export const LESSON_HREF = (id: string) => `/lessons/${TRACK_IDS[0]}/${id}`;

/** One accent per step, in the design system's order (green and pink stay for "done" and the action). */
export const TONES = [
  { text: "text-accent", bar: "bg-accent" },
  { text: "text-sky", bar: "bg-sky" },
  { text: "text-retry", bar: "bg-retry" },
  { text: "text-correct", bar: "bg-correct" },
];

/** A step's number and coloured bar, then its title. */
export function StepHead({ index, title }: { index: number; title: string }) {
  const tone = TONES[index];
  return (
    <>
      <p aria-hidden="true" className="flex items-center gap-4">
        <span className={`font-display text-5xl leading-none sm:text-6xl ${tone.text}`}>{index + 1}</span>
        <span className={`h-1.5 w-14 rounded-full ${tone.bar}`} />
      </p>
      <h3 className="mt-4 text-3xl leading-tight sm:text-4xl">
        <span className="sr-only">Step {index + 1}: </span>
        {title}
      </h3>
    </>
  );
}

export function StepButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <HomeButton href={href} variant="secondary" size="lg" className="group mt-6 w-full sm:w-auto">
      {children}
      <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
    </HomeButton>
  );
}

export const SPLIT = "grid items-center gap-8 lg:grid-cols-2 lg:gap-16";

export type SplitProps = { text: ReactNode; picture: ReactNode; flip?: boolean };

/** A step's text and picture as two grid cells; `flip` puts the picture first on wide screens. */
export function SplitCells({ text, picture, flip = false }: SplitProps) {
  return (
    <>
      <div className={flip ? "lg:order-2" : undefined}>{text}</div>
      <div className="min-w-0">{picture}</div>
    </>
  );
}

/** Step 3 for everyone: the first-game plan lesson and its after-game checklist. */
export function PlanStep({ lesson }: { lesson: Lesson | undefined }) {
  return (
    <SplitCells
      flip
      text={
        <>
          <StepHead index={2} title="Plan your first game" />
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            Take a plan into your first real game. {lesson ? `Lesson ${lesson.order}` : "A lesson"} walks through it stage by stage, then gives you a
            short checklist for after each game, so every game teaches you something.
          </p>
          {lesson && <StepButton href={LESSON_HREF(lesson.id)}>Open the game plan</StepButton>}
          <p className="mt-5 max-w-prose text-sm text-ink-muted">Coaching grades from your games: invited testers for now.</p>
        </>
      }
      picture={lesson ? <PlanPeek lesson={lesson} /> : null}
    />
  );
}

/** Step 3 for invited testers (RIOT_TESTERS): review finished games with a coaching grade. */
export function CoachingStep() {
  return (
    <SplitCells
      flip
      text={
        <>
          <StepHead index={2} title="Play and improve" />
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            Play a real game. Nothing here reads or watches it while you play. Afterwards, link your Riot ID to review your finished games and get a
            private coaching grade with one thing to try next time.
          </p>
          <StepButton href="/link">Link your Riot ID</StepButton>
        </>
      }
      picture={<CoachingPeek />}
    />
  );
}

/**
 * Reads the session, so it streams in on its own behind Suspense: everyone
 * first gets the plan step from the prerendered page, and only a signed-in
 * invited tester's swaps to the coaching step. The check runs on the server.
 */
export async function TesterStepThree({ lesson }: { lesson: Lesson | undefined }) {
  const tester = (await getRiotTester()) !== null;
  return tester ? <CoachingStep /> : <PlanStep lesson={lesson} />;
}
