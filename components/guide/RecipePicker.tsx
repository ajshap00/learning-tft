"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { HoverCard } from "@/components/game/HoverCard";
import { ItemInfo, ItemPicture } from "@/components/game/InfoCards";
import { Badge } from "@/components/ui/Badge";
import type { ItemView } from "@/lib/sets/catalog";
import { itemAnchor, normalize, prepare, scoreEntry } from "@/lib/search/match";
import { bringIntoView, openEntry, useOpenEntry } from "./open-entry";

/**
 * Item recipes, a tool panel: one row of the set's components (three across on
 * a phone, so every name fits at 13px; five on a tablet; all ten in one
 * row from `lg`), each a toggle; pick one and the grid under it shows what it
 * makes with every component, each tile read as "[other component] then
 * [finished item]". Pointing at or focusing a tile rings its other component
 * in the row, so the pair is plain to see. Pointing at a component or an item
 * (or tabbing to an item, or tapping it) shows its card: what it is made from
 * and what it does. Pictures are from Riot's Data Dragon and only identify the
 * items; every name is written out. The other way round, `FinishedItemFinder`
 * above the row finds a finished item by name or shorthand and opens its tile.
 * A search result (or an `#item-…` address) for a component picks it; for a
 * finished item it picks the item's first component, then marks and focuses
 * the item, which opens its card.
 */
export function RecipePicker({
  components,
  recipes,
  shorthand = {},
}: {
  components: ItemView[];
  recipes: ItemView[];
  /** Shorthand players type for items, by item id (data/sets/<set>/search-aliases.json). */
  shorthand?: Record<string, string[]>;
}) {
  const [picked, setPicked] = useState(components[0]?.id ?? "");
  const byId = new Map(components.map((c) => [c.id, c]));
  const first = byId.get(picked);
  const [lit, setLit] = useState<string | null>(null);
  // The other component of the tile under the pointer or focus, ringed in the row.
  const [partner, setPartner] = useState<string | null>(null);
  // Set once a component is picked by hand: only then do the tiles below animate their change (never on load, so the
  // first paint is not held back, and never for a jump from the search, which wants the tile at once).
  const [changed, setChanged] = useState(false);

  useOpenEntry((anchor) => {
    const part = components.find((c) => itemAnchor(c.id) === anchor);
    const item = part ? undefined : recipes.find((r) => itemAnchor(r.id) === anchor);
    const pick = part?.id ?? item?.recipe?.[0].id;
    if (!pick) return;
    flushSync(() => {
      setPicked(pick);
      setLit(anchor);
    });
    bringIntoView(anchor);
  });
  // Keeps the shared item order the recipes arrive in (lib/sets/item-order).
  const made = recipes.flatMap((item) => {
    if (!item.recipe || !item.recipe.some((p) => p.id === picked)) return [];
    const otherId = item.recipe[0].id === picked ? item.recipe[1].id : item.recipe[0].id;
    const other = byId.get(otherId);
    return other ? [{ item, other }] : [];
  });

  return (
    <div className="gloss rounded-card bg-surface p-2 ring-1 ring-line sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        {/* Right above the row it names, at every width (on a phone the finder sits above it). */}
        <p id="recipe-pick-label" className="order-2 m-0 px-1 text-sm font-bold text-ink-muted sm:order-1 sm:p-0">
          Pick a component
        </p>
        <FinishedItemFinder items={recipes} shorthand={shorthand} className="order-1 w-full sm:order-2 sm:w-72" />
      </div>
      <div role="group" aria-labelledby="recipe-pick-label" className="mt-2 grid grid-cols-3 gap-1 sm:grid-cols-5 sm:gap-1.5 lg:grid-cols-10">
        {components.map((part) => {
          const selected = part.id === picked;
          const paired = !selected && part.id === partner;
          return (
            // A tap picks the component; a held press shows its card (a tap-opened card would cover the row).
            <HoverCard key={part.id} card={<ItemInfo item={part} />} touch="hold" className="min-w-0 scroll-mt-20">
              <button
                type="button"
                id={itemAnchor(part.id)}
                aria-pressed={selected}
                onClick={() => {
                  setPicked(part.id);
                  setChanged(true);
                }}
                className={`flex h-full min-h-12 w-full cursor-pointer flex-col items-center gap-1 rounded-control px-0.5 pt-1.5 pb-2 text-center text-small leading-tight font-bold transition-[background-color,color,scale] duration-fast ease-snap active:scale-[0.97] sm:text-sm ${
                  selected
                    ? "bg-accent text-on-accent shadow-halo-yellow"
                    : `bg-raised text-ink hover:bg-sunken ${paired ? "ring-2 ring-sky ring-inset" : ""}`
                }`}
              >
                <ItemPicture item={part} size={36} />
                {/* Breaks only between words, never mid-word (13px on phones, three across so the longest word fits). */}
                <span className="max-w-full [overflow-wrap:normal] break-normal">{part.name}</span>
              </button>
            </HoverCard>
          );
        })}
      </div>

      <p className="mt-5 px-1 text-body font-bold sm:px-0" aria-live="polite">
        {first ? (
          <>
            <span className="text-accent">{first.name}</span> plus another component makes:
          </>
        ) : (
          "Pick a component to see what it makes."
        )}
      </p>
      <ul key={picked} className="mt-2 grid list-none gap-1.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {made.map(({ item, other }) => (
          <li
            key={item.id}
            id={itemAnchor(item.id)}
            className={`scroll-mt-20 ${changed ? "transition-[opacity,translate] duration-base ease-snap starting:translate-y-1 starting:opacity-0" : ""}`}
            onPointerEnter={() => setPartner(other.id)}
            onPointerLeave={() => setPartner(null)}
            onFocus={() => setPartner(other.id)}
            onBlur={() => setPartner(null)}
          >
            <HoverCard
              focusable
              label={`${item.name}, made from ${first?.name ?? ""} and ${other.name}`}
              card={<ItemInfo item={item} />}
              className={`relative flex h-full items-center gap-2.5 rounded-control bg-sunken p-2 pr-3 transition-colors duration-fast ease-snap hover:bg-raised ${
                lit === itemAnchor(item.id) ? "ring-2 ring-accent" : ""
              }`}
            >
              {/* A newly picked component lights up what it makes: a soft halo that shows as the tile arrives, then fades (none under reduced motion). */}
              {changed && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-control opacity-0 shadow-halo-yellow transition-opacity delay-(--dur-base) duration-slow ease-snap starting:opacity-100"
                />
              )}
              {/* The other component, then what the pair makes. */}
              <span aria-hidden="true" className="flex shrink-0 items-center gap-1 text-ink-muted">
                <span className="text-sm font-bold">+</span>
                <ItemPicture item={other} size={28} />
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 7h9M7.5 3.5 11 7l-3.5 3.5" />
                </svg>
              </span>
              <ItemPicture item={item} size={40} />
              <span className="min-w-0">
                <span className="block text-body leading-tight font-bold">{item.name}</span>
                <span className="mt-0.5 block text-sm leading-tight text-ink-muted">
                  with {other.name}
                  {item.category && item.category !== "finished" && item.categoryLabel && (
                    <Badge className="ml-1.5 align-middle">{item.categoryLabel}</Badge>
                  )}
                </span>
              </span>
            </HoverCard>
          </li>
        ))}
      </ul>
      <p className="mt-3 px-1 text-sm text-ink-muted sm:px-0">Point at an item, or tap it, to read what it does.</p>
    </div>
  );
}

/**
 * The recipe the other way round (ARIA combobox): a box that finds a finished
 * item by name, a word of it, one of its components ("tear") or common
 * shorthand ("ie", "bt"; the same matching as the page search, lib/search),
 * and lists the matches with their pictures and components, grouped by kind
 * (finished items, emblems, tactician's items). Focused or clicked while
 * empty, it lists them all. Focus stays in the box: ArrowUp and ArrowDown move
 * through the list, Enter or a click picks, Escape closes the list and a
 * second Escape clears the text, Tab or a click outside closes. Picking opens
 * the item's tile below (its first component picked, the tile marked and
 * focused, its card open) and the box keeps the picked name.
 */
function FinishedItemFinder({ items, shorthand, className = "" }: { items: ItemView[]; shorthand: Record<string, string[]>; className?: string }) {
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-opt-${i}`;
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  const index = useMemo(
    () =>
      prepare(
        items.map((item) => ({
          c: "item" as const,
          id: item.id,
          name: item.name,
          meta: "",
          ...(shorthand[item.id] ? { also: shorthand[item.id] } : {}),
          ...(item.recipe ? { tags: item.recipe.map((p) => p.name) } : {}),
        })),
      ),
    [items, shorthand],
  );
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  // Kinds in the order the recipes arrive (finished items first), each listing its matches best first.
  const groups = useMemo(() => {
    const q = normalize(query);
    // The box still showing the picked item's name lists everything again.
    const all = q === "" || items.find((item) => item.id === chosen)?.name === query;
    const scored = index
      .map((p, order) => ({ item: byId.get(p.entry.id)!, score: all ? 1 : scoreEntry(p, q), order }))
      .filter((s) => s.score > 0);
    const kinds = new Map<string, typeof scored>();
    for (const s of scored) {
      const kind = s.item.categoryLabel ?? "Finished item";
      kinds.set(kind, [...(kinds.get(kind) ?? []), s]);
    }
    return [...kinds.entries()].map(([kind, list]) => ({
      kind,
      items: list.sort((a, b) => b.score - a.score || (all ? a.item.name.localeCompare(b.item.name) : a.order - b.order)).map((s) => s.item),
    }));
  }, [query, chosen, index, byId, items]);
  const options = groups.flatMap((g) => g.items);
  const expanded = open && options.length > 0;

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (expanded && active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  const pick = (item: ItemView) => {
    setQuery(item.name);
    setChosen(item.id);
    setOpen(false);
    setActive(-1);
    // Opens the tile below, which takes focus (and so opens its card).
    openEntry(itemAnchor(item.id));
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = options.length - 1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(e.key === "ArrowDown" ? 0 : last);
      } else if (last >= 0) {
        const down = e.key === "ArrowDown";
        setActive((a) => (down ? (a >= last ? 0 : a + 1) : a <= 0 ? last : a - 1));
      }
    } else if (e.key === "Enter") {
      const target = expanded ? (options[active] ?? (normalize(query) !== "" ? options[0] : undefined)) : undefined;
      if (target) {
        e.preventDefault();
        pick(target);
      } else setOpen(false);
    } else if (e.key === "Escape") {
      // Our own Escape: the browser's (which clears a search box at once) and the page's other handlers leave it alone.
      e.preventDefault();
      e.stopPropagation();
      if (open) setOpen(false);
      else {
        setQuery("");
        setChosen(null);
      }
      setActive(-1);
    } else if (e.key === "Tab") setOpen(false);
  };

  const typed = query.trim();
  let n = -1;
  return (
    <div ref={box} className={`relative ${className}`}>
      <label className="relative flex items-center">
        <span className="sr-only">Find a finished item to see its recipe</span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-3 text-ink-muted">
          <circle cx="8" cy="8" r="5.5" />
          <path d="m12.5 12.5 3.5 3.5" />
        </svg>
        <input
          type="search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
          onBlur={(e) => {
            if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
          }}
          placeholder="Find a finished item…"
          className="block h-11 w-full rounded-control border-2 border-line-strong bg-sunken pr-3 pl-9 text-base text-ink placeholder:text-ink-muted hover:border-ink-muted [&::-webkit-search-cancel-button]:appearance-none"
        />
      </label>
      <span aria-live="polite" className="sr-only">
        {open && typed !== "" ? (options.length > 0 ? `${options.length} ${options.length === 1 ? "item" : "items"}` : `No finished item called ${typed}.`) : ""}
      </span>
      {open && (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-[min(24rem,calc(100dvh-10rem))] overflow-y-auto overscroll-contain rounded-card bg-surface p-1.5 shadow-elevation-overlay motion-pop">
          {options.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Finished items" className="m-0 flex list-none flex-col gap-1 p-0">
              {groups.map((group) => (
                <li key={group.kind} role="presentation">
                  <p id={`${id}-${group.kind}`} role="presentation" className="m-0 px-2.5 pt-1.5 pb-1 text-small font-bold text-ink-muted">
                    {group.kind === "Finished item" ? "Finished items" : `${group.kind}s`}
                  </p>
                  <ul role="group" aria-labelledby={`${id}-${group.kind}`} className="m-0 flex list-none flex-col gap-0.5 p-0">
                    {group.items.map((item) => {
                      n++;
                      const i = n;
                      return (
                        <li
                          key={item.id}
                          id={optionId(i)}
                          role="option"
                          aria-selected={i === active}
                          onPointerDown={(e) => e.preventDefault()}
                          onPointerMove={() => setActive(i)}
                          onClick={() => pick(item)}
                          className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control px-2 py-1 text-body text-ink ${i === active ? "bg-raised" : ""}`}
                        >
                          <ItemPicture item={item} size={28} />
                          <span className="min-w-0 flex-1 truncate font-bold">{item.name}</span>
                          {item.recipe && (
                            <span className="flex shrink-0 items-center gap-0.5 text-small text-ink-muted">
                              <span className="sr-only">made from {item.recipe[0].name} and {item.recipe[1].name}</span>
                              <span aria-hidden="true" className="flex items-center gap-0.5">
                                <ItemPicture item={item.recipe[0]} size={18} />
                                +
                                <ItemPicture item={item.recipe[1]} size={18} />
                              </span>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 px-2.5 py-2 text-body text-ink-muted">
              No finished item called <strong className="font-bold break-words text-ink">“{typed}”</strong>. Try part of its name or one of its components.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
