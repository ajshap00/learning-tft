"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { PlusIcon } from "@/components/lesson/icons";
import type { Glossary } from "@/lib/glossary";
import { FindButton } from "./CheatSheetSearch";
import { useOpenEntry } from "./open-entry";

/** Opens the fold around a word (its group's <details>) and scrolls to it. Returns the fold's group name. */
function reveal(anchor: string): string | undefined {
  const word = document.getElementById(anchor);
  const fold = word?.closest("details");
  if (fold && !fold.open) {
    // Opened at once (no fold animation), so the scroll lands on the final layout.
    fold.dataset.motion = "instant";
    fold.open = true;
    requestAnimationFrame(() => requestAnimationFrame(() => delete fold.dataset.motion));
  }
  word?.scrollIntoView({ block: "start" });
  return fold?.dataset.group;
}

/** The open groups with one group opened or closed (the same set when nothing changes). */
function withGroup(prev: ReadonlySet<string>, name: string, isOpen: boolean): ReadonlySet<string> {
  if (prev.has(name) === isOpen) return prev;
  const next = new Set(prev);
  if (isOpen) next.add(name);
  else next.delete(name);
  return next;
}

/**
 * The cheat sheet's glossary: every word in its group, each group a fold
 * (only the first open at first, so the list stays short on a phone), a short
 * example under the words that need one. Finding a word is the page's one
 * search (the section bar's, with Game terms picked: audit C-10), so this
 * section keeps no box of its own. The full list is rendered on the
 * server inside native <details>, so it reads fine without JavaScript; the
 * browser's own find reaches every word (Ctrl+F or Cmd+F, and printing, open
 * every group; Chrome and Edge also open a closed group for a match). A link to a word
 * (`#word-...`, from a "See" link, a board card or a lesson) opens its group
 * first.
 */
export function GlossaryList({ glossary }: { glossary: Glossary }) {
  const [lit, setLit] = useState<string | null>(null);
  // The first group (the basics a beginner meets first) starts open; the rest wait folded.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(glossary.groups.slice(0, 1).map((g) => g.name)));
  const groups = glossary.groups;

  const setGroupOpen = (name: string, isOpen: boolean) => setOpen((prev) => withGroup(prev, name, isOpen));

  // Arriving at, or moving to, a word's address (or a search result for it) opens its group and brings the word into view.
  useOpenEntry((anchor) => {
    if (!anchor.startsWith("word-")) return;
    flushSync(() => setLit(anchor));
    // The browser may already have opened the fold for the address before this page came alive.
    const group = reveal(anchor);
    if (group) setOpen((prev) => withGroup(prev, group, true));
  });

  useEffect(() => {
    // The browser's own find (Ctrl+F or Cmd+F) and printing see every word: all groups open.
    // Browsers that open a closed <details> for a find match do so anyway; this covers the rest.
    const openAll = () => setOpen(new Set(glossary.groups.map((g) => g.name)));
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") openAll();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeprint", openAll);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeprint", openAll);
    };
  }, [glossary]);

  const jump = (event: MouseEvent<HTMLAnchorElement>, anchor: string) => {
    event.preventDefault();
    flushSync(() => setLit(anchor));
    const group = reveal(anchor);
    if (group) setGroupOpen(group, true);
    window.history.pushState(null, "", `#${anchor}`);
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <FindButton filter="term" label="Find a word" />
        <p className="m-0 text-body text-ink-muted tabular">{glossary.count} words</p>
      </div>

      <div className="mt-6 space-y-3">
        {groups.map((group) => (
          <details
            key={group.name}
            data-group={group.name}
            // The browser opens a fold for a #word-... address or a find match, sometimes before hydration.
            suppressHydrationWarning
            open={open.has(group.name)}
            onToggle={(event) => setGroupOpen(group.name, event.currentTarget.open)}
            className="motion-details group/words rounded-card bg-surface gloss"
          >
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-card px-4 py-3 hover:bg-raised sm:px-5 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                <h3 className="text-xl">
                  {group.name}
                  <span className="ml-2 text-body font-normal text-ink-muted tabular">{group.entries.length}</span>
                </h3>
                <span className="mt-0.5 block truncate text-sm text-ink-muted group-open/words:hidden">
                  {group.entries.map((e) => e.term).join(", ")}
                </span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-accent transition-transform duration-base group-open/words:rotate-45">
                <PlusIcon size={20} />
              </span>
            </summary>
            <div className="px-4 pb-2 sm:px-5">
              <dl className="m-0 grid gap-x-8 md:grid-cols-2">
                {group.entries.map((entry) => (
                  <div
                    key={entry.term}
                    id={entry.anchor}
                    className={`scroll-mt-20 border-t border-line py-3 target:rounded-control target:bg-raised target:px-3 target:ring-2 target:ring-accent ${
                      lit === entry.anchor ? "rounded-control bg-raised px-3 ring-2 ring-accent" : ""
                    }`}
                  >
                    <dt>
                      <span className="text-lg font-extrabold">{entry.term}</span>
                      {entry.alsoCalled.length > 0 && (
                        <span className="text-sm text-ink-muted"> · also {entry.alsoCalled.join(", ")}</span>
                      )}
                    </dt>
                    <dd className="mt-1 max-w-prose text-body text-pretty">{entry.meaning}</dd>
                    {entry.example && (
                      <dd className="mt-1.5 max-w-prose border-l-2 border-accent pl-3 text-sm text-ink-muted">
                        <span className="font-bold text-ink">Example: </span>
                        {entry.example}
                      </dd>
                    )}
                    {(entry.lesson || entry.see.length > 0) && (
                      <dd className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
                        {entry.lesson && (
                          <Link
                            href={entry.lesson.href}
                            className="inline-flex min-h-12 items-center text-ink underline decoration-ink-muted underline-offset-2 hover:decoration-ink"
                          >
                            Learn it: {entry.lesson.title}
                          </Link>
                        )}
                        {entry.see.length > 0 && (
                          <span className="inline-flex flex-wrap items-center gap-x-2 text-ink-muted">
                            See
                            {entry.see.map((s) => (
                              <a
                                key={s.anchor}
                                href={`#${s.anchor}`}
                                onClick={(e) => jump(e, s.anchor)}
                                className="inline-flex min-h-11 items-center text-ink underline decoration-ink-muted underline-offset-2 hover:decoration-ink"
                              >
                                {s.term}
                              </a>
                            ))}
                          </span>
                        )}
                      </dd>
                    )}
                  </div>
                ))}
              </dl>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
