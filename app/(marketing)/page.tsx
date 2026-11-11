import Link from "next/link";
import { GradeTile } from "@/components/grade/GradeTile";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { Marquee } from "@/components/stage/Marquee";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import { getLessons, type Lesson } from "@/lib/lessons";
import type { AreaKey, GradeLetter } from "@/lib/rating/types";

const TUTORIAL_HREF = "/lessons/quick-start";
const LESSON_HREF = (id: string) => `/lessons/quick-start/${id}`;

/** The marquee sign across the top of the stage. */
function Sign({ lessonCount }: { lessonCount: number }) {
  return (
    <Marquee className="animate-pop">
      <div className="px-2 py-2 text-center sm:px-6 sm:py-4">
        <h1 className="font-display text-display font-normal tracking-normal">
          New to TFT?
          <span className="block text-accent">Start here.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-ink-muted sm:text-xl">
          Teamfight Tactics is a strategy game where eight players each build a team that fights on
          its own. Learn it one tile at a time: {lessonCount} short lessons, each with a quick
          question so you know it stuck.
        </p>
      </div>
    </Marquee>
  );
}

/** The lesson board: the first tile is the start button, the rest open their lesson. */
function LessonBoard({ lessons }: { lessons: Lesson[] }) {
  return (
    <ol className="perspective-stage mt-6 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 sm:gap-4">
      {lessons.map((lesson, i) => (
        <li
          key={lesson.id}
          className="animate-flip-in"
          style={{ animationDelay: `${180 + i * 55}ms` }}
        >
          {i === 0 ? <StartTile lesson={lesson} /> : <LessonTile lesson={lesson} index={i} />}
        </li>
      ))}
    </ol>
  );
}

function StartTile({ lesson }: { lesson: Lesson }) {
  return (
    <Link
      href={LESSON_HREF(lesson.id)}
      className="group flex h-full min-h-40 flex-col justify-between rounded-card bg-primary p-4 text-on-primary no-underline shadow-press transition-transform duration-200 ease-out hover:-translate-y-1 active:translate-y-0.5 sm:min-h-44 sm:p-5"
    >
      <span className="font-display text-3xl leading-none sm:text-4xl">01</span>
      <span>
        <span className="block text-lg leading-tight font-extrabold sm:text-xl">{lesson.title}</span>
        <span className="mt-2 inline-flex items-center gap-2 font-display text-sm tracking-wide sm:text-base">
          Start here
          <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
        </span>
      </span>
    </Link>
  );
}

function LessonTile({ lesson, index }: { lesson: Lesson; index: number }) {
  return (
    <Link
      href={LESSON_HREF(lesson.id)}
      className="group flex h-full min-h-40 flex-col justify-between rounded-card bg-surface p-4 text-ink no-underline shadow-card transition-[transform,background-color] duration-200 ease-out hover:-translate-y-1 hover:bg-raised sm:min-h-44 sm:p-5"
    >
      <span className="font-display text-3xl leading-none text-accent sm:text-4xl">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span>
        <span className="block text-lg leading-tight font-extrabold sm:text-xl">{lesson.title}</span>
        <span className="mt-1 hidden text-base leading-snug text-ink-muted sm:block">{lesson.teaser}</span>
      </span>
    </Link>
  );
}

function Hero({ lessons }: { lessons: Lesson[] }) {
  return (
    <Container as="section" aria-label="Start learning" className="pt-2 pb-16 sm:pt-4 sm:pb-24">
      <Sign lessonCount={lessons.length} />
      <LessonBoard lessons={lessons} />
      <div className="mt-6 flex flex-col gap-2 text-base text-ink-muted sm:flex-row sm:items-center sm:justify-between">
        <p>No account needed. About 15 minutes. Every game word is explained where you meet it.</p>
        <p>
          Already playing?{" "}
          <Link href="/link" className="font-bold text-primary underline hover:text-ink">
            Link your Riot ID
          </Link>{" "}
          to grade your games.
        </p>
      </div>
    </Container>
  );
}

const rounds = [
  {
    title: "Learn the basics",
    detail: "Short lessons with a picture and a quick question each. One idea at a time.",
    ready: true,
  },
  {
    title: "Play real games",
    detail: "Play TFT at your own pace. Nothing here watches your game or tells you what to do while you play.",
    ready: true,
  },
  {
    title: "Get your coaching grade",
    detail: "Link your Riot ID. Every game comes back as a private grade with one thing to try next time.",
    ready: true,
  },
  {
    title: "Go deeper",
    detail: "Deeper lessons unlock as you play, and a timeline shows your progress game by game.",
    ready: false,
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
  { area: "team", letter: "B", fact: "Close to the top 4" },
  { area: "economy", letter: "C", fact: "38 gold left over" },
  { area: "items", letter: "S", fact: "3 items on the carry" },
  { area: "execution", letter: "A", fact: "Beat your team's odds" },
  { area: "flexibility", letter: "A", fact: "Nobody copied your units" },
];

function ExampleBoard() {
  return (
    <section aria-labelledby="example-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-14">
          <div>
            <h2 id="example-title" className="text-4xl sm:text-5xl">
              After every game, your own board
            </h2>
            <p className="mt-4 max-w-prose text-lg text-ink-muted">
              Five categories, each with a letter. Then one thing that went well, one thing to try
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
            <ul className="perspective-stage grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
              {exampleBoard.map((tile) => (
                <li key={tile.area} className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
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
  { line: "One idea at a time.", detail: "Each lesson teaches one thing, shows it, and checks it with one question." },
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

export default function HomePage() {
  const lessons = getLessons("quick-start");
  return (
    <>
      <Hero lessons={lessons} />
      <Rounds />
      <ExampleBoard />
      <Promises />
    </>
  );
}
