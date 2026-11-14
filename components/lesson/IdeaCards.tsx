"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cardStatus, ideaCardItems, markTerms, stepCard, type TermRun } from "@/lib/lessons/idea-cards";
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

  /** The figure beside the card instead of inside it: the lesson has no picture of its own (the Situations lessons). */
  const figureAside = picture == null && !wide;
  const lines = section?.lines ?? [];
  // The card's last sentence is its point: it closes the card as a takeaway, the sentences before it are the body.
  const body = lines.length > 1 ? lines.slice(0, -1).join(" ") : lines.join(" ");
  const takeaway = lines.length > 1 ? lines[lines.length - 1] : null;
  const termNames = terms?.map((t) => t.term) ?? [];
  const bodyRuns = markTerms(body, termNames);
  const bodyTerms = new Set(bodyRuns.flatMap((r) => (r.term ? [r.term] : [])));
  const takeawayRuns = takeaway ? markTerms(takeaway, termNames.filter((t) => !bodyTerms.has(t))) : [];
  const cardCount = items.filter((entry) => entry.kind === "card").length;

  return (
    // Wide screens place the parts on a grid; the DOM keeps the phone's order (menu, card, picture, buttons, link).
    // Side by side: the card, its buttons and the link on the left, the picture (a little wider) on the right. A wide
    // picture: one column, the card and its buttons at reading width, then the picture across the full width.
    <div
      ref={rootRef}
      className={`grid items-start gap-5 lg:gap-y-0 ${
        wide ? "" : "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-x-12 xl:gap-x-14"
      }`}
    >
      {/*
        The card menu: secondary to the lesson's steps above it, so it is a quiet row of words, not a second bar.
        The open card is cream with a yellow underline, cards already read carry a small green tick, the rest are grey.
      */}
      <nav ref={navRef} aria-label="Cards in this lesson" className="min-w-0 scroll-mt-4 lg:col-span-full lg:row-start-1 lg:mb-6">
        <ul
          ref={menuRef}
          className="relative -mx-5 m-0 flex list-none gap-0.5 overflow-x-auto border-b border-line px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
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
                  className={`group relative -mb-px flex min-h-11 cursor-pointer items-center gap-2 rounded-t-control bg-transparent px-3 text-base leading-tight font-bold whitespace-nowrap transition-colors duration-150 hover:bg-surface ${
                    isCurrent ? "text-ink" : read ? "text-ink hover:text-ink" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent transition-[scale,opacity] duration-200 ease-snap ${
                      isCurrent ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                    }`}
                  />
                  {entry.kind === "card" && (
                    <span aria-hidden="true" className={`text-sm tabular ${isCurrent ? "text-accent" : "text-ink-muted"}`}>
                      {entry.number}
                    </span>
                  )}
                  <span className={entry.kind === "words" ? "text-sky" : undefined}>{entry.heading}</span>
                  {read && (
                    <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-full bg-correct text-correct-tint">
                      <CheckIcon size={10} />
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
            // The reading card: editorial, straight on the page (no box): a small "Card 2 of 5" line, the heading,
            // the body, then the card's point as a takeaway under a short yellow rule. New words are underlined in sky.
            <article aria-labelledby={headingId} className="max-w-prose">
              <p className="m-0 text-sm font-bold text-ink-muted">
                <span className="text-accent tabular">{item.number}</span> of {cardCount}
              </p>
              <h2 ref={headingRef} id={headingId} tabIndex={-1} className="mt-1.5 text-2xl leading-tight outline-none sm:text-3xl">
                {section.heading}
              </h2>
              <p className="mt-3 text-lg leading-relaxed">
                <Runs runs={bodyRuns} />
              </p>
              {takeaway && (
                <p className="mt-4 flex gap-3 text-lg leading-snug font-bold">
                  <span aria-hidden="true" className="mt-[0.7em] h-0.5 w-5 shrink-0 rounded-full bg-accent" />
                  <span>
                    <Runs runs={takeawayRuns} />
                  </span>
                </p>
              )}
              {/* Phones: the picture comes after the card, so the card says where to look and can take you there. */}
              {cardFocus && (
                <button
                  type="button"
                  onClick={() => showInPicture(cardFocus.region)}
                  className="-mx-3 mt-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-left text-base font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink lg:hidden"
                >
                  <ArrowDownIcon size={16} />
                  <span>
                    In the picture: <span className="text-accent">{cardFocus.label}</span>
                  </span>
                </button>
              )}
              {/* Beside a live picture the card's own figure is shown on wide screens; on phones, where the live picture
                  follows the card, it folds behind a quiet disclosure so the two pictures do not stack up. */}
              {figure && !figureAside && !picture && <div className="mt-5">{figure}</div>}
              {figure && !figureAside && picture && (
                <>
                  <div className="mt-5 hidden lg:block">{figure}</div>
                  <details className="group mt-3 lg:hidden">
                    <summary className="-mx-3 inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control px-3 text-base font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink [&::-webkit-details-marker]:hidden">
                      <span aria-hidden="true" className="inline-flex transition-[rotate] duration-150 group-open:rotate-90">
                        <ArrowRightIcon size={14} />
                      </span>
                      This card&apos;s picture
                    </summary>
                    <div className="mt-2">{figure}</div>
                  </details>
                </>
              )}
              {figure && figureAside && <div className="mt-5 lg:hidden">{figure}</div>}
            </article>
          ) : (
            // The word list in the reading card's shape: a sky book where a card has its number, then one ruled row per word.
            <section aria-labelledby={headingId} className="max-w-prose">
              <p className="m-0 flex items-center gap-2 text-sm font-bold text-sky">
                <BookIcon size={18} />
                Words from this lesson
              </p>
              <h2 ref={headingRef} id={headingId} tabIndex={-1} className="mt-1.5 text-2xl leading-tight text-sky outline-none sm:text-3xl">
                New words
              </h2>
              {/* One grid so the meanings line up; each word is a ruled row of it (subgrid). The word column fits the longest word up to 10rem. */}
              <dl className="m-0 mt-3 grid text-lg sm:grid-cols-[fit-content(10rem)_minmax(0,1fr)] sm:gap-x-6">
                {terms?.map((term) => (
                  <div key={term.term} className="grid border-t border-line py-2.5 first:border-t-0 sm:col-span-2 sm:grid-cols-subgrid">
                    <dt className="font-bold text-sky">{term.term}</dt>
                    <dd className="m-0 text-ink">{term.meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      </div>

      {figureAside ? (
        <StickyAside className="hidden min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-2 lg:block">
          {figure && <div key={current} className={moved ? "animate-rise" : undefined}>{figure}</div>}
        </StickyAside>
      ) : (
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
      )}

      {/*
        A bar along the bottom of the screen while the card is in view, so Next card never falls below the fold.
        Phones: always a solid bar. Wide screens: it sits right under the card, and only when a tall card pushes it
        down does it stay at the bottom of the window, drawn solid then (`stuck`).
      */}
      <div
        ref={barRef}
        className={`sticky bottom-[-1px] z-10 -mx-5 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-colors duration-150 motion-reduce:transition-none sm:-mx-8 sm:px-8 lg:col-start-1 lg:row-start-3 lg:mx-0 lg:mt-4 lg:px-0 lg:py-3 ${
          stuck ? "" : "lg:border-transparent lg:bg-transparent"
        } ${wide ? "lg:max-w-2xl" : "lg:max-w-prose"}`}
      >
        {current > 0 ? (
          <button
            type="button"
            onClick={() => open(stepCard(current, -1, items.length), true)}
            className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink lg:order-2"
          >
            <ArrowLeftIcon size={18} />
            <span className="sr-only sm:not-sr-only">Previous</span>
          </button>
        ) : null}
        <div className="min-w-0 flex-1 lg:order-1 lg:flex-none">
          {!isLast ? (
            <Button variant="advance" size="lg" fullWidth className="lg:w-auto" onClick={() => open(stepCard(current, 1, items.length), true)}>
              Next card
              <ArrowRightIcon />
            </Button>
          ) : (
            stepNext && (
              <Button variant="advance" size="lg" fullWidth className="lg:w-auto" onClick={stepNext.go}>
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
            className="inline-flex min-h-12 items-center gap-2 rounded-control bg-surface px-4 text-base font-bold text-ink no-underline transition-colors duration-150 hover:bg-raised"
          >
            {seeAlso.label}
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      )}
    </div>
  );
}

/** Card text with the lesson's new words underlined in sky (the New words card's colour). */
function Runs({ runs }: { runs: TermRun[] }) {
  return (
    <>
      {runs.map((run, i) =>
        run.term ? (
          <strong key={i} className="font-bold text-ink underline decoration-sky decoration-2 underline-offset-[0.22em]">
            {run.text}
          </strong>
        ) : (
          <span key={i}>{run.text}</span>
        ),
      )}
    </>
  );
}
