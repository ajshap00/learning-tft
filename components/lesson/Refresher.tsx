"use client";

import { useId, useState, type ReactNode } from "react";
import { Collapse } from "@/components/ui/Collapse";
import { cardParts } from "@/lib/lessons/idea-cards";
import type { LessonSection, LessonTerm } from "@/lib/lessons/types";
import { ArrowRightIcon } from "./icons";
import { PictureGuide, type PictureFocus } from "./PictureGuide";
import { StickyAside } from "./StickyAside";
import { NewWords } from "./Terms";

type RefresherProps = {
  sections: LessonSection[];
  terms?: LessonTerm[];
  /** Each card's small picture, by section, or null. */
  figures: (ReactNode | null)[];
  /** Which cards' pictures are new in this replay: shown open, marked "New example". */
  fresh: boolean[];
  /** The lesson's own picture, or null (the Situations lessons have none). */
  picture: ReactNode | null;
  /** The picture's task line and the part each card points at (PictureGuide). */
  guide?: { task: string; focus: (PictureFocus | null)[] };
  /** The picture is the whole game screen: it goes under the cards at full width. */
  wide?: boolean;
};

/**
 * A replay's idea step: the lesson's cards in their order, folded so a
 * returning player is not made to reread. Each card shows its number,
 * heading and takeaway (its last sentence); the rest is one tap away behind
 * "Read the card". A picture new in this replay shows open, marked "New
 * example"; a card's own picture folds with its text. The lesson's picture
 * sits beside the list on wide screens (after it on phones), and lights the
 * part the last opened card points at, like the full lesson does.
 */
export function Refresher({ sections, terms, figures, fresh, picture, guide, wide = false }: RefresherProps) {
  const baseId = useId();
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());
  /** The card opened last: the picture points where it does. */
  const [last, setLast] = useState<number | null>(null);
  const side = picture != null && !wide;

  function toggle(i: number) {
    const opening = !open.has(i);
    setOpen((prev) => {
      const next = new Set(prev);
      if (opening) next.add(i);
      else next.delete(i);
      return next;
    });
    if (opening) setLast(i);
  }

  const list = (
    <div className="min-w-0">
      <p className="m-0 max-w-prose text-lg leading-snug">
        <span className="font-bold text-accent">A quick refresher.</span> The lesson&apos;s points in order; open a card to read it again.
      </p>
      <ol className="m-0 mt-4 grid max-w-prose list-none gap-0 border-t border-line p-0">
        {sections.map((section, i) => {
          const { body, takeaway } = cardParts(section.lines);
          const isOpen = open.has(i);
          const figure = figures[i];
          const panelId = `${baseId}-card-${i}`;
          return (
            <li key={section.heading} className="border-b border-line py-4">
              <div className="flex gap-3">
                <span aria-hidden="true" className="mt-1 w-5 shrink-0 text-small font-bold text-accent tabular">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl leading-tight">{section.heading}</h2>
                  {/* Opened, the card reads in its own order: the body, then the takeaway it ends on. */}
                  <Collapse open={isOpen} id={panelId} className="pt-1.5">
                    <p className="m-0 text-lg leading-relaxed text-ink">{body}</p>
                  </Collapse>
                  <p className="mt-1.5 text-lg leading-snug font-bold">{takeaway ?? body}</p>
                  {figure &&
                    (fresh[i] || !takeaway ? (
                      <div className="mt-3">
                        {fresh[i] && <p className="m-0 mb-2 text-small font-bold text-ink-muted">New example</p>}
                        {figure}
                      </div>
                    ) : (
                      // The card's own picture folds with its text.
                      <Collapse open={isOpen} className="pt-3">
                        {figure}
                      </Collapse>
                    ))}
                  {takeaway && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggle(i)}
                      className="-mx-3 mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control bg-transparent px-3 text-body font-bold text-ink-muted underline underline-offset-4 hover:bg-surface hover:text-ink"
                    >
                      <span aria-hidden="true" className={`inline-flex transition-[rotate] duration-fast ${isOpen ? "-rotate-90" : "rotate-90"}`}>
                        <ArrowRightIcon size={14} />
                      </span>
                      {isOpen ? "Fold the card" : "Read the card"}
                      <span className="sr-only">: {section.heading}</span>
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
        {terms && terms.length > 0 && (
          <li className="py-4">
            <NewWords terms={terms} />
          </li>
        )}
      </ol>
    </div>
  );

  if (picture == null) return list;
  const focus = last === null ? null : (guide?.focus[last] ?? null);
  const shown = guide ? (
    <PictureGuide focus={focus} task={guide.task}>
      {picture}
    </PictureGuide>
  ) : (
    picture
  );
  return (
    <div className={`grid items-start gap-8 ${side ? "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-x-12 xl:gap-x-14" : ""}`}>
      {list}
      <StickyAside sticky={side} className="min-w-0">
        {shown}
      </StickyAside>
    </div>
  );
}
