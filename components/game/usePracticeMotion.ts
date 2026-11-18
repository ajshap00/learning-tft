"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { allPieces, type SandboxState } from "@/lib/game/sandbox";
import { flipFrom, middle, MOTION, play } from "./motion";
import { COST_RING } from "./UnitPortrait";

type Box = { left: number; top: number; width: number; height: number };
/** Where each unit was drawn just before a change, with its picture, keyed by its id. */
type Snapshot = { state: SandboxState; seen: Map<number, { box: Box; src: string | null }>; drop?: { uid: number; box: Box } };

/** The drag ghost's size (GameScreen: a 64px portrait in a 2px cost frame), so a drop starts from it. */
const GHOST = 68;

/** A square the width of `box`, centred on it (a board space is taller than wide). */
function square(box: Box): Box {
  const side = Math.min(box.width, box.height);
  return { left: box.left + (box.width - side) / 2, top: box.top + (box.height - side) / 2, width: side, height: side };
}

function around(x: number, y: number): Box {
  return { left: x - GHOST / 2, top: y - GHOST / 2, width: GHOST, height: GHOST };
}

/**
 * The practice round's unit motion, worked out from what really changed
 * between two states (no unit moves for a refusal, a start-over or a still
 * picture):
 * - units that moved (a place, a swap, a drop) slide from where they were;
 * - a bought unit flies from its shop card to its bench slot and lands;
 * - when copies join, the copies fly into the new unit and it swells with a
 *   gold flash (after the bought one lands);
 * - a unit dropped nowhere glides back from the pointer.
 * Units carry `data-piece` (their id) in the picture; the shop row's children
 * are its slots in order. Flights are drawn as fixed copies above the page
 * (the picture's box clips) and removed when they land or the round goes away.
 */
export function usePracticeMotion(
  arena: RefObject<HTMLElement | null>,
  shopRow: RefObject<HTMLElement | null>,
  game: SandboxState | null,
) {
  const pending = useRef<Snapshot | null>(null);
  const flights = useRef(new Set<HTMLElement>());

  useEffect(() => {
    const live = flights.current;
    return () => {
      live.forEach((el) => el.remove());
      live.clear();
    };
  }, []);

  function units(): Map<number, HTMLElement> {
    const out = new Map<number, HTMLElement>();
    arena.current?.querySelectorAll<HTMLElement>("[data-piece]").forEach((el) => out.set(Number(el.dataset.piece), el));
    return out;
  }

  /** A fixed copy of a unit's picture in its cost frame, drawn at `box`. */
  function flight(box: Box, src: string | null, cost: number): HTMLElement {
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.className = `pointer-events-none fixed z-50 overflow-hidden rounded-game bg-game-deep shadow-game-lift ring-2 ${COST_RING[cost] ?? COST_RING[1]}`;
    Object.assign(el.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    if (src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.className = "block size-full object-cover";
      el.append(img);
    }
    document.body.append(el);
    flights.current.add(el);
    return el;
  }

  function land(el: HTMLElement, animation: Animation | null) {
    const done = () => {
      el.remove();
      flights.current.delete(el);
    };
    if (!animation) return done();
    animation.addEventListener("finish", done);
    animation.addEventListener("cancel", done);
  }

  function starUp(el: HTMLElement, delay: number) {
    play(el, [{ transform: "none" }, { transform: "scale(1.22)", offset: 0.35 }, { transform: "none" }], { speed: "move", id: "star-up", delay });
    play(
      el.querySelector("[data-burst]"),
      [
        { opacity: 0, transform: "scale(0.7)" },
        { opacity: 1, transform: "scale(1)", offset: 0.3 },
        { opacity: 0, transform: "scale(1.4)" },
      ],
      { speed: "move", id: "star-burst", delay },
    );
  }

  useLayoutEffect(() => {
    const snap = pending.current;
    pending.current = null;
    if (!snap || !game) return;
    const before = snap.state;
    const now = units();
    const pieces = new Map(allPieces(game).map((p) => [p.uid, p]));

    // Units that moved slide from where they were drawn (a dropped one from the pointer).
    for (const [uid, el] of now) {
      const from = snap.drop?.uid === uid ? snap.drop.box : snap.seen.get(uid)?.box;
      if (from) flipFrom(el, from);
    }

    const bought = game.counts.bought > before.counts.bought;
    const joined = game.counts.upgrades > before.counts.upgrades;
    if (!bought && !joined) return;
    const fresh = [...now.keys()].filter((uid) => !snap.seen.has(uid));
    // The new unit: the joined one (highest star) when copies joined, else the bought one.
    const target = fresh.sort((a, b) => (pieces.get(b)?.stars ?? 0) - (pieces.get(a)?.stars ?? 0))[0];
    const el = target !== undefined ? now.get(target) : undefined;
    const piece = target !== undefined ? pieces.get(target) : undefined;
    if (!el || !piece) return;
    const to = square(el.getBoundingClientRect());
    const end = middle(to);
    let delay = 0;

    if (bought) {
      const slot = before.shop.findIndex((unit, i) => unit !== null && game.shop[i] === null);
      const card = slot >= 0 ? shopRow.current?.children[slot] : undefined;
      const unit = slot >= 0 ? before.shop[slot] : null;
      if (card && unit) {
        const from = card.getBoundingClientRect();
        const start = middle(from);
        const dx = start.x - end.x;
        const dy = start.y - end.y;
        const scale = from.height / to.height;
        const src = el.querySelector("img")?.currentSrc ?? unit.portraitUrl ?? null;
        const copy = flight(to, src, unit.cost);
        land(
          copy,
          play(
            copy,
            [
              { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 },
              { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 36}px) scale(${(scale + 1) / 2})`, opacity: 1, offset: 0.5 },
              { transform: "none", opacity: 1 },
            ],
            { speed: "move", id: "buy-flight" },
          ),
        );
        // The unit itself appears as the copy lands.
        play(el, [{ opacity: 0 }, { opacity: 1 }], { speed: "quick", id: "buy-land", delay: MOTION.move });
        delay = MOTION.move;
      }
    }

    if (joined) {
      // The copies that joined fly into the new unit and fade.
      for (const [uid, was] of snap.seen) {
        if (now.has(uid)) continue;
        const from = square(was.box);
        const a = middle(from);
        const copy = flight(from, was.src, piece.unit.cost);
        land(
          copy,
          play(copy, [{ transform: "none", opacity: 1 }, { transform: `translate(${end.x - a.x}px, ${end.y - a.y}px) scale(0.6)`, opacity: 0 }], {
            speed: "move",
            id: "join-flight",
            delay: delay / 2,
          }),
        );
      }
      starUp(el, delay);
    }
    // Runs only when the round's state changes; the refs above are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  return {
    /** Call just before applying a state that went through: notes where every unit is drawn now. */
    before(state: SandboxState, drop?: { uid: number; x: number; y: number }) {
      const seen = new Map<number, { box: Box; src: string | null }>();
      for (const [uid, el] of units()) seen.set(uid, { box: el.getBoundingClientRect(), src: el.querySelector("img")?.currentSrc ?? null });
      pending.current = { state, seen, drop: drop ? { uid: drop.uid, box: around(drop.x, drop.y) } : undefined };
    },
    /** A unit dropped where it cannot go glides back from the pointer to its place. */
    glideBack(uid: number, x: number, y: number) {
      const el = units().get(uid);
      if (el) flipFrom(el, around(x, y), "glide-back");
    },
  };
}
