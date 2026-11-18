import { play } from "@/components/game/motion";
import { CheckIcon, RetryIcon } from "./icons";
import { Badge } from "@/components/ui/Badge";

/*
 * Answer tiles, one look for every place a lesson asks you to pick: the quick
 * check and the Situations moves. A tile is a lit surface (no outline) that lifts
 * under the pointer; picked, it gains a yellow ring; a try that was not right
 * turns orange with the retry mark; the answer turns green with a tick; the
 * rest dim once the answer is found. Never colour alone: each state also has
 * its mark and a word on the tile ("Tried", "Answer", "Best here").
 */

export type ChoiceState = "idle" | "picked" | "wrong" | "right" | "muted";

/** Shape and type shared by every answer tile (add a min height to suit). */
export const CHOICE_BASE =
  "flex w-full items-center gap-3 rounded-card px-4 py-3 text-left text-lg leading-snug font-bold ring-2 ring-inset " +
  "transition-[translate,background-color,box-shadow,opacity] duration-fast ease-snap";

export const CHOICE_LOOK: Record<ChoiceState, string> = {
  idle: "cursor-pointer bg-surface ring-transparent shadow-card hover:-translate-y-0.5 hover:bg-raised active:translate-y-0",
  picked: "cursor-pointer bg-raised ring-accent shadow-lift",
  wrong: "cursor-default bg-retry-tint ring-retry/60",
  right: "cursor-default bg-correct-tint ring-correct",
  muted: "cursor-default bg-surface ring-transparent opacity-55",
};

/** The round mark at the start of a tile: an empty ring, a yellow dot when picked, the retry mark, or a tick. */
export function ChoiceMark({ state }: { state: ChoiceState }) {
  const look =
    state === "right"
      ? "border-correct bg-correct text-correct-tint"
      : state === "wrong"
        ? "border-retry text-retry"
        : state === "picked"
          ? "border-accent"
          : "border-line-strong bg-sunken";
  return (
    <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-fast ${look}`}>
      {state === "right" && <CheckIcon size={15} draw />}
      {state === "wrong" && <RetryIcon size={13} />}
      {state === "picked" && <span className="size-3 rounded-full bg-accent" />}
    </span>
  );
}

/** A small word pill at the end of a tile ("Tried", "Answer", "Your pick", "Best here"). */
export function ChoiceTag({ tone, children }: { tone: "retry" | "correct" | "muted"; children: string }) {
  return <Badge tone={tone === "muted" ? "neutral" : tone} onTint>{children}</Badge>;
}

/**
 * The tile's answer to a check, played once on the element: the answer gives a
 * quick pulse (its tick draws itself in ChoiceMark); a try that was not right
 * gives a gentle sideways shake. The same keyframes as animate-pulse-correct
 * and animate-shake in globals.css, at the slow duration on the one curve;
 * transform only, nothing under reduced motion.
 */
export function playChoice(el: Element | null | undefined, result: "right" | "wrong") {
  if (result === "right") {
    play(el, [{ transform: "none" }, { transform: "scale(1.02)", offset: 0.4 }, { transform: "none" }], { speed: "move", id: "choice-right" });
  } else {
    play(
      el,
      [
        { transform: "none" },
        { transform: "translateX(-4px)", offset: 0.2 },
        { transform: "translateX(4px)", offset: 0.4 },
        { transform: "translateX(-3px)", offset: 0.6 },
        { transform: "translateX(2px)", offset: 0.8 },
        { transform: "none" },
      ],
      { speed: "move", id: "choice-wrong" },
    );
  }
}
