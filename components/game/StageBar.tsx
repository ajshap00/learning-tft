import type { StageRound } from "@/lib/game/stage-rounds";
import { CaretUpIcon, ClockIcon, RoundIcon, TacticianIcon } from "./icons";

/** Slanted ends, wider at the top, like the bar hanging from the top of the game screen. */
const SLANT = "polygon(0 0, 100% 0, calc(100% - 0.75rem) 100%, 0.75rem 100%)";

const WHEN_TONE: Record<StageRound["when"], string> = {
  past: "text-sky/55",
  now: "-translate-y-0.5 text-accent",
  next: "text-ink-muted/60",
};

/**
 * The stage tracker at the top of the game screen: a navy bar with the
 * tactician glyph and the stage-round, one icon per round of the stage
 * (crossed swords for a fight against a player, other glyphs for the
 * augment, carousel and monster rounds; played ones dim blue, the current
 * one gold and raised, later ones grey), the clock with the seconds left,
 * and the cyan timer line under the bar, partly run down. With
 * `onPickRound` each round icon is a button (the stage lesson), named by
 * `roundLabel`; `clock={false}` leaves out the clock to save width.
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
  /** Seconds on the clock, or null for no timer (the practice round). */
  seconds: number | null;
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
      <div style={{ clipPath: SLANT }} className="flex items-center gap-3 border-t border-game-trim/50 game-panel px-6 py-1.5 text-sm font-bold text-ink">
        <span className="flex items-center gap-1">
          <TacticianIcon size={14} className="text-ink-muted" />
          <span className="tabular">{stage}</span>
          {spoken && <span className="sr-only">: stage {stage.split("-")[0]}, round {stage.split("-")[1]}</span>}
        </span>
        {onPickRound ? (
          <span className="flex items-center gap-0.5">
            {rounds.map((round) => (
              <button
                key={round.name}
                type="button"
                aria-pressed={round.when === "now"}
                aria-label={roundLabel?.(round) ?? `Round ${round.name}`}
                onClick={() => onPickRound(round)}
                className="flex size-7 cursor-pointer items-center justify-center rounded-game-sm transition-colors duration-150 hover:bg-game-slate"
              >
                <RoundIcon kind={round.kind} size={round.when === "now" ? 20 : 16} className={`transition-transform ${WHEN_TONE[round.when]}`} />
              </button>
            ))}
          </span>
        ) : (
          <span aria-hidden="true" className="flex items-center gap-1.5">
            {rounds.map((round) => (
              <RoundIcon
                key={round.name}
                kind={round.kind}
                size={round.when === "now" ? 20 : 16}
                className={`transition-transform ${WHEN_TONE[round.when]}`}
              />
            ))}
          </span>
        )}
        {clock && (
          <span className="flex items-center gap-0.5 tabular">
            <ClockIcon size={13} className="text-ink-muted" />
            {seconds === null ? <span className="text-xs font-bold text-ink-muted">no timer</span> : seconds}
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
