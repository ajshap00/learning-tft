"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import { CoinIcon, RetryIcon, StarIcon } from "@/components/lesson/icons";
import {
  buy,
  buyXp,
  createSandbox,
  fieldedUnits,
  giveItem,
  maxLevel,
  move,
  pieceAt,
  practiceSimplifications,
  reroll,
  samePlace,
  seededRng,
  sell,
  sellValue,
  xpToNextLevel,
  BENCH_SLOTS,
  type Piece,
  type Place,
  type SandboxKit,
  type SandboxSetup,
  type SandboxState,
} from "@/lib/game/sandbox";
import type { UnitView } from "@/lib/sets/catalog";
import { traitRows, type DemoScreen, type DemoTrait } from "@/lib/sets/demo-screen";
import { HexBoard, type HexPiece } from "./HexBoard";
import { HoverCard } from "./HoverCard";
import { TraitInfo, UnitInfo } from "./InfoCards";
import { ItemIcon } from "./ItemIcon";
import { COST_FILL, UnitPortrait } from "./UnitPortrait";

/** Slots in the item storage menu under the traits (two columns). */
const ITEM_SLOTS = 8;

const ORDER: ScreenAreaId[] = ["stage", "traits", "board", "players", "items", "bench", "gold", "level", "shop"];

export type GameScreenMode = "look" | "play";

/** What the player has picked up in the practice round. */
type Held = { kind: "unit"; place: Place } | { kind: "item"; index: number } | null;

type Notice = { tone: "info" | "ok" | "no"; text: string };

/**
 * A picture of the game screen as it looks on a computer, drawn with the
 * current set's real units, traits and items: stage tracker, trait list with
 * the item storage under it, board, bench, player list, gold, level buttons
 * and shop. Every part can be picked (on the picture or from the row of
 * names) and is then outlined and explained. Pointing at a unit, a trait or
 * an item shows its card, as the game does. `highlight` starts on one part.
 *
 * `mode="look"` (default) is a still picture, hidden from screen readers and
 * described by the row of part buttons. `mode="play"` makes it a practice
 * round (`lib/game/sandbox`): shop cards, Buy XP, Reroll, bench slots, board
 * spaces, stored items and Sell are real buttons. Pick a unit or an item,
 * then pick where it goes (Escape or picking it again puts it down); this
 * works the same with a mouse, a finger or a keyboard. Every action is
 * announced in a line under the picture.
 *
 * A made-up moment for teaching: it never shows or reads a live game. Give
 * the component a `key` per lesson so it starts fresh on each.
 */
export function GameScreen({
  screen,
  highlight,
  mode = "look",
  kit,
  setup,
  seed = 1,
  onPick,
  onState,
}: {
  screen: DemoScreen;
  highlight?: ScreenAreaId;
  mode?: GameScreenMode;
  /** Play mode: the set's units, items and rules. */
  kit?: SandboxKit;
  /** Play mode: the starting moment. */
  setup?: SandboxSetup;
  /** Play mode: seed for the shop, so a lesson starts the same every time. */
  seed?: number;
  onPick?: (area: ScreenAreaId) => void;
  /** Play mode: called with every new state (and the first). */
  onState?: (state: SandboxState) => void;
}) {
  const [picked, setPicked] = useState<ScreenAreaId>(highlight ?? "shop");
  const area = SCREEN_AREAS[picked];
  const playing = mode === "play" && kit !== undefined && setup !== undefined;

  const [game, setGame] = useState<SandboxState | null>(() =>
    mode === "play" && kit && setup ? createSandbox(kit, setup, seededRng(seed)) : null,
  );
  const rng = useRef(seededRng(seed * 7919 + 13));
  const [held, setHeld] = useState<Held>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  });
  useEffect(() => {
    if (game) onStateRef.current?.(game);
  }, [game]);

  function pick(id: ScreenAreaId) {
    setPicked(id);
    onPick?.(id);
  }

  /** Takes the next state; a refusal keeps what the player is holding so they can try another spot. */
  function apply(next: SandboxState) {
    setGame(next);
    if (next.event) setNotice({ tone: next.event.ok ? "ok" : "no", text: next.event.text });
    if (next.event?.ok !== false) setHeld(null);
  }

  function startOver() {
    if (!kit || !setup) return;
    rng.current = seededRng(seed * 7919 + 13);
    setGame(createSandbox(kit, setup, seededRng(seed)));
    setHeld(null);
    setNotice({ tone: "info", text: "Started over from the beginning." });
  }

  function onPlace(place: Place) {
    if (!game || !kit) return;
    const piece = pieceAt(game, place);
    if (held?.kind === "unit") {
      if (samePlace(held.place, place)) {
        setHeld(null);
        setNotice({ tone: "info", text: `Put ${piece?.unit.name ?? "the unit"} back down.` });
        return;
      }
      apply(move(game, held.place, place));
      return;
    }
    if (held?.kind === "item") {
      apply(giveItem(game, kit, held.index, place));
      return;
    }
    if (piece) {
      setHeld({ kind: "unit", place });
      setNotice({
        tone: "info",
        text: `Picked up ${piece.unit.name}. Choose a board space or a bench slot for it, or press Sell. Press Escape to put it down.`,
      });
    } else {
      setNotice({ tone: "info", text: "That space is empty. Pick up a unit or an item first." });
    }
  }

  function onItem(index: number) {
    if (!game) return;
    const item = game.items[index];
    if (!item) return;
    if (held?.kind === "item" && held.index === index) {
      setHeld(null);
      setNotice({ tone: "info", text: `Put ${item.name} back in storage.` });
      return;
    }
    setHeld({ kind: "item", index });
    setNotice({ tone: "info", text: `Picked up ${item.name}. Choose a unit on the board or bench to give it to.` });
  }

  function onSell() {
    if (!game || !kit) return;
    if (held?.kind !== "unit") {
      setNotice({ tone: "info", text: "Pick up a unit first, then press Sell." });
      return;
    }
    apply(sell(game, kit, held.place));
  }

  function onShop(slot: number) {
    if (!game || !kit) return;
    if (held?.kind === "unit") {
      apply(sell(game, kit, held.place));
      return;
    }
    apply(buy(game, kit, slot));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && held) {
      setHeld(null);
      setNotice({ tone: "info", text: "Put it back down." });
    }
  }

  const part = (id: ScreenAreaId, className: string, children: ReactNode) => (
    <Part id={id} picked={picked} onPick={pick} className={className} playing={playing}>
      {children}
    </Part>
  );

  // What the picture shows: the still moment, or the practice round's state.
  const heldPiece: Piece | undefined = game && held?.kind === "unit" ? pieceAt(game, held.place) : undefined;
  const traits: DemoTrait[] = game && kit ? traitRows(fieldedUnits(game), kit.traits, kit.units) : screen.traits;
  const gold = game ? game.gold : screen.gold;
  const level = game ? game.level : screen.level;
  const xpNeed = game && kit ? xpToNextLevel(game.level, kit.rules) : 0;
  const atTop = game && kit ? game.level >= maxLevel(kit.rules) : false;
  const xpShare = game ? (atTop ? 1 : game.xp / Math.max(1, xpNeed)) : 0.4;
  const storage = game ? game.items : screen.itemBench;

  const boardPieces: HexPiece[] = game
    ? game.board.map((p) => ({
        row: p.row,
        col: p.col,
        card: <UnitInfo unit={p.unit} />,
        held: held?.kind === "unit" && samePlace(held.place, { at: "board", row: p.row, col: p.col }),
        unit: { ...p.unit, stars: p.stars, items: p.items },
      }))
    : screen.board.map((b) => ({
        row: b.row,
        col: b.col,
        card: <UnitInfo unit={b.unit} />,
        unit: { ...b.unit, stars: b.stars, items: b.items },
      }));

  return (
    <div>
      <div role="group" aria-label="Parts of the game screen" className="flex flex-wrap gap-2">
        {ORDER.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === picked}
            onClick={() => pick(id)}
            className={`inline-flex min-h-12 cursor-pointer items-center rounded-control px-3.5 text-sm font-bold transition-colors duration-150 sm:text-base ${
              id === picked ? "bg-accent text-on-accent" : "bg-surface text-ink shadow-card hover:bg-raised"
            }`}
          >
            {SCREEN_AREAS[id].label}
          </button>
        ))}
      </div>

      <p aria-live="polite" className="mt-3 rounded-control bg-surface px-4 py-3 text-base shadow-card">
        <strong className="font-bold text-accent">{area.name}. </strong>
        {area.text}
      </p>

      {/* The picture. It keeps a readable size and scrolls sideways on a phone. */}
      <div className="mt-3 overflow-x-auto rounded-card shadow-lift">
        <div
          aria-hidden={playing ? undefined : true}
          role={playing ? "group" : undefined}
          aria-label={playing ? "Practice round: a made-up moment you can play with" : undefined}
          onKeyDown={playing ? onKey : undefined}
          className={`arena grid grid-cols-[10rem_minmax(0,1fr)_9.5rem] gap-x-3 gap-y-2 p-3 text-ink ${
            playing ? "min-w-[52rem]" : "min-w-[46rem]"
          }`}
        >
          <div className="col-start-1 row-start-1 row-span-3 flex flex-col gap-3 self-start">
            {part(
              "traits",
              "",
              <ul className="m-0 list-none space-y-1.5 p-0" aria-label={playing ? "Your traits" : undefined}>
                {traits.length === 0 && playing && (
                  <li className="text-xs text-ink-muted">No units on the board yet.</li>
                )}
                {traits.map((trait) => (
                  <li key={trait.id}>
                    <HoverCard
                      card={<TraitInfo trait={trait} members={trait.members} count={trait.count} nextAt={trait.nextAt} onBoard={trait.onBoard} />}
                      className="flex items-center gap-2 rounded-md hover:bg-ink/10"
                    >
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-md ${
                          trait.active ? "bg-accent" : "bg-ink/10"
                        }`}
                      >
                        {trait.iconUrl && (
                          <Image
                            src={trait.iconUrl}
                            alt=""
                            width={20}
                            height={20}
                            className={trait.active ? "brightness-0" : "opacity-60"}
                          />
                        )}
                      </span>
                      <span className={`min-w-0 leading-tight ${trait.active ? "" : "text-ink-muted"}`}>
                        <span className="block truncate text-sm font-bold">{trait.name}</span>
                        <span className="block text-xs tabular">
                          {trait.count}
                          {trait.nextAt ? ` / ${trait.nextAt}` : ""}
                          {playing && <span className="sr-only">{trait.active ? ", switched on" : ", not on yet"}</span>}
                        </span>
                      </span>
                    </HoverCard>
                  </li>
                ))}
              </ul>,
            )}
            {part(
              "items",
              "self-start",
              <div className="grid grid-cols-2 gap-1 rounded-md bg-paper/70 p-1" aria-label={playing ? "Item storage" : undefined} role={playing ? "group" : undefined}>
                {Array.from({ length: ITEM_SLOTS }, (_, i) => {
                  const item = storage[i];
                  if (!playing) {
                    return item ? (
                      <ItemIcon key={i} item={item} size={32} />
                    ) : (
                      <span key={i} className="size-8 rounded-md bg-ink/[0.08]" />
                    );
                  }
                  if (!item) return <span key={i} className="size-12 rounded-md bg-ink/[0.08]" />;
                  const on = held?.kind === "item" && held.index === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onItem(i)}
                      aria-pressed={on}
                      aria-label={`${item.name}${item.isComponent ? ", an item part" : ""}. ${on ? "Picked up" : "Pick up"}`}
                      className={`flex size-12 cursor-pointer items-center justify-center rounded-md bg-ink/[0.08] ${
                        on ? "ring-2 ring-accent" : "hover:bg-ink/15"
                      }`}
                    >
                      <ItemIcon item={item} size={40} />
                    </button>
                  );
                })}
              </div>,
            )}
          </div>

          {part(
            "stage",
            "col-start-2 row-start-1 justify-self-center",
            <div className="flex items-center gap-3 rounded-full bg-paper/80 px-4 py-1.5 text-sm font-bold">
              <span className="font-display text-accent">{screen.stage}</span>
              <span className="flex gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span key={i} className={`size-2.5 rounded-full ${i < 4 ? "bg-ink-muted" : i === 4 ? "bg-accent" : "bg-ink/20"}`} />
                ))}
              </span>
              <span className="text-ink-muted tabular">{playing ? "practice" : "0:21"}</span>
            </div>,
          )}

          {part(
            "board",
            "col-start-2 row-start-2",
            <div className="px-2 pt-1 pb-2">
              <p className="mb-1 text-center text-xs font-bold text-ink-muted">
                enemy side
                {game && (
                  <span className="ml-2 tabular">
                    · {game.board.length} of {game.level} units fighting
                  </span>
                )}
              </p>
              <HexBoard
                pieces={boardPieces}
                onHex={playing ? (row, col) => onPlace({ at: "board", row, col }) : undefined}
                inviting={held !== null}
                label={playing ? "Your board" : undefined}
                hexLabel={(row, col, piece) => {
                  const where = `row ${row + 1}${row === 0 ? " (front)" : row === 3 ? " (back)" : ""}, space ${col + 1}`;
                  if (!piece) return `Empty board space, ${where}${held ? ". Put it here" : ""}`;
                  const target = game ? pieceAt(game, { at: "board", row, col }) : undefined;
                  return `${target ? describePiece(target) : piece.unit.name}, board ${where}`;
                }}
              />
            </div>,
          )}

          {part(
            "players",
            "col-start-3 row-start-1 row-span-3 self-start",
            <ol className="m-0 list-none space-y-1.5 p-0">
              {screen.players.map((player) => (
                <li
                  key={player.name}
                  className={`flex items-center justify-between gap-2 rounded-full py-1 pr-1 pl-3 text-sm ${
                    player.you ? "bg-accent font-bold text-on-accent" : "bg-paper/70"
                  }`}
                >
                  <span className="truncate">{player.name}</span>
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular ${
                      player.you ? "bg-on-accent text-accent" : player.health < 40 ? "bg-primary text-on-primary" : "bg-correct text-on-accent"
                    }`}
                  >
                    {player.health}
                  </span>
                </li>
              ))}
            </ol>,
          )}

          {part(
            "bench",
            "col-start-2 row-start-3",
            <div className="grid grid-cols-9 gap-1" role={playing ? "group" : undefined} aria-label={playing ? "Your bench" : undefined}>
              {Array.from({ length: BENCH_SLOTS }, (_, i) => {
                const slot = "relative aspect-square overflow-hidden rounded-md bg-ink/[0.08]";
                if (!game) {
                  const unit = screen.bench[i];
                  if (!unit) return <span key={i} className={slot} />;
                  return (
                    <HoverCard key={i} card={<UnitInfo unit={unit} />} className={slot}>
                      <UnitPortrait unit={unit} sizes="128px" className="absolute inset-0" />
                      <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[unit.cost] ?? "bg-cost-1"}`} />
                    </HoverCard>
                  );
                }
                const piece = game.bench[i];
                const on = held?.kind === "unit" && samePlace(held.place, { at: "bench", slot: i });
                const button = (
                  <button
                    type="button"
                    onClick={() => onPlace({ at: "bench", slot: i })}
                    aria-pressed={piece ? on : undefined}
                    aria-label={
                      piece ? `${describePiece(piece)}, bench slot ${i + 1}` : `Empty bench slot ${i + 1}${held ? ". Put it here" : ""}`
                    }
                    className={`absolute inset-0 cursor-pointer rounded-md ${on ? "ring-2 ring-accent" : ""} ${
                      !piece && held ? "bg-ink/15 hover:bg-ink/25" : "bg-transparent"
                    }`}
                  >
                    {piece && <BenchPiece piece={piece} />}
                  </button>
                );
                return piece ? (
                  <HoverCard key={i} card={<UnitInfo unit={piece.unit} />} className={`${slot} ${on ? "-translate-y-1" : ""}`}>
                    {button}
                  </HoverCard>
                ) : (
                  <div key={i} className={slot}>
                    {button}
                  </div>
                );
              })}
            </div>,
          )}

          <div className="col-span-3 row-start-4 grid grid-cols-[10rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
            {part(
              "gold",
              "col-start-2 row-start-1 justify-self-center",
              <div className="flex items-center gap-3 text-sm font-bold">
                <span className="flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1 font-display text-base text-accent">
                  <CoinIcon size={16} />
                  {gold}
                  {playing && <span className="sr-only"> gold</span>}
                </span>
                {playing && kit ? (
                  <button
                    type="button"
                    onClick={onSell}
                    className={`inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-4 font-bold ${
                      heldPiece ? "bg-retry text-on-accent" : "bg-paper/80 text-ink-muted hover:text-ink"
                    }`}
                  >
                    {heldPiece ? `Sell ${heldPiece.unit.name} for ${sellValue(heldPiece, kit.rules)}` : "Sell"}
                    {heldPiece && <CoinIcon size={14} />}
                  </button>
                ) : (
                  <span className="rounded-full bg-paper/80 px-3 py-1 text-retry">{screen.winStreak} wins in a row</span>
                )}
              </div>,
            )}
            {part(
              "level",
              "col-start-1 row-start-2",
              <div className="flex h-full flex-col gap-1.5">
                <div className="rounded-md bg-paper/80 px-2.5 py-1">
                  <p className="flex items-baseline justify-between text-sm font-bold">
                    Lvl. {level}
                    {game && (
                      <span className="text-xs font-bold text-ink-muted tabular">
                        {atTop ? "max" : `${game.xp}/${xpNeed}`}
                        <span className="sr-only"> experience</span>
                      </span>
                    )}
                  </p>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink/15">
                    <span
                      className="block h-full rounded-full bg-sky transition-[width] duration-300"
                      style={{ width: `${Math.round(xpShare * 100)}%` }}
                    />
                  </span>
                </div>
                {playing && game && kit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => apply(buyXp(game, kit))}
                      className="flex min-h-12 flex-1 cursor-pointer items-center justify-between rounded-md bg-sky-tint px-2.5 py-1.5 text-sm font-bold text-ink ring-1 ring-sky/50 hover:ring-sky"
                    >
                      Buy XP
                      <Cost value={kit.rules.xpCost} />
                    </button>
                    <button
                      type="button"
                      onClick={() => apply(reroll(game, kit, rng.current))}
                      className="flex min-h-12 flex-1 cursor-pointer items-center justify-between rounded-md bg-accent-tint px-2.5 py-1.5 text-sm font-bold text-ink ring-1 ring-accent/50 hover:ring-accent"
                    >
                      Reroll
                      <Cost value={kit.rules.rerollCost} />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex flex-1 items-center justify-between rounded-md bg-sky-tint px-2.5 py-1.5 text-sm font-bold ring-1 ring-sky/50">
                      Buy XP
                      <Cost value={screen.costs.xp} />
                    </span>
                    <span className="flex flex-1 items-center justify-between rounded-md bg-accent-tint px-2.5 py-1.5 text-sm font-bold ring-1 ring-accent/50">
                      Reroll
                      <Cost value={screen.costs.reroll} />
                    </span>
                  </>
                )}
              </div>,
            )}
            {part(
              "shop",
              "col-start-2 row-start-2",
              <div className="grid grid-cols-5 gap-1.5" role={playing ? "group" : undefined} aria-label={playing ? "The shop" : undefined}>
                {game
                  ? game.shop.map((unit, i) =>
                      unit ? (
                        <ShopCard
                          key={i}
                          unit={unit}
                          onClick={() => onShop(i)}
                          label={
                            heldPiece
                              ? `Sell ${heldPiece.unit.name} here`
                              : `Buy ${unit.name}, ${unit.cost} gold. ${unit.traits.map((t) => t.name).join(", ")}`
                          }
                        />
                      ) : (
                        <span key={i} className="flex items-center justify-center rounded-md bg-paper/60 text-xs font-bold text-ink-muted">
                          Bought
                        </span>
                      ),
                    )
                  : screen.shop.map((unit) => <ShopCard key={unit.id} unit={unit} />)}
              </div>,
            )}
          </div>
        </div>
      </div>

      {playing && kit && setup ? (
        <>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <p role="status" aria-live="polite" className="min-h-12 flex-1 rounded-control bg-surface px-4 py-3 text-base shadow-card">
              {notice ? (
                <>
                  {notice.tone === "no" && (
                    <strong className="mr-1.5 inline-flex items-center gap-1 font-bold text-retry">
                      <RetryIcon size={16} />
                      Not yet.
                    </strong>
                  )}
                  {notice.text}
                </>
              ) : (
                <span className="text-ink-muted">
                  Press a shop card to buy it. Press a unit or an item to pick it up, then press where it goes.
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={startOver}
              className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-surface px-4 font-bold text-ink shadow-card hover:bg-raised"
            >
              <RetryIcon size={18} />
              Start over
            </button>
          </div>
          <div className="mt-3 max-w-prose text-sm text-ink-muted">
            <p>
              A practice round: a made-up moment with real units from the current set. It is not a real game and never
              reads one.
            </p>
            <p className="mt-2 font-bold text-ink">Practice round: simplified rules</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {practiceSimplifications(kit.rules).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">
          A made-up moment, drawn with real units from the current set. Point at a unit, a trait or an item to read
          about it.
        </p>
      )}
    </div>
  );
}

/** Spoken name of a unit in the practice round: name, stars and held items. */
function describePiece(piece: Piece): string {
  const items = piece.items.length > 0 ? `, holding ${piece.items.map((i) => i.name).join(" and ")}` : "";
  return `${piece.unit.name}, ${piece.stars}-star${items}`;
}

/** A unit on the bench in the practice round: portrait, cost edge, stars and items. */
function BenchPiece({ piece }: { piece: Piece }) {
  return (
    <>
      <UnitPortrait unit={piece.unit} sizes="128px" className="absolute inset-0" />
      <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[piece.unit.cost] ?? "bg-cost-1"}`} />
      {piece.stars > 1 && (
        <span className="absolute inset-x-0 top-0.5 flex justify-center text-accent">
          {Array.from({ length: piece.stars }, (_, i) => (
            <StarIcon key={i} size={10} className="stroke-paper" />
          ))}
        </span>
      )}
      {piece.items.length > 0 && (
        <span className="absolute right-0.5 bottom-1.5 flex gap-px">
          {piece.items.map((item, i) => (
            <span key={`${item.id}-${i}`} className="block size-2 rounded-full bg-ink ring-1 ring-paper" />
          ))}
        </span>
      )}
    </>
  );
}

/** One part of the picture: a click target with an outline when picked. */
function Part({
  id,
  picked,
  onPick,
  className,
  playing,
  children,
}: {
  id: ScreenAreaId;
  picked: ScreenAreaId;
  onPick: (id: ScreenAreaId) => void;
  className: string;
  playing: boolean;
  children: ReactNode;
}) {
  const on = id === picked;
  function onClick(event: MouseEvent<HTMLDivElement>) {
    // In the practice round a press on a control does its job, not "explain this part".
    if (playing && (event.target as HTMLElement).closest("button")) return;
    onPick(id);
  }
  return (
    <div
      onClick={onClick}
      className={`relative cursor-pointer rounded-lg p-1.5 transition-shadow duration-200 ${className} ${
        on ? "bg-accent/10 ring-2 ring-accent" : "hover:ring-1 hover:ring-ink/40"
      }`}
    >
      {on && (
        <span className="pointer-events-none absolute -top-2.5 left-2 z-20 rounded-full bg-accent px-2 py-px text-xs font-bold whitespace-nowrap text-on-accent">
          {SCREEN_AREAS[id].label}
        </span>
      )}
      {children}
    </div>
  );
}

function Cost({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-1 font-display text-accent">
      <CoinIcon size={13} />
      {value}
      <span className="sr-only"> gold</span>
    </span>
  );
}

/**
 * A unit as the shop offers it: picture, traits, name and cost, edged in its
 * cost colour. With `onClick` it is a button (the practice round).
 */
function ShopCard({ unit, onClick, label }: { unit: UnitView; onClick?: () => void; label?: string }) {
  const body = (
    <>
      <span className="relative block aspect-[16/10]">
        {unit.splashUrl && (
          <Image src={unit.splashUrl} alt="" fill sizes="256px" quality={90} className="object-cover object-[70%_20%]" />
        )}
        <span className="absolute inset-0 bg-gradient-to-r from-paper/85 via-paper/20 to-transparent" />
        <span className="absolute top-1 left-1.5 text-left text-[0.6875rem] leading-tight font-bold">
          {unit.traits.slice(0, 3).map((trait) => (
            <span key={trait.id} className="block">
              {trait.name}
            </span>
          ))}
        </span>
      </span>
      <span className={`flex items-center justify-between gap-1 px-1.5 py-0.5 text-xs font-bold text-on-accent ${COST_FILL[unit.cost] ?? "bg-cost-1"}`}>
        <span className="truncate">{unit.name}</span>
        <span className="flex shrink-0 items-center gap-0.5">
          <CoinIcon size={11} />
          {unit.cost}
        </span>
      </span>
    </>
  );
  return (
    <HoverCard card={<UnitInfo unit={unit} />} className="relative overflow-hidden rounded-md bg-paper">
      {onClick ? (
        <button type="button" onClick={onClick} aria-label={label} className="block w-full cursor-pointer text-ink transition-transform duration-150 hover:-translate-y-0.5">
          {body}
        </button>
      ) : (
        body
      )}
    </HoverCard>
  );
}
