"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { TraitHex } from "@/components/game/TraitBadge";
import { useTraitIconsByName } from "@/components/game/TraitCard";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { PICK_KEYS, suggest, type Filters, type PickKey, type Suggestion } from "@/lib/boards/filters";
import { normalize } from "@/lib/search/match";

const GROUP_WORDS: Record<PickKey, string> = { unit: "Units", trait: "Traits" };

/** A pool entry by name (case and accents ignored), for chips whose name came from the address. */
export function findPick(pool: readonly Suggestion[], kind: PickKey, name: string): Suggestion | undefined {
  const n = normalize(name);
  return pool.find((s) => s.kind === kind && normalize(s.name) === n);
}

/** A unit's portrait or a trait's badge, as the suggestions and the picked chips show it. Decorative. */
export function PickIcon({ kind, name, face, size = 32 }: { kind: PickKey; name: string; face?: Suggestion["face"]; size?: number }) {
  const icons = useTraitIconsByName();
  if (kind === "unit") {
    return (
      <span aria-hidden="true" style={{ width: size, height: size }} className="shrink-0">
        <UnitPortrait unit={face ?? { cost: 0, portraitUrl: null, splashUrl: null, name }} card={false} keyboard={false} sizes={`${size}px`} quality={75} className="size-full rounded-full" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center">
      <TraitHex tier="inactive" iconUrl={icons.get(name) ?? null} size={Math.round(size * 0.82)} />
    </span>
  );
}

/**
 * The Boards page's search box with suggestions (ARIA combobox): typing
 * searches the boards' words as before and lists the units and traits on
 * these boards whose names match (./BoardsBrowser passes the pool, built
 * from the boards' own data), grouped Units then Traits, each with its
 * picture and how many boards have it. Focus stays in the box: ArrowUp and
 * ArrowDown move through the list, Enter picks the highlighted one (with
 * none highlighted it only closes the list and keeps the text search),
 * Escape closes the list and a second Escape clears the text, a click or
 * tap picks, a click outside closes, and Backspace in the empty box removes
 * the last picked unit or trait chip (the last one shown: traits after
 * units). Picking adds the unit or trait as a filter chip and clears the
 * text. The list hangs from the whole control bar (its nearest positioned
 * box), so it is not squeezed to the input's width on phones.
 */
export function BoardSearch({ filters, pool, noun, onChange }: { filters: Filters; pool: readonly Suggestion[]; noun: [string, string]; onChange: (f: Filters) => void }) {
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-opt-${i}`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const popup = useRef<HTMLDivElement>(null);

  const typed = filters.q.trim();
  const found = suggest(pool, filters.q, filters);
  const options = PICK_KEYS.flatMap((kind) => found[kind]);
  const showing = open && normalize(typed) !== "";
  const expanded = showing && options.length > 0;
  // Names the text matches that are already picked, so the empty list can say so instead of "no unit called".
  const alreadyPicked = showing && options.length === 0 ? PICK_KEYS.flatMap((kind) => suggest(pool, filters.q, { unit: [], trait: [] })[kind]).map((s) => s.name) : [];

  useEffect(() => {
    if (!showing) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [showing]);
  // On opening, scroll the page just enough for the whole list to show (on a phone the bar starts low on the
  // screen), at most until the bar reaches its sticky place at the top.
  useEffect(() => {
    const el = popup.current;
    if (!showing || !el) return;
    const view = window.visualViewport?.height ?? window.innerHeight;
    const barTop = (el.offsetParent as HTMLElement | null)?.getBoundingClientRect().top ?? 0;
    // From the layout box, not the drawn one, which is still a little raised and shrunk by its fade-in.
    const bottom = barTop + el.offsetTop + el.offsetHeight;
    const by = Math.min(bottom - view + 8, barTop - 8);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (by > 0) window.scrollBy({ top: by, behavior: calm ? "auto" : "smooth" });
  }, [showing]);
  useEffect(() => {
    if (expanded && active >= 0) document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
  });

  const pick = (s: Suggestion) => {
    onChange({ ...filters, q: "", [s.kind]: [...filters[s.kind], s.name] });
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const last = options.length - 1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!showing) {
        setOpen(true);
        setActive(-1);
      } else if (last >= 0) {
        const down = e.key === "ArrowDown";
        setActive((a) => (down ? (a >= last ? 0 : a + 1) : a <= 0 ? last : a - 1));
      }
    } else if (e.key === "Enter") {
      if (expanded && active >= 0 && options[active]) {
        e.preventDefault();
        pick(options[active]);
      } else setOpen(false);
    } else if (e.key === "Escape") {
      // Our own Escape: the browser's (which clears a search box at once) and the page's other handlers leave it alone.
      e.preventDefault();
      e.stopPropagation();
      if (showing) setOpen(false);
      else if (filters.q) onChange({ ...filters, q: "" });
      setActive(-1);
    } else if (e.key === "Backspace" && e.currentTarget.value === "") {
      const kind = filters.trait.length ? "trait" : filters.unit.length ? "unit" : null;
      if (kind) {
        e.preventDefault();
        onChange({ ...filters, [kind]: filters[kind].slice(0, -1) });
      }
    } else if (e.key === "Tab") setOpen(false);
  };

  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;
  let index = -1;

  return (
    <div ref={box} className="flex min-w-0 flex-1">
      <label className="relative flex min-w-0 flex-1 items-center">
        <span className="sr-only">Search boards by name, unit or trait</span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-3 text-ink-muted">
          <circle cx="8" cy="8" r="5.5" />
          <path d="m12.5 12.5 3.5 3.5" />
        </svg>
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          value={filters.q}
          onChange={(e) => {
            onChange({ ...filters, q: e.target.value });
            setOpen(true);
            setActive(-1);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={onKey}
          onBlur={(e) => {
            if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
          }}
          placeholder="Search units, traits…"
          className="min-h-12 w-full min-w-0 rounded-control bg-sunken pr-3 pl-10 text-base text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-focus"
        />
      </label>
      {/* What the list holds, said once it settles (the board count beside the view switch is said too). */}
      <span aria-live="polite" className="sr-only">
        {showing ? (options.length > 0 ? `${options.length} ${options.length === 1 ? "suggestion" : "suggestions"}` : alreadyPicked.length ? `${alreadyPicked.join(", ")} already picked.` : `No unit or trait called ${typed}.`) : ""}
      </span>
      {showing && (
        <div ref={popup} className="absolute inset-x-1.5 top-full z-40 mt-2 max-h-[min(28rem,calc(100dvh-9rem))] overflow-y-auto overscroll-contain rounded-card bg-surface p-1.5 shadow-lift motion-pop sm:right-auto sm:w-[min(30rem,calc(100%-0.75rem))]">
          {options.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Units and traits on these boards" className="m-0 flex list-none flex-col gap-1 p-0">
              {PICK_KEYS.map((kind) =>
                found[kind].length > 0 ? (
                  <li key={kind} role="presentation">
                    <p id={`${id}-${kind}`} role="presentation" className="m-0 px-3 pt-1.5 pb-1 text-xs font-bold tracking-wide text-ink-muted uppercase">
                      {GROUP_WORDS[kind]}
                    </p>
                    <ul role="group" aria-labelledby={`${id}-${kind}`} className="m-0 flex list-none flex-col gap-0.5 p-0">
                      {found[kind].map((s) => {
                        index++;
                        const i = index;
                        return (
                          <li
                            key={s.name}
                            id={optionId(i)}
                            role="option"
                            aria-selected={i === active}
                            onPointerDown={(e) => e.preventDefault()}
                            onPointerMove={() => setActive(i)}
                            onClick={() => pick(s)}
                            className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2.5 py-1 text-base text-ink ${i === active ? "bg-raised" : ""}`}
                          >
                            <PickIcon kind={kind} name={s.name} face={s.face} />
                            <span className="min-w-0 flex-1 truncate font-bold">{s.name}</span>
                            <span className="tabular shrink-0 text-sm text-ink-muted">{count(s.count)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <p aria-hidden="true" className="m-0 px-3 py-2.5 text-base text-ink-muted">
              {alreadyPicked.length ? (
                <>
                  <strong className="font-bold text-ink">{alreadyPicked.join(", ")}</strong> {alreadyPicked.length === 1 ? "is" : "are"} already picked. Remove a chip below to change it.
                </>
              ) : (
                <>
                  No unit or trait called <strong className="font-bold break-words text-ink">“{typed}”</strong> on these {noun[1]}. The search still looks for it in their names and play styles.
                </>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
