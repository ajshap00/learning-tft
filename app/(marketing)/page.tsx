import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BoardPick } from "@/components/home/BoardPick";
import { ClosingCard, type ClosingTrack } from "@/components/home/ClosingCard";
import { HeroQuiz } from "@/components/home/HeroQuiz";
import { CoachingPeek, LessonPeek, LookupPeek, PlanPeek, PracticePeek } from "@/components/home/Peeks";
import { PracticeRound } from "@/components/home/PracticeRound";
import { Reveal } from "@/components/home/Reveal";
import { ArrowRightIcon, BookIcon, CheckIcon, QuestionIcon, StarIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getRiotTester } from "@/lib/access/riot-gate";
import { getLandingPreview, type LandingPreview } from "@/lib/landing";
import { PRACTICE } from "@/content/lessons/practice";
import { TRACK_IDS, getLesson, getLessons, getTrack, type Lesson } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { getShowcaseArt } from "@/lib/sets/showcase";

const LESSON_HREF = (id: string) => `/lessons/${TRACK_IDS[0]}/${id}`;
/** The Fundamentals lesson with the stage-by-stage plan for a first game and the after-game checklist. */
const PLAN_LESSON_ID = "first-game-plan";

/** Every section below the hero: the same vertical rhythm. */
const SECTION = "py-16 sm:py-24";
const TEXT_LINK = "font-bold text-primary underline underline-offset-4 hover:text-ink";

/**
 * The hero: what the site is in two lines, one big action and one quiet one,
 * the free / no account line, and a real quiz question to try on the spot.
 * The grid aligns to the top on wide screens, so the question card grows
 * downward when its answer opens instead of re-centering the hero.
 * Game art pinned around the edges (stage/HeroBackdrop).
 */
function Hero({ preview, images, videoSrc }: { preview: LandingPreview; images: string[]; videoSrc?: string }) {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <HeroBackdrop images={images} videoSrc={videoSrc} />
      <Container className="relative grid items-center gap-10 pt-28 pb-16 sm:pt-32 lg:min-h-[min(100svh,56rem)] lg:grid-cols-[minmax(0,1fr)_27rem] lg:content-start lg:items-start lg:gap-14 lg:pt-[max(8rem,calc((min(100svh,56rem)_-_36rem)/2))] lg:pb-20">
        <div className="text-center lg:text-left">
          <h1
            id="hero-title"
            className="animate-rise font-display text-[clamp(2.9rem,10.5vw,5.6rem)] leading-[0.92] font-normal tracking-normal lg:text-[clamp(2.9rem,4.4vw,4.4rem)]"
          >
            Learn TFT.
            <span className="block text-accent">Play smarter.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl animate-rise text-lg text-ink [animation-delay:120ms] sm:text-xl lg:mx-0">
            New to Teamfight Tactics (TFT)? Short lessons take you from your first game to better decisions.
          </p>
          <div className="mt-8 flex animate-rise flex-col items-stretch gap-3 [animation-delay:220ms] sm:flex-row sm:flex-wrap sm:items-center sm:justify-center lg:justify-start">
            <Button href={LESSON_HREF(preview.firstLesson.id)} size="xl" className="group">
              Start learning
              <ArrowRightIcon size={26} className="transition-transform group-hover:translate-x-1" />
            </Button>
            <Button href={LESSONS_HREF} variant="secondary" size="lg">
              Browse all lessons
            </Button>
          </div>
          <p className="mt-5 flex animate-rise items-start justify-center gap-2 text-base text-ink-muted [animation-delay:300ms] lg:justify-start">
            <CheckIcon size={20} className="mt-0.5 shrink-0 text-correct" />
            <span>Free, no account needed. Your progress stays in this browser.</span>
          </p>
        </div>
        {preview.question && (
          <div className="mx-auto w-full max-w-md animate-rise [animation-delay:360ms] lg:max-w-none">
            <HeroQuiz question={preview.question} />
          </div>
        )}
      </Container>
    </section>
  );
}

/** One accent per step, in the design system's order (green and pink stay for "done" and the action). */
const TONES = [
  { text: "text-accent", bar: "bg-accent" },
  { text: "text-sky", bar: "bg-sky" },
  { text: "text-retry", bar: "bg-retry" },
  { text: "text-correct", bar: "bg-correct" },
];

/** A step's number and coloured bar, then its title. */
function StepHead({ index, title }: { index: number; title: string }) {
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

function StepButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button href={href} variant="secondary" size="lg" className="group mt-6 w-full sm:w-auto">
      {children}
      <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
    </Button>
  );
}

const SPLIT = "grid items-center gap-8 lg:grid-cols-2 lg:gap-16";

type SplitProps = { text: ReactNode; picture: ReactNode; flip?: boolean };

/** A step's text and picture as two grid cells; `flip` puts the picture first on wide screens. */
function SplitCells({ text, picture, flip = false }: SplitProps) {
  return (
    <>
      <div className={flip ? "lg:order-2" : undefined}>{text}</div>
      <div className="min-w-0">{picture}</div>
    </>
  );
}

/** A step as text beside its picture. */
function SplitStep(props: SplitProps) {
  return (
    <Reveal className={SPLIT}>
      <SplitCells {...props} />
    </Reveal>
  );
}

/** Step 3 for everyone: the first-game plan lesson and its after-game checklist. */
function PlanStep({ lesson }: { lesson: Lesson | undefined }) {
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
function CoachingStep() {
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
async function TesterStepThree({ lesson }: { lesson: Lesson | undefined }) {
  const tester = (await getRiotTester()) !== null;
  return tester ? <CoachingStep /> : <PlanStep lesson={lesson} />;
}

/** The three levels, each with its lesson count, linking to its page. */
function LevelList({ tracks }: { tracks: LandingPreview["tracks"] }) {
  return (
    <ul className="m-0 mt-5 grid max-w-prose list-none gap-2 p-0">
      {tracks.map((track, i) => (
        <li key={track.id}>
          <Link
            href={`/lessons/${track.id}`}
            className="group flex min-h-12 items-center gap-3 rounded-control bg-surface px-4 py-2 text-ink no-underline transition-colors duration-fast hover:bg-raised"
          >
            <span className={`w-7 font-display text-xl leading-none ${TONES[i % TONES.length].text}`}>{track.count}</span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="font-bold">{track.level}</span>
              <span className="text-sm text-ink-muted"> · {track.levelLine}</span>
            </span>
            <ArrowRightIcon size={18} className="shrink-0 text-primary transition-transform group-hover:translate-x-1" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What you can do in the practice round, as small tags. */
const PRACTICE_MOVES = ["Buy and sell units", "Move them on the board", "Give items", "Watch traits switch on", "Reroll and level up"];

/**
 * How it works, in four steps: learn, practice, plan your first game (play
 * and improve, for invited testers), look up. Each has its
 * own accent, one short line and a real piece of the product. Practice is
 * the wide one: the picture of the game across the page, playable in place.
 */
function HowItWorks({ preview }: { preview: LandingPreview }) {
  const { firstLesson, board, recipe, byCost, tracks } = preview;
  const planLesson = getLesson(TRACK_IDS[0], PLAN_LESSON_ID);
  return (
    <section id="how" aria-labelledby="how-title" className={`scroll-mt-16 border-t border-line/60 ${SECTION}`}>
      <Container>
        <Reveal>
          <h2 id="how-title" className="text-4xl sm:text-5xl">
            How it works
          </h2>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">Learn it, try it, take it into a game, and look things up whenever you need to.</p>
        </Reveal>

        <ol className="m-0 mt-12 grid list-none gap-20 p-0 sm:mt-16 lg:gap-28">
          <li>
            <SplitStep
              text={
                <>
                  <StepHead index={0} title="Learn the fundamentals" />
                  <p className="mt-3 max-w-prose text-lg text-ink-muted">
                    Short lessons on health, gold, units, traits, items, leveling and positioning. Each one teaches one idea and ends with a few quick questions.
                  </p>
                  <LevelList tracks={tracks} />
                  <StepButton href={LESSON_HREF(firstLesson.id)}>Open lesson 1</StepButton>
                </>
              }
              picture={<LessonPeek lesson={firstLesson} />}
            />
          </li>

          <li id="practice" className="scroll-mt-16">
            <Reveal>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
                <div>
                  <StepHead index={1} title="Practice before you play" />
                  <p className="mt-3 max-w-prose text-lg text-ink-muted">
                    The practice round is a picture of the game you can play with, at your own pace, without risking a real game.
                  </p>
                </div>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0 lg:justify-end">
                  {PRACTICE_MOVES.map((move) => (
                    <li key={move} className="rounded-full bg-sky-tint px-3 py-1 text-sm font-bold text-ink sm:px-3.5 sm:py-1.5">
                      {move}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8">
                {board ? (
                  <PracticeRound still={<PracticePeek board={board} boardClassName="max-w-md lg:max-w-xl" />} />
                ) : (
                  <StepButton href="/cheat-sheet#screen">Try the practice round</StepButton>
                )}
              </div>
              {board && (
                <p className="mt-3 text-center text-base text-ink-muted">
                  It is on the cheat sheet too:{" "}
                  <Link href="/cheat-sheet#screen" className={`inline-flex min-h-12 items-center ${TEXT_LINK}`}>
                    open the practice round there
                  </Link>
                  .
                </p>
              )}
            </Reveal>
          </li>

          <li>
            <Reveal className={SPLIT}>
              <Suspense fallback={<PlanStep lesson={planLesson} />}>
                <TesterStepThree lesson={planLesson} />
              </Suspense>
            </Reveal>
          </li>

          <li>
            <SplitStep
              text={
                <>
                  <StepHead index={3} title="Look up anything" />
                  <p className="mt-3 max-w-prose text-lg text-ink-muted">
                    The cheat sheet has every unit, trait and item recipe in this set, plus the game words players use. Keep it open between games.
                  </p>
                  <StepButton href="/cheat-sheet">Open the cheat sheet</StepButton>
                </>
              }
              picture={<LookupPeek recipe={recipe} byCost={byCost} />}
            />
          </li>
        </ol>
      </Container>
    </section>
  );
}

/** A few recommended boards, picked to differ in play style and difficulty, each opening on the Boards page. */
function Boards({ picks }: { picks: LandingPreview["boardPicks"] }) {
  if (picks.length === 0) return null;
  return (
    <section aria-labelledby="boards-title" className={`border-y border-line/60 bg-sunken/70 ${SECTION}`}>
      <Container>
        <Reveal>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="boards-title" className="text-4xl sm:text-5xl">
                Boards to aim for
              </h2>
              <p className="mt-3 max-w-prose text-lg text-ink-muted">
                Pick a board that suits how you like to play. Each one comes with a short plan: what to buy, when to level and where units stand.
              </p>
              <p className="mt-2 max-w-prose text-base text-ink-muted">
                <span className="font-bold text-ink">Fast 8</span> or <span className="font-bold text-ink">Fast 9</span>: level up quickly to find the
                expensive units the board is built around. <span className="font-bold text-ink">Reroll</span>: stay at the same level and refresh the shop for
                copies of cheaper units, to upgrade them.
              </p>
            </div>
            <Button href="/boards" variant="secondary" size="lg" className="group w-full shrink-0 sm:w-auto">
              Browse all boards
              <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
            </Button>
          </div>
          <ul className="m-0 mt-10 grid list-none grid-cols-1 gap-3 p-0 min-[340px]:grid-cols-2 sm:gap-4 md:grid-cols-4">
            {picks.map((tile) => (
              <li key={tile.id} className="flex min-w-0">
                <BoardPick record={tile} />
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

/** How the teaching works, not what the features are. */
const APPROACH: { title: string; line: string; icon: ReactNode; tone: string }[] = [
  {
    title: "One idea at a time",
    line: "Each lesson covers one thing, shows it, then checks it. No walls of text.",
    icon: <BookIcon size={22} />,
    tone: "bg-accent-tint text-accent",
  },
  {
    title: "Game words, explained",
    line: "A new word comes with its meaning right where you meet it.",
    icon: <QuestionIcon size={22} />,
    tone: "bg-sky-tint text-sky",
  },
  {
    title: "Real examples",
    line: "Ideas come with pictures of the game and real numbers, so you see how they play out.",
    icon: <StarIcon size={22} />,
    tone: "bg-retry-tint text-retry",
  },
  {
    title: "Kind feedback",
    line: "A miss is “not quite”. You see why, and what to try next time.",
    icon: <CheckIcon size={22} />,
    tone: "bg-correct-tint text-correct",
  },
];

/** Built for new players: the teaching approach, with one real game word from lesson 1 as its example. */
function Approach({ firstLesson }: { firstLesson: LandingPreview["firstLesson"] }) {
  const term = firstLesson.terms?.[0];
  return (
    <section aria-labelledby="approach-title" className={SECTION}>
      <Container>
        <Reveal className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <div>
            <h2 id="approach-title" className="text-4xl sm:text-5xl">
              Built for new players
            </h2>
            <p className="mt-3 max-w-prose text-lg text-ink-muted">
              Everyone loses while they learn. The lessons go at your pace and never assume you already know the game.
            </p>
            {term && (
              <p className="mt-6 max-w-prose rounded-card bg-surface p-4 text-base shadow-card">
                <span className="font-bold text-sky">{term.term}</span>
                <span className="text-ink-muted"> · {term.meaning}</span>
                <span className="mt-1 block text-sm text-ink-muted">How lesson 1 explains a word the first time it comes up.</span>
              </p>
            )}
          </div>
          <ul className="m-0 grid list-none content-start gap-x-10 p-0 sm:grid-cols-2">
            {APPROACH.map((a) => (
              <li key={a.title} className="flex gap-4 border-t border-line py-5">
                <span aria-hidden="true" className={`inline-flex size-11 shrink-0 items-center justify-center rounded-control ${a.tone}`}>
                  {a.icon}
                </span>
                <div className="min-w-0">
                  <h3 className="text-xl leading-tight">{a.title}</h3>
                  <p className="mt-1 text-base text-ink-muted">{a.line}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

/**
 * Every level's lessons, trimmed to what the closing card draws. A lesson has a
 * Try it step when it has worked situations or a practice round (the same test
 * as the lesson page).
 */
function closingTracks(): ClosingTrack[] {
  return TRACK_IDS.map((id) => ({
    id,
    level: getTrack(id).level,
    lessons: getLessons(id).map((l) => ({
      id: l.id,
      title: l.title,
      tryIt: Boolean(l.scenarios) || Object.prototype.hasOwnProperty.call(PRACTICE, l.id),
    })),
  }));
}

/**
 * The closing band: one more way in, for anyone who scrolled the whole page.
 * Full width, a shade lighter than the page with a soft yellow light behind
 * the headline, and the top stripe's four accents along its top edge. The
 * headline and line on the left; on the right the next lesson's card and the
 * pink button (stacked and centered below 1024px, like the hero).
 */
function Closing({ tracks }: { tracks: ClosingTrack[] }) {
  return (
    <section aria-labelledby="closing-title" className="relative isolate overflow-hidden bg-surface/70">
      <div aria-hidden="true" className="stripe h-1" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_70%_at_50%_30%,rgb(255_202_44/0.08),transparent_70%)] lg:bg-[radial-gradient(ellipse_45%_75%_at_22%_50%,rgb(255_202_44/0.08),transparent_70%)]"
      />
      <Container>
        <Reveal className={`grid grid-cols-[minmax(0,1fr)] items-center gap-10 ${SECTION} lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-16`}>
          <div className="text-center lg:text-left">
            <h2 id="closing-title" className="font-display text-[clamp(1.85rem,8.2vw,3.25rem)] leading-[0.98] font-normal lg:text-[clamp(2.4rem,4vw,3.6rem)]">
              <span className="block">Ready for your</span> <span className="block text-accent">next game?</span>
            </h2>
            <p className="mx-auto mt-5 max-w-[45ch] text-lg text-ink-muted sm:text-xl lg:mx-0">
              Short lessons, one idea at a time. Start with the basics.
            </p>
          </div>
          <ClosingCard tracks={tracks} />
        </Reveal>
      </Container>
    </section>
  );
}

/** A gameplay clip dropped at public/hero/gameplay.mp4 replaces the art backdrop. */
const VIDEO_FILE = path.join(process.cwd(), "public", "hero", "gameplay.mp4");

/**
 * The home page, one job per section: the hero says what this is and lets you
 * try a real question; How it works walks the four steps with real pieces of
 * the product (the practice round playable in place); a few recommended
 * boards; how the teaching works for new players; then one last way in.
 * Static: everything is drawn on the server, with two small client parts
 * (the hero question and the practice round, which loads only when asked).
 * Step 3 is the one per-visitor part: it streams in behind Suspense, like the
 * header's account corner, so the rest of the page stays prerendered.
 */
export default function HomePage() {
  const preview = getLandingPreview();
  return (
    <>
      <Hero preview={preview} images={getShowcaseArt(6)} videoSrc={existsSync(VIDEO_FILE) ? "/hero/gameplay.mp4" : undefined} />
      <HowItWorks preview={preview} />
      <Boards picks={preview.boardPicks} />
      <Approach firstLesson={preview.firstLesson} />
      <Closing tracks={closingTracks()} />
    </>
  );
}
