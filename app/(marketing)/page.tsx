import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

const TUTORIAL_HREF = "/lessons/quick-start";
const LINK_HREF = "/link";

type Step = {
  title: string;
  detail: string;
  ready: boolean;
};

const steps: Step[] = [
  {
    title: "Learn the basics",
    detail:
      "8 short lessons, about 10 minutes in total. One idea per screen, with a quick question after each so you know it stuck.",
    ready: true,
  },
  {
    title: "Play 3 games on your own",
    detail:
      "Play the real game at your own pace. If you want, keep a few written reminders open to read between rounds. Nothing watches your game or tells you what to do while you play.",
    ready: false,
  },
  {
    title: "Get your coaching grade",
    detail:
      "After those games, you get a private coaching grade and 2 or 3 specific things to work on next, each with the reason why.",
    ready: false,
  },
  {
    title: "Go deeper and see yourself improve",
    detail:
      "Unlock deeper lessons as you go, and watch your progress build up game by game.",
    ready: false,
  },
];

const promises = [
  {
    line: "One idea per screen.",
    detail: "Each screen teaches one thing. Read it, answer one quick question, move on.",
  },
  {
    line: "Every game word, explained.",
    detail:
      "When a new word shows up, its meaning is right there next to it. Nothing is left for you to look up.",
  },
  {
    line: "We never mock a game that went poorly.",
    detail:
      "Everyone loses while they learn. Feedback is kind, specific, and always tells you why.",
  },
];

function ArrowRight() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CheckMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** A hand-drawn stroke under a phrase. Drawn once on load. */
function Scribble() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 16"
      preserveAspectRatio="none"
      className="pointer-events-none absolute -bottom-1 left-0 h-[0.32em] w-full overflow-visible text-primary"
    >
      <path
        d="M3 11 C 60 4, 120 3, 175 6 S 262 13, 297 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1"
        className="animate-draw"
      />
    </svg>
  );
}

function Hero() {
  return (
    <Container as="section" aria-labelledby="hero-title" className="pt-6 pb-16 sm:pt-12 sm:pb-24">
      <div className="animate-rise">
        <p className="mb-5 inline-flex items-center gap-2 text-base font-bold text-ink-muted">
          <span aria-hidden="true" className="h-0.5 w-6 rounded-full bg-ink-muted" />
          For people who have never played
        </p>
        <h1 id="hero-title" className="max-w-5xl text-display font-semibold">
          New to Teamfight Tactics?{" "}
          <span className="relative inline-block whitespace-nowrap italic">
            Start here.
            <Scribble />
          </span>
        </h1>
      </div>
      <div className="mt-8 grid items-start gap-12 lg:mt-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
        <div className="animate-rise [animation-delay:80ms]">
          <p className="max-w-xl text-lg leading-relaxed sm:text-xl">
            Teamfight Tactics, or TFT, is a strategy game where eight players each build a team
            that fights on its own. Learning TFT teaches you how it works, one small idea at a time,
            in plain words.
          </p>
          <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Button href={TUTORIAL_HREF} size="lg" className="w-full sm:w-auto sm:shrink-0">
              Start the 10-minute tutorial
              <ArrowRight />
            </Button>
            <p className="text-base text-ink-muted sm:whitespace-nowrap">
              No account needed. 8 short lessons.
            </p>
          </div>
          <p className="mt-6 text-base text-ink-muted">
            Already playing?{" "}
            <Link
              href={LINK_HREF}
              className="rounded-sm font-bold text-primary underline underline-offset-4 hover:text-primary-strong"
            >
              Link your Riot ID
            </Link>{" "}
            to see your games and a coaching grade for each one.
          </p>
        </div>

        <IndexCard />
      </div>
    </Container>
  );
}

/** A sample of the teaching style: plain sentences, with game words explained in place. */
function IndexCard() {
  return (
    <div className="animate-rise [animation-delay:180ms] lg:-mt-6">
      <Card
        as="figure"
        padding="none"
        elevation="lift"
        className="relative mx-auto max-w-md rotate-[-1.5deg] overflow-hidden"
      >
        <div className="border-b-2 border-line-strong px-6 pt-6 pb-4 sm:px-7">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-ink-muted">
            A TFT game in four lines
          </p>
        </div>
        <ol className="ruled list-none px-5 pb-5 text-base leading-8 sm:px-7 sm:text-[1.0625rem]">
          <li>Eight players each build a team.</li>
          <li>Teams then fight on their own.</li>
          <li>
            Lose a fight and you lose{" "}
            <span className="underline decoration-primary decoration-dotted decoration-2 underline-offset-4">
              health
            </span>
            .
          </li>
          <li>The last player standing wins.</li>
        </ol>
        <figcaption className="mx-4 mb-4 rounded-control bg-primary-tint px-4 py-3 text-base leading-snug sm:mx-5 sm:mb-5">
          <span className="font-bold text-primary-strong">health:</span> your life total. It drops
          when you lose a fight, and at zero you are out of the game.
        </figcaption>
      </Card>
      <p className="mx-auto mt-5 max-w-md text-center text-base text-ink-muted lg:text-left">
        Every game word is explained right where you meet it.
      </p>
    </div>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="border-t border-line bg-surface/60 py-16 sm:py-24">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <h2 id="how-title" className="text-4xl sm:text-5xl">
              How it works
            </h2>
            <p className="mt-4 max-w-sm text-lg text-ink-muted">
              Four steps, in order. The first one is ready today. The rest are on the way.
            </p>
          </div>

          <ol className="relative list-none">
            {steps.map((step, i) => (
              <li key={step.title} className="relative grid grid-cols-[3rem_1fr] gap-x-5 pb-10 last:pb-0 sm:gap-x-7">
                {i < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-14 bottom-2 left-6 -translate-x-1/2 border-l-2 ${
                      step.ready ? "border-primary" : "border-dashed border-line-strong"
                    }`}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`flex size-12 items-center justify-center rounded-full font-display text-xl font-semibold ${
                    step.ready
                      ? "bg-primary text-on-primary shadow-press"
                      : "border-2 border-dashed border-line-strong bg-paper text-ink-muted"
                  }`}
                >
                  {i + 1}
                </span>
                <div className="pt-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <h3 className={`text-2xl sm:text-[1.75rem] ${step.ready ? "" : "text-ink-muted"}`}>
                      <span className="sr-only">Step {i + 1}: </span>
                      {step.title}
                    </h3>
                    {step.ready ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-3 py-1 text-sm font-bold text-primary-strong">
                        <CheckMark />
                        Ready now
                      </span>
                    ) : (
                      <span className="rounded-full border border-line-strong bg-sunken px-3 py-1 text-sm font-bold text-ink-muted">
                        Coming soon
                      </span>
                    )}
                  </div>
                  <p className={`mt-2 max-w-xl ${step.ready ? "text-ink" : "text-ink-muted"}`}>
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}

function Promises() {
  return (
    <section aria-labelledby="promise-title" className="py-16 sm:py-24">
      <Container>
        <h2 id="promise-title" className="max-w-2xl text-4xl sm:text-5xl">
          Made for nervous beginners.
        </h2>
        <ul className="mt-10 list-none border-t-2 border-ink">
          {promises.map((p) => (
            <li
              key={p.line}
              className="grid gap-2 border-b border-line py-7 sm:grid-cols-[1.1fr_1fr] sm:gap-10 sm:py-9"
            >
              <p className="font-display text-[1.75rem] leading-tight font-semibold italic [font-variation-settings:'SOFT'_100] sm:text-4xl">
                {p.line}
              </p>
              <p className="text-ink-muted sm:pt-1.5">{p.detail}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function ClosingCall() {
  return (
    <section aria-labelledby="closing-title" className="pb-20 sm:pb-28">
      <Container width="narrow" className="text-center">
        <h2 id="closing-title" className="text-3xl sm:text-4xl">
          Ten minutes from now, you will know how a game of TFT works.
        </h2>
        <div className="mt-8 flex justify-center">
          <Button href={TUTORIAL_HREF} variant="secondary" size="md" className="w-full sm:w-auto">
            Start the 10-minute tutorial
          </Button>
        </div>
      </Container>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Promises />
      <ClosingCall />
    </>
  );
}
