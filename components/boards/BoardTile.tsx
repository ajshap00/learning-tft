import { UnitPortrait } from "@/components/game/UnitPortrait";
import type { BoardView } from "@/lib/boards";
import { baseName } from "@/lib/sets/catalog";

const DIFFICULTY_SHORT = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" } as const;

/**
 * A board's short summary on the Boards page, the face of the link that
 * opens its full card: the carry's portrait, the board's name, its play
 * style, the difficulty, the "Good first board" mark and how many versions
 * it has (its strength is the section it sits in), then the faces of the other units,
 * dearest first. Plain pictures only (no unit cards): the whole tile is one
 * link. Faces carry only cost and picture, so the tiles add little to the page.
 */
export function BoardTile({ board }: { board: BoardView }) {
  const face = (u: BoardView["carry"]["unit"]) => ({ cost: u.cost, portraitUrl: u.portraitUrl, splashUrl: u.splashUrl });
  const others = board.pieces
    .filter((p) => p.unit.id !== board.carry.unit.id)
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.unit.cost - a.p.unit.cost || a.i - b.i)
    .map(({ p }) => p.unit);
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-3">
      <span className="flex min-w-0 items-start gap-3">
        <UnitPortrait unit={face(board.carry.unit)} card={false} sizes="56px" quality={75} edge className="size-14 shrink-0 rounded-lg" />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-lg leading-tight font-bold text-ink">{board.name}</span>
          <span className="text-sm leading-tight font-bold text-ink-muted">{board.style.label}</span>
          <span className="flex flex-wrap gap-1.5">
            {board.difficulty && (
              <span className="inline-flex items-center rounded-full bg-sunken px-2 py-0.5 text-xs font-bold text-ink-muted">
                <span className="sr-only">Difficulty: </span>
                {DIFFICULTY_SHORT[board.difficulty]}
              </span>
            )}
            {board.goodFirst && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-correct-tint px-2 py-0.5 text-xs font-bold text-correct">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
                Good first board
              </span>
            )}
            {board.variants.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-xs font-bold text-ink">
                <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="1" y="3.5" width="6.5" height="7" rx="1.2" />
                  <path d="M4.5 1.5h5a1 1 0 0 1 1 1v6" strokeLinecap="round" />
                </svg>
                {board.variants.length + 1} versions
              </span>
            )}
          </span>
        </span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-1 shrink-0 text-ink-muted transition-transform duration-150 group-hover/tile:translate-x-0.5 motion-reduce:transition-none">
          <path d="m7 4 5 5-5 5" />
        </svg>
      </span>
      <span className="sr-only">
        Carry {baseName(board.carry.unit.name)}, with {others.map((u) => baseName(u.name)).join(", ")}.
      </span>
      <span aria-hidden="true" className="flex flex-wrap gap-1">
        {others.map((u, i) => (
          <UnitPortrait key={`${u.id}-${i}`} unit={face(u)} card={false} sizes="28px" quality={75} edge className="size-7 rounded-md" />
        ))}
      </span>
    </span>
  );
}
