"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { isInnerAnchor, tabForHash, TAB_HASH, type ProfileTab } from "@/lib/player/profile-view";

type TabsState = {
  /** null until the server says whether this player is an invited tester (the tab bar or `TabsOff` streams in). */
  tester: boolean | null;
  setTester: (tester: boolean) => void;
  active: ProfileTab;
  /** The tab a link's hash asked for, kept until the tester answer arrives. */
  wanted: ProfileTab;
  choose: (tab: ProfileTab) => void;
};

const Tabs = createContext<TabsState | null>(null);

function useTabs(): TabsState {
  const state = useContext(Tabs);
  if (!state) throw new Error("Profile tabs used outside ProfileTabs");
  return state;
}

const tabId = (tab: ProfileTab) => `profile-tab-${tab}`;
const panelId = (tab: ProfileTab) => `profile-panel-${tab}`;

/**
 * The Profile page's two tabs, Learning and Your games, around the page's
 * server-rendered parts. The selected tab lives in the URL hash ("#learning",
 * "#games"), so it survives a refresh; older anchors inside a tab
 * ("#report-heading") open that tab and scroll to the anchor. Whether there
 * is a games tab at all is only known once the session is read, inside the
 * page's Suspense: `ProfileTabBar` (testers) or `TabsOff` (everyone else)
 * reports it. Until then, and for anyone who is not a tester, only Learning
 * shows.
 */
export function ProfileTabs({ children }: { children: ReactNode }) {
  const [tester, setTesterState] = useState<boolean | null>(null);
  const [wanted, setWanted] = useState<ProfileTab>("learning");
  const pendingAnchor = useRef<string | null>(null);

  // Read the hash on load and whenever it changes (a link inside the page, back and forward).
  useEffect(() => {
    const read = () => {
      const { hash } = window.location;
      setWanted(tabForHash(hash, true));
      pendingAnchor.current = isInnerAnchor(hash) ? hash.slice(1) : null;
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const active: ProfileTab = tester ? wanted : "learning";

  // Once the tab is showing, bring an anchor inside it into view (the browser could not while it was hidden).
  useEffect(() => {
    const anchor = pendingAnchor.current;
    if (tester === null || !anchor) return;
    const target = document.getElementById(anchor);
    if (target && !target.closest("[hidden]")) {
      pendingAnchor.current = null;
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    }
  }, [tester, active]);

  const setTester = useCallback((value: boolean) => setTesterState(value), []);
  const choose = useCallback((tab: ProfileTab) => {
    setWanted(tab);
    pendingAnchor.current = null;
    // Replace, not push: switching tabs is not a page to go back through, and no jump to an element.
    window.history.replaceState(window.history.state, "", `#${TAB_HASH[tab]}`);
  }, []);

  return <Tabs.Provider value={{ tester, setTester, active, wanted, choose }}>{children}</Tabs.Provider>;
}

const TAB_LABELS: Record<ProfileTab, string> = { learning: "Learning", games: "Your games" };
const ORDER: ProfileTab[] = ["learning", "games"];

/** The tab switch, for invited testers only: a sunken track with the chosen tab raised. Arrow keys move between tabs. */
export function ProfileTabBar() {
  const { setTester, active, choose } = useTabs();
  const refs = useRef<Partial<Record<ProfileTab, HTMLButtonElement | null>>>({});
  useEffect(() => setTester(true), [setTester]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const i = ORDER.indexOf(active);
    const next =
      event.key === "ArrowRight" ? ORDER[(i + 1) % ORDER.length]
      : event.key === "ArrowLeft" ? ORDER[(i + ORDER.length - 1) % ORDER.length]
      : event.key === "Home" ? ORDER[0]
      : event.key === "End" ? ORDER[ORDER.length - 1]
      : null;
    if (!next) return;
    event.preventDefault();
    choose(next);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label="My progress" className="mt-6 inline-flex w-full rounded-control bg-sunken p-1 ring-1 ring-line sm:w-auto">
      {ORDER.map((tab) => {
        const selected = tab === active;
        return (
          <button
            key={tab}
            ref={(el) => {
              refs.current[tab] = el;
            }}
            type="button"
            role="tab"
            id={tabId(tab)}
            aria-selected={selected}
            aria-controls={panelId(tab)}
            tabIndex={selected ? 0 : -1}
            onClick={() => choose(tab)}
            onKeyDown={onKeyDown}
            className={`min-h-11 flex-1 cursor-pointer rounded-[0.625rem] px-5 text-body font-bold transition-[background-color,color,box-shadow] duration-fast ease-snap sm:flex-none ${
              selected ? "bg-raised text-ink shadow-card" : "bg-transparent text-ink-muted hover:text-ink"
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        );
      })}
    </div>
  );
}

/** Rendered instead of the tab bar for anyone who is not an invited tester: Learning only, whatever the hash says. */
export function TabsOff() {
  const { setTester } = useTabs();
  useEffect(() => setTester(false), [setTester]);
  return null;
}

/**
 * One tab's content. Hidden (never unmounted) while another tab is chosen, so
 * what the player opened or loaded there (more games, an open lobby, a sync
 * message) is still there when they come back; it fades in when shown.
 * Learning shows until the tester answer arrives, unless the hash asked for
 * the games tab (so a refresh on "#games" doesn't flash Learning first).
 */
export function ProfileTabPanel({ tab, children }: { tab: ProfileTab; children: ReactNode }) {
  const { tester, active, wanted } = useTabs();
  const shown = tab === "learning" ? (tester === null ? wanted === "learning" : active === "learning") : tester === true && active === "games";
  return (
    <div
      role={tester ? "tabpanel" : undefined}
      id={panelId(tab)}
      aria-labelledby={tester ? tabId(tab) : undefined}
      hidden={!shown}
      className="transition-[opacity,translate] duration-base ease-snap starting:translate-y-1.5 starting:opacity-0"
    >
      {children}
    </div>
  );
}
