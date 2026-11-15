import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import type { ReactNode } from "react";
import { GradebookPeek, LessonPeek, LookupPeek, PracticePeek, QuizMomentPeek } from "@/components/home/Peeks";
import { Reveal } from "@/components/home/Reveal";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Marquee } from "@/components/stage/Marquee";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getLandingPreview, type LandingPreview } from "@/lib/landing";
import { countWord } from "@/lib/format";
import { TRACK_IDS, getLesson } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { QUIZ_SUBJECTS } from "@/lib/quizzes/types";
import { getShowcaseArt } from "@/lib/sets/showcase";

const LESSON_HREF = (id: string) => `/lessons/${TRACK_IDS[0]}/${id}`;
/** The Fundamentals lesson that shows how to pick a recommended board for a first game. */
const BOARD_LESSON_ID = "first-game-plan";

/** What makes it beginner-friendly, under the hero's actions. */
const PROMISES = [
  { line: "One idea at a time", detail: "Each lesson teaches one thing, shows it and checks it with a few short questions." },
  { line: "Every game word, explained", detail: "New words come with their meaning right next to them." },
  { line: "Free, no account needed", detail: "Your progress is saved in this browser. Sign in only to keep it on any device." },
];

/** The landing hero: full screen, game art behind, one big action and one quiet one. */
function Hero({
  firstLessonId,
  images,
  videoSrc,
}: {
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
          Learn Teamfight Tactics from your very first game: short lessons, pictures to practice on, quizzes and a cheat
          sheet.
        </p>
        <div className="mt-10 flex w-full max-w-sm animate-rise flex-col items-stretch gap-4 [animation-delay:220ms] sm:w-auto sm:max-w-none sm:items-center">
          <Button href={LESSON_HREF(firstLessonId)} size="xl" className="group">
            Start learning
            <ArrowRightIcon size={26} className="transition-transform group-hover:translate-x-1" />
          </Button>
          <Button href={LESSONS_HREF} variant="secondary" size="lg">
            Browse all lessons
          </Button>
        </div>
      </Container>

      <Container className="relative pb-6">
        <ul className="grid list-none gap-5 border-t border-ink/15 p-0 pt-6 text-left sm:grid-cols-3 sm:gap-8">
          {PROMISES.map((p) => (
            <li key={p.line}>
              <h2 className="font-display text-lg font-normal tracking-wide text-accent">{p.line}</h2>
              <p className="mt-1 text-base text-ink-muted">{p.detail}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex justify-center">
          <a
            href="#path-title"
            className="inline-flex min-h-12 items-center gap-2 rounded-control px-3 text-sm font-bold text-ink-muted no-underline hover:text-ink"
          >
            More below
            <span aria-hidden="true" className="inline-block animate-[cue_2.4s_var(--ease-snap)_3]">
              <ArrowRightIcon size={16} className="rotate-90" />
            </span>
          </a>
        </p>
      </Container>
    </section>
  );
}

/** Each step keeps one accent, so the page has a rhythm of colour (green and pink are left for "done" and the action). */
const TONES = [
  { text: "text-accent", bar: "bg-accent", tint: "bg-accent-tint" },
  { text: "text-sky", bar: "bg-sky", tint: "bg-sky-tint" },
  { text: "text-retry", bar: "bg-retry", tint: "bg-retry-tint" },
  { text: "text-correct", bar: "bg-correct", tint: "bg-correct-tint" },
];

type Step = {
  title: string;
  detail: ReactNode;
  link: { label: string; href: string };
  /** Under the text, before the button. */
  extra?: ReactNode;
  /** After the button: a side note that is not part of the step's action. */
  aside?: ReactNode;
  picture: ReactNode;
};

const TEXT_LINK = "font-bold text-primary underline underline-offset-4 hover:text-ink";

/** The learning path: learn, practice, test, play, review. One step per purpose, each with a real piece of the product. */
function LearningPath({ preview }: { preview: LandingPreview }) {
  const { firstLesson, board, recipe, byCost, tracks, quizMoment } = preview;
  const total = tracks.reduce((sum, track) => sum + track.count, 0);
  const boardLesson = getLesson(TRACK_IDS[0], BOARD_LESSON_ID);
  const steps: Step[] = [
    {
      title: "Learn a concept",
      detail: `Each lesson teaches one idea on a few short cards, then checks it with quick questions. There are ${total} lessons in ${countWord(tracks.length)} levels: start with ${tracks[0]?.level ?? "the first"} and move on when you are ready.`,
      link: { label: "Open lesson 1", href: LESSON_HREF(firstLesson.id) },
      extra: <LevelList tracks={tracks} />,
      picture: <LessonPeek lesson={firstLesson} />,
    },
    {
      title: "Practice it",
      detail:
        "Lessons come with pictures of the game made from real units, so you can try each idea before you play. The cheat sheet has a practice round too: buy units, drag them onto the board and sell them, at your own pace.",
      link: { label: "Try the practice round", href: "/cheat-sheet#screen" },
      picture: board ? <PracticePeek board={board} /> : null,
    },
    {
      title: "Test your understanding",
      detail: `Quizzes put you in moments from a game, in ${QUIZ_SUBJECTS.length} subjects. After each answer you see why the best one wins and what the others miss, and every answer counts toward your gradebook.`,
      link: { label: "Try a quiz", href: "/quizzes" },
      picture: quizMoment ? <QuizMomentPeek moment={quizMoment} /> : null,
    },
    {
      title: "Apply it in a real game",
      detail: (
        <>
          Play a real game: nothing here watches it while you play. Once you&apos;ve finished {tracks[0]?.level ?? "the first level"}, pick one of the{" "}
          <Link href="/boards" className={TEXT_LINK}>
            recommended boards
          </Link>{" "}
          to aim for
          {boardLesson && (
            <>
              {" "}
              (
              <Link href={LESSON_HREF(boardLesson.id)} className={TEXT_LINK}>
                lesson {boardLesson.order}
              </Link>{" "}
              shows how)
            </>
          )}
          . The cheat sheet has the screen, item recipes, traits, units, levels and game words in one place.
        </>
      ),
      link: { label: "Open the cheat sheet", href: "/cheat-sheet" },
      picture: <LookupPeek recipe={recipe} byCost={byCost} />,
    },
    {
      title: "Review and improve",
      detail:
        "After a game, go back to what felt hard. Your gradebook shows which quiz subject to practice next, and every lesson is there to read again.",
      link: { label: "Pick what to practice next", href: "/quizzes" },
      aside: <TesterNote />,
      picture: <GradebookPeek />,
    },
  ];

  return (
    <section aria-labelledby="path-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <Reveal>
          <h2 id="path-title" className="text-4xl sm:text-5xl">
            How you learn
          </h2>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            {countWord(steps.length, true)} steps, from your first lesson to your next game and back again.
          </p>
        </Reveal>
        <ol className="m-0 mt-12 grid list-none gap-16 p-0 sm:mt-16 lg:gap-24">
          {steps.map((step, i) => {
            const tone = TONES[i % TONES.length];
            return (
              <li key={step.title}>
                <Reveal className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
                  <div className={i % 2 === 1 ? "lg:order-2" : undefined}>
                    <p aria-hidden="true" className="flex items-center gap-4">
                      <span className={`font-display text-6xl leading-none sm:text-7xl ${tone.text}`}>{i + 1}</span>
                      <span className={`h-1.5 w-16 rounded-full ${tone.bar}`} />
                    </p>
                    <h3 className="mt-5 text-3xl leading-tight sm:text-4xl">
                      <span className="sr-only">Step {i + 1}: </span>
                      {step.title}
                    </h3>
                    <p className="mt-3 max-w-prose text-lg text-ink-muted">{step.detail}</p>
                    {step.extra}
                    <Button href={step.link.href} variant="secondary" size="lg" className="group mt-6 w-full sm:w-auto">
                      {step.link.label}
                      <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
                    </Button>
                    {step.aside}
                  </div>
                  <div className="min-w-0">{step.picture}</div>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}

/** The three levels of lessons, each with its count, linking to its page. */
function LevelList({ tracks }: { tracks: LandingPreview["tracks"] }) {
  return (
    <ul className="m-0 mt-5 grid max-w-prose list-none gap-2 p-0">
      {tracks.map((track, i) => {
        const tone = TONES[i % TONES.length];
        return (
          <li key={track.id}>
            <Link
              href={`/lessons/${track.id}`}
              className="group flex min-h-12 items-center gap-3 rounded-control bg-surface px-4 py-2 text-ink no-underline transition-colors duration-150 hover:bg-raised"
            >
              <span className={`font-display text-2xl leading-none ${tone.text}`}>{track.count}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-bold">{track.level}</span>
                <span className="block text-sm text-ink-muted">{track.levelLine}</span>
              </span>
              <ArrowRightIcon size={18} className="shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Riot-powered coaching, shown as the extra it is: for invited testers, never needed to learn. */
function TesterNote() {
  return (
    <div className="mt-8 max-w-prose rounded-card bg-sunken p-4 sm:p-5">
      <p className="m-0 inline-flex rounded-full bg-raised px-3 py-0.5 text-sm font-bold text-accent">For invited testers</p>
      <p className="m-0 mt-2 text-base text-ink-muted">
        Riot-powered coaching is for invited testers: link a Riot ID to load your finished games and ranked standings, and get a
        private coaching grade for each game with one thing to try next time. Everything above is open to everyone.
      </p>
    </div>
  );
}

/** The closing sign: one more way in, for anyone who scrolled the whole path. */
function Closing({ firstLessonId }: { firstLessonId: string }) {
  return (
    <section aria-labelledby="promise-title" className="pb-16 sm:pb-24">
      <Container>
        <Reveal>
          <Marquee className="flex flex-col items-center px-6 py-10 text-center sm:px-12 sm:py-12">
            <h2 id="promise-title" className="font-display text-[clamp(2rem,6vw,4rem)] leading-[0.95] font-normal">
              Made for <span className="text-accent">nervous beginners</span>
            </h2>
            <p className="mt-4 max-w-prose text-lg text-ink-muted">Everyone loses while they learn. Start with the first lesson, no account needed.</p>
            <Button href={LESSON_HREF(firstLessonId)} variant="secondary" size="lg" className="group mt-6 w-full sm:w-auto">
              Start lesson 1
              <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
            </Button>
          </Marquee>
        </Reveal>
      </Container>
    </section>
  );
}

/** A gameplay clip dropped at public/hero/gameplay.mp4 replaces the art backdrop. */
const VIDEO_FILE = path.join(process.cwd(), "public", "hero", "gameplay.mp4");

export default function HomePage() {
  const preview = getLandingPreview();
  return (
    <>
      <Hero
        firstLessonId={preview.firstLesson.id}
        images={getShowcaseArt(6)}
        videoSrc={existsSync(VIDEO_FILE) ? "/hero/gameplay.mp4" : undefined}
      />
      <LearningPath preview={preview} />
      <Closing firstLessonId={preview.firstLesson.id} />
    </>
  );
}
