"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cardStatus, ideaCardItems, stepCard } from "@/lib/lessons/idea-cards";
import type { LessonLink, LessonSection, LessonTerm } from "@/lib/lessons/types";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "./icons";
import { useStepNext } from "./LessonSteps";
import { StickyAside } from "./StickyAside";

type IdeaCardsProps = {
  sections: LessonSection[];
  terms?: LessonTerm[];
  seeAlso?: LessonLink;
  /** The picture column: the one-line task and the visual. Rendered once, so it keeps its state while cards change. */
  picture: ReactNode;
};

/**
 * The idea step: one reading card at a time instead of a long stack. A menu
 * of the cards (numbers and headings, then "New words") opens any card; the
 * card on screen is yellow and cards already read carry a tick. Previous and
 * Next card walk them in order, and on the last one the main button becomes
 * the step's own Next. On phones the menu is one row that scrolls sideways
 * and the picture comes right after the card; on wide screens the menu wraps
 * above, and the picture sits beside the card and stays in view.
 */
export function IdeaCards({ sections, terms, seeAlso, picture }: IdeaCardsProps) {
  const baseId = useId();
  const items = useMemo(() => ideaCardItems(sections, terms?.length ?? 0), [sections, terms]);
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  /** Which way the last move went (1 forward, -1 back), or 0 before the first move, when nothing animates. */
  const [direction, setDirection] = useState<-1 | 0 | 1>(0);
  const navRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const focusHeading = useRef(false);
  const stepNext = useStepNext();

  const item = items[current];
  const isLast = current === items.length - 1;

  /** Opens a card. From Previous or Next card, focus moves to its heading; from the menu it stays on the menu. */
  function open(index: number, fromPager: boolean) {
    if (index === current) return;
    setDirection(index > current ? 1 : -1);
    setCurrent(index);
    setSeen((prev) => (prev.has(index) ? prev : new Set(prev).add(index)));
    focusHeading.current = fromPager;
  }

  useEffect(() => {
    // Keep the open card's chip in view in the phone's sideways row (without moving the page).
    const menu = menuRef.current;
    const chip = chipRefs.current[current];
    if (menu && chip && menu.scrollWidth > menu.clientWidth) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      menu.scrollTo({ left: chip.offsetLeft - (menu.clientWidth - chip.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
    }
    if (focusHeading.current) {
      focusHeading.current = false;
      const nav = navRef.current;
      if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [current]);

  if (!item) return null;
  const panelId = `${baseId}-card`;
  const headingId = `${baseId}-heading`;
  const section = item.kind === "card" ? sections[item.number - 1] : undefined;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-12 lg:gap-y-0">
      <nav ref={navRef} aria-label="Cards in this lesson" className="min-w-0 scroll-mt-4 lg:col-span-2 lg:row-start-1 lg:mb-6">
        <ul
          ref={menuRef}
          className="relative m-0 flex list-none gap-1.5 overflow-x-auto rounded-card bg-sunken p-1.5 sm:flex-wrap sm:overflow-visible"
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
                    <span aria-hidden="true" className={`font-display text-lg leading-none ${isCurrent ? "" : "text-accent"}`}>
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

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <p className="sr-only" aria-live="polite">
          {direction === 0 ? "" : cardStatus(items, current)}
        </p>
        <div
          key={current}
          id={panelId}
          className={direction === 0 ? undefined : "motion-safe:animate-card-in"}
          style={direction === 0 ? undefined : ({ "--card-from": `${direction * 16}px` } as CSSProperties)}
        >
          {section && item.kind === "card" ? (
            <div className="flex gap-3 rounded-card bg-surface p-4 shadow-card sm:gap-4 sm:p-5">
              <span aria-hidden="true" className="w-6 shrink-0 text-center font-display text-2xl leading-none text-accent">
                {item.number}
              </span>
              <div className="min-w-0">
                <h2 ref={headingRef} id={headingId} tabIndex={-1} className="text-xl leading-tight outline-none">
                  {section.heading}
                </h2>
                <p className="mt-1.5 text-lg leading-normal">{section.lines.join(" ")}</p>
              </div>
            </div>
          ) : (
            <section aria-labelledby={headingId} className="rounded-card bg-surface p-4 shadow-card sm:p-5">
              <h2 ref={headingRef} id={headingId} tabIndex={-1} className="text-xl leading-tight text-sky outline-none">
                New words
              </h2>
              <dl className="m-0 mt-3 grid gap-x-4 gap-y-1.5 text-base sm:grid-cols-[max-content_minmax(0,1fr)]">
                {terms?.map((term) => (
                  <div key={term.term} className="contents">
                    <dt className="font-bold text-sky">{term.term}</dt>
                    <dd className="m-0 mb-1.5 text-ink sm:mb-0">{term.meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          {current > 0 ? (
            <button
              type="button"
              onClick={() => open(stepCard(current, -1, items.length), true)}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control bg-transparent px-3 text-base font-bold text-ink-muted hover:bg-surface hover:text-ink"
            >
              <ArrowLeftIcon size={18} />
              Previous
            </button>
          ) : (
            <span />
          )}
          {!isLast ? (
            <Button size="lg" onClick={() => open(stepCard(current, 1, items.length), true)}>
              Next card
              <ArrowRightIcon />
            </Button>
          ) : (
            stepNext && (
              <Button size="lg" onClick={stepNext.go}>
                Next: {stepNext.label}
                <ArrowRightIcon />
              </Button>
            )
          )}
        </div>
      </div>

      <StickyAside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-2">{picture}</StickyAside>

      {seeAlso && (
        <div className="min-w-0 lg:col-start-1 lg:row-start-3 lg:mt-4">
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
