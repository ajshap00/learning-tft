import Image from "next/image";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { ItemIcon } from "@/components/game/ItemIcon";
import { CoinIcon, PlusIcon } from "@/components/lesson/icons";
import type { QuizPicture as Picture, QuizPiece } from "@/lib/quizzes/types";

const toHex = (board: QuizPiece[]): HexPiece[] =>
  board.map((p) => ({ row: p.row, col: p.col, unit: { ...p.unit, stars: 1, items: [] } }));

/** The picture above a quiz question: game pictures for items and boards, plain tiles for numbers. */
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
            <HexBoard
              pieces={toHex(picture.board)}
              label={`Your board: ${picture.board.map((p) => p.unit.name).join(", ")}.`}
            />
          </div>
        </GamePicture>
      );
    case "facts":
      return (
        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {picture.facts.map((f) => (
            <div key={f.label} className="rounded-control bg-surface px-3 py-3 text-center shadow-card">
              <dt className="text-sm font-bold text-ink-muted">{f.label}</dt>
              <dd className="m-0 font-display text-2xl text-accent tabular">{f.value}</dd>
            </div>
          ))}
        </dl>
      );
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
