"use client";

import { useState, type ReactNode } from "react";
import { PlayerList } from "@/components/game/PlayerList";
import { GoldTab } from "@/components/game/ShopPanel";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { HEALTH_BANDS } from "@/config/quiz";
import rules from "@/data/rules.json";
import {
  HEALTH_BANDS_ORDER,
  HEALTH_WORDS,
  MOVE_WORDS,
  decide,
  walkPath,
  whatWouldChange,
  type Answers,
  type HealthBand,
  type Question,
} from "@/lib/lessons/spend-or-save";
import type { UnitView } from "@/lib/sets/catalog";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import { focusRegion } from "@/lib/lessons/focus-regions";
import { Scene, SceneLabel, Stage } from "./Stage";
import { Choice } from "./Switches";

/** Made-up gold shown on the tab: below the top interest step, or above it. */
const EXAMPLE_GOLD = { little: 18, lot: rules.maxInterestGold + 12 };
/** Made-up length of the "long" win streak on the streak pill. */
const EXAMPLE_STREAK = 5;
const EXAMPLE_LEVEL = 6;

const BAND_HINT: Record<HealthBand, string> = {
  high: `about ${HEALTH_BANDS.high} or more`,
  medium: "in between",
  low: `about ${HEALTH_BANDS.low} or less`,
};

/** Each yes/no question in plain words, with a short line saying what it means. */
const QUESTION_WORDS: Record<Question, { ask: string; hint: string }> = {
  reroll: {
    ask: "Does your board stay at a low level on purpose to roll?",
    hint: "Most boards level up and save the big roll for level 8 (level 9 for a 5-cost carry), and this picture covers the rounds before it. A few boards stay low on purpose to find copies of cheap units.",
  },
  winStreak: { ask: "Are you on a long win streak?", hint: "With high health, a small spend can keep a long streak going." },
  unitReady: { ask: "Is a strong unit on your bench ready for the board?", hint: "One that makes your board better as soon as a level gives it a spot." },
  pairs: { ask: "Do you have several pairs on your bench?", hint: "Two copies of a unit, one copy short of an upgrade." },
  gold: {
    ask: `Do you have more than ${rules.maxInterestGold} gold?`,
    hint: `Interest stops growing at ${rules.maxInterestGold}. Gold above it earns no extra interest, but it buys level tempo and pays for your big roll.`,
  },
};

const YES_NO = [
  { id: "yes" as const, text: "Yes" },
  { id: "no" as const, text: "No" },
];

/**
 * The "Spend or save?" rule as a short path: pick your health, answer only
 * the yes/no questions that can still change the move (lib/lessons/spend-or-save
 * `walkPath`, worked out from the lesson's decision table), and the move
 * appears at the end with its reason and the one change that would flip it.
 * Every step stays lit and joined, so the path reads as why. Above it, a small
 * picture of that moment (gold tab, health tag, a bench from a recommended
 * board's units) follows the answers. Study material: nothing reads a live game.
 */
export function SpendOrSave({
  alt,
  units,
  madeUp = false,
  picture = null,
}: {
  alt: string;
  units: UnitView[];
  madeUp?: boolean;
  /** Your tactician picture, the same one the game screen picture gives "You". */
  picture?: string | null;
}) {
  const [health, setHealth] = useState<HealthBand>("medium");
  const [answers, setAnswers] = useState<Answers>({ reroll: false, pairs: true, unitReady: false, gold: false, winStreak: false });
  // Steps animate in only after the first pick, so the page opens still.
  const [touched, setTouched] = useState(false);
  const touch = () => setTouched(true);

  const { asked, situation: s } = walkPath(health, answers);
  const { move, reason } = decide(s);
  const change = whatWouldChange(s);

  const cheap = units.filter((u) => u.cost <= 2).slice(0, 3);
  const strong = units.find((u) => u.cost >= 3 && !cheap.includes(u)) ?? units.find((u) => !cheap.includes(u));

  return (
    <Stage
      alt={alt}
      picture={boardLabel({ madeUp }, PICTURE_WHAT.madeUpMoment)}
      note="Example numbers. The health bands are a rule of thumb for learning, not a game rule: judge your health against the other players."
    >
      <Scene region="moment">
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <GoldTab gold={EXAMPLE_GOLD[s.gold]} streak={s.winStreak ? EXAMPLE_STREAK : undefined} streakKind="win" spoken />
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-muted">{HEALTH_WORDS[s.health]} health</span>
            <PlayerList players={[{ name: "You", health: HEALTH_BANDS.example[s.health], you: true, level: EXAMPLE_LEVEL, picture, next: false }]} />
          </div>
        </div>
        <SceneLabel className="mt-3">Bench</SceneLabel>
        <ul aria-label="Your bench" className="mt-1 flex min-h-11 list-none flex-wrap items-end gap-1.5 p-0">
          {cheap.map((u) =>
            (s.pairs ? [0, 1] : [0]).map((copy) => (
              <li key={`${u.id}-${copy}`}>
                <UnitPortrait unit={u} sizes="96px" edge className="size-9 rounded-sm" />
                <span className="sr-only">{u.name}</span>
              </li>
            )),
          )}
          {s.unitReady && strong && (
            <li className="flex animate-pop flex-col items-center">
              <UnitPortrait unit={strong} sizes="96px" edge className="size-9 rounded-sm" />
              <span className="mt-0.5 rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">ready</span>
              <span className="sr-only">{strong.name}, a strong unit ready to go on the board once you level</span>
            </li>
          )}
        </ul>
        <p className="mt-1 mb-0 text-xs text-ink-muted">
          {s.pairs ? `${cheap.length} pairs, each one copy short of an upgrade.` : "Single copies only, no pairs."}
        </p>
      </Scene>

      <ol aria-label="From your health to the move" className="m-0 mt-5 list-none p-0">
        <Step mark={1} region="health">
          <Ask ask="How much health do you have?" />
          <Choice
            label="How much health do you have?"
            showLabel={false}
            value={health}
            options={HEALTH_BANDS_ORDER.map((b) => ({ id: b, text: HEALTH_WORDS[b], hint: BAND_HINT[b] }))}
            onPick={(b) => {
              touch();
              setHealth(b);
            }}
          />
        </Step>
        {asked.map((q, i) => (
          <Step key={`${health}-${q}`} mark={i + 2} enter={touched} region="path">
            <Ask ask={QUESTION_WORDS[q].ask} hint={QUESTION_WORDS[q].hint} />
            <Choice
              label={QUESTION_WORDS[q].ask}
              showLabel={false}
              value={answers[q] ? "yes" : "no"}
              options={YES_NO}
              onPick={(id) => {
                touch();
                setAnswers((now) => ({ ...now, [q]: id === "yes" }));
              }}
            />
          </Step>
        ))}
        <Step mark={<ArrowRightIcon size={16} />} last region="move">
          <div aria-live="polite">
            <Pop key={`${move}-${reason}`} enter={touched} className="rounded-control bg-accent-tint px-4 py-3">
              <p className="m-0 text-small font-bold text-accent">So the move is</p>
              <p className="m-0 mt-0.5 font-display text-3xl leading-tight text-ink">{MOVE_WORDS[move]}</p>
              <p className="m-0 mt-2 text-body leading-normal text-ink">{reason}</p>
              <p className="m-0 mt-2 text-small leading-snug text-ink">
                <span className="font-bold text-accent">What would change it: </span>
                {change ? `${change.text}, it would be ${MOVE_WORDS[change.move]}.` : "No single change would give another move."}
              </p>
            </Pop>
          </div>
        </Step>
      </ol>
    </Stage>
  );
}

/**
 * One step on the path: a lit mark joined to the next step by a line. `enter`
 * is read once, when the step first appears, so only new steps rise in.
 */
function Step({
  mark,
  last = false,
  enter = false,
  region,
  children,
}: {
  mark: ReactNode;
  last?: boolean;
  enter?: boolean;
  /** The part name a reading card can point at (lib/lessons/focus-regions). */
  region: string;
  children: ReactNode;
}) {
  const [rise] = useState(enter);
  return (
    <li {...focusRegion(region)} className={`relative grid rounded-control grid-cols-[2rem_minmax(0,1fr)] gap-x-3 ${last ? "" : "pb-5"} ${rise ? "animate-rise" : ""}`}>
      {!last && <span aria-hidden="true" className="absolute top-8 bottom-0 left-3.75 w-0.5 bg-accent/50" />}
      <span
        aria-hidden="true"
        className="relative flex size-8 items-center justify-center rounded-full bg-accent font-display text-small leading-none text-on-accent"
      >
        {mark}
      </span>
      <div className="grid min-w-0 gap-2">{children}</div>
    </li>
  );
}

/** The result card's body; it pops in when a new move replaces the old one (keyed by the move). */
function Pop({ enter, className, children }: { enter: boolean; className: string; children: ReactNode }) {
  const [pop] = useState(enter);
  return <div className={`${className} ${pop ? "animate-pop" : ""}`}>{children}</div>;
}

function Ask({ ask, hint }: { ask: string; hint?: string }) {
  return (
    <div className="pt-1">
      <p className="m-0 text-body leading-snug font-bold text-ink">{ask}</p>
      {hint && <p className="m-0 mt-0.5 text-small leading-snug text-ink-muted">{hint}</p>}
    </div>
  );
}
