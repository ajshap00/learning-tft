import { existsSync } from "node:fs";
import path from "node:path";
import { GradeTile } from "@/components/grade/GradeTile";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { getShowcaseArt } from "@/lib/sets/showcase";
import type { AreaKey, GradeLetter } from "@/lib/rating/types";

const TUTORIAL_HREF = "/lessons/quick-start";
const LESSON_HREF = (id: string) => `/lessons/quick-start/${id}`;

/** The landing hero: full screen, game art behind, one big action and one quiet one. */
function Hero({
  lessonCount,
  trackCount,
  firstLessonId,
  images,
  videoSrc,
}: {
  lessonCount: number;
  trackCount: number;
  firstLessonId: string;
  images: string[];
  videoSrc?: string;
}) {
  return (
    <section aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col overflow-hidden">
      <HeroBackdrop images={images} videoSrc={videoSrc} />

      <Container className="relative flex flex-1 flex-col items-center justify-center pt-28 pb-10 text-center sm:pt-32">
        <h1
          id="hero-title"
          className="animate-rise font-display text-[clamp(3.2rem,11vw,9rem)] leading-[0.92] font-normal tracking-normal"
        >
          New to TFT?
          <span className="block text-accent">Start here.</span>
        </h1>
        <p className="mt-6 max-w-xl animate-rise text-lg text-ink [animation-delay:120ms] sm:text-xl">
          Learn Teamfight Tactics from your very first game: short lessons, quizzes, a cheat sheet, and a private
          coaching grade for the games you play.
        </p>
        <div className="mt-10 flex w-full max-w-sm animate-rise flex-col items-stretch gap-4 [animation-delay:220ms] sm:w-auto sm:max-w-none sm:items-center">
          <Button href={LESSON_HREF(firstLessonId)} size="xl" className="group">
            Start learning
            <ArrowRightIcon size={26} className="transition-transform group-hover:translate-x-1" />
          </Button>
          <Button href={TUTORIAL_HREF} variant="secondary" size="lg">
            Browse all lessons
          </Button>
        </div>
      </Container>

      <Container className="relative pb-6">
        <ul className="grid list-none gap-5 border-t border-ink/15 p-0 pt-6 text-left sm:grid-cols-3 sm:gap-8">
          <li>
            <h2 className="font-display text-lg font-normal tracking-wide text-accent">
              {lessonCount} lessons, {trackCount} tracks
            </h2>
            <p className="mt-1 text-base text-ink-muted">From your first game to better decisions, each with a picture to play with and quick questions.</p>
          </li>
          <li>
            <h2 className="font-display text-lg font-normal tracking-wide text-accent">Quizzes and a cheat sheet</h2>
            <p className="mt-1 text-base text-ink-muted">Quizzes fill your gradebook. The cheat sheet has the screen, recipes, traits, units, levels and words.</p>
          </li>
          <li>
            <h2 className="font-display text-lg font-normal tracking-wide text-accent">A coaching grade</h2>
            <p className="mt-1 text-base text-ink-muted">Link your Riot ID and every game comes back with one thing to try next.</p>
          </li>
        </ul>
        <p className="mt-6 flex justify-center">
          <a
            href="#rounds-title"
            className="inline-flex min-h-12 items-center gap-2 rounded-control px-3 text-sm font-bold text-ink-muted no-underline hover:text-ink"
          >
            More below
            <span aria-hidden="true" className="animate-cue inline-block">
              <ArrowRightIcon size={16} className="rotate-90" />
            </span>
          </a>
        </p>
      </Container>
    </section>
  );
}

const rounds = [
  {
    title: "Learn the basics",
    detail: "Start with the quick-start track: one idea per lesson, a picture to play with, and a few quick questions.",
    ready: true,
  },
  {
    title: "Play real games",
    detail: "Play at your own pace. Between games, look things up on the cheat sheet. Nothing here watches your game while you play.",
    ready: true,
  },
  {
    title: "Get your coaching grade",
    detail: "Link your Riot ID. Every game comes back as a private grade with one thing to try next time.",
    ready: true,
  },
  {
    title: "Go deeper",
    detail: "Two more lesson tracks, quizzes with a gradebook, and recommended boards to aim for once you know the basics.",
    ready: true,
  },
];

function Rounds() {
  return (
    <section aria-labelledby="rounds-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <h2 id="rounds-title" className="text-4xl sm:text-5xl">
          How it works
        </h2>
        <ol className="mt-10 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-4">
          {rounds.map((round, i) => (
            <li
              key={round.title}
              className={`flex flex-col rounded-card p-5 sm:p-6 ${
                round.ready ? "bg-surface shadow-card" : "border-2 border-dashed border-line-strong"
              }`}
            >
              <h3 className={`flex items-baseline gap-3 text-2xl ${round.ready ? "" : "text-ink-muted"}`}>
                <span aria-hidden="true" className="font-display text-3xl text-accent">
                  {i + 1}
                </span>
                <span>
                  <span className="sr-only">Step {i + 1}: </span>
                  {round.title}
                </span>
              </h3>
              <p className="mt-2 flex-1 text-base text-ink-muted">{round.detail}</p>
              <p className="mt-4">
                {round.ready ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-3 py-1 text-sm font-bold text-correct">
                    <CheckIcon size={16} />
                    Ready now
                  </span>
                ) : (
                  <span className="rounded-full bg-sunken px-3 py-1 text-sm font-bold text-ink-muted">
                    Coming soon
                  </span>
                )}
              </p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** A made-up example game, labelled as one, to show what a coaching grade looks like. */
const exampleBoard: { area: AreaKey; letter: GradeLetter; fact: string }[] = [
  { area: "gold", letter: "C", fact: "38 gold left over" },
  { area: "levelling", letter: "A", fact: "Level 8 on time" },
  { area: "upgrades", letter: "B", fact: "4 star upgrades" },
  { area: "items", letter: "S", fact: "3 items on the carry" },
  { area: "positioning", letter: "A", fact: "Beat your team's odds" },
  { area: "scouting", letter: "A", fact: "Nobody copied your units" },
];

function ExampleBoard() {
  return (
    <section aria-labelledby="example-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
          <div>
            <h2 id="example-title" className="text-4xl sm:text-5xl">
              After every game, your own board
            </h2>
            <p className="mt-4 max-w-prose text-lg text-ink-muted">
              Six subjects, each with a letter. Then one thing that went well, one thing to try
              next time, and the lesson that teaches it. Private to you, never a public score.
            </p>
            <div className="mt-6 rounded-card bg-sunken p-5">
              <p className="text-base">
                <span className="font-bold text-correct">What went well: </span>
                You built your items well: one unit carried 3 finished items.
              </p>
              <p className="mt-3 text-base">
                <span className="font-bold text-primary">One thing to try: </span>
                Next time, try spending more of your gold before your game ends. You finished 3rd
                holding 38 gold.
              </p>
            </div>
          </div>

          <figure className="m-0">
            <ul className="perspective-stage grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-2">
              {exampleBoard.map((tile) => (
                <li key={tile.area} className="flex flex-col items-start gap-2 rounded-card bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:gap-4">
                  <GradeTile letter={tile.letter} decorative />
                  <span className="min-w-0">
                    <span className="block font-extrabold leading-tight">{AREA_INFO[tile.area].name}</span>
                    <span className="block text-sm text-ink-muted">{tile.fact}</span>
                    <span className="sr-only">
                      Grade {tile.letter}, {LETTER_LABELS[tile.letter]}.
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <figcaption className="mt-3 text-sm text-ink-muted">Example game, made up for this page.</figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}

const promises = [
  { line: "One idea at a time.", detail: "Each lesson teaches one thing, shows it, and checks it with a few short questions." },
  { line: "Every game word, explained.", detail: "New words come with their meaning right next to them." },
  { line: "Kind, specific feedback.", detail: "Everyone loses while they learn. Feedback names one real number and one thing to try." },
];

function Promises() {
  return (
    <section aria-labelledby="promise-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <h2 id="promise-title" className="max-w-2xl text-4xl sm:text-5xl">
          Made for nervous beginners
        </h2>
        <ul className="mt-10 grid list-none gap-4 p-0 md:grid-cols-3">
          {promises.map((p) => (
            <li key={p.line} className="rounded-card bg-surface p-6 shadow-card">
              <p className="text-2xl leading-tight font-extrabold text-accent">{p.line}</p>
              <p className="mt-2 text-base text-ink-muted">{p.detail}</p>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Button href={TUTORIAL_HREF} variant="secondary" size="lg" className="w-full sm:w-auto">
            Start the tutorial
          </Button>
          <p className="text-base text-ink-muted">Your progress is saved on this device.</p>
        </div>
      </Container>
    </section>
  );
}

/** A gameplay clip dropped at public/hero/gameplay.mp4 replaces the art backdrop. */
const VIDEO_FILE = path.join(process.cwd(), "public", "hero", "gameplay.mp4");

export default function HomePage() {
  const lessons = getLessons("quick-start");
  const total = TRACK_IDS.reduce((sum, id) => sum + getLessons(id).length, 0);
  return (
    <>
      <Hero
        lessonCount={total}
        trackCount={TRACK_IDS.length}
        firstLessonId={lessons[0].id}
        images={getShowcaseArt(12)}
        videoSrc={existsSync(VIDEO_FILE) ? "/hero/gameplay.mp4" : undefined}
      />
      <Rounds />
      <ExampleBoard />
      <Promises />
    </>
  );
}
