import Image from "next/image";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { StarMark } from "@/components/game/StarMark";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { CheckIcon, CoinIcon, PlusIcon, RetryIcon } from "@/components/lesson/icons";
import type { QuizPicture as Picture, QuizPiece, QuizTraitOn, QuizUnit } from "@/lib/quizzes/types";
import type { ItemView } from "@/lib/sets/catalog";

const toHex = (board: QuizPiece[]): HexPiece[] =>
  board.map((p) => ({ row: p.row, col: p.col, marked: p.marked, unit: { ...p.unit, stars: p.stars ?? 1, items: p.items ?? [] } }));

/** HexBoard geometry: four rows, each starting three quarters of a hex below the last. */
const rowMiddle = (row: number) => `${((row * 0.75 + 0.5) / 3.25) * 100}%`;

/** The picture above a quiz question: game pictures for items, units and boards, plain tiles for numbers. */
export function QuizPicture({ picture }: { picture: Picture }) {
  switch (picture.type) {
    case "parts":
      return (
        <GamePicture label="Picture: two item parts">
          <Parts parts={picture.parts} />
        </GamePicture>
      );
    case "holder":
      return (
        <GamePicture label="Picture: your item and your board, enemy side at the top">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Parts parts={picture.parts} />
            <span aria-hidden="true" className="text-2xl font-bold text-ink-muted">
              =
            </span>
            <Labelled name={picture.item.name}>
              <ItemIcon item={picture.item} size={56} focusable />
            </Labelled>
          </div>
          <div className="mx-auto mt-4 max-w-sm">
            <HexBoard
              pieces={toHex(picture.board)}
              label={`Your board: ${picture.board.map((p) => `${p.unit.name} in the ${p.row === 0 ? "front" : "back"} row`).join(", ")}.`}
            />
          </div>
        </GamePicture>
      );
    case "trait":
      return (
        <GamePicture label="Picture: your board, enemy side at the top">
          <p className="mb-3 flex items-center justify-center gap-2 text-base font-bold">
            {picture.trait.iconUrl && <Image src={picture.trait.iconUrl} alt="" width={24} height={24} className="size-6" />}
            {picture.trait.name}
            <span className="font-normal text-ink-muted tabular">
              {picture.board.length} / {picture.trait.breakpoint}
            </span>
          </p>
          <div className="mx-auto max-w-sm">
            <HexBoard pieces={toHex(picture.board)} label={`Your board: ${picture.board.map((p) => p.unit.name).join(", ")}.`} />
          </div>
        </GamePicture>
      );
    case "board":
      return (
        <GamePicture label={picture.caption}>
          {picture.focus && (
            <p aria-hidden="true" className="mb-3 flex items-center justify-center gap-2 text-base font-bold">
              <UnitPortrait unit={picture.focus.unit} sizes="64px" edge card={false} className="size-8 rounded-md" />
              {picture.focus.unit.name}
              <span className="font-normal text-ink-muted">· {picture.focus.words}</span>
            </p>
          )}
          <div className="mx-auto max-w-md">
            <HexBoard pieces={toHex(picture.board)} label={picture.label} />
          </div>
        </GamePicture>
      );
    case "rows":
      return (
        <GamePicture label="Picture: the unit, and your half of the board with the enemy side at the top">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center sm:gap-8">
            <UnitTile unit={picture.unit} detail={picture.role} />
            <div className="w-full max-w-sm">
              <p className="mb-1 text-center text-sm font-bold text-ink-muted">Enemy side</p>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
                <div aria-hidden="true" className="relative w-16 text-right text-sm leading-tight font-bold text-ink-muted sm:w-20">
                  {(
                    [
                      [0, "Front row"],
                      [1.5, "Middle rows"],
                      [3, "Back row"],
                    ] as const
                  ).map(([row, words]) => (
                    <span key={words} className="absolute right-0 -translate-y-1/2" style={{ top: rowMiddle(row) }}>
                      {words}
                    </span>
                  ))}
                </div>
                <HexBoard pieces={[]} label="Your half of the board: the front row nearest the enemy, two middle rows, and the back row." />
              </div>
            </div>
          </div>
        </GamePicture>
      );
    case "copies": {
      const n = picture.stars.length;
      const words = picture.stars.map((s) => `${s}-star`).join(", ");
      return (
        <GamePicture label={`Picture: ${n === 1 ? "your unit" : "your copies"}`}>
          <figure role="img" aria-label={`${picture.unit.name}, a ${picture.unit.cost}-cost unit: ${words}.`} className="m-0 flex flex-col items-center gap-3">
            <ul aria-hidden="true" className="m-0 flex list-none flex-wrap justify-center gap-4 p-0 pt-2">
              {picture.stars.map((stars, i) => (
                <li key={i} className="relative">
                  <UnitPortrait unit={picture.unit} sizes="64px" edge card={false} className="size-16 rounded-control" />
                  {stars >= 2 && (
                    <span className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center" style={{ fontSize: 16 }}>
                      <StarMark stars={stars} />
                    </span>
                  )}
                  <span className="mt-1 block text-center text-sm font-bold">{stars}-star</span>
                </li>
              ))}
            </ul>
            <span aria-hidden="true" className="text-base font-bold">
              {picture.unit.name} <span className="font-normal text-ink-muted">· {picture.unit.cost}-cost unit</span>
            </span>
          </figure>
        </GamePicture>
      );
    }
    case "streak":
      return (
        <figure className="m-0">
          <figcaption className="mb-2 text-sm text-ink-muted">Your last fights, oldest first</figcaption>
          <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
            {picture.results.map((r, i) => (
              <li
                key={i}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-control px-3 text-base font-bold ${r === "win" ? "bg-correct-tint text-correct" : "bg-retry-tint text-retry"}`}
              >
                {r === "win" ? <CheckIcon size={16} /> : <RetryIcon size={14} />}
                {r === "win" ? "Win" : "Loss"}
              </li>
            ))}
          </ol>
        </figure>
      );
    case "moment":
      return (
        <div className="grid gap-3">
          <Facts facts={picture.facts} />
          {picture.board.length > 0 && (
            <GamePicture label="Picture: your board and the traits switched on">
              <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0" aria-label="Your board">
                {picture.board.map((u, i) => (
                  <li key={`${u.id}-${i}`} className="flex w-14 flex-col items-center gap-1">
                    <UnitPortrait unit={u} sizes="48px" quality={75} edge card={false} className="size-12 rounded-md" />
                    <span className="w-full truncate text-center text-xs font-bold">{u.name}</span>
                  </li>
                ))}
              </ul>
              <TraitsOn traits={picture.traitsOn} />
              {picture.extra && (
                <div className="mt-4 flex flex-wrap items-start justify-center gap-x-8 gap-y-4 border-t border-line pt-4">
                  <HeldItems components={picture.extra.components} items={picture.extra.items} />
                  {(picture.extra.direction || picture.extra.need) && (
                    <dl className="m-0 flex flex-wrap justify-center gap-2">
                      {picture.extra.direction && <Chip label="Your plan" value={picture.extra.direction} />}
                      {picture.extra.need && <Chip label="You need" value={picture.extra.need} />}
                    </dl>
                  )}
                </div>
              )}
            </GamePicture>
          )}
        </div>
      );
    case "scenario":
      return (
        <div className="grid gap-3">
          <Facts facts={picture.facts} />
          <GamePicture label="Picture: your board, enemy side at the top, and your bench">
            <div className="mx-auto max-w-md">
              <HexBoard pieces={toHex(picture.board)} label={picture.label} />
            </div>
            <TraitsOn traits={picture.traitsOn} />
            {(picture.bench.length > 0 || picture.components.length > 0 || picture.items.length > 0) && (
              <div className="mt-4 flex flex-wrap items-start justify-center gap-x-8 gap-y-4 border-t border-line pt-4">
                {picture.bench.length > 0 && (
                  <BenchGroup title="Bench">
                    {picture.bench.map((b, i) => (
                      <li key={`${b.unit.id}-${i}`} className="relative flex w-14 flex-col items-center gap-1">
                        <UnitPortrait unit={b.unit} sizes="48px" quality={75} edge card={false} className="size-12 rounded-md" />
                        {b.stars >= 2 && (
                          <span className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center" style={{ fontSize: 13 }}>
                            <StarMark stars={b.stars} />
                          </span>
                        )}
                        <span className="w-full truncate text-center text-xs font-bold">{b.unit.name}</span>
                      </li>
                    ))}
                  </BenchGroup>
                )}
                <HeldItems components={picture.components} items={picture.items} />
              </div>
            )}
          </GamePicture>
        </div>
      );
    case "facts":
      return <Facts facts={picture.facts} />;
    case "gold":
      return (
        <p className="inline-flex items-center gap-3 rounded-control bg-surface px-5 py-3 shadow-card">
          <CoinIcon size={28} className="text-accent" />
          <span className="font-display text-4xl text-accent tabular">{picture.gold}</span>
          <span className="text-lg font-bold">gold</span>
        </p>
      );
  }
}

function Facts({ facts }: { facts: { label: string; value: string }[] }) {
  const cols = facts.length >= 6 ? "grid-cols-3 sm:grid-cols-6" : facts.length === 5 ? "grid-cols-3 sm:grid-cols-5" : facts.length === 1 ? "max-w-48 grid-cols-1" : "max-w-md grid-cols-2";
  return (
    <dl className={`m-0 grid gap-2 ${cols}`}>
      {facts.map((f) => (
        <div key={f.label} className="rounded-control bg-surface px-3 py-3 text-center shadow-card">
          <dt className="text-sm font-bold text-ink-muted">{f.label}</dt>
          <dd className="m-0 font-display text-2xl text-accent tabular">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TraitsOn({ traits }: { traits: QuizTraitOn[] }) {
  if (traits.length === 0) return null;
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-2 p-0" aria-label="Traits switched on">
      {traits.map((t) => (
        <li key={t.name} className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 text-sm font-bold">
          {t.iconUrl && <Image src={t.iconUrl} alt="" width={16} height={16} className="size-4" />}
          <span className="text-accent tabular">{t.count}</span> {t.name}
        </li>
      ))}
    </ul>
  );
}

/** Item parts and finished items you hold, each group titled; nothing when there are none. */
function HeldItems({ components, items }: { components: ItemView[]; items: ItemView[] }) {
  const groups: { title: string; list: ItemView[] }[] = [
    { title: "Item parts", list: components },
    { title: "Finished items", list: items },
  ];
  return groups
    .filter((g) => g.list.length > 0)
    .map((g) => (
      <BenchGroup key={g.title} title={g.title}>
        {g.list.map((item, i) => (
          <li key={`${item.id}-${i}`}>
            <Labelled name={item.name}>
              <ItemIcon item={item} size={44} focusable />
            </Labelled>
          </li>
        ))}
      </BenchGroup>
    ));
}

/** A labelled fact as a small pill (the moment's plan, what it needs). */
function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-full bg-sunken px-3 py-1 text-sm">
      <dt className="text-ink-muted">{label}:</dt>
      <dd className="m-0 font-bold">{value}</dd>
    </div>
  );
}

/** One group under the board (bench units, parts, finished items), titled. */
function BenchGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="m-0 text-sm font-bold text-ink-muted">{title}</p>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0" aria-label={title}>
        {children}
      </ul>
    </div>
  );
}

function UnitTile({ unit, detail }: { unit: QuizUnit; detail: string }) {
  return (
    <span className="flex flex-col items-center gap-2 text-center">
      <UnitPortrait unit={unit} sizes="80px" edge card={false} className="size-20 rounded-control" />
      <span className="text-lg leading-tight font-extrabold">{unit.name}</span>
      <span className="text-sm text-ink-muted">
        {detail} · {unit.ranged ? "ranged" : "melee"}
      </span>
    </span>
  );
}

function GamePicture({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    // data-no-cards: units in a quiz picture do not open their cards, which would show the answer.
    <figure className="m-0" data-no-cards>
      <figcaption className="mb-2 text-sm text-ink-muted">{label}</figcaption>
      <div className="arena rounded-card p-4 sm:p-5">{children}</div>
    </figure>
  );
}

function Parts({ parts }: { parts: [Parameters<typeof ItemIcon>[0]["item"], Parameters<typeof ItemIcon>[0]["item"]] }) {
  return (
    <span className="flex items-center gap-3">
      <Labelled name={parts[0].name}>
        <ItemIcon item={parts[0]} size={56} focusable />
      </Labelled>
      <PlusIcon size={22} className="text-ink-muted" />
      <Labelled name={parts[1].name}>
        <ItemIcon item={parts[1]} size={56} focusable />
      </Labelled>
    </span>
  );
}

function Labelled({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <span className="flex w-24 flex-col items-center gap-1 text-center">
      {children}
      <span className="text-sm leading-tight font-bold">{name}</span>
    </span>
  );
}
