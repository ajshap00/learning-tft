"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cardStatus, ideaCardItems, stepCard } from "@/lib/lessons/idea-cards";
import type { LessonLink, LessonSection, LessonTerm } from "@/lib/lessons/types";
import { ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, BookIcon, CheckIcon } from "./icons";
import { useStepNext } from "./LessonSteps";
import { PictureGuide, type PictureFocus } from "./PictureGuide";
import { StickyAside } from "./StickyAside";

type IdeaCardsProps = {
  sections: LessonSection[];
  terms?: LessonTerm[];
  seeAlso?: LessonLink;
  /** The picture column. Rendered once, so it keeps its state while cards change. */
  picture: ReactNode;
  /**
   * The guided first view (PictureGuide): the picture's one-line task, and for each section the part of the
   * picture it points at, or null. Left out, the picture is shown as given (it brings its own task line).
   */
  guide?: { task: string; focus: (PictureFocus | null)[] };
  /**
   * The picture is too wide for a side column (the whole game screen): on wide screens the card and its buttons
   * sit on top at reading width and the picture spans the full width below. Phones are the same either way.
   */
  wide?: boolean;
  /** Each section card's own small picture (components/lesson/figures), by section, or null. */
  figures?: ReactNode[];
};

/**
 * The idea step: one reading card at a time instead of a long stack. A menu
 * of the cards (numbers and headings, then "New words") opens any card; the
 * card on screen is yellow and cards already read carry a tick. Previous and
 * Next card walk them in order, and on the last one the main button becomes
 * the step's own Next. Wide screens: the menu wraps across the top, then the
 * card and its buttons on the left and the picture on the right (sticky), so
 * all of it fits in one window for most lessons; a `wide` picture goes under the card at full width
 * instead. Phones: the menu is one sideways-scrolling
 * row, the picture follows the card, and the buttons ride in a bar along the
 * bottom of the screen while the card and picture are in view.
 */
export function IdeaCards({ sections, terms, seeAlso, picture, guide, figures, wide = false }: IdeaCardsProps) {
  const baseId = useId();
  const items = useMemo(() => ideaCardItems(sections, terms?.length ?? 0), [sections, terms]);
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  /** Set by the first move: until then nothing slides in and nothing is announced. */
  const [moved, setMoved] = useState(false);
  /** The last move: which way it went (for the side the card slides in from) and whether focus follows it. */
  const lastMove = useRef<{ direction: -1 | 1; focus: boolean } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /** The button bar is held at the bottom of the window (its card runs past the fold), so it is drawn solid. */
  const [stuck, setStuck] = useState(false);
  const stepNext = useStepNext();

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof IntersectionObserver === "undefined") return;
    // The bar sticks 1px past the window's bottom edge, so it is never wholly in view while it is held there.
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(entry.intersectionRatio < 1 && entry.boundingClientRect.bottom > (entry.rootBounds?.bottom ?? window.innerHeight)),
      { threshold: [1] },
    );
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const item = items[current];
  const isLast = current === items.length - 1;

  /** Opens a card. From Previous or Next card, focus moves to its heading; from the menu it stays on the menu. */
  function open(index: number, fromPager: boolean) {
    if (index === current) return;
    lastMove.current = { direction: index > current ? 1 : -1, focus: fromPager };
    setMoved(true);
    setCurrent(index);
    setSeen((prev) => (prev.has(index) ? prev : new Set(prev).add(index)));
  }

  useEffect(() => {
    const move = lastMove.current;
    if (!move) return;
    lastMove.current = null;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Keep the open card's chip in view in the phone's sideways row (without moving the page).
    const menu = menuRef.current;
    const chip = chipRefs.current[current];
    if (menu && chip && menu.scrollWidth > menu.clientWidth) {
      menu.scrollTo({ left: chip.offsetLeft - (menu.clientWidth - chip.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
    }
    // The new card slides in a little from the side it was asked for; no motion under reduced motion.
    if (!calm) {
      panelRef.current?.animate(
        [
          { opacity: 0, transform: `translateX(${move.direction * 16}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 280, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
    }
    if (move.focus) {
      // Bring the card menu to the top when it is above the window, or when the new card would run under the button
      // bar: the page's header scrolls away and the card and its picture get the window.
      const nav = navRef.current;
      const panel = panelRef.current;
      const room = window.innerHeight - (barRef.current?.offsetHeight ?? 0);
      if (nav && (nav.getBoundingClientRect().top < 0 || (panel && panel.getBoundingClientRect().bottom > room))) {
        nav.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
      }
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [current]);

  if (!item) return null;
  const panelId = `${baseId}-card`;
  const headingId = `${baseId}-heading`;
  const section = item.kind === "card" ? sections[item.number - 1] : undefined;
  const figure = item.kind === "card" ? figures?.[item.number - 1] : null;
  const cardFocus = item.kind === "card" ? (guide?.focus[item.number - 1] ?? null) : null;

  /** Scrolls the picture's part into the middle of the window and moves focus to it. */
  function showInPicture(region: string) {
    const el = rootRef.current?.querySelector<HTMLElement>(`[data-focus-region="${region}"]`);
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  }

  return (
    // Wide screens place the parts on a grid; the DOM keeps the phone's order (menu, card, picture, buttons, link).
    // Side by side: the card, its buttons and the link on the left, the picture on the right. A wide picture: one
    // column, the card and its buttons at reading width, then the picture across the full width.
    <div
      ref={rootRef}
      className={`grid items-start gap-5 lg:gap-y-0 ${
        wide ? "" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-10"
      }`}
    >
      <nav ref={navRef} aria-label="Cards in this lesson" className="min-w-0 scroll-mt-4 lg:col-span-full lg:row-start-1 lg:mb-5">
        <ul
          ref={menuRef}
          className="relative m-0 flex list-none gap-1 overflow-x-auto rounded-card bg-sunken p-1.5 sm:flex-wrap sm:overflow-visible"
        >
          {items.map((entry, i) => {
            const isCurrent = i === current;
            const read = seen.has(i) && !isCurrent;
            return (
              <li key={`${entry.kind}-${i}`} className="shrink-0">
                <button
                  ref={(el) => {
                    chipRefs.current[i] = el;
                  }}
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  aria-controls={panelId}
                  onClick={() => open(i, false)}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-3 text-base leading-tight font-bold whitespace-nowrap transition-colors duration-150 ${
                    isCurrent
                      ? "bg-accent text-on-accent"
                      : `bg-transparent hover:bg-surface hover:text-ink ${read ? "text-ink" : "text-ink-muted"}`
                  }`}
                >
                  {entry.kind === "card" && (
                    <span aria-hidden="true" className={`font-display text-lg leading-none ${isCurrent ? "" : read ? "text-accent" : "text-ink-muted"}`}>
                      {entry.number}
                    </span>
                  )}
                  <span className={entry.kind === "words" && !isCurrent ? "text-sky" : undefined}>{entry.heading}</span>
                  {read && (
                    <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-correct text-correct-tint">
                      <CheckIcon size={12} />
                    </span>
                  )}
                  {read && <span className="sr-only">, read</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={`min-w-0 lg:col-start-1 lg:row-start-2 ${wide ? "lg:max-w-2xl" : ""}`}>
        <p className="sr-only" aria-live="polite">
          {moved ? `${cardStatus(items, current)}${cardFocus ? `. In the picture: ${cardFocus.label}.` : ""}` : ""}
        </p>
        <div key={current} ref={panelRef} id={panelId}>
          {section && item.kind === "card" ? (
            <div className="flex gap-3 rounded-card bg-surface p-4 shadow-card sm:gap-4 sm:p-5">
              <span aria-hidden="true" className="w-6 shrink-0 text-center font-display text-2xl leading-none text-accent">
                {item.number}
              </span>
              {/* The card's figure sits under the text, or beside it once the card is wide enough (a container query, so it follows the card, not the window). */}
              <div className="@container min-w-0 flex-1">
                <div className={figure ? "grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] @2xl:items-start" : undefined}>
                  <div className="min-w-0">
                    <h2 ref={headingRef} id={headingId} tabIndex={-1} className="text-xl leading-tight outline-none">
                      {section.heading}
                    </h2>
                    <p className="mt-1.5 text-lg leading-normal">{section.lines.join(" ")}</p>
                    {/* Phones: the picture comes after the card, so the card says where to look and can take you there. */}
                    {cardFocus && (
                      <button
                        type="button"
                        onClick={() => showInPicture(cardFocus.region)}
                        className="-mx-3 mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-left text-base font-bold text-ink-muted underline underline-offset-4 hover:bg-raised hover:text-ink lg:hidden"
                      >
                        <ArrowDownIcon size={16} />
                        <span>
                          In the picture: <span className="text-accent">{cardFocus.label}</span>
                        </span>
                      </button>
                    )}
                  </div>
                  {figure}
                </div>
              </div>
            </div>
          ) : (
            // The word list in the section cards' shape: a sky book where they carry their number, then one ruled row per word.
            <section aria-labelledby={headingId} className="flex gap-3 rounded-card bg-surface p-4 shadow-card sm:gap-4 sm:p-5">
              <span className="flex w-6 shrink-0 justify-center text-sky">
                <BookIcon size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 ref={headingRef} id={headingId} tabIndex={-1} className="text-xl leading-tight text-sky outline-none">
                  New words
                </h2>
                {/* One grid so the meanings line up; each word is a ruled row of it (subgrid). The word column fits the longest word up to 10rem. */}
                <dl className="m-0 mt-2 grid text-base sm:grid-cols-[fit-content(10rem)_minmax(0,1fr)] sm:gap-x-5">
                  {terms?.map((term) => (
                    <div key={term.term} className="grid border-t border-line py-2 first:border-t-0 last:pb-0 sm:col-span-2 sm:grid-cols-subgrid">
                      <dt className="font-bold text-sky">{term.term}</dt>
                      <dd className="m-0 text-ink">{term.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          )}
        </div>
      </div>

      <StickyAside sticky={!wide} className={`min-w-0 ${wide ? "lg:row-start-5 lg:mt-8" : "lg:col-start-2 lg:row-span-3 lg:row-start-2"}`}>
        {guide ? (
          <PictureGuide
            focus={item.kind === "card" ? (guide.focus[item.number - 1] ?? null) : null}
            number={item.kind === "card" ? item.number : null}
            task={guide.task}
          >
            {picture}
          </PictureGuide>
        ) : (
          picture
        )}
      </StickyAside>

      {/*
        A bar along the bottom of the screen while the card is in view, so Next card never falls below the fold.
        Phones: always a solid bar. Wide screens: it sits right under the card, and only when a tall card pushes it
        down does it stay at the bottom of the window, drawn solid then (`stuck`).
      */}
      <div
        ref={barRef}
        className={`sticky bottom-[-1px] z-10 -mx-5 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-colors duration-150 motion-reduce:transition-none sm:-mx-8 sm:px-8 lg:col-start-1 lg:row-start-3 lg:mx-0 lg:mt-1 lg:justify-between lg:px-0 lg:py-3 ${
          stuck ? "" : "lg:border-transparent lg:bg-transparent"
        } ${wide ? "lg:max-w-2xl" : ""}`}
      >
        {current > 0 ? (
          <button
            type="button"
            onClick={() => open(stepCard(current, -1, items.length), true)}
            className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-ink-muted hover:bg-surface hover:text-ink"
          >
            <ArrowLeftIcon size={18} />
            <span className="sr-only sm:not-sr-only">Previous</span>
          </button>
        ) : (
          <span className="hidden lg:block" />
        )}
        <div className="min-w-0 flex-1 lg:flex-none">
          {!isLast ? (
            <Button size="lg" fullWidth className="lg:w-auto" onClick={() => open(stepCard(current, 1, items.length), true)}>
              Next card
              <ArrowRightIcon />
            </Button>
          ) : (
            stepNext && (
              <Button size="lg" fullWidth className="lg:w-auto" onClick={stepNext.go}>
                Next: {stepNext.label}
                <ArrowRightIcon />
              </Button>
            )
          )}
        </div>
      </div>

      {seeAlso && (
        <div className="min-w-0 lg:col-start-1 lg:row-start-4 lg:mt-4">
          <Link
            href={seeAlso.href}
            className="inline-flex min-h-12 items-center gap-2 rounded-control bg-surface px-4 text-base font-bold text-primary no-underline shadow-card transition-colors duration-150 hover:bg-raised hover:text-ink"
          >
            {seeAlso.label}
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      )}
    </div>
  );
}
