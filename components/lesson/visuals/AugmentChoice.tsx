"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { AugmentIcon as AugmentPicture } from "@/components/game/AugmentCard";
import { AugmentIcon, HealthIcon, RerollIcon } from "@/components/game/icons";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { CoinIcon } from "@/components/lesson/icons";
import rules from "@/data/rules.json";
import {
  FIT_WORD,
  GENERIC_VIEW,
  SLOTS,
  augmentRoundList,
  cardAt,
  streakWords,
  type AugmentCardView,
  type AugmentChoiceView,
  type Fit,
  type Slot,
  type SituationView,
  type Tier,
} from "@/lib/lessons/augment-choice";
import type { UnitView } from "@/lib/sets/catalog";
import { Scene, SceneLabel, Stage, type Verdict } from "./Stage";
import { pickLook } from "./Switches";
import { focusRegion } from "@/lib/lessons/focus-regions";

const FIT_VERDICT: Record<Fit, Verdict> = { best: "good", okay: "okay", poor: "poor" };
const FIT_RING: Record<Fit, string> = { best: "ring-correct", okay: "ring-accent", poor: "ring-retry" };

/** The tier as a small plate in the game's silver, gold or prismatic, drawn our own way. */
const TIER_PLATE: Record<Tier, { word: string; style: CSSProperties }> = {
  silver: { word: "Silver", style: { background: "linear-gradient(to bottom, var(--color-game-tier-silver), var(--color-game-tier-silver-deep))" } },
  gold: { word: "Gold", style: { background: "linear-gradient(to bottom, var(--color-game-tier-gold), var(--color-game-tier-gold-deep))" } },
  prismatic: {
    word: "Prismatic",
    style: {
      background:
        "linear-gradient(135deg, var(--color-game-tier-prism-a) 0%, var(--color-game-tier-prism-b) 38%, var(--color-game-tier-prism-c) 62%, var(--color-game-tier-prism-deep) 100%)",
    },
  },
};
const TIER_EDGE: Record<Tier, string> = { silver: "border-game-tier-silver/45", gold: "border-game-tier-gold/55", prismatic: "border-game-tier-prism-deep/70" };

const PAYS_WORD = { gold: "gold", xp: "experience", rerolls: "rerolls", units: "units" } as const;
const kindWords = (card: AugmentCardView) =>
  card.kind === "economy" ? `Economy${card.pays ? ` · ${PAYS_WORD[card.pays]}` : ""}` : card.kind.charAt(0).toUpperCase() + card.kind.slice(1);

const NO_REROLLS: Record<Slot, number> = { economy: 0, fight: 0, plan: 0 };

/**
 * The choose-one-of-three moment. Pick a situation (a concrete moment at an
 * augment round: round, health, gold, level, streak, the board and bench,
 * units from a saved recommended board), then one of three real augments of
 * one tier, one per kind the lesson names: economy, combat or item, and
 * trait or direction. Each card shows the augment's icon (or its trait's, or
 * a glyph, ringed in the tier colour when the game files have only a
 * placeholder), name, tier and a short version of its text; picking it shows
 * the full text and a verdict (best, okay, poor) with the coach's reason. A
 * reroll swaps a card for another real augment of the same kind and tier.
 * A strip shows the augment rounds from data/rules.json. A set without hand-
 * picked augments gets one plain card per kind and three made-up situations.
 */
export function AugmentChoice({ alt, view }: { alt: string; view: AugmentChoiceView | null }) {
  const { real, situations } = view ?? GENERIC_VIEW;
  const [situationId, setSituationId] = useState(situations[0].id);
  const [rerolls, setRerolls] = useState<Record<Slot, number>>(NO_REROLLS);
  const [picked, setPicked] = useState<Slot | null>(null);
  const now = situations.find((s) => s.id === situationId) ?? situations[0];
  const rounds = augmentRoundList(rules.augmentRounds);
  const pickedCard = picked ? cardAt(now.offers[picked], rerolls[picked]) : null;

  const pickSituation = (id: string) => {
    setSituationId(id);
    setRerolls(NO_REROLLS);
    setPicked(null);
  };

  return (
    <Stage
      alt={alt}
      picture
      verdict={pickedCard ? FIT_VERDICT[pickedCard.fit] : null}
      caption={
        pickedCard ? (
          <>
            <span className="font-bold">{FIT_WORD[pickedCard.fit]}:</span> {pickedCard.why}
          </>
        ) : (
          <>{real ? "Read the moment, then pick the augment that fits it." : `${now.text} Pick the augment that fits.`}</>
        )
      }
      note={
        real
          ? "Real augments in made-up moments. A reroll swaps a card for another augment of the same kind and tier."
          : "Example cards by kind. A reroll swaps a card for another example of its kind."
      }
      controls={
        <div {...focusRegion("situation")} role="group" aria-label="Your situation" className="flex w-full flex-wrap gap-2 rounded-control">
          {situations.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === now.id}
              onClick={() => pickSituation(s.id)}
              className={`flex flex-col items-center justify-center px-3 py-1.5 text-center leading-tight ${pickLook(s.id === now.id)}`}
            >
              <span className="text-small font-bold">{s.label}</span>
              {s.facts && <span className="text-xs text-ink-muted tabular">Round {s.facts.round}</span>}
            </button>
          ))}
        </div>
      }
    >
      {rounds.length > 0 && (
        <p className="m-0 mb-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
          <span className="font-bold">Augment picks at</span>
          {rounds.map((r) => {
            const on = now.facts?.round === r;
            return (
              <span
                key={r}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold tabular transition-colors duration-fast ${
                  on ? "bg-accent text-game-deep" : "bg-game-navy text-accent"
                }`}
              >
                <AugmentIcon size={12} />
                {r}
              </span>
            );
          })}
        </p>
      )}
      <Scene>
        {/* The moment's numbers, then the three augments, then the board: the cards start in the first window on a laptop. */}
        <div {...focusRegion("moment")} className="rounded-control">
          <Moment situation={now} part="facts" />
        </div>
        <p className="mt-3 mb-2 text-center text-small font-bold text-game-trim">Choose one</p>
        <ul {...focusRegion("choices")} className="m-0 grid list-none grid-cols-1 gap-2 rounded-control p-0 sm:grid-cols-3" aria-label="Three augments to choose from">
          {SLOTS.map((slot) => {
            const card = cardAt(now.offers[slot], rerolls[slot]);
            const on = picked === slot;
            return (
              <li key={slot} className="flex min-w-0 items-stretch gap-2 sm:flex-col sm:items-center">
                <button
                  key={`${now.id}-${card.id}`}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${card.name}${card.tier ? `, ${card.tier} augment` : ""}, ${kindWords(card).replace(" · ", ", ")}: ${card.short.replace(/\.$/, "")}${on ? ". Picked" : ". Pick"}`}
                  onClick={() => setPicked(slot)}
                  className={`flex min-w-0 flex-1 animate-flip-in cursor-pointer items-center gap-3 rounded-control border game-panel px-3 py-2.5 text-left transition-transform duration-fast hover:-translate-y-0.5 motion-reduce:animate-none sm:w-full sm:flex-col sm:gap-2 sm:px-2 sm:py-3 sm:text-center ${
                    card.tier ? TIER_EDGE[card.tier] : "border-game-trim/40"
                  } ${on ? `-translate-y-1 ring-2 ${FIT_RING[card.fit]}` : ""}`}
                >
                  <CardIcon card={card} />
                  <span className="flex min-w-0 flex-1 flex-col gap-1 sm:items-center">
                    <span className="text-small leading-tight font-extrabold text-balance">{card.name}</span>
                    <span className="flex flex-wrap items-center gap-1.5 sm:justify-center">
                      {card.tier && (
                        <span className="rounded-full px-1.5 py-px text-xs leading-tight font-extrabold text-game-deep" style={TIER_PLATE[card.tier].style}>
                          {TIER_PLATE[card.tier].word}
                        </span>
                      )}
                      <span className="text-xs leading-tight font-bold text-game-trim">{kindWords(card)}</span>
                    </span>
                    <span className="text-xs leading-snug text-ink-muted">{card.short}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRerolls({ ...rerolls, [slot]: rerolls[slot] + 1 });
                    if (picked === slot) setPicked(null);
                  }}
                  aria-label={`Reroll ${card.name}`}
                  className="flex size-12 shrink-0 cursor-pointer items-center justify-center self-center rounded-full bg-game-navy text-ink-muted ring-1 ring-game-trim/40 transition-colors duration-fast hover:text-ink"
                >
                  <RerollIcon size={18} />
                </button>
              </li>
            );
          })}
        </ul>
        {now.facts && (
          <div {...focusRegion("moment")} className="mt-4 rounded-control">
            <Moment situation={now} part="board" />
          </div>
        )}
        {pickedCard?.full && (
          <p key={pickedCard.id} className="m-0 mt-3 animate-rise rounded-sm bg-game-navy px-3 py-2 text-small leading-snug motion-reduce:animate-none">
            <span className="font-bold">{pickedCard.name}: </span>
            <span className="text-ink-muted">{pickedCard.full}</span>
          </p>
        )}
      </Scene>
    </Stage>
  );
}

/** The card's picture: the augment's icon in its tier ring, else its trait's icon or the shared augment glyph inside the ring. */
function CardIcon({ card }: { card: AugmentCardView }) {
  const fallback = card.trait?.iconUrl ? <Image src={card.trait.iconUrl} alt="" width={28} height={28} className="size-7 opacity-90" /> : undefined;
  return (
    <span className="shrink-0">
      <AugmentPicture augment={{ imageUrl: card.imageUrl, tier: card.tier }} size={48} fallback={fallback} />
    </span>
  );
}

/** The moment: facts as chips, then the board, its traits and the bench (the generic picture has one sentence instead). */
function Moment({ situation, part }: { situation: SituationView; part: "facts" | "board" }) {
  const f = situation.facts;
  if (!f) {
    if (part === "board") return null;
    return (
      <p className="m-0 rounded-sm bg-game-navy px-3 py-2 text-small">
        <span className="text-xs font-bold text-ink-muted">Example situation · </span>
        {situation.text}
      </p>
    );
  }
  const chip = "inline-flex items-center gap-1 rounded-full bg-game-navy px-2.5 py-1 text-xs font-bold tabular";
  return (
    <div key={`${situation.id}-${part}`} className="grid animate-rise gap-3 motion-reduce:animate-none">
      {part === "facts" && (
      <p className="m-0 flex flex-wrap gap-1.5" aria-label="The moment">
        <span className={`${chip} text-accent`}>
          <AugmentIcon size={12} />
          Round {f.round}
        </span>
        <span className={chip}>
          <HealthIcon size={12} className="text-game-short" />
          {f.health} health
        </span>
        <span className={chip}>
          <CoinIcon size={12} />
          {f.gold} gold
        </span>
        <span className={chip}>Level {f.level}</span>
        <span className={`${chip} ${f.streak > 0 ? "text-correct" : f.streak < 0 ? "text-retry" : "text-ink-muted"}`}>{streakWords(f.streak)}</span>
      </p>
      )}
      {/* The moment's tab is neutral ("Moment 1"), so the facts the pick turns on (a strong opening, the 4-2 plan, missing items) are said here. */}
      {part === "facts" && situation.quiz?.situation && <p className="m-0 max-w-prose text-small leading-snug">{situation.quiz.situation}</p>}
      {/* Board and bench side by side from `sm`. */}
      {part === "board" && (
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] sm:gap-4">
      <div className="grid content-start gap-1.5">
        <SceneLabel>Your board</SceneLabel>
        <Units units={situation.board} />
        <p className="m-0 text-xs text-ink-muted">
          {situation.traitsOn.length > 0 ? (
            <>
              <span className="font-bold">Traits on: </span>
              {situation.traitsOn.map((t) => `${t.name} ${t.count}`).join(" · ")}
            </>
          ) : (
            "No traits switched on yet."
          )}
        </p>
      </div>
      {situation.bench.length > 0 && (
        <div className="grid content-start gap-1.5">
          <SceneLabel>Bench</SceneLabel>
          <Units units={situation.bench} grouped />
        </div>
      )}
      </div>
      )}
    </div>
  );
}

/** A row of unit faces; `grouped` keeps copies of a unit together, as pairs on a bench. */
function Units({ units, grouped = false }: { units: UnitView[]; grouped?: boolean }) {
  const face = (u: UnitView, key: number) => <UnitPortrait key={key} unit={u} sizes="88px" edge className="size-10 rounded-sm sm:size-11" />;
  if (!grouped) return <div className="flex flex-wrap gap-1.5">{units.map(face)}</div>;
  const groups: UnitView[][] = [];
  for (const u of units) {
    const group = groups.find((g) => g[0].id === u.id);
    if (group) group.push(u);
    else groups.push([u]);
  }
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-2">
      {groups.map((group) => (
        <span key={group[0].id} className="flex gap-1">
          {group.map(face)}
        </span>
      ))}
    </div>
  );
}
