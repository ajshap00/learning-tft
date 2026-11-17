import type { Difficulty } from "@/lib/boards/consensus";
import { DIFFICULTY_WORD } from "@/lib/boards/filters";
import { Badge } from "@/components/ui/Badge";

/** Dots lit per level: one for Easy, two for Medium, three for Hard. */
const DOTS: Record<Difficulty, number> = { EASY: 1, MEDIUM: 2, HARD: 3 };

/**
 * How hard a board is to play (the source guide's difficulty): a row of three dots, as many lit as the
 * level, then the word, named "Difficulty: Hard" for screen readers (the dots are hidden from them, so
 * nothing rests on dots alone). The dots take the text colour, warm grey (2026-11-16, visual audit: no
 * green, sky or orange difficulty; orange means "try again"). The default is the neutral badge (ui/Badge)
 * beside the tier badge in the board card's header; `bare` drops the badge for a line of text (the board
 * tiles' style line).
 */
export function DifficultyChip({ difficulty, bare = false }: { difficulty: Difficulty; bare?: boolean }) {
  const dots = (
    // Bare (the tiles): smaller dots on phones, so the word and the version count fit a 360px screen's tile.
    <span aria-hidden="true" className={`flex items-center ${bare ? "gap-0.5 sm:gap-1" : "gap-1"}`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`rounded-full bg-current ${bare ? "size-1 sm:size-1.5" : "size-1.5"} ${i < DOTS[difficulty] ? "" : "opacity-30"}`} />
      ))}
    </span>
  );
  const word = (
    <>
      <span className="sr-only">Difficulty: </span>
      {DIFFICULTY_WORD[difficulty]}
    </>
  );
  if (bare)
    return (
      <span className="inline-flex items-center gap-1 text-ink-muted sm:gap-1.5">
        {dots}
        {word}
      </span>
    );
  return (
    <Badge className="gap-1.5">
      {dots}
      {word}
    </Badge>
  );
}
