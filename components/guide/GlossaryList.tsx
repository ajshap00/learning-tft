"use client";

import Link from "next/link";
import { useId, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import type { Glossary, GlossaryEntry } from "@/lib/glossary";

function matches(entry: GlossaryEntry, query: string): boolean {
  if (query === "") return true;
  return [entry.term, ...entry.alsoCalled, entry.meaning].some((text) => text.toLowerCase().includes(query));
}

/**
 * The cheat sheet's glossary: every word grouped, with a search box that
 * filters as you type (term, other names and meaning) and a live count. The
 * full list is rendered on the server, so it reads fine without JavaScript.
 * "See" links jump to the related word, clearing the search first if needed.
 */
export function GlossaryList({ glossary }: { glossary: Glossary }) {
  const [query, setQuery] = useState("");
  const [lit, setLit] = useState<string | null>(null);
  const inputId = useId();
  const q = query.trim().toLowerCase();
  const groups = glossary.groups
    .map((g) => ({ ...g, entries: g.entries.filter((e) => matches(e, q)) }))
    .filter((g) => g.entries.length > 0);
  const shown = groups.reduce((n, g) => n + g.entries.length, 0);

  const jump = (event: MouseEvent<HTMLAnchorElement>, anchor: string) => {
    if (q === "") return;
    event.preventDefault();
    flushSync(() => {
      setQuery("");
      setLit(anchor);
    });
    document.getElementById(anchor)?.scrollIntoView({ block: "start" });
    window.history.pushState(null, "", `#${anchor}`);
  };

  return (
    <div className="mt-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
        <div className="w-full sm:max-w-sm">
          <label htmlFor={inputId} className="block text-base font-bold">
            Find a word
          </label>
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="For example: slow roll"
            autoComplete="off"
            className="mt-2 block min-h-12 w-full rounded-control border-2 border-line-strong bg-surface px-4 text-base text-ink placeholder:text-ink-muted hover:border-ink-muted"
          />
        </div>
        <p aria-live="polite" className="text-base text-ink-muted tabular sm:pb-3">
          {q === "" ? `${glossary.count} words` : `Showing ${shown} of ${glossary.count} words`}
        </p>
      </div>

      {shown === 0 && (
        <div className="mt-5 rounded-card bg-surface p-5 shadow-card">
          <p className="text-base">No words match &ldquo;{query.trim()}&rdquo;. Try a shorter part of the word.</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 inline-flex min-h-12 cursor-pointer items-center rounded-control bg-raised px-4 text-base font-bold text-ink hover:bg-sunken"
          >
            Clear the search
          </button>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.name} className="mt-8">
          <h3 className="text-xl">
            {group.name}
            <span className="ml-2 text-base font-normal text-ink-muted tabular">{group.entries.length}</span>
          </h3>
          <dl className="mt-3 grid gap-x-8 md:grid-cols-2">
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
                <dd className="mt-1 max-w-prose text-base">{entry.meaning}</dd>
                {(entry.lesson || entry.see.length > 0) && (
                  <dd className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
                    {entry.lesson && (
                      <Link
                        href={entry.lesson.href}
                        className="inline-flex min-h-10 items-center font-bold text-primary underline underline-offset-2 hover:text-ink"
                      >
                        Lesson: {entry.lesson.title}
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
                            className="inline-flex min-h-10 items-center text-ink underline decoration-ink-muted underline-offset-2 hover:decoration-ink"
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
      ))}
    </div>
  );
}
