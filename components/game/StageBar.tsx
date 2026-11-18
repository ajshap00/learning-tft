import type { StageRound } from "@/lib/game/stage-rounds";
import { CaretUpIcon, ClockIcon, RoundIcon, TacticianIcon } from "./icons";

/** Slanted ends, wider at the top, like the bar hanging from the top of the game screen. */
const SLANT = "polygon(0 0, 100% 0, calc(100% - 0.75rem) 100%, 0.75rem 100%)";

const WHEN_TONE: Record<StageRound["when"], string> = {
  past: "text-sky/55",
  now: "-translate-y-0.5 text-accent",
  next: "text-ink-muted/60",
};

/** A played round with a known result: blue for a win, red for a loss, as the game shows them. */
const RESULT_TONE: Record<NonNullable<StageRound["result"]>, string> = {
  won: "text-game-won",
  lost: "text-game-lost",
};

/** ". Won 3-2 and 3-3; lost 3-1." for a screen reader, or "" with no results. */
function resultsSpoken(rounds: StageRound[]): string {
  const list = (r: "won" | "lost") => rounds.filter((round) => round.result === r).map((round) => round.name);
  const parts = (["won", "lost"] as const).flatMap((r) => (list(r).length ? [`${r} ${list(r).join(" and ")}`] : []));
  return parts.length ? `. Rounds ${parts.join("; ")}.` : "";
}

function roundTone(round: StageRound): string {
  return round.result ? RESULT_TONE[round.result] : WHEN_TONE[round.when];
}

/**
 * The stage tracker at the top of the game screen: a navy bar with the
 * tactician glyph and the stage-round, one icon per round of the stage
 * (crossed swords for a fight against a player, other glyphs for the
 * augment, carousel and monster rounds; played fights blue if won and red
 * if lost, other played rounds dim blue, the current one gold and raised,
 * later ones grey), the clock with the seconds left,
 * and the cyan timer line under the bar, partly run down. With
 * `onPickRound` each round icon is a button (the stage lesson), named by
 * `roundLabel`; `clock={false}` leaves out the clock to save width. In the
 * game screen picture's one-column layout (narrower than 64rem) the bar is
 * a little tighter, so it fits a small phone.
 */
export function StageBar({
  stage,
  rounds,
  seconds,
  timeLeft = 0.72,
  spoken = false,
  clock = true,
  onPickRound,
  roundLabel,
}: {
  stage: string;
  rounds: StageRound[];
  /** Seconds on the clock (the same still number in the look-around picture and the practice round). */
  seconds?: number;
  /** Share of the timer line still lit. */
  timeLeft?: number;
  /** Give the stage a spoken label (play mode, where the picture is read out). */
  spoken?: boolean;
  /** Show the clock with the seconds left. */
  clock?: boolean;
  /** Makes each round icon a button. */
  onPickRound?: (round: StageRound) => void;
  /** Spoken name of a round button. */
  roundLabel?: (round: StageRound) => string;
}) {
  return (
    <div className="w-max">
      <div style={{ clipPath: SLANT }} className="flex items-center gap-3 border-t border-game-trim/50 game-panel px-6 py-1.5 text-sm font-bold text-ink @max-5xl/screen:gap-2 @max-5xl/screen:px-4">
        <span className="flex items-center gap-1">
          <TacticianIcon size={14} className="text-ink-muted" />
          <span className="tabular">{stage}</span>
          {spoken && (
            <span className="sr-only">
              : stage {stage.split("-")[0]}, round {stage.split("-")[1]}
              {resultsSpoken(rounds)}
            </span>
          )}
        </span>
        {onPickRound ? (
          <span className="flex items-center gap-0.5">
            {rounds.map((round) => (
              <button
                key={round.name}
                type="button"
                aria-pressed={round.when === "now"}
                aria-label={roundLabel?.(round) ?? `Round ${round.name}${round.result ? `, ${round.result}` : ""}`}
                onClick={() => onPickRound(round)}
                className="flex size-7 cursor-pointer items-center justify-center rounded-game-sm transition-colors duration-fast hover:bg-game-slate"
              >
                <RoundIcon kind={round.kind} size={round.when === "now" ? 20 : 16} className={`transition-transform ${roundTone(round)}`} />
              </button>
            ))}
          </span>
        ) : (
          <span aria-hidden="true" className="flex items-center gap-1.5 @max-5xl/screen:gap-1">
            {rounds.map((round) => (
              <RoundIcon
                key={round.name}
                kind={round.kind}
                size={round.when === "now" ? 20 : 16}
                className={`transition-transform ${roundTone(round)}`}
              />
            ))}
          </span>
        )}
        {clock && (
          <span className="flex items-center gap-0.5 tabular">
            <ClockIcon size={13} className="text-ink-muted" />
            {seconds}
            <CaretUpIcon size={12} className="text-ink-muted" />
          </span>
        )}
      </div>
      <span aria-hidden="true" className="mx-4 mt-0.5 block h-1 overflow-hidden rounded-full game-well">
        <span className="ml-auto block h-full rounded-full bg-game-timer shadow-[0_0_6px_var(--color-game-timer)]" style={{ width: `${Math.round(timeLeft * 100)}%` }} />
      </span>
    </div>
  );
}
