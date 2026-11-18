"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Image from "next/image";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import { dropId, parseDrop } from "@/lib/game/drag";
import { RetryIcon } from "@/components/lesson/icons";
import {
  buy,
  buyXp,
  completesUpgrade,
  createSandbox,
  fieldedUnits,
  giveItem,
  maxLevel,
  move,
  oddsPercents,
  pieceAt,
  practiceSimplifications,
  reroll,
  samePlace,
  seededRng,
  sell,
  sellValue,
  shopOddsFor,
  xpToNextLevel,
  BENCH_SLOTS,
  BOARD_ROWS,
  type Piece,
  type Place,
  type SandboxKit,
  type SandboxSetup,
  type SandboxState,
} from "@/lib/game/sandbox";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { traitRows, type DemoTrait } from "@/lib/sets/trait-rows";
import { HexBoard, type HexPiece } from "./HexBoard";
import { HoverCard } from "./HoverCard";
import { ItemIcon } from "./ItemIcon";
import { UnitInfo } from "./InfoCards";
import { ItemBar } from "./ItemBar";
import { PlayerList } from "./PlayerList";
import { EmptyShopSlot, GoldTab, LevelBox, OddsStrip, SellZone, ShopCard } from "./ShopPanel";
import { StageBar } from "./StageBar";
import { StarMark } from "./StarMark";
import { TeamSizeMark } from "./TeamSizeMark";
import { TraitList } from "./TraitList";
import { COST_FILL, UnitPortrait } from "./UnitPortrait";
import { calm, FRAMES, play, usePlayOnChange } from "./motion";
import { usePracticeMotion } from "./usePracticeMotion";
import { DragGhost, useDrag } from "./useDrag";
import { focusRegion } from "@/lib/lessons/focus-regions";
import { useScrollFade } from "@/components/ui/useScrollFade";

const ORDER: ScreenAreaId[] = ["stage", "items", "traits", "board", "players", "bench", "gold", "level", "odds", "shop"];

export type GameScreenMode = "look" | "play";

/** What the player has picked up in the practice round. */
type Carried = { kind: "unit"; place: Place } | { kind: "item"; index: number };
type Held = Carried | null;

type Notice = { tone: "info" | "ok" | "no"; text: string };

/**
 * A picture of the game screen as it looks on a computer, drawn with the
 * current set's real units, traits and items and laid out like the real
 * screen: the stage tracker at the top, the item column at the far left
 * beside the trait list, the board (the largest, brightest part, on a soft
 * lit ground with its team-size mark over its top edge), the bench, the
 * player list on the right, and the navy shop panel (level
 * and XP with Buy XP and Reroll, the shop odds for the level, the gold tab
 * with the streak, five shop cards). Parts live in their own files
 * (StageBar, ItemBar, TraitList, PlayerList, ShopPanel, TeamSizeMark).
 * In a frame narrower than 64rem (a phone, or a narrow lesson column) the
 * same parts stack in one column instead, packed tighter as TFT on a phone
 * packs them: stage bar, player row, traits, items, board, bench, shop.
 * Panels are drawn with the game-* tokens (lit navy panels, recessed slots,
 * bevelled buttons). Every part can be picked (on the picture or from the row of
 * names) and is then outlined and explained. Pointing at a unit, a trait or
 * an item shows its card, as the game does. `highlight` starts on one part
 * (the board when not given). A lesson's guided tasks can start with no part
 * picked (`startPicked={null}`) and keep the row of part buttons out of the
 * way until the tasks are done (`parts={false}`).
 *
 * `mode="look"` (default) is a still picture, hidden from screen readers and
 * described by the row of part buttons. `mode="play"` makes it a practice
 * round (`lib/game/sandbox`): shop cards, Buy XP, Reroll, bench slots, board
 * spaces, stored items and Sell are real buttons. Drag a unit to a board
 * space or bench slot (onto another unit swaps them) or onto the shop to
 * sell it, and drag an item onto a unit (`useDrag`: pointer events, so a
 * mouse and a finger work the same). Or pick a unit or an item, then pick
 * where it goes (Escape or picking it again puts it down); that is also the
 * keyboard path. Every action is announced in a line under the picture.
 *
 * `variant="reference"` (the cheat sheet) lays it out for phones below `sm`: the part buttons and the explanation
 * become one full-width deck that sticks to the top of the window on the still picture (so a part picked on the
 * picture is explained in view), the explanation keeps a fixed three lines with a chevron to open the rest, and the picture
 * runs edge to edge. Lessons leave it out and look as before. Both set the shop's names to fit a phone's narrow
 * cards (ShopCard `fit`), which leaves wider cards as they are.
 *
 * A moment for teaching (lib/sets/demo-screen: a recommended board partway through a game): it never shows or reads a live game. Give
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
  asking = false,
  startPicked,
  parts = true,
  coach,
  variant = "lesson",
  enemySide,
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
  /**
   * A "press the part" task is waiting: every part of the picture looks
   * pressable (an outline on hover and focus), is reached with Tab and is
   * picked with Enter or Space.
   */
  asking?: boolean;
  /**
   * The part picked at the start, when it differs from `highlight`. null:
   * none until the player picks one.
   */
  startPicked?: ScreenAreaId | null;
  /**
   * Shows the row of part buttons and the picked part's explanation above the
   * picture (default). False hides them (still in the page, so they come back
   * as they were) while a lesson task is done on the picture itself.
   */
  parts?: boolean;
  /**
   * A lesson coach's short copy (components/lesson/TryIt `CoachStrip`), shown in the frame right under the
   * picture below `lg`, where the coach above scrolls out of view while you play.
   */
  coach?: ReactNode;
  /** "reference": the cheat sheet's phone layout (see above). Lessons keep the default. */
  variant?: "lesson" | "reference";
  /**
   * A lesson's static marker over one side of the board's top edge: "their strongest units are on this side" (a
   * made-up enemy for a positioning task; nothing is simulated).
   */
  enemySide?: "left" | "right";
}) {
  const [picked, setPicked] = useState<ScreenAreaId | null>(startPicked === undefined ? (highlight ?? "board") : startPicked);
  const area = picked ? SCREEN_AREAS[picked] : null;
  const playing = mode === "play" && kit !== undefined && setup !== undefined;
  const reference = variant === "reference";
  // The cheat sheet's phone deck sticks on the still picture only: in the practice round the room goes to dragging.
  const stuck = reference && !playing;

  const [game, setGame] = useState<SandboxState | null>(() =>
    mode === "play" && kit && setup ? createSandbox(kit, setup, seededRng(seed)) : null,
  );
  const rng = useRef(seededRng(seed * 7919 + 13));
  // On a phone the part buttons are one sideways row: keep the picked one (or, with none picked, the highlighted one)
  // in view (sideways only, never the page).
  const partRow = useRef<HTMLDivElement | null>(null);
  const deck = useRef<HTMLDivElement | null>(null);
  const rowFade = useScrollFade(partRow);
  useEffect(() => {
    const row = partRow.current;
    if (!row) return;
    // In a hidden lesson step the row has no size yet: do it the first time it gets one.
    const show = () => {
      if (row.clientWidth === 0) return false;
      const chip = row.querySelector<HTMLElement>(`[data-area="${picked ?? highlight}"]`);
      if (chip && row.scrollWidth > row.clientWidth) {
        const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
        row.scrollTo({ left: Math.max(0, left), behavior: calm() ? "auto" : "smooth" });
      }
      return true;
    };
    if (show()) return;
    const watch = new ResizeObserver(() => {
      if (show()) watch.disconnect();
    });
    watch.observe(row);
    return () => watch.disconnect();
  }, [picked, parts, highlight]);
  // The yellow mark slides from the part button picked before to the new one (still: it just moves).
  const indicator = useRef<HTMLSpanElement | null>(null);
  const lastPicked = useRef(picked);
  useLayoutEffect(() => {
    const row = partRow.current;
    const mark = indicator.current;
    const was = lastPicked.current;
    lastPicked.current = picked;
    // A hidden row (parts={false}) has no size to slide across.
    if (!row || !mark || !parts || was === picked || calm()) return;
    const from = row.querySelector<HTMLElement>(`[data-area="${was}"]`);
    const to = row.querySelector<HTMLElement>(`[data-area="${picked}"]`);
    if (!from || !to) return;
    Object.assign(mark.style, { left: `${to.offsetLeft}px`, top: `${to.offsetTop}px`, width: `${to.offsetWidth}px`, height: `${to.offsetHeight}px` });
    const slide = play(
      mark,
      [
        {
          opacity: 1,
          transform: `translate(${from.offsetLeft - to.offsetLeft}px, ${from.offsetTop - to.offsetTop}px) scale(${from.offsetWidth / to.offsetWidth}, ${from.offsetHeight / to.offsetHeight})`,
        },
        { opacity: 1, transform: "none" },
      ],
      { speed: "base", id: "part-indicator" },
    );
    if (!slide) return;
    // The button's own yellow waits for the mark to arrive.
    to.style.backgroundColor = "transparent";
    const done = () => {
      to.style.backgroundColor = "";
    };
    slide.addEventListener("finish", done);
    slide.addEventListener("cancel", done);
  }, [picked, parts]);
  const explanation = usePlayOnChange<HTMLParagraphElement, ScreenAreaId | null>(picked, FRAMES.fadeUp, { speed: "base", id: "explain" });
  // The cheat sheet's phone explanation: three lines tall whatever the part, opened in full by More (for that part
  // only, so picking another closes it again). `full` is the whole text's height, for the opening.
  const explainBody = useRef<HTMLSpanElement | null>(null);
  const explainId = useId();
  const [moreFor, setMoreFor] = useState<ScreenAreaId | null>(null);
  const more = picked !== null && moreFor === picked;
  const [full, setFull] = useState(0);
  useEffect(() => {
    const body = explainBody.current;
    if (!reference || !body) return;
    const watch = new ResizeObserver(() => setFull(body.offsetHeight));
    watch.observe(body);
    return () => watch.disconnect();
  }, [reference]);
  // Three lines of 1.25rem (20px): taller text is cut there and faded.
  const clamped = full > 61;
  const [held, setHeld] = useState<Held>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const status = usePlayOnChange<HTMLParagraphElement, Notice | null>(notice, FRAMES.fadeUp, { speed: "base", id: "status" });
  const arena = useRef<HTMLDivElement | null>(null);
  const shopRow = useRef<HTMLDivElement | null>(null);
  const motion = usePracticeMotion(arena, shopRow, game);
  // Keeps keyboard focus on a place whose button is redrawn or whose control goes away: a slot or space that
  // gains a unit is drawn anew (so a placed unit's new spot takes focus), and the sell zone goes away once nothing
  // is held (selling there or pressing Escape there lands on the place the unit came from, empty after a sale).
  const refocus = useRef<Place | null>(null);
  function keepFocus(place: Place, from: "picture" | "sell") {
    const active = document.activeElement;
    const there = from === "sell" ? active?.closest(`[data-drop="${dropId({ at: "sell" })}"]`) : arena.current?.contains(active);
    if (there) refocus.current = place;
  }
  // A card bought from the keyboard leaves an empty slot: focus moves to the next card still in the shop.
  const refocusShop = useRef<number | null>(null);
  useEffect(() => {
    const slot = refocusShop.current;
    if (slot === null) return;
    refocusShop.current = null;
    const cards = Array.from(shopRow.current?.children ?? [], (card) => card.querySelector<HTMLElement>("button"));
    const next = cards.slice(slot + 1).find(Boolean) ?? cards.slice(0, slot).reverse().find(Boolean);
    next?.focus();
  });
  useEffect(() => {
    const place = refocus.current;
    if (!place || held) return;
    refocus.current = null;
    const spot = arena.current?.querySelector<HTMLElement>(`[data-drop="${dropId(place)}"]`);
    (spot?.matches("button") ? spot : spot?.querySelector<HTMLElement>("button"))?.focus();
  });
  // When a "press the part" task is done the parts stop being buttons and the browser drops focus from the one
  // just pressed: a keyboard player there moves to the same part's button above the picture (the picture is hidden
  // from screen readers again) instead of nowhere.
  const keyPart = useRef<ScreenAreaId | null>(null);
  const wasAsking = useRef(asking);
  useLayoutEffect(() => {
    const id = keyPart.current;
    if (wasAsking.current && !asking && id) {
      const active = document.activeElement as HTMLElement | null;
      if (!active || active === document.body || active.dataset.part === id) {
        partRow.current?.querySelector<HTMLElement>(`[data-area="${id}"]`)?.focus();
      }
    }
    if (!asking) keyPart.current = null;
    wasAsking.current = asking;
  }, [asking]);
  const { drag, bind } = useDrag<Carried>({
    root: arena,
    onStart: () => setHeld(null),
    onDrop: onDropped,
  });

  const onStateRef = useRef(onState);
  useEffect(() => {
    onStateRef.current = onState;
  });
  useEffect(() => {
    if (game) onStateRef.current?.(game);
  }, [game]);

  function pick(id: ScreenAreaId) {
    const active = document.activeElement as HTMLElement | null;
    keyPart.current = asking && active?.dataset.part === id && active.matches(":focus-visible") ? id : null;
    setPicked(id);
    onPick?.(id);
  }

  /** Picked from the row of names: also bring that part into view down the page. */
  /** The cheat sheet: the part before or after the picked one (wrapping), picked and shown. */
  function stepPart(by: 1 | -1) {
    const at = ORDER.indexOf(picked ?? highlight ?? "board");
    const next = ORDER[(at + by + ORDER.length) % ORDER.length];
    pickAndShow(next);
    return next;
  }
  // The cheat sheet: the left and right arrow keys move along the part buttons, picking each one.
  function onPartKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = stepPart(event.key === "ArrowRight" ? 1 : -1);
    partRow.current?.querySelector<HTMLElement>(`[data-area="${next}"]`)?.focus();
  }

  function pickAndShow(id: ScreenAreaId) {
    pick(id);
    const target = arena.current?.querySelector<HTMLElement>(`[data-part="${id}"]`);
    if (!target) return;
    const behavior = calm() ? "auto" : "smooth";
    // Under the cheat sheet's stuck phone deck the part comes just below the deck (a scroll margin alone lands it
    // under the deck in Chrome), or up from the bottom edge, never further than its top allows.
    const deckBox = deck.current;
    if (deckBox && getComputedStyle(deckBox).position === "sticky") {
      const top = deckBox.getBoundingClientRect().bottom + 8;
      const box = target.getBoundingClientRect();
      const bottom = window.innerHeight - 8;
      const by = box.top < top ? box.top - top : box.bottom > bottom ? Math.min(box.bottom - bottom, box.top - top) : 0;
      if (by !== 0) window.scrollBy({ top: by, behavior });
      return;
    }
    target.scrollIntoView({ block: "nearest", behavior });
  }

  /**
   * Takes the next state; a refusal keeps what the player is holding so they can try another spot. A change
   * that went through first notes where the units are drawn, so they can slide (`drop`: a unit let go there).
   */
  function apply(next: SandboxState, drop?: { uid: number; x: number; y: number }) {
    if (game && next.event?.ok) motion.before(game, drop);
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
      const next = move(game, held.place, place);
      if (next.event?.ok) keepFocus(place, "picture");
      apply(next);
      return;
    }
    if (held?.kind === "item") {
      const next = giveItem(game, kit, held.index, place);
      if (next.event?.ok) keepFocus(place, "picture");
      apply(next);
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
    const next = sell(game, kit, held.place);
    if (next.event?.ok) keepFocus(held.place, "sell");
    apply(next);
  }

  function onShop(slot: number) {
    if (!game || !kit) return;
    if (held?.kind === "unit") {
      apply(sell(game, kit, held.place));
      return;
    }
    const next = buy(game, kit, slot);
    if (next.event?.ok && shopRow.current?.contains(document.activeElement)) refocusShop.current = slot;
    apply(next);
  }

  /** A drag let go: over a space, a bench slot or the shop, or nowhere (it goes back). */
  function onDropped(source: Carried, id: string | null, at: { x: number; y: number }) {
    if (!game || !kit) return;
    const target = parseDrop(id);
    if (source.kind === "unit") {
      const piece = pieceAt(game, source.place);
      if (!target || (target.at !== "sell" && samePlace(source.place, target))) {
        if (piece) motion.glideBack(piece.uid, at.x, at.y);
        setNotice({ tone: "info", text: `Put ${piece?.unit.name ?? "the unit"} back.` });
        return;
      }
      if (target.at === "sell") apply(sell(game, kit, source.place));
      else apply(move(game, source.place, target), piece ? { uid: piece.uid, ...at } : undefined);
      return;
    }
    if (!target || target.at === "sell") {
      setNotice({ tone: "info", text: `Put ${game.items[source.index]?.name ?? "the item"} back in storage.` });
      return;
    }
    apply(giveItem(game, kit, source.index, target));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && held) {
      if (held.kind === "unit") keepFocus(held.place, "sell");
      setHeld(null);
      setNotice({ tone: "info", text: "Put it back down." });
    }
  }

  const part = (id: ScreenAreaId, className: string, children: ReactNode) => (
    <Part id={id} picked={picked} onPick={pick} className={className} playing={playing} asking={asking} glow={reference}>
      {children}
    </Part>
  );

  // What the picture shows: the still moment, or the practice round's state.
  const carried = drag?.source;
  const draggedPiece: Piece | undefined = game && carried?.kind === "unit" ? pieceAt(game, carried.place) : undefined;
  const heldPiece: Piece | undefined = game && held?.kind === "unit" ? pieceAt(game, held.place) : draggedPiece;
  const aimed = parseDrop(drag?.over);
  const isCarried = (place: Place) => carried?.kind === "unit" && samePlace(carried.place, place);
  const traits: DemoTrait[] = game && kit ? traitRows(fieldedUnits(game), kit.traits, kit.units) : screen.traits;
  const gold = game ? game.gold : screen.gold;
  const level = game ? game.level : screen.level;
  const xpNeed = game && kit ? xpToNextLevel(game.level) : 0;
  const atTop = game && kit ? game.level >= maxLevel(kit.rules) : false;
  const xpShare = game ? (atTop ? 1 : game.xp / Math.max(1, xpNeed)) : screen.xp.have / Math.max(1, screen.xp.need);
  const storage = game ? game.items : screen.itemBench;

  const boardPieces: HexPiece[] = game
    ? game.board.map((p) => ({
        row: p.row,
        col: p.col,
        card: <UnitInfo unit={p.unit} items={p.items} />,
        held: held?.kind === "unit" && samePlace(held.place, { at: "board", row: p.row, col: p.col }),
        dimmed: isCarried({ at: "board", row: p.row, col: p.col }),
        id: p.uid,
        unit: { ...p.unit, stars: p.stars, items: p.items },
      }))
    : screen.board.map((b) => ({
        row: b.row,
        col: b.col,
        card: <UnitInfo unit={b.unit} items={b.items} />,
        unit: { ...b.unit, stars: b.stars, items: b.items },
      }));

  const odds = oddsPercents(game && kit ? shopOddsFor(game.level, kit.rules) : screen.odds);
  // A lesson's practice round: your row in the player list follows your level as you buy experience (the frame
  // comes from the lesson, lib/game/practice-frame). The cheat sheet's free round keeps the picture's list.
  const players = game && !reference ? screen.players.map((p) => (p.you ? { ...p, level: game.level } : p)) : screen.players;
  const xpText = game ? (atTop ? "max" : `${game.xp}/${xpNeed}`) : `${screen.xp.have}/${screen.xp.need}`;
  const fieldedCount = game ? game.board.length : screen.board.length;

  return (
    <div>
      {/*
        One control deck above the picture, outlined like the picture's frame so it reads as the picture's own
        controls (not another page-wide bar): the part buttons (one sideways-scrolling row on phones, wrapping
        from sm), a hairline, and the picked part's explanation under them in the same panel.
      */}
      {/*
        The cheat sheet on a phone: the deck runs edge to edge (out over the page's 20px gutters) with a hairline above
        and below, and on the still picture it sticks to the top of the window, over the page's section bar, while the
        picture is in view. Its row of names fades at an edge that hides more names.
      */}
      <div
        ref={deck}
        hidden={!parts}
        className={`rounded-card bg-surface ring-1 ring-line ${
          reference
            ? `max-sm:-mx-5 max-sm:rounded-none max-sm:border-y max-sm:border-line max-sm:ring-0 ${
                stuck ? "max-sm:sticky max-sm:top-0 max-sm:z-40 max-sm:shadow-[0_10px_18px_-14px_rgb(0_0_0/0.9)]" : ""
              }`
            : ""
        }`}
      >
        <div
          ref={partRow}
          role="group"
          aria-label="Parts of the game screen"
          onKeyDown={reference ? onPartKey : undefined}
          className={`relative flex gap-1 overflow-x-auto rounded-t-card border-b border-line p-1.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible ${
            reference ? `max-sm:rounded-none max-sm:px-2 max-sm:py-1 ${rowFade}` : ""
          }`}
        >
          <span ref={indicator} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 origin-top-left rounded-control bg-raised opacity-0 ring-2 ring-accent ring-inset" />
          {ORDER.map((id) => (
            <button
              key={id}
              type="button"
              data-area={id}
              aria-pressed={id === picked}
              onClick={() => pickAndShow(id)}
              className={`relative inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-control px-3 text-small font-bold whitespace-nowrap transition-[background-color,color,scale] duration-fast active:scale-[0.96] ${
                // The picked part: a yellow ring on a lit tile, never a yellow fill (in lessons that means the next step).
                id === picked ? "bg-raised text-ink ring-2 ring-accent ring-inset" : "bg-transparent text-ink-muted hover:bg-raised hover:text-ink"
              }`}
            >
              {SCREEN_AREAS[id].label}
            </button>
          ))}
        </div>
        {reference ? (
          // The phone explanation keeps three lines (the whole text stays in the live region); More opens the rest.
          <div className="flex items-end">
            <p
              ref={explanation}
              id={explainId}
              aria-live="polite"
              className={`m-0 min-w-0 flex-1 px-4 text-body ${area ? "py-2.5" : ""} max-sm:px-5 max-sm:py-2 max-sm:text-small max-sm:leading-5`}
            >
              <span
                style={{ "--explain-full": `${full}px` } as CSSProperties}
                className={`block max-sm:overflow-hidden max-sm:transition-[height] max-sm:duration-base max-sm:ease-glide ${
                  more
                    ? "max-sm:h-(--explain-full)"
                    : `max-sm:h-15 ${clamped ? "max-sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.25rem),rgb(0_0_0/0.2))]" : ""}`
                }`}
              >
                <span ref={explainBody} className="block">
                  {area && (
                    <>
                      <strong className="font-bold text-accent">{area.name}. </strong>
                      {area.text}
                    </>
                  )}
                </span>
              </span>
            </p>
            {/* From sm: step to the part before or after, so a reader can walk the whole screen in order. */}
            <span className="mr-2 mb-1.5 hidden shrink-0 gap-1 sm:flex">
              {([-1, 1] as const).map((by) => (
                <button
                  key={by}
                  type="button"
                  onClick={() => stepPart(by)}
                  className="inline-flex size-11 cursor-pointer items-center justify-center rounded-control text-ink-muted ring-1 ring-line transition-colors duration-fast hover:bg-raised hover:text-ink"
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={by === 1 ? "M5 2.5 9.5 7 5 11.5" : "M9 2.5 4.5 7 9 11.5"} />
                  </svg>
                  <span className="sr-only">{by === 1 ? "Next part" : "Previous part"}</span>
                </button>
              ))}
            </span>
            {area && clamped && (
              <button
                type="button"
                aria-expanded={more}
                aria-controls={explainId}
                onClick={() => setMoreFor(more ? null : picked)}
                className="mr-1 mb-1 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-raised hover:text-ink sm:hidden"
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`transition-[rotate] duration-base ease-glide ${more ? "rotate-180" : ""}`}
                >
                  <path d="m3 5.5 4 4 4-4" />
                </svg>
                <span className="sr-only">{more ? "Show less" : "Show the whole explanation"}</span>
              </button>
            )}
          </div>
        ) : (
          <p ref={explanation} aria-live="polite" className={`m-0 px-4 text-body ${area ? "py-2.5" : ""}`}>
            {area && (
              <>
                <strong className="font-bold text-accent">{area.name}. </strong>
                {area.text}
              </>
            )}
          </p>
        )}
      </div>

      {/*
        The picture, laid out like the game's HUD on one grid: two narrow rails of the same width (item column
        and trait list at left, player list at right, each against its outer edge) around a wide centre column
        that holds the stage bar, the board (with its team-size mark over its top edge), the bench and the
        shop's cards on one centre line; the shop bar runs along the bottom. In a frame narrower than that grid
        (64rem: a phone, a tablet, a narrow lesson column) the same parts move into one column, at most 36rem
        wide and centred (the `@max-5xl/screen:` classes, a container query on the frame, so a lesson's narrow
        column gets it too): stage bar, player row, traits, item slots, board, bench, then the shop bar with the
        five cards over the level box and odds strips. Each part is drawn once; only its place changes.
        One cue tells the two modes apart; the picture itself is the same. A badge just above the frame's top-left corner
        (outside the scrolling box, so it never scrolls away; above the frame, not on its edge, so it never covers the
        picked part's tag on the items column or trait list): quiet "Look around" on the still picture ("Picture of the game" while the
        part row is hidden), a pink "Your turn" with one entrance pop in the practice round, whose frame also gets a pink ring.
      */}
      {/* The cheat sheet on a phone: the switch above already names the mode, so the badge steps aside and the
          picture runs edge to edge straight under the deck (the practice round's pink ring becomes pink edges above and
          below it). */}
      <div className={`relative mt-10 ${reference ? "max-sm:mt-0" : ""}`}>
        <p
          key={playing ? "play" : "look"}
          className={`pointer-events-none absolute bottom-full left-3 z-10 mx-0 mt-0 mb-1 rounded-full px-3 py-1 text-small leading-tight font-bold ${
            playing ? "animate-pop bg-primary text-on-primary shadow-press" : "bg-surface text-ink-muted ring-1 ring-line-strong"
          } ${reference ? "max-sm:hidden" : ""}`}
        >
          {/* While a lesson task runs with the part row hidden, the badge only marks the picture, so it never competes with the task. */}
          {playing ? "Your turn: buy, drag and sell" : parts ? "Look around: pick a part" : "Picture of the game"}
        </p>
        {/* The frame: the picture with the status strip fixed under it. The picture's box is the container the
            layout switches on; it scrolls sideways only as a last resort, in a box narrower than any phone. */}
        <div
          className={`overflow-hidden rounded-card shadow-lift ${playing ? "ring-2 ring-primary" : "ring-1 ring-line"} ${
            reference ? `max-sm:-mx-5 max-sm:rounded-none max-sm:shadow-none max-sm:ring-0 ${playing ? "max-sm:border-y-2 max-sm:border-primary" : ""}` : ""
          }`}
        >
        <div className="@container/screen relative overflow-x-auto">
          <div
            aria-hidden={playing || asking ? undefined : true}
            role={playing || asking ? "group" : undefined}
            aria-label={playing ? "Practice round: a made-up moment you can play with" : undefined}
            ref={arena}
            onKeyDown={playing ? onKey : undefined}
            className={`arena grid min-w-[64rem] grid-cols-[var(--game-rail)_minmax(0,1fr)_var(--game-rail)] gap-x-2 [--game-rail:14rem] gap-y-2.5 px-3 pt-3 text-ink @max-5xl/screen:min-w-0 @max-5xl/screen:grid-cols-[minmax(0,36rem)] @max-5xl/screen:justify-center @max-5xl/screen:px-2 ${
              reference ? "max-sm:gap-y-1.5" : ""
            }`}
          >
            {/*
              The stage the board and bench stand on: one dark plate behind both, lit from above with a soft
              rim, so board and bench read as one piece and the shop bar below continues it. Decoration only.
            */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative col-start-2 row-span-2 row-start-2 @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-5 -mx-2 mt-5 -mb-1 rounded-[1.75rem] bg-gradient-to-b from-game-navy-hi/45 via-game-deep/50 to-game-deep/80 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.07),inset_0_-24px_40px_-28px_rgb(0_0_0/0.9),0_28px_40px_-26px_rgb(0_0_0/0.9)] ring-1 ring-ink/[0.06]"
            />
            {part(
              "stage",
              "col-start-2 row-start-1 justify-self-center @max-5xl/screen:col-start-1",
              <StageBar stage={screen.stage} rounds={screen.rounds} seconds={screen.seconds} spoken={playing} />,
            )}

            {/* Left rail, from the top of the frame down: the item column against the frame's edge, then the trait list.
                In one column the rail lets go of both (`contents`), so each takes its own row. */}
            <div className="col-start-1 row-span-3 row-start-1 flex min-w-0 items-start gap-0.5 self-start @max-5xl/screen:contents">
              {part(
                "items",
                "shrink-0 @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-4 @max-5xl/screen:justify-self-center",
                <ItemBar
                  items={storage}
                  held={held?.kind === "item" ? held.index : null}
                  onItem={playing ? onItem : undefined}
                  dragProps={playing ? (index) => bind({ kind: "item", index }) : undefined}
                  dimmed={carried?.kind === "item" ? carried.index : null}
                />,
              )}
              {part(
                "traits",
                "min-w-0 flex-1 @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-3",
                <TraitList traits={traits} spoken={playing} emptyText="No units on the board yet." />,
              )}
            </div>

            {part(
              "board",
              "col-start-2 row-start-2 @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-5",
              // The board's own ground: a soft lit platform behind the hexes, and the team-size mark over its top edge.
              // A lesson's enemy marker takes a line of its own above it, on its side, so it never covers a space.
              <div>
              {enemySide && (
                <p aria-hidden="true" className={`m-0 flex ${enemySide === "left" ? "justify-start" : "justify-end"}`}>
                  <span className="inline-flex animate-pop items-center gap-1 rounded-full bg-retry px-2.5 py-0.5 text-xs leading-tight font-bold whitespace-nowrap text-on-accent shadow-press-quiet">
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                      <path d="M7 12V2M2.5 6.5 7 2l4.5 4.5" />
                    </svg>
                    Their strongest units are on this side
                  </span>
                </p>
              )}
              <div className="relative pt-7">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-4 -inset-y-2 rounded-[50%] @max-5xl/screen:-inset-x-2 bg-[radial-gradient(closest-side,rgb(150_140_255/0.22),rgb(150_140_255/0.06)_62%,transparent)]"
                />
                <span className="absolute inset-x-0 top-0 flex justify-center">
                  <TeamSizeMark fielded={fieldedCount} allowed={level} spoken={playing} compact />
                </span>

                <HexBoard
                  lit
                  cardFocus={false}
                  pieces={boardPieces}
                  onHex={playing ? (row, col) => onPlace({ at: "board", row, col }) : undefined}
                  pieceProps={playing ? (row, col, piece) => (piece ? bind({ kind: "unit", place: { at: "board", row, col } }) : undefined) : undefined}
                  target={aimed?.at === "board" ? aimed : null}
                  inviting={held !== null}
                  label={playing ? `Your board${enemySide ? `. Their strongest units are on the ${enemySide} side` : ""}` : undefined}
                  hexLabel={(row, col, piece) => {
                    // Two front rows nearest the enemy and two back rows, as the positioning lesson teaches.
                    const where = `row ${row + 1} (${row < BOARD_ROWS / 2 ? "front" : "back"}), space ${col + 1}`;
                    if (!piece) return `Empty board space, ${where}${held ? ". Put it here" : ""}`;
                    const target = game ? pieceAt(game, { at: "board", row, col }) : undefined;
                    return `${target ? describePiece(target) : piece.unit.name}, board ${where}`;
                  }}
                />
              </div>
              </div>,
            )}

            {part(
              "players",
              "col-start-3 row-span-3 row-start-1 self-start justify-self-end @max-5xl/screen:col-start-1 @max-5xl/screen:row-span-1 @max-5xl/screen:row-start-2 @max-5xl/screen:justify-self-stretch",
              <PlayerList players={players} />,
            )}

            {part(
              "bench",
              "col-start-2 row-start-3 @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-6",
              // Nine equal slots centred under the board, as wide as its rows (7 of the board's 7.5 hex widths); in
              // one column, the full width with tighter gaps, so the slots stay as big as they can.
              <div
                className="mx-auto grid w-[calc(100%*14/15)] grid-cols-9 gap-2 @max-5xl/screen:w-full @max-5xl/screen:gap-1"
                role={playing ? "group" : undefined}
                aria-label={playing ? "Your bench" : undefined}
              >
                {Array.from({ length: BENCH_SLOTS }, (_, i) => {
                  const well = "relative aspect-square rounded-game game-well shadow-game-well ring-1 ring-ink/[0.06] transition-transform duration-fast";
                  // The still picture clips the portrait to the slot; in play the piece clips itself, so the button's
                  // invisible hit area can reach past the slot's edge.
                  const slot = `${well} overflow-hidden`;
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
                  const target = aimed?.at === "bench" && aimed.slot === i;
                  // A slot is about 44px across; the invisible ::after reaches 4px further on each side (half the
                  // gap between slots), so the tap target is about 52px without overlapping its neighbours. In one
                  // column a slot is about 30px: the ::after reaches 2px to each side (meeting its neighbours') and
                  // 8px up and down, so the tap target is the slot's full share of the row and about 46px tall.
                  const button = (
                    <button
                      {...(piece ? bind({ kind: "unit", place: { at: "bench", slot: i } }) : undefined)}
                      data-drop={dropId({ at: "bench", slot: i })}
                      type="button"
                      onClick={() => onPlace({ at: "bench", slot: i })}
                      aria-pressed={piece ? on : undefined}
                      aria-label={
                        piece ? `${describePiece(piece)}, bench slot ${i + 1}` : `Empty bench slot ${i + 1}${held ? ". Put it here" : ""}`
                      }
                      className={`absolute inset-0 cursor-pointer rounded-game after:absolute after:-inset-1 @max-5xl/screen:after:-inset-x-0.5 @max-5xl/screen:after:-inset-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                        on ? "ring-2 ring-accent ring-inset" : ""
                      } ${target ? "bg-ink/25 ring-2 ring-ink/60 ring-inset" : !piece && held ? "bg-ink/15 hover:bg-ink/25" : "bg-transparent"} ${
                        isCarried({ at: "bench", slot: i }) ? "opacity-40" : ""
                      }`}
                    >
                      {piece && <BenchPiece piece={piece} />}
                    </button>
                  );
                  return piece ? (
                    <HoverCard
                      key={i}
                      // A tap picks the unit up; a finger held on it opens its card.
                      touch="hold"
                      card={<UnitInfo unit={piece.unit} items={piece.items} />}
                      className={`${well} ${on ? "-translate-y-1" : ""}`}
                    >
                      {button}
                    </HoverCard>
                  ) : (
                    <div key={i} className={well}>
                      {button}
                    </div>
                  );
                })}
              </div>,
            )}

            {/*
              The shop bar: a dark panel with a thin trim along the bottom of the frame, centred. Inside, two
              side columns of the same width (the level box at left, the odds at right, both close to the cards)
              around the five cards, so the cards centre on the frame's centre line, about as wide as the board.
              The gold tab sits on its top edge at the same centre line. In one column the cards come first, right
              under the bench (so a unit dragged from the board reaches them without scrolling), with the level box
              and the odds as strips under them.
            */}
            <div
              data-part="shop-panel"
              className="relative col-span-3 row-start-4 mx-auto mt-4 grid w-full max-w-[60rem] grid-cols-[10rem_minmax(0,1fr)_10rem] gap-x-3 @max-5xl/screen:col-span-1 @max-5xl/screen:row-start-7 @max-5xl/screen:mt-7 @max-5xl/screen:grid-cols-1 @max-5xl/screen:gap-y-2 @max-5xl/screen:px-1 @max-5xl/screen:pt-6 rounded-t-game border-x border-t border-game-trim/45 bg-gradient-to-b from-game-navy-hi/85 via-game-navy/90 to-game-deep/95 px-2 pt-2 pb-2.5 shadow-[inset_0_1px_0_0_rgb(255_255_255/0.06),inset_0_10px_24px_-12px_rgb(0_0_0/0.8),0_-8px_20px_-14px_rgb(0_0_0/0.7)]"
            >
              {part(
                "gold",
                "absolute -top-6 left-1/2 z-10 -translate-x-1/2",
                <GoldTab
                  gold={gold}
                  streak={screen.winStreak > 0 ? screen.winStreak : undefined}
                  streakKind={screen.streakKind}
                  spoken={playing}
                  floats={playing}
                />,
              )}
              {part(
                "level",
                "col-start-1 row-start-1 @max-5xl/screen:row-start-2",
                <LevelBox
                  level={level}
                  xpText={xpText}
                  xpShare={xpShare}
                  xpCost={kit ? kit.rules.xpCost : screen.costs.xp}
                  rerollCost={kit ? kit.rules.rerollCost : screen.costs.reroll}
                  gold={gold}
                  atTop={atTop}
                  onBuyXp={playing && game && kit ? () => apply(buyXp(game, kit)) : undefined}
                  onReroll={playing && game && kit ? () => apply(reroll(game, kit, rng.current)) : undefined}
                />,
              )}
              {part("odds", "col-start-3 row-start-1 self-center @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-3", <OddsStrip percents={odds} level={level} spoken={playing} vertical />)}
              {part(
                "shop",
                "col-start-2 row-start-1 self-center @max-5xl/screen:col-start-1 @max-5xl/screen:row-start-1",
                <div className="relative" data-drop={playing ? dropId({ at: "sell" }) : undefined}>
                  <div
                    key={game ? game.counts.rerolls : 0}
                    ref={shopRow}
                    className="grid grid-cols-5 gap-1.5 @max-5xl/screen:gap-1"
                    role={playing ? "group" : undefined}
                    aria-label={playing ? "The shop" : undefined}
                    // Covered by the sell zone while a unit is held: out of the Tab order and hidden from screen readers.
                    inert={heldPiece ? true : undefined}
                  >
                    {game && kit
                      ? game.shop.map((unit, i) =>
                          unit ? (
                            <ShopCard
                              key={`${i}-${unit.id}`}
                              unit={unit}
                              traitIcons={screen.traitIcons}
                              onClick={() => onShop(i)}
                              short={gold < unit.cost}
                              upgrade={completesUpgrade(game, kit, unit.id)}
                              deal={game.counts.rerolls > 0 ? i : undefined}
                              fit
                              label={`Buy ${unit.name}, ${unit.cost}-cost, costs ${unit.cost} gold${
                                gold < unit.cost ? " (not enough gold)" : ""
                              }${completesUpgrade(game, kit, unit.id) ? ", buying it makes a 2-star" : ""}. ${unit.traits.map((t) => t.name).join(", ")}`}
                            />
                          ) : (
                            <EmptyShopSlot key={`${i}-empty`} />
                          ),
                        )
                      : screen.shop.map((unit) => <ShopCard key={unit.id} unit={unit} traitIcons={screen.traitIcons} fit />)}
                  </div>
                  {/* Holding a unit turns the shop into the sell zone, as dragging one onto the shop does in the game. */}
                  {heldPiece && kit && (
                    <SellZone name={heldPiece.unit.name} value={sellValue(heldPiece, kit.rules)} onSell={onSell} aimed={aimed?.at === "sell"} />
                  )}
                </div>,
              )}
            </div>
          </div>
        </div>
        {coach && <div className="border-t border-line bg-surface px-2 pt-2.5 pb-1 sm:px-3 lg:hidden">{coach}</div>}
        {/* The status strip under the picture: the same in both modes, so switching does not make the page jump. */}
        <div className="flex flex-col gap-1 border-t border-line bg-surface px-2 py-2 sm:flex-row sm:items-stretch sm:gap-2 sm:px-3">
          <p
            ref={status}
            role={playing ? "status" : undefined}
            aria-live={playing ? "polite" : undefined}
            className="m-0 flex min-h-11 flex-1 items-center px-1.5 text-body leading-snug"
          >
            {playing && notice ? (
              <span>
                {notice.tone === "no" && (
                  <strong className="mr-1.5 inline-flex items-center gap-1 align-[-0.15em] font-bold text-retry">
                    <RetryIcon size={16} />
                    Not yet.
                  </strong>
                )}
                {notice.text}
              </span>
            ) : (
              <span className="text-ink-muted">
                {playing
                  ? "Press a shop card to buy it. Drag a unit to move it or onto the shop to sell it, and drag an item onto a unit."
                  : "Press a part of the picture, or a button above it, to learn what it does. Tap or point at a unit, a trait or an item to read about it."}
              </span>
            )}
          </p>
          {/* Start over only works in the practice round; the still picture keeps its space so nothing moves (the
              cheat sheet's phone layout drops it there, where it would be a whole empty row). */}
          <button
            type="button"
            onClick={startOver}
            disabled={!playing}
            aria-hidden={playing ? undefined : true}
            tabIndex={playing ? undefined : -1}
            className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 self-end rounded-control px-3 font-bold sm:self-center text-ink ring-1 ring-line-strong transition-[background-color,scale] duration-fast hover:bg-raised active:scale-[0.97] ${playing ? "" : `invisible ${reference ? "max-sm:hidden" : ""}`}`}
          >
            <RetryIcon size={18} />
            Start over
          </button>
        </div>
        </div>
      </div>

      {drag && game && (
        <DragGhost at={drag}>
          {drag.source.kind === "unit" && draggedPiece ? (
            <span className={`block rounded-game p-0.5 ${COST_FILL[draggedPiece.unit.cost] ?? "bg-cost-1"}`}>
              <span className="relative block size-16 overflow-hidden rounded-game-sm">
                <UnitPortrait unit={draggedPiece.unit} sizes="128px" className="absolute inset-0" />
              </span>
            </span>
          ) : drag.source.kind === "item" && game.items[drag.source.index] ? (
            <ItemIcon item={game.items[drag.source.index]} size={44} className="rounded-game-sm" />
          ) : null}
        </DragGhost>
      )}

      <details className="group/about mt-2 max-w-prose text-small text-ink-muted">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold hover:text-ink [&::-webkit-details-marker]:hidden">
          <span aria-hidden="true" className="transition-transform group-open/about:rotate-90">
            &rsaquo;
          </span>
          {playing ? "How the practice round differs" : "About this picture"}
        </summary>
        {playing && kit ? (
          <div className="pb-1">
            <p>
              {screen.from.madeUp
                ? "A practice round: a made-up moment with real units from the current set."
                : `A practice round with units from a recommended board in the current set (${screen.from.name}).`}{" "}
              It is not a real game and never reads one.
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {practiceSimplifications(kit.rules).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="pb-1">
            {screen.from.madeUp
              ? "A made-up moment, drawn with real units from the current set."
              : `A moment partway through a recommended board (${screen.from.name}), as its plan on the Recommended boards page has it at round ${screen.stage}: the units it has by then, on the spaces our positioning rules give them, with the items they hold by then. The gold, shop and other players are made up.`}{" "}
            It is not a real game and never reads one.
          </p>
        )}
      </details>
    </div>
  );
}

/** Spoken name of a unit in the practice round: name, stars and held items. */
function describePiece(piece: Piece): string {
  const items = piece.items.length > 0 ? `, holding ${piece.items.map((i) => i.name).join(" and ")}` : "";
  return `${piece.unit.name}, ${piece.stars}-star${items}`;
}

/**
 * A unit on the bench in the practice round: portrait, cost edge, a star
 * mark on 2- and 3-star units and its items as small squares along the
 * foot, all sized from the slot's width so they stay in proportion.
 */
function BenchPiece({ piece }: { piece: Piece }) {
  return (
    <span data-piece={piece.uid} className="absolute inset-0 overflow-hidden rounded-game" style={{ containerType: "inline-size" }}>
      <UnitPortrait unit={piece.unit} sizes="128px" className="absolute inset-0" />
      <span className={`absolute inset-x-0 bottom-0 h-1 ${COST_FILL[piece.unit.cost] ?? "bg-cost-1"}`} />
      {piece.stars >= 2 && (
        <span className="absolute inset-x-0 top-[4%] flex justify-center" style={{ fontSize: "24cqw" }}>
          <StarMark stars={piece.stars} />
        </span>
      )}
      {piece.items.length > 0 && (
        <span className="absolute inset-x-0 bottom-[10%] flex justify-center gap-[3cqw]">
          {piece.items.slice(0, 3).map((item, i) =>
            item.imageUrl ? (
              <Image
                key={`${item.id}-${i}`}
                src={item.imageUrl}
                alt=""
                width={32}
                height={32}
                style={{ width: "28cqw", height: "28cqw" }}
                className="block rounded-[2px] ring-1 ring-game-deep"
              />
            ) : (
              <span key={`${item.id}-${i}`} style={{ width: "28cqw", height: "28cqw" }} className="block rounded-[2px] bg-sunken ring-1 ring-game-deep" />
            ),
          )}
        </span>
      )}
      {/* A gold flash for a star-up (played when copies join; invisible otherwise). */}
      <span data-burst className="pointer-events-none absolute inset-0 bg-radial from-game-tier-gold/0 via-game-tier-gold/60 to-game-tier-gold/0 opacity-0" />
    </span>
  );
}

/** One part of the picture: a click target with an outline when picked. */
function Part({
  id,
  picked,
  onPick,
  className,
  playing,
  asking,
  glow = false,
  children,
}: {
  id: ScreenAreaId;
  picked: ScreenAreaId | null;
  onPick: (id: ScreenAreaId) => void;
  className: string;
  playing: boolean;
  asking: boolean;
  /** A soft halo around the part while it is picked (the cheat sheet's reference picture only). */
  glow?: boolean;
  children: ReactNode;
}) {
  const on = id === picked;
  // A part is a button of its own only on the still picture. In the practice round a part holds real controls
  // (shop cards, bench slots, board spaces), and a button must not contain buttons, so there a part stays a plain
  // click target for the pointer and keyboard and screen-reader players press its name in the row above instead.
  const asButton = asking && !playing;
  function onClick(event: MouseEvent<HTMLDivElement>) {
    // In the practice round a press on a control does its job, not "explain this part".
    if (playing && (event.target as HTMLElement).closest("button")) return;
    onPick(id);
  }
  return (
    <div
      data-part={id}
      {...focusRegion(id)}
      onClick={onClick}
      tabIndex={asButton ? 0 : undefined}
      role={asButton ? "button" : undefined}
      aria-pressed={asButton ? on : undefined}
      aria-label={asButton ? SCREEN_AREAS[id].label : undefined}
      onKeyDown={
        asButton
          ? (event) => {
              if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
              event.preventDefault();
              onPick(id);
            }
          : undefined
      }
      className={`${/\babsolute\b/.test(className) ? "" : "relative"} scroll-mt-24 scroll-mb-6 cursor-pointer rounded-lg p-1.5 transition-shadow duration-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${className} ${
        on
          ? "bg-accent/[0.05] ring-2 ring-accent"
          : asking
            ? "ring-1 ring-sky/40 hover:bg-sky/10 hover:ring-2 hover:ring-sky"
            : "hover:ring-1 hover:ring-ink/40"
      }`}
    >
      {/* The cheat sheet: a soft yellow halo around the picked part, beside its ring and tag (atmosphere; it fades in, instant under reduced motion). */}
      {on && glow && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-lg shadow-halo-yellow transition-opacity duration-base ease-snap starting:opacity-0" />
      )}
      {/* The tag over the part's top edge, 0.5rem in from its left. */}
      {on && (
        <span className="pointer-events-none absolute -top-2.5 left-2 z-20 rounded-full bg-accent px-2 py-px text-xs font-bold whitespace-nowrap text-on-accent">
          {SCREEN_AREAS[id].label}
        </span>
      )}
      {children}
    </div>
  );
}
