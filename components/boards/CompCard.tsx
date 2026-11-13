import Image from "next/image";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import type { Agreement } from "@/lib/boards/consensus";
import { AGREEMENT_WORD, DIFFICULTY_WORD, type MasterRecord } from "@/lib/boards/filters";
import { StrengthChip } from "./StrengthChip";

/** The agreement dot's colour: green when sites agree, sky for two sites, orange when they differ, an empty ring for one site. */
export const AGREEMENT_DOT: Record<Agreement, string> = {
  wide: "bg-correct",
  partial: "bg-sky",
  differ: "bg-retry",
  limited: "ring-1 ring-inset ring-ink-muted",
};

/** The agreement as a dot and a few words ("3 of 4 sites"), so it never rests on colour alone. */
export function AgreementMark({ record, className = "" }: { record: Pick<MasterRecord, "agreement" | "coverage">; className?: string }) {
  const { agreement, coverage } = record;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold text-ink-muted ${className}`} title={AGREEMENT_WORD[agreement]}>
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${AGREEMENT_DOT[agreement]}`} />
      <span className="sr-only">{AGREEMENT_WORD[agreement]}: </span>
      {coverage.listed} of {coverage.of} sites
    </span>
  );
}

const placeWord = (n: number) => n.toFixed(2);
const percent = (x: number) => `${Math.round(x * 100)}%`;

/**
 * One board on the Boards page's grid, the face of the link that opens its
 * details: the carry's picture as the hero, our name, its play style and
 * difficulty, the "Good first board" mark, its strength chip, at most two numbers (average place and
 * 1st-place rate) and how many sites list it. Everything else waits for the
 * details panel. Plain pictures only: the whole card is one link.
 */
export function CompCard({ record, versions = 0, goodFirst = false }: { record: MasterRecord; versions?: number; goodFirst?: boolean }) {
  const { carry, numbers } = record;
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="relative block aspect-[5/2] overflow-hidden bg-sunken sm:aspect-[16/9]">
        {carry.splashUrl ? (
          <Image
            src={carry.splashUrl}
            alt=""
            fill
            quality={80}
            sizes="(min-width: 1280px) 270px, (min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw"
            className="object-cover object-[50%_22%] transition-transform duration-500 ease-out group-hover/tile:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover/tile:scale-100"
          />
        ) : (
          <UnitPortrait unit={carry} card={false} sizes="96px" className="absolute inset-0 size-full" />
        )}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent transition-colors duration-200 group-hover/tile:from-raised" />
        <span className="absolute top-2.5 left-2.5">
          <StrengthChip strength={record.strength} size="sm" solid />
        </span>
      </span>
      <span className="relative -mt-5 flex flex-1 flex-col gap-2 px-4 pb-4">
        <span className="text-lg leading-tight font-bold text-ink">{record.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-tight text-ink-muted">
          <span className="font-bold text-ink">{record.style.label}</span>
          {record.difficulty && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                <span className="sr-only">Difficulty: </span>
                {DIFFICULTY_WORD[record.difficulty]}
              </span>
            </>
          )}
          {goodFirst && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-bold text-correct">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-correct" />
                Good first board
              </span>
            </>
          )}
          {versions > 1 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{versions} versions</span>
            </>
          )}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {numbers.avgPlace !== null ? (
            <>
              <Pill value={placeWord(numbers.avgPlace)} label="avg place" />
              {numbers.winRate !== null && <Pill value={percent(numbers.winRate)} label="1st" />}
            </>
          ) : (
            <span className="text-sm text-ink-muted">No numbers yet</span>
          )}
          <AgreementMark record={record} className="ml-auto" />
        </span>
      </span>
    </span>
  );
}

function Pill({ value, label }: { value: string; label: string }) {
  return (
    <span className="tabular inline-flex items-baseline gap-1 rounded-full bg-sunken px-2.5 py-1 text-sm">
      <span className="font-bold text-ink">{value}</span>
      <span className="text-xs text-ink-muted">{label}</span>
    </span>
  );
}
