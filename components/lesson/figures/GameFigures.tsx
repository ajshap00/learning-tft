"use client";

import { AugmentIcon } from "@/components/game/AugmentCard";
import { RoundIcon } from "@/components/game/icons";
import { StageBar } from "@/components/game/StageBar";
import { TacticianPicture } from "@/components/game/TacticianPicture";
import { CheckIcon } from "@/components/lesson/icons";
import rules from "@/data/rules.json";
import { ordinal } from "@/lib/format";
import type { FigureView } from "@/lib/lessons/figure-resolve";
import { FaceTile, FigureFrame, Tag } from "./parts";

type View<K extends FigureView["kind"]> = Extract<FigureView, { kind: K }>;

/** The stage tracker at a round, with a key to its round icons (the one the card is about lit). */
export function StagesFigure({ view }: { view: View<"stages"> }) {
  return (
    <div className="@container flex flex-col items-center gap-3">
      {/* The game's tracker is small: drawn a third larger where the card has room, so its round icons read. */}
      <div className="max-w-full overflow-x-auto @[24rem]:[zoom:1.3]">
        <StageBar stage={view.stage} rounds={view.rounds} clock={false} />
      </div>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-1.5 p-0">
        {view.legend.map((entry) => (
          <li
            key={entry.kind}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${entry.focus ? "bg-accent text-on-accent" : "bg-ink/[0.07] text-ink-muted"}`}
          >
            <RoundIcon kind={entry.kind} size={14} />
            {entry.word}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A small round tactician picture, as the player list draws them. */
function Tactician({ picture, you, size = 32 }: { picture: string | null; you: boolean; size?: number }) {
  return (
    <span style={{ width: size, height: size }} className={`relative block shrink-0 overflow-hidden rounded-full bg-game-navy ring-2 ${you ? "ring-game-trim" : "ring-game-ring"}`}>
      <TacticianPicture src={picture} sizes={`${size}px`} />
    </span>
  );
}

/** Health: the lobby's health bars, the finishing places with the top lit, or what one lost fight costs. */
export function HealthFigure({ view }: { view: View<"health"> }) {
  if (view.show === "lobby") {
    return (
      <ol className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-1.5 p-0 min-[26rem]:grid-cols-2">
        {view.players.map((p) => (
          <li key={p.name} className="flex items-center gap-2">
            <Tactician picture={p.picture} you={p.you} size={26} />
            <span className="min-w-0 flex-1">
              <span className={`flex justify-between text-xs font-bold ${p.you ? "text-game-trim" : "text-ink"}`}>
                <span className="truncate">{p.name}</span>
                <span className="tabular">{p.health}</span>
              </span>
              <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-game-deep ring-1 ring-ink/10">
                <span className={`block h-full rounded-full ${p.you ? "bg-game-trim" : "bg-correct"}`} style={{ width: `${(p.health / rules.startingHealth) * 100}%` }} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    );
  }
  if (view.show === "places") {
    return (
      <div>
        <ol className="m-0 grid list-none grid-cols-4 gap-1.5 p-0">
          {view.players.map((p) => {
            const good = p.place <= view.cutoff;
            return (
              <li key={p.place} className={`flex flex-col items-center gap-1 rounded-game py-2 ${good ? "bg-correct-tint ring-1 ring-correct/50" : "game-well shadow-game-well"}`}>
                <Tactician picture={p.picture} you={p.you} size={28} />
                <span className={`font-display text-small leading-none ${good ? "text-correct" : "text-ink-muted"}`}>{ordinal(p.place)}</span>
              </li>
            );
          })}
        </ol>
        <p className="m-0 mt-2 text-center text-xs font-bold text-correct">Top {view.cutoff}: a good game</p>
      </div>
    );
  }
  const { bar } = view;
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-3">
      <ul className="m-0 list-none divide-y divide-ink/10 p-0 text-small">
        <li className="flex items-center justify-between gap-3 py-1.5">
          <span className="text-ink">Lost a fight in stage {view.stage}</span>
          <span className="font-extrabold text-ink tabular">{view.base}</span>
        </li>
        <li className="flex items-start justify-between gap-3 py-1.5">
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="text-ink">
              {view.survivors.length} enemy unit{view.survivors.length > 1 ? "s" : ""} left × {view.perUnit}
            </span>
            <span className="flex flex-wrap gap-1">
              {view.survivors.map((unit, i) => (
                <FaceTile key={i} unit={unit} size="sm" name={false} />
              ))}
            </span>
          </span>
          <span className="font-extrabold text-ink tabular">+{view.survivors.length * view.perUnit}</span>
        </li>
      </ul>
      <p className="m-0 flex items-center justify-between border-t-2 border-game-lost/70 pt-1.5 text-small font-extrabold text-ink">
        <span>Health lost</span>
        <span className="font-display text-xl leading-none text-game-lost tabular">−{view.damage}</span>
      </p>
      <div>
        <div className="flex justify-between text-xs font-bold text-ink-muted">
          <span>Health, out of {bar.max}</span>
          <span className="tabular">
            {view.before} → <span className="text-ink">{bar.after}</span>
          </span>
        </div>
        {/* The full bar is the starting health: what is left in green, the chunk this loss takes in red, then what was already gone. */}
        <span className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-game-deep ring-1 ring-ink/10">
          <span className="block h-full bg-correct" style={{ width: `${bar.kept * 100}%` }} />
          <span className="block h-full bg-game-lost" style={{ width: `${bar.lost * 100}%` }} />
        </span>
      </div>
    </div>
  );
}

const TIER_PLATE: Record<string, string> = {
  silver: "bg-game-tier-silver/20 text-game-tier-silver",
  gold: "bg-game-tier-gold/20 text-game-tier-gold",
  prismatic: "bg-game-tier-prism-deep/25 text-game-tier-prism-b",
};

/** Augment cards as the game offers them: icon in its tier ring, name, kind and a short version of the text. */
export function AugmentsFigure({ view }: { view: View<"augments"> }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0 min-[30rem]:grid-cols-3">
      {view.cards.map((card) => (
        <li key={card.name} className="flex items-start gap-2.5 rounded-game game-panel p-2.5 shadow-game-panel min-[30rem]:flex-col min-[30rem]:items-center min-[30rem]:text-center">
          <AugmentIcon augment={{ imageUrl: card.imageUrl, tier: card.tier }} size={40} />
          <span className="min-w-0">
            <span className="block text-small leading-tight font-extrabold text-ink">{card.name}</span>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${card.tier ? TIER_PLATE[card.tier] : "bg-ink/10 text-ink-muted"}`}>{card.kind}</span>
            <span className="mt-1 line-clamp-3 block text-xs leading-snug text-ink-muted">{card.short}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A checklist in the site's own look (not a picture of the game): ticked boxes in green, the rest empty. */
export function ChecklistFigure({ view }: { view: View<"checklist"> }) {
  return (
    <div>
      <Tag className="text-sky">{view.title}</Tag>
      <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
        {view.items.map((item) => (
          <li key={item.text} className="flex items-start gap-2.5 text-body leading-snug text-ink">
            <span
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md ${item.ticked ? "bg-correct text-correct-tint" : "ring-2 ring-line-strong ring-inset"}`}
            >
              {item.ticked && <CheckIcon size={12} />}
            </span>
            {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** This file's kinds (stages, health, augments, checklist) in the shared frame: what the server's CardFigure hands a figure of these kinds to. */
export function GameCardFigure({ view }: { view: Extract<FigureView, { kind: "stages" | "health" | "augments" | "checklist" }> }) {
  return <FigureFrame view={view}>{body(view)}</FigureFrame>;
}

function body(view: Extract<FigureView, { kind: "stages" | "health" | "augments" | "checklist" }>) {
  switch (view.kind) {
    case "stages":
      return <StagesFigure view={view} />;
    case "health":
      return <HealthFigure view={view} />;
    case "augments":
      return <AugmentsFigure view={view} />;
    case "checklist":
      return <ChecklistFigure view={view} />;
  }
}
