import { existsSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { GradePeek, LessonPeek, LookupPeek, PracticePeek } from "@/components/home/Peeks";
import { Reveal } from "@/components/home/Reveal";
import { LessonIcon } from "@/components/lesson/LessonIcon";
import { ArrowRightIcon, CheckIcon } from "@/components/lesson/icons";
import { HeroBackdrop } from "@/components/stage/HeroBackdrop";
import { Marquee } from "@/components/stage/Marquee";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getLandingPreview, type LandingPreview } from "@/lib/landing";
import { countWord, listWords } from "@/lib/format";
import { TRACK_IDS } from "@/lib/lessons";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { QUIZ_SECTIONS, QUIZ_SUBJECTS } from "@/lib/quizzes/types";
import { getShowcaseArt } from "@/lib/sets/showcase";

const LESSON_HREF = (id: string) => `/lessons/${TRACK_IDS[0]}/${id}`;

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
          <Button href={LESSONS_HREF} variant="secondary" size="lg">
            Browse all lessons
          </Button>
        </div>
      </Container>

      <Container className="relative pb-6">
        <ul className="grid list-none gap-5 border-t border-ink/15 p-0 pt-6 text-left sm:grid-cols-3 sm:gap-8">
          <li>
            <h2 className="font-display text-lg font-normal tracking-wide text-accent">
              {lessonCount} lessons, {trackCount} levels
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
            <span aria-hidden="true" className="inline-block animate-[cue_2.4s_var(--ease-snap)_3]">
              <ArrowRightIcon size={16} className="rotate-90" />
            </span>
          </a>
        </p>
      </Container>
    </section>
  );
}

/** Each step and track keeps one accent, so the page has a rhythm of colour (green and pink are left for "done" and the action). */
const TONES = [
  { text: "text-accent", bar: "bg-accent", tint: "bg-accent-tint" },
  { text: "text-sky", bar: "bg-sky", tint: "bg-sky-tint" },
  { text: "text-retry", bar: "bg-retry", tint: "bg-retry-tint" },
  { text: "text-correct", bar: "bg-correct", tint: "bg-correct-tint" },
];

type Step = { title: string; detail: string; link: { label: string; href: string }; picture: ReactNode };

function HowItWorks({ preview }: { preview: LandingPreview }) {
  const { firstLesson, board, recipe, byCost, tracks } = preview;
  const steps: Step[] = [
    {
      title: "Learn the basics",
      detail:
        `Start with ${tracks[0]?.level ?? "the first level"}. Each lesson teaches one idea on a few short cards, gives you a picture to play with, and checks it with a few quick questions.`,
      link: { label: "Open lesson 1", href: LESSON_HREF(firstLesson.id) },
      picture: <LessonPeek lesson={firstLesson} />,
    },
    {
      title: "Practise on a picture of the game",
      detail:
        "Lessons come with pictures of the game made from real units. The cheat sheet has a practice round too: buy units, drag them onto the board and sell them, at your own pace, before you try it in a real game.",
      link: { label: "Try the practice round", href: "/cheat-sheet#screen" },
      picture: board ? <PracticePeek board={board} /> : null,
    },
    {
      title: "Play, then get a coaching grade",
      detail:
        "Play real games at your own pace; nothing here watches a game while you play. Link your Riot ID and every game comes back as a private coaching grade with one thing to try next time.",
      link: { label: "Link your Riot ID", href: "/link" },
      picture: <GradePeek />,
    },
    {
      title: "Look up anything",
      detail:
        "The cheat sheet has the screen, item recipes, traits, units, levels and game words in one place. Point at anything to see its card.",
      link: { label: "Open the cheat sheet", href: "/cheat-sheet" },
      picture: <LookupPeek recipe={recipe} byCost={byCost} />,
    },
  ];

  return (
    <section aria-labelledby="rounds-title" className="border-t border-line/60 py-16 sm:py-24">
      <Container>
        <Reveal>
          <h2 id="rounds-title" className="text-4xl sm:text-5xl">
            How it works
          </h2>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">{countWord(steps.length, true)} steps, from your first lesson to your next game.</p>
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
                    <Button href={step.link.href} variant="secondary" size="lg" className="group mt-6 w-full sm:w-auto">
                      {step.link.label}
                      <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />
                    </Button>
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

function Inside({ preview }: { preview: LandingPreview }) {
  const { tracks, boards } = preview;
  return (
    <section aria-labelledby="inside-title" className="border-y border-line bg-sunken py-16 sm:py-24">
      <Container>
        <Reveal>
          <h2 id="inside-title" className="text-4xl sm:text-5xl">
            What&rsquo;s inside
          </h2>
          <p className="mt-3 max-w-prose text-lg text-ink-muted">
            {countWord(tracks.length, true)} levels of lessons ({listWords(tracks.map((t) => t.level))}), quizzes, a cheat sheet and recommended boards. All free, and no account is needed. Sign in only if you want your progress on any device.
          </p>
        </Reveal>

        <Reveal className="mt-10">
          <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
            {tracks.map((track, i) => {
              const tone = TONES[i % TONES.length];
              return (
                <li key={track.id}>
                  <Link
                    href={`/lessons/${track.id}`}
                    className="group relative flex h-full flex-col overflow-hidden rounded-card bg-surface p-6 text-ink no-underline shadow-card transition-colors duration-150 hover:bg-raised"
                  >
                    <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1.5 ${tone.bar}`} />
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={`font-display text-base ${tone.text}`}>
                        {i + 1} · {track.level}
                      </span>
                      {i === 0 && <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold text-on-accent ${tone.bar}`}>Start here</span>}
                    </span>
                    <span className="mt-2 text-2xl leading-tight font-extrabold">{track.title}</span>
                    <span className="mt-4 flex items-baseline gap-2">
                      <span className={`font-display text-5xl leading-none ${tone.text}`}>{track.count}</span>
                      <span className="text-base font-bold">lessons</span>
                    </span>
                    {/* One badge per lesson, its idea's icon, as on the lessons page. */}
                    <span aria-hidden="true" className={`mt-4 flex flex-wrap gap-1.5 ${tone.text}`}>
                      {track.icons.map((icon, n) => (
                        <span key={`${icon}-${n}`} className={`inline-flex size-9 items-center justify-center rounded-control ${tone.tint}`}>
                          <LessonIcon name={icon} size={20} />
                        </span>
                      ))}
                    </span>
                    <span className="mt-3 flex-1 text-base text-ink-muted">{track.description}</span>
                    {track.needs && <span className="mt-2 text-sm text-ink-muted">{track.needs}</span>}
                    <span className="mt-5 inline-flex min-h-12 items-center gap-2 text-base font-bold text-primary">
                      Open {track.level}
                      <ArrowRightIcon size={18} className="transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Reveal>

        <Reveal className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          {boards.length > 0 && <BoardsTile boards={boards} />}
          <QuizTile />
        </Reveal>
      </Container>
    </section>
  );
}

function BoardsTile({ boards }: { boards: LandingPreview["boards"] }) {
  return (
    <section aria-labelledby="boards-preview-title" className="flex flex-col rounded-card bg-surface p-6 shadow-card">
      <h3 id="boards-preview-title" className="text-2xl">
        Recommended boards
      </h3>
      <p className="mt-1 text-base text-ink-muted">Teams worth aiming for once you know the basics, each with how to play it.</p>
      <ul className="m-0 mt-5 grid flex-1 list-none gap-3 p-0">
        {boards.map((board) => (
          <li key={board.id} className="flex items-center gap-4 rounded-control bg-raised/50 p-3">
            <span className="relative shrink-0">
              <UnitPortrait unit={board.carry} card={false} edge sizes="128px" className="size-16 rounded-control" />
              <span className="absolute -bottom-2 left-1/2 flex w-max -translate-x-1/2 gap-0.5">
                {board.carryItems.map((item) =>
                  item.imageUrl ? (
                    <Image key={item.id} src={item.imageUrl} alt="" width={20} height={20} className="rounded-sm ring-1 ring-sunken" />
                  ) : null,
                )}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-tight font-bold">{board.name}</span>
              <span className="block text-sm text-ink-muted">
                Level {board.level} · carry: {board.carry.name}
                {board.carryItems.length > 0 && <span className="sr-only">, holding {board.carryItems.map((i) => i.name).join(", ")}</span>}
              </span>
              <span aria-hidden="true" className="mt-2 flex flex-wrap gap-1">
                {board.units.slice(0, 8).map((unit, i) => (
                  <UnitPortrait key={`${unit.name}-${i}`} unit={unit} card={false} edge sizes="56px" className="size-7 rounded-md" />
                ))}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <Button href="/boards" variant="secondary" size="lg" className="mt-5 w-full sm:w-auto sm:self-start">
        See all boards
      </Button>
    </section>
  );
}

function QuizTile() {
  return (
    <section aria-labelledby="quiz-preview-title" className="ruled flex flex-col rounded-card bg-surface p-6 shadow-card">
      <h3 id="quiz-preview-title" className="text-2xl">
        Quizzes
      </h3>
      <p className="mt-1 text-base text-ink-muted">
        Short quizzes in {QUIZ_SUBJECTS.length} subjects, from how the game works to judging real game moments. Each subject gets its own line in
        your gradebook.
      </p>
      {QUIZ_SECTIONS.map((section, i) => (
        <div key={section.id} className={`mt-4 ${i === QUIZ_SECTIONS.length - 1 ? "flex-1" : ""}`}>
          <h4 className="text-sm font-bold tracking-[0.12em] text-ink-muted uppercase">{section.name}</h4>
          <ul className="m-0 mt-2 grid list-none grid-cols-2 content-start gap-x-4 gap-y-2.5 p-0">
            {QUIZ_SUBJECTS.filter((subject) => subject.section === section.id).map((subject) => (
              <li key={subject.id} className="flex items-center gap-2.5 font-bold leading-tight">
                {/* An empty mark waiting for its grade, as on the gradebook. */}
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-ink-muted/60 font-marker text-base text-ink-muted"
                >
                  ?
                </span>
                {subject.name}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Button href="/quizzes" variant="secondary" size="lg" className="mt-5 w-full sm:w-auto sm:self-start">
        Try a quiz
      </Button>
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
    <section aria-labelledby="promise-title" className="py-16 sm:py-24">
      <Container>
        <Reveal>
          <Marquee className="px-6 py-10 sm:px-12 sm:py-14">
            <h2 id="promise-title" className="text-center font-display text-[clamp(2rem,6vw,4rem)] leading-[0.95] font-normal">
              Made for <span className="text-accent">nervous beginners</span>
            </h2>
            <ul className="m-0 mt-10 grid list-none gap-6 p-0 md:grid-cols-3 md:gap-8">
              {promises.map((p, i) => {
                const tone = TONES[i % TONES.length];
                return (
                  <li key={p.line} className="flex gap-3">
                    <span aria-hidden="true" className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-sunken ${tone.text}`}>
                      <CheckIcon size={18} />
                    </span>
                    <span>
                      <span className="block text-xl leading-tight font-extrabold">{p.line}</span>
                      <span className="mt-1 block text-base text-ink-muted">{p.detail}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-10 flex flex-col items-center gap-3">
              <Button href={LESSONS_HREF} variant="secondary" size="lg" className="w-full sm:w-auto">
                Browse all lessons
              </Button>
              <p className="text-base text-ink-muted">No account needed: your progress is saved in this browser.</p>
            </div>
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
  const total = preview.tracks.reduce((sum, track) => sum + track.count, 0);
  return (
    <>
      <Hero
        lessonCount={total}
        trackCount={TRACK_IDS.length}
        firstLessonId={preview.firstLesson.id}
        images={getShowcaseArt(6)}
        videoSrc={existsSync(VIDEO_FILE) ? "/hero/gameplay.mp4" : undefined}
      />
      <HowItWorks preview={preview} />
      <Inside preview={preview} />
      <Promises />
    </>
  );
}
