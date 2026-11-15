import type { Difficulty } from "@/lib/boards/consensus";
import { DIFFICULTY_WORD } from "@/lib/boards/filters";

/**
 * Dots lit and their tone per level: one green for Easy, two sky for Medium, three orange for Hard. Only the
 * dots carry the tone (the word stays in the text colour), so Hard reads as "more to learn", not a warning.
 */
const LOOK: Record<Difficulty, { dots: number; dot: string }> = {
  EASY: { dots: 1, dot: "bg-correct" },
  MEDIUM: { dots: 2, dot: "bg-sky" },
  HARD: { dots: 3, dot: "bg-retry" },
};

/**
 * How hard a board is to play (the source guide's difficulty): a row of three dots, as many lit as the
 * level, then the word, named "Difficulty: Hard" for screen readers (the dots are hidden from them, so
 * nothing rests on colour or dots alone). The default is a quiet chip the same size and shape as the
 * tier chip (./StrengthChip) beside it in the board card's header, on a neutral ground so the tier stays
 * the louder of the two; `bare` drops the chip for a line of text (the board tiles' style line).
 */
export function DifficultyChip({ difficulty, bare = false }: { difficulty: Difficulty; bare?: boolean }) {
  const look = LOOK[difficulty];
  return (
    <span className={`inline-flex items-center ${bare ? "gap-1 sm:gap-1.5" : "gap-1.5 rounded-full bg-sunken px-2.5 py-0.5 text-sm font-bold text-ink-muted"}`}>
      {/* Bare (the tiles): smaller dots on phones, so the word and the version count fit a 360px screen's tile. */}
      <span aria-hidden="true" className={`flex items-center ${bare ? "gap-0.5 sm:gap-[3px]" : "gap-[3px]"}`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={`rounded-full ${bare ? "size-1 sm:size-1.5" : "size-1.5"} ${i < look.dots ? look.dot : "bg-current opacity-30"}`} />
        ))}
      </span>
      <span className="sr-only">Difficulty: </span>
      {DIFFICULTY_WORD[difficulty]}
    </span>
  );
}
