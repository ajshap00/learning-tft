"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AugmentIcon } from "@/components/game/AugmentCard";
import { ItemPicture } from "@/components/game/InfoCards";
import { TraitHex } from "@/components/game/TraitBadge";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { ArrowRightIcon, BookIcon, ChevronDownIcon } from "@/components/lesson/icons";
import { Collapse } from "@/components/ui/Collapse";
import {
  SEARCH_FILTERS,
  entryAnchor,
  iconUrl,
  prepare,
  search,
  shortLine,
  type SearchEntry,
  type SearchFilter,
  type SearchPayload,
} from "@/lib/search/match";
import { openEntry } from "./open-entry";

/** Results shown at first, and how many more each "Show more" adds. */
const FIRST = 10;
const MORE = 20;

/** The id of the search input: the section bar's Search link focuses it. */
export const CHEAT_SEARCH_ID = "cheat-search";

const CATEGORY_WORD: Record<Exclude<SearchFilter, "all">, { one: string; many: string }> = {
  unit: { one: "unit", many: "units" },
  item: { one: "item", many: "items" },
  trait: { one: "trait", many: "traits" },
  augment: { one: "augment", many: "augments" },
  term: { one: "game term", many: "game terms" },
};

/** The identifier under a result's name: "3-cost unit", "Finished item", "Trait · 2 · 4 · 6", "Game term · The basics". */
function metaLine(entry: SearchEntry): string {
  switch (entry.c) {
    case "unit":
      return `${entry.meta} unit`;
    case "trait":
      return `Trait · ${entry.meta}`;
    case "term":
      return `Game term · ${entry.meta}`;
    default:
      return entry.meta;
  }
}

/** The short identifying line: a unit's traits, an augment's first sentence, otherwise the entry's text. */
function shortText(entry: SearchEntry): string | undefined {
  if (entry.c === "unit") return entry.tags?.join(" · ");
  if (entry.c === "augment") return shortLine(entry.text);
  return entry.text;
}

function ResultIcon({ entry, imageBase }: { entry: SearchEntry; imageBase: string }) {
  const icon = entry.icon;
  const url = iconUrl(icon?.url ?? null, imageBase);
  switch (icon?.kind) {
    case "unit":
      return (
        <UnitPortrait
          unit={{ cost: icon.cost, portraitUrl: url, splashUrl: null, name: entry.name }}
          sizes="40px"
          quality={75}
          edge
          className="size-10 shrink-0 rounded-lg"
        />
      );
    case "item":
      return <ItemPicture item={{ id: entry.id, name: entry.name, imageUrl: url, category: icon.category, unframedIcon: icon.unframed }} size={40} />;
    case "trait":
      return (
        <span className="flex size-10 shrink-0 items-center justify-center">
          <TraitHex tier="inactive" iconUrl={url} size={34} />
        </span>
      );
    case "augment":
      return <AugmentIcon augment={{ imageUrl: url, tier: icon.tier }} size={40} />;
    default:
      return (
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-raised text-accent">
          <BookIcon size={20} />
        </span>
      );
  }
}

/** One result's picture, name, identifier and line (the inside of its link or button). */
function ResultBody({ entry, imageBase, trailing }: { entry: SearchEntry; imageBase: string; trailing: ReactNode }) {
  const line = shortText(entry);
  return (
    <>
      <ResultIcon entry={entry} imageBase={imageBase} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base leading-tight font-bold text-ink">{entry.name}</span>
          <span className="text-sm text-ink-muted">{metaLine(entry)}</span>
        </span>
        {line && <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-ink-muted">{line}</span>}
      </span>
      {trailing}
    </>
  );
}

const ROW =
  "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-2 text-left no-underline transition-colors duration-150 hover:bg-raised sm:px-3";

/**
 * The cheat sheet's search: one field, a box with a row of filter chips (All,
 * Units, Items, Traits, Augments, Game terms) along its lower edge, over an index built on the server from
 * the page's own data. Matches as you type (case, accents and punctuation
 * ignored; prefix, then a word inside, then a part of a word; one typo when
 * nothing else matches), and the chips count the matches per kind. A result
 * opens its entry on the page (the section opens its fold and the entry's
 * card); augments have no section, so an augment result unfolds its full
 * text in place. Escape or the clear button empties the box; the arrow keys
 * move between results as well as Tab.
 */
export function CheatSheetSearch({
  payload,
  setLabel,
  augmentsLesson,
}: {
  payload: SearchPayload;
  /** Which set and patch the set entries are from ("set 18, patch 18.6"). */
  setLabel: string;
  /** "Learn it" link shown while the Augments chip is picked. */
  augmentsLesson: { title: string; href: string } | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [limit, setLimit] = useState(FIRST);
  const [openAugments, setOpenAugments] = useState<ReadonlySet<string>>(() => new Set());
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const index = useMemo(() => prepare(payload.entries), [payload]);
  const result = useMemo(() => search(index, query, filter), [index, query, filter]);
  const typed = query.trim() !== "";
  const total = Object.values(result.counts).reduce((a, b) => a + b, 0);
  const shown = result.hits.slice(0, limit);

  const change = (next: { query?: string; filter?: SearchFilter }) => {
    if (next.query !== undefined) setQuery(next.query);
    if (next.filter !== undefined) setFilter(next.filter);
    setLimit(FIRST);
  };
  const clear = () => {
    change({ query: "" });
    input.current?.focus();
  };

  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && (query !== "" || filter !== "all")) {
      event.preventDefault();
      change(query !== "" ? { query: "" } : { filter: "all" });
    } else if (event.key === "ArrowDown") {
      const first = list.current?.querySelector<HTMLElement>("[data-result]");
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  const onListKey = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-result]") ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (at === -1) return;
    event.preventDefault();
    const next = event.key === "ArrowDown" ? rows[at + 1] : rows[at - 1];
    (next ?? (event.key === "ArrowUp" ? input.current : rows[at]))?.focus();
  };

  const filterLabel = SEARCH_FILTERS.find((f) => f.id === filter)?.label ?? "";
  const kind = filter === "all" ? null : CATEGORY_WORD[filter];
  const status = typed
    ? result.hits.length === 0
      ? ""
      : `${result.hits.length} ${result.hits.length === 1 ? "match" : "matches"}${kind ? ` in ${filterLabel}` : ""}${result.fuzzy ? ": no exact match, so these are close spellings" : ""}`
    : kind
      ? `All ${result.hits.length} ${kind.many}`
      : "";

  return (
    <section aria-labelledby="search-heading" className="mt-8 rounded-card bg-surface p-4 shadow-card sm:p-5">
      <h2 id="search-heading" className="text-xl sm:text-2xl">
        <label htmlFor={CHEAT_SEARCH_ID}>Search the cheat sheet</label>
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-muted">Units, items, traits and augments from {setLabel}, plus game terms from every set.</p>

      {/*
        One search field: the box and its filter chips share a frame (the chips sit on its lower edge, under a
        hairline), so the chips read as part of the search, not as another row of navigation.
      */}
      <div className="mt-4 rounded-control border-2 border-line-strong bg-sunken transition-colors duration-150 hover:border-ink-muted has-[input:focus-visible]:border-ink-muted has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-focus has-[input:focus-visible]:outline-solid">
        <div className="relative flex items-center">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="pointer-events-none absolute left-4 text-ink-muted"
          >
            <circle cx="8" cy="8" r="5.5" />
            <path d="m12.5 12.5 3.5 3.5" />
          </svg>
          <input
            ref={input}
            id={CHEAT_SEARCH_ID}
            type="search"
            value={query}
            onChange={(e) => change({ query: e.target.value })}
            onKeyDown={onInputKey}
            placeholder="Search by name"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-describedby="search-status"
            className="block min-h-14 w-full min-w-0 scroll-mt-24 rounded-t-control bg-transparent pr-14 pl-11 text-base text-ink placeholder:text-ink-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query !== "" && (
            <button
              type="button"
              onClick={clear}
              className="absolute right-1 inline-flex size-12 cursor-pointer items-center justify-center rounded-control text-ink-muted hover:bg-raised hover:text-ink"
            >
              <span className="sr-only">Clear the search</span>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
              </svg>
            </button>
          )}
        </div>

        <div role="group" aria-label="Show" className="flex flex-wrap gap-1 border-t border-line p-1.5">
          {SEARCH_FILTERS.map((f) => {
            const on = f.id === filter;
            const count = typed && f.id !== "all" ? result.counts[f.id] : typed ? total : null;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => change({ filter: on && f.id !== "all" ? "all" : f.id })}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors duration-150 sm:text-base ${
                  on ? "bg-ink text-surface" : "text-ink-muted hover:bg-raised hover:text-ink"
                }`}
              >
                {f.label}
                {count !== null && (
                  <span className={`tabular text-sm ${on ? "text-surface" : "text-ink-muted"}`}>
                    <span className="sr-only">, </span>
                    {count}
                    <span className="sr-only"> {count === 1 ? "match" : "matches"}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {filter === "augment" && augmentsLesson && (
        <p className="mt-2 text-sm">
          <Link href={augmentsLesson.href} className="inline-flex min-h-12 items-center font-bold text-primary underline underline-offset-2 hover:text-ink">
            Learn it: {augmentsLesson.title}
          </Link>
        </p>
      )}

      <p id="search-status" aria-live="polite" className={`text-sm text-ink-muted tabular ${status ? "mt-3" : "sr-only"}`}>
        {status}
      </p>

      {!typed && !kind && (
        <p className="mt-3 text-sm text-ink-muted">Type part of a name, or pick a kind above to list all of them.</p>
      )}

      {typed && result.hits.length === 0 && (
        <div className="mt-3 rounded-control bg-sunken p-4">
          <p className="text-base">
            Nothing matches &quot;{query.trim()}&quot;{kind ? ` in ${filterLabel}` : ""}.
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {kind && total > 0
              ? `${total} ${total === 1 ? "match" : "matches"} in other kinds. Search everything to see ${total === 1 ? "it" : "them"}.`
              : "Check the spelling, or try fewer letters."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {kind && total > 0 && (
              <button
                type="button"
                onClick={() => change({ filter: "all" })}
                className="inline-flex min-h-12 cursor-pointer items-center rounded-control bg-raised px-4 text-base font-bold text-ink hover:bg-surface"
              >
                Search everything
              </button>
            )}
            <button
              type="button"
              onClick={clear}
              className="inline-flex min-h-12 cursor-pointer items-center rounded-control bg-raised px-4 text-base font-bold text-ink hover:bg-surface"
            >
              Clear the search
            </button>
          </div>
        </div>
      )}

      {shown.length > 0 && (
        <ul ref={list} onKeyDown={onListKey} aria-label="Search results" className="m-0 mt-2 list-none divide-y divide-line p-0">
          {shown.map((entry) => {
            const anchor = entryAnchor(entry);
            const key = `${entry.c}:${entry.id}`;
            if (!anchor) {
              const open = openAugments.has(entry.id);
              const lines = (entry.text ?? "").split("\n").filter(Boolean);
              return (
                <li key={key} className="py-1">
                  <button
                    type="button"
                    data-result
                    aria-expanded={open}
                    onClick={() =>
                      setOpenAugments((prev) => {
                        const next = new Set(prev);
                        if (!next.delete(entry.id)) next.add(entry.id);
                        return next;
                      })
                    }
                    className={ROW}
                  >
                    <ResultBody
                      entry={open ? { ...entry, text: undefined } : entry}
                      imageBase={payload.imageBase}
                      trailing={
                        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-ink-muted">
                          <span className="max-sm:sr-only">{open ? "Less" : "More"}</span>
                          <ChevronDownIcon size={16} className={`transition-transform duration-150 ease-snap ${open ? "rotate-180" : ""}`} />
                        </span>
                      }
                    />
                  </button>
                  <Collapse open={open} className="pr-2 pb-2 pl-[3.75rem] text-sm text-ink sm:pl-[4.25rem]">
                    {lines.map((line, i) => (
                      <p key={i} className={`max-w-prose ${i > 0 ? "mt-1" : ""}`}>
                        {line}
                      </p>
                    ))}
                  </Collapse>
                </li>
              );
            }
            return (
              <li key={key} className="py-1">
                <a
                  href={`#${anchor}`}
                  data-result
                  onClick={(event) => {
                    event.preventDefault();
                    openEntry(anchor);
                  }}
                  className={ROW}
                >
                  <ResultBody
                    entry={entry}
                    imageBase={payload.imageBase}
                    trailing={
                      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary">
                        <span className="max-sm:sr-only">Open</span>
                        <ArrowRightIcon size={16} />
                      </span>
                    }
                  />
                </a>
                {entry.lesson && (
                  <Link
                    href={entry.lesson.href}
                    className="ml-[3.75rem] inline-flex min-h-12 items-center text-sm font-bold text-ink-muted underline decoration-primary underline-offset-2 hover:text-ink sm:ml-[4.25rem]"
                  >
                    Learn it: {entry.lesson.title}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {result.hits.length > shown.length && (
        <button
          type="button"
          onClick={() => setLimit((n) => n + MORE)}
          className="mt-2 inline-flex min-h-12 cursor-pointer items-center rounded-control bg-raised px-4 text-base font-bold text-ink hover:bg-sunken"
        >
          Show more ({result.hits.length - shown.length} left)
        </button>
      )}
    </section>
  );
}
