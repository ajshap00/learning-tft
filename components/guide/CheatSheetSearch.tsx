"use client";

import Link from "next/link";
import { Fragment, useContext, useEffect, useRef, useState, useMemo, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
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
import { SEARCH_EVENT, openEntry, openSearch } from "./open-entry";
import { SectionBarSearch } from "./SectionNav";

/** Results shown at first, and how many more each "Show more" adds. */
const FIRST = 10;
const MORE = 20;

/** The id of the search input. */
export const CHEAT_SEARCH_ID = "cheat-search";
const PANEL_ID = "cheat-search-panel";

/** The magnifier, drawn once for the field and the phone's search button. */
function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="8" cy="8" r="5.5" />
      <path d="m12.5 12.5 3.5 3.5" />
    </svg>
  );
}

/**
 * A section's way into the page's one search (audit C-10): drawn like a search field, with a magnifier and
 * the section's wording ("Find a unit"), it opens the section bar's search with that section's kind picked.
 */
export function FindButton({ filter, label }: { filter: Exclude<SearchFilter, "all">; label: string }) {
  return (
    <button
      type="button"
      onClick={() => openSearch(filter)}
      aria-keyshortcuts="/"
      className="inline-flex h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-control border-2 border-line-strong bg-sunken px-3 text-left text-base text-ink-muted transition-colors duration-150 hover:border-ink-muted hover:text-ink sm:w-56"
    >
      <SearchGlyph className="shrink-0" />
      {label}
    </button>
  );
}

const CROSS = (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" />
  </svg>
);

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
          unit={{ id: entry.id, cost: icon.cost, portraitUrl: url, splashUrl: null, name: entry.name }}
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

/** A built item's recipe as pictures: "[A] A + [B] B" (the names stay, so it reads without the pictures). */
function RecipeLine({ recipe, parts, imageBase }: { recipe: [string, string]; parts: Map<string, SearchEntry>; imageBase: string }) {
  const [a, b] = recipe.map((id) => parts.get(id));
  if (!a || !b) return null;
  const part = (p: SearchEntry) => (
    <span className="inline-flex items-center gap-1">
      <ItemPicture item={{ id: p.id, name: p.name, imageUrl: iconUrl(p.icon?.url ?? null, imageBase) }} size={20} />
      {p.name}
    </span>
  );
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-snug text-ink-muted">
      {part(a)}
      <span aria-hidden="true">+</span>
      <span className="sr-only">and</span>
      {part(b)}
    </span>
  );
}

/** One result's picture, name, identifier and line (the inside of its link or button). */
function ResultBody({
  entry,
  imageBase,
  trailing,
  parts,
}: {
  entry: SearchEntry;
  imageBase: string;
  trailing: ReactNode;
  /** Components by id, so a built item shows its recipe as pictures. */
  parts?: Map<string, SearchEntry>;
}) {
  const recipe = entry.recipe && parts ? <RecipeLine recipe={entry.recipe} parts={parts} imageBase={imageBase} /> : null;
  const line = recipe ? null : shortText(entry);
  return (
    <>
      <ResultIcon entry={entry} imageBase={imageBase} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base leading-tight font-bold text-ink">{entry.name}</span>
          <span className="text-sm text-ink-muted">{metaLine(entry)}</span>
        </span>
        {recipe}
        {line && <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-ink-muted">{line}</span>}
      </span>
      {trailing}
    </>
  );
}

/** True when a key press is typing into a field (so "/" types a slash there instead of jumping to the search). */
function typingInField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.isContentEditable || el.closest("input, textarea, select")));
}

const ROW =
  "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-2 text-left no-underline transition-colors duration-150 hover:bg-raised sm:px-3";

/**
 * The cheat sheet's search, in the start slot of the sticky section bar
 * (`guide/SectionNav`): a compact field (on phones a search button that opens
 * the field across the bar), and a panel that drops from the bar while the
 * field is in use: filter chips (All, Units, Items, Traits, Augments, Game
 * terms) and the results, over an index built on the server from the page's
 * own data. Matches as you type (case, accents and punctuation ignored;
 * prefix, then a word inside, then a part of a word; one typo when nothing
 * else matches), and the chips count the matches per kind. A result opens its
 * entry on the page (the panel closes, the section opens its fold and the
 * entry's card); augments have no section, so an augment result unfolds its
 * full text in place. The panel opens on typing, a click in the field, the
 * Down arrow or a shortcut, never on focus alone, so tabbing past the field
 * goes straight on to the section links (audit C-13). It closes on Escape, a
 * press outside it, Tab out of it or a result;
 * the text stays for next time. Escape with the panel shut, or the clear
 * button, empties the box; the arrow keys move between results as well as Tab.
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
  const [open, setOpen] = useState(false);
  const { searching, setSearching } = useContext(SectionBarSearch);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const phoneButton = useRef<HTMLButtonElement>(null);
  // Set when a phone's field closes by Escape or Close: its search button takes focus once it is drawn again.
  const focusButton = useRef(false);
  const index = useMemo(() => prepare(payload.entries), [payload]);
  const result = useMemo(() => search(index, query, filter), [index, query, filter]);
  const typed = query.trim() !== "";
  const total = Object.values(result.counts).reduce((a, b) => a + b, 0);
  // A component's group (it, then everything it builds) always shows whole.
  const groupEnd = result.builds ? result.builds.at + result.builds.ids.length : 0;
  const shown = result.hits.slice(0, Math.max(limit, groupEnd));
  const parts = useMemo(() => new Map(payload.entries.filter((e) => e.component).map((e) => [e.id, e])), [payload]);

  const change = (next: { query?: string; filter?: SearchFilter }) => {
    if (next.query !== undefined) setQuery(next.query);
    if (next.filter !== undefined) setFilter(next.filter);
    setLimit(FIRST);
  };
  const clear = () => {
    change({ query: "" });
    input.current?.focus();
  };
  /** Shuts the panel (the text stays); on a phone the field folds back into its button. */
  const close = (refocus: boolean) => {
    setOpen(false);
    const phone = searching;
    setSearching(false);
    if (!refocus) return;
    if (phone) {
      focusButton.current = true;
      return;
    }
    input.current?.focus();
  };

  // A press anywhere outside the field and its panel closes the panel (the press still reaches what it hit).
  useEffect(() => {
    if (!open && !searching) return;
    const onDown = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  });

  // Opening sticks the bar to the top of the window first, so the panel has the screen below it.
  useEffect(() => {
    if (!open) return;
    const bar = box.current?.parentElement;
    const top = bar?.getBoundingClientRect().top ?? 0;
    if (top > 1) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({ top, behavior: reduce ? "auto" : "smooth" });
    }
  }, [open]);

  // The phone's field takes focus as soon as its button opens it, and hands focus back to the button when it closes.
  useEffect(() => {
    if (searching) input.current?.focus();
    else if (focusButton.current) {
      focusButton.current = false;
      phoneButton.current?.focus();
    }
  }, [searching]);

  // "/" or Ctrl+K (Cmd+K on a Mac) anywhere on the page jumps to the search; on a phone it opens the field first.
  // A section's "Find a unit" or "Find a word" button (openSearch) does the same with its kind picked.
  useEffect(() => {
    const jumpIn = () => {
      setOpen(true);
      if (window.matchMedia("(min-width: 40rem)").matches) {
        input.current?.focus();
        input.current?.select();
      } else setSearching(true);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !typingInField(event.target);
      const k = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      if (!slash && !k) return;
      event.preventDefault();
      jumpIn();
    };
    const onAsk = (event: Event) => {
      const asked = SEARCH_FILTERS.find((f) => f.id === (event as CustomEvent<string>).detail);
      if (asked) {
        setFilter(asked.id);
        setLimit(FIRST);
      }
      jumpIn();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(SEARCH_EVENT, onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(SEARCH_EVENT, onAsk);
    };
  }, [setSearching]);

  const onBoxKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && (open || searching)) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  };
  // Tabbing out of the field and its panel closes the panel without moving focus.
  const onBoxBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && !event.currentTarget.contains(next)) close(false);
  };

  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape" && open) return; // the box's handler closes the panel
    if (event.key === "Escape" && (query !== "" || filter !== "all")) {
      event.preventDefault();
      event.stopPropagation();
      change(query !== "" ? { query: "" } : { filter: "all" });
    } else if (event.key === "ArrowDown") {
      if (!open) setOpen(true);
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
    <div ref={box} role="search" onKeyDown={onBoxKey} onBlur={onBoxBlur} className={`flex items-center ${searching ? "max-sm:flex-1" : ""}`}>
      {/* Phones: a search button (icon and word, so a first-timer sees it) in the bar; pressed, the field below takes the whole bar. */}
      <button
        ref={phoneButton}
        type="button"
        onClick={() => {
          setSearching(true);
          setOpen(true);
        }}
        aria-expanded={searching}
        aria-controls={PANEL_ID}
        className={`h-11 shrink-0 cursor-pointer items-center gap-1.5 self-center rounded-control border-2 border-line-strong bg-sunken px-3 text-sm font-bold text-ink-muted transition-colors duration-150 hover:border-ink-muted hover:text-ink sm:hidden ${searching ? "hidden" : "inline-flex"}`}
      >
        <SearchGlyph />
        Search<span className="sr-only"> the cheat sheet</span>
      </button>

      {/*
        From sm the field rests narrow (so every section link fits beside it) and, while focused, widens to the
        right over the first links (its slot keeps its width, so nothing moves; a short fade softens the covered
        link's cut edge). On a phone it fills the bar.
      */}
      <div className={`relative self-center sm:block sm:h-11 sm:w-40 ${searching ? "flex flex-1" : "hidden"}`}>
        <div className="relative flex w-full items-center after:pointer-events-none after:absolute after:inset-y-0 after:left-full after:hidden after:w-12 after:bg-linear-to-r after:from-paper after:to-transparent sm:absolute sm:inset-y-0 sm:left-0 sm:z-10 sm:has-[input:focus]:w-72 sm:has-[input:focus]:after:block">
        <SearchGlyph className="pointer-events-none absolute left-3 text-ink-muted" />
        <input
          ref={input}
          id={CHEAT_SEARCH_ID}
          type="search"
          value={query}
          onChange={(e) => {
            change({ query: e.target.value });
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onInputKey}
          placeholder="Search"
          aria-label="Search the cheat sheet"
          aria-keyshortcuts="/ Control+K Meta+K"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-describedby="search-status"
          aria-controls={PANEL_ID}
          className="peer block h-11 w-full min-w-0 rounded-control border-2 border-line-strong bg-sunken pr-11 pl-9 text-base text-ink transition-colors duration-150 placeholder:text-ink-muted hover:border-ink-muted focus-visible:border-ink-muted focus-visible:outline-offset-1 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query === "" && (
          // A quiet reminder of the shortcut, from sm while the field is not in use (phones have no keyboard to press it on).
          <kbd
            aria-hidden="true"
            title="Press / or Ctrl+K to search"
            className="pointer-events-none absolute right-2.5 hidden h-6 min-w-6 items-center justify-center rounded-md border border-line-strong px-1.5 font-sans text-xs leading-none text-ink-muted sm:inline-flex peer-focus:hidden"
          >
            /
          </kbd>
        )}
        {query !== "" && (
          <button
            type="button"
            onClick={clear}
            className="absolute right-0 inline-flex size-11 cursor-pointer items-center justify-center rounded-control text-ink-muted hover:text-ink"
          >
            <span className="sr-only">Clear the search</span>
            {CROSS}
          </button>
        )}
        </div>
      </div>
      {searching && (
        <button
          type="button"
          onClick={() => close(true)}
          className="ml-1 inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-control px-3 text-sm font-bold text-ink-muted hover:bg-raised hover:text-ink sm:hidden"
        >
          Close
        </button>
      )}

      {/*
        The panel drops from the bar (it hangs from the sticky bar, not from the field): full width on phones,
        under the field from sm. Kept drawn so it fades both ways (motion-pop), inert while shut.
      */}
      <div
        id={PANEL_ID}
        data-search-panel
        data-state={open ? "open" : "closed"}
        inert={!open}
        className="motion-pop absolute top-full right-0 left-0 z-10 max-h-[calc(100dvh-4.5rem)] origin-top-left overflow-y-auto overscroll-contain rounded-b-card bg-surface p-3 shadow-lift ring-1 ring-line sm:mt-2 sm:right-auto sm:w-[min(40rem,100%)] sm:rounded-card sm:p-4"
      >
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
          {SEARCH_FILTERS.map((f) => {
            const on = f.id === filter;
            const count = typed && f.id !== "all" ? result.counts[f.id] : typed ? total : null;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={on}
                onClick={() => change({ filter: on && f.id !== "all" ? "all" : f.id })}
                className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors duration-150 ${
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
          <p className="mt-3 max-w-prose text-sm text-ink-muted">
            Units, items, traits and augments from {setLabel}, plus game terms from every set. Type part of a name, or pick a
            kind above to list all of them.
          </p>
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
            {shown.map((entry, at) => {
              const anchor = entryAnchor(entry);
              const key = `${entry.c}:${entry.id}`;
              // A component's group: a small label before its builds, and another before the matches after them.
              const label =
                result.builds && result.builds.ids.length > 0 && at === result.builds.at
                  ? `${shown[0].name} builds`
                  : result.builds && at === groupEnd && at > 0
                    ? "Other matches"
                    : null;
              const heading = label && (
                <li className="px-2 pt-3 pb-1 text-sm font-bold text-ink-muted sm:px-3">
                  {label}
                </li>
              );
              if (!anchor) {
                const open = openAugments.has(entry.id);
                const lines = (entry.text ?? "").split("\n").filter(Boolean);
                return (
                  <Fragment key={key}>
                  {heading}
                  <li className="py-1">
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
                  </Fragment>
                );
              }
              return (
                <Fragment key={key}>
                {heading}
                <li className="py-1">
                  <a
                    href={`#${anchor}`}
                    data-result
                    onClick={(event) => {
                      event.preventDefault();
                      close(false);
                      openEntry(anchor);
                    }}
                    className={ROW}
                  >
                    <ResultBody
                      entry={entry}
                      imageBase={payload.imageBase}
                      parts={parts}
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
                </Fragment>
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
      </div>
    </div>
  );
}
