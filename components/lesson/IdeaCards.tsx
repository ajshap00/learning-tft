"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cardParts, cardStatus, ideaCardItems, markTerms, stepCard, type TermRun } from "@/lib/lessons/idea-cards";
import type { LessonLink, LessonSection, LessonTerm } from "@/lib/lessons/types";
import { ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "./icons";
import { useStepNext } from "./LessonSteps";
import { PictureGuide, type PictureFocus } from "./PictureGuide";
import { StickyAside } from "./StickyAside";
import { NewWords, TermTip } from "./Terms";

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
 * The idea step: one reading card at a time instead of a long stack. Over the
 * card, "2 of 5" and one small mark per card (yellow for the card on screen, a
 * green tick for cards already read, grey ahead), each a button that opens its
 * card. Previous and Next card walk them in order, and on the last one the
 * main button becomes the step's own Next. The lesson's new words are buttons
 * in the text that open their meaning where they first appear (TermTip), and
 * the whole list waits under the last card ("New words (4)"). Wide screens:
 * the card and its buttons on the left and the picture on the right (sticky),
 * both starting at the top, so all of it fits in one window for most lessons;
 * a `wide` picture goes under the card at full width instead. Phones: the
 * picture follows the card, and the buttons ride in a bar along the bottom of
 * the screen while the card and picture are in view.
 */
export function IdeaCards({ sections, terms, seeAlso, picture, guide, figures, wide = false }: IdeaCardsProps) {
  const baseId = useId();
  const items = useMemo(() => ideaCardItems(sections), [sections]);
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  /** Set by the first move: until then nothing slides in and nothing is announced. */
  const [moved, setMoved] = useState(false);
  /** The last move: which way it went (for the side the card slides in from) and whether focus follows it. */
  const lastMove = useRef<{ direction: -1 | 1; focus: boolean } | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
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

  /** Opens a card. From Previous or Next card, focus moves to its heading; from a card mark it stays on the mark. */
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
      // Bring the card's "2 of 5" line to the top when it is above the window, or when the new card would run under the
      // button bar: the page's header scrolls away and the card and its picture get the window.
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
  const section = sections[current];
  const figure = figures?.[current] ?? null;
  const cardFocus = guide?.focus[current] ?? null;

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
  // The card's last sentence is its point: it closes the card as a takeaway, the sentences before it are the body.
  const { body, takeaway } = cardParts(section?.lines ?? []);
  const termNames = terms?.map((t) => t.term) ?? [];
  const meanings = new Map(terms?.map((t) => [t.term, t.meaning]));
  const bodyRuns = markTerms(body, termNames);
  const bodyTerms = new Set(bodyRuns.flatMap((r) => (r.term ? [r.term] : [])));
  const takeawayRuns = takeaway ? markTerms(takeaway, termNames.filter((t) => !bodyTerms.has(t))) : [];

  return (
    // Wide screens place the parts on a grid; the DOM keeps the phone's order (card, picture, buttons, link).
    // Side by side: the card, its buttons and the link on the left, the picture (a little wider) on the right, both
    // starting at the top. A wide picture: one column, the card and its buttons at reading width, then the picture
    // across the full width.
    <div
      ref={rootRef}
      className={`grid items-start gap-5 lg:gap-y-0 ${
        wide ? "" : "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-12 xl:gap-x-14"
      }`}
    >
      <div className={`min-w-0 lg:col-start-1 lg:row-start-1 ${wide ? "lg:max-w-2xl" : ""}`}>
        {/*
          Where you are in the cards: "2 of 5" and one mark per card, quieter than the lesson's steps above it. The
          open card is a yellow bar, cards already read a small green tick, the rest grey dots. Each mark is a button
          named by its card's heading (shown on hover too), and it stays put while the card changes, so focus stays on it.
        */}
        <div ref={navRef} className="flex scroll-mt-4 flex-wrap items-center gap-x-2">
          <p className="m-0 text-sm font-bold text-ink-muted">
            <span className="text-accent tabular">{current + 1}</span> of {items.length}
          </p>
          <nav aria-label="Cards in this lesson">
            <ol className="m-0 flex list-none p-0">
              {items.map((entry, i) => {
                const isCurrent = i === current;
                const read = seen.has(i) && !isCurrent;
                return (
                  <li key={entry.number}>
                    <button
                      type="button"
                      title={entry.heading}
                      aria-current={isCurrent ? "step" : undefined}
                      aria-controls={panelId}
                      onClick={() => open(i, false)}
                      className="group flex h-12 w-11 cursor-pointer items-center justify-center rounded-control bg-transparent transition-colors duration-150 hover:bg-surface"
                    >
                      {read ? (
                        <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-full bg-correct text-correct-tint">
                          <CheckIcon size={10} />
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`block h-2 rounded-full transition-[width,background-color] duration-200 ease-snap motion-reduce:transition-none ${
                            isCurrent ? "w-6 bg-accent" : "w-2 bg-line-strong group-hover:bg-ink-muted"
                          }`}
                        />
                      )}
                      <span className="sr-only">
                        {entry.number}. {entry.heading}
                        {read ? ", read" : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>
        <p className="sr-only" aria-live="polite">
          {moved ? `${cardStatus(items, current)}${cardFocus ? `. In the picture: ${cardFocus.label}.` : ""}` : ""}
        </p>
        <div key={current} ref={panelRef} id={panelId}>
          {section && (
            // The reading card: editorial, straight on the page (no box): the heading, the body, then the card's point
            // as a takeaway under a short yellow rule. New words are underlined in sky and open their meaning.
            <article aria-labelledby={headingId} className="max-w-prose">
              <h2 ref={headingRef} id={headingId} tabIndex={-1} className="mt-1 text-2xl leading-tight outline-none sm:text-3xl">
                {section.heading}
              </h2>
              <p className="mt-3 text-lg leading-relaxed">
                <Runs runs={bodyRuns} meanings={meanings} />
              </p>
              {takeaway && (
                <p className="mt-4 flex gap-3 text-lg leading-snug font-bold">
                  <span aria-hidden="true" className="mt-[0.7em] h-0.5 w-5 shrink-0 rounded-full bg-accent" />
                  <span>
                    <Runs runs={takeawayRuns} meanings={meanings} />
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
                    In the picture below: <span className="text-accent">{cardFocus.label}</span>
                  </span>
                </button>
              )}
              {/* Beside a live picture the card's own figure folds behind a quiet disclosure, so there is one picture
                  per side (and two pictures never stack up on phones). */}
              {figure && !figureAside && !picture && <div className="mt-5">{figure}</div>}
              {figure && !figureAside && picture && (
                <details className="motion-details group mt-3">
                  <summary className="-mx-3 inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-control px-3 text-base font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink [&::-webkit-details-marker]:hidden">
                    <span aria-hidden="true" className="inline-flex transition-[rotate] duration-150 group-open:rotate-90">
                      <ArrowRightIcon size={14} />
                    </span>
                    {/* Phones also show the "In the picture below" link above it, so this one says it is a different picture. */}
                    {cardFocus ? (
                      <>
                        <span className="lg:hidden">A small picture just for this card</span>
                        <span className="hidden lg:inline">This card&apos;s picture</span>
                      </>
                    ) : (
                      "This card's picture"
                    )}
                  </summary>
                  <div className="mt-2">{figure}</div>
                </details>
              )}
              {figure && figureAside && <div className="mt-5 lg:hidden">{figure}</div>}
              {isLast && terms && terms.length > 0 && <NewWords terms={terms} className="mt-3" />}
            </article>
          )}
        </div>
      </div>

      {figureAside ? (
        <StickyAside className="hidden min-w-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:block">
          {figure && <div key={current} className={moved ? "animate-rise" : undefined}>{figure}</div>}
        </StickyAside>
      ) : (
        <StickyAside sticky={!wide} className={`min-w-0 ${wide ? "lg:row-start-4 lg:mt-8" : "lg:col-start-2 lg:row-span-3 lg:row-start-1"}`}>
          {guide ? (
            <PictureGuide focus={cardFocus} task={guide.task}>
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
        className={`sticky bottom-[-1px] z-10 -mx-5 flex items-center gap-3 border-t border-line bg-paper px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-colors duration-150 motion-reduce:transition-none sm:-mx-8 sm:px-8 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:mt-4 lg:px-0 lg:py-3 ${
          stuck ? "" : "lg:border-transparent lg:bg-transparent"
        } ${wide ? "lg:max-w-2xl" : "lg:max-w-prose"}`}
      >
        {current > 0 ? (
          <button
            type="button"
            onClick={() => open(stepCard(current, -1, items.length), true)}
            className="inline-flex min-h-12 min-w-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
          >
            <ArrowLeftIcon size={18} />
            <span className="sr-only sm:not-sr-only">Previous</span>
          </button>
        ) : null}
        <div className="min-w-0 flex-1 lg:flex-none">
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
        <div className="min-w-0 lg:col-start-1 lg:row-start-3 lg:mt-4">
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

/**
 * Card text with the lesson's new words underlined in sky, each a toggle-tip with its meaning. A button is an
 * atomic inline, so a line could break between the word and the punctuation after it; the punctuation is kept
 * on the word's line.
 */
function Runs({ runs, meanings }: { runs: TermRun[]; meanings: ReadonlyMap<string, string> }) {
  const out: ReactNode[] = [];
  let carry = "";
  runs.forEach((run, i) => {
    const text = carry ? run.text.slice(carry.length) : run.text;
    carry = "";
    if (!run.term) {
      if (text) out.push(<span key={i}>{text}</span>);
      return;
    }
    const glued = runs[i + 1] && !runs[i + 1].term ? (/^[^\s]+/.exec(runs[i + 1].text)?.[0] ?? "") : "";
    carry = glued;
    out.push(
      <span key={i} className="whitespace-nowrap">
        <TermTip text={run.text} meaning={meanings.get(run.term) ?? ""} />
        {glued}
      </span>,
    );
  });
  return <>{out}</>;
}
