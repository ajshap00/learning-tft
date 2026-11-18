"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import type { GameScreen as GameScreenType } from "@/components/game/GameScreen";
import { ArrowRightIcon } from "@/components/lesson/icons";
import { badgeClass } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { SandboxKit, SandboxSetup } from "@/lib/game/sandbox";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { RISE } from "@/components/home/motion";

type Loaded = {
  Screen: ComponentType<React.ComponentProps<typeof GameScreenType>>;
  screen: DemoScreen;
  kit: SandboxKit;
  setup: SandboxSetup;
};

/**
 * The home page's practice round, loaded only when asked for. Until then it
 * shows `still` (a light picture of the game drawn on the server) with one
 * button under it. Pressing it fetches the round's code and the set's data
 * (/api/practice-round, about 1MB, which is why the page does not carry it)
 * and swaps in the cheat sheet's practice round: buy, sell, reroll, buy
 * experience, drag units and items. Made up for practice; it never reads a
 * live game. On a failed load the still stays, with a line and the link to
 * the same round on the cheat sheet.
 */
export function PracticeRound({ still }: { still: ReactNode }) {
  const [state, setState] = useState<"still" | "loading" | "failed">("still");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  async function start() {
    setState("loading");
    try {
      const [{ GameScreen }, { freePlaySetup }, data] = await Promise.all([
        import("@/components/game/GameScreen"),
        import("@/content/lessons/practice"),
        fetch("/api/practice-round").then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<{ screen: DemoScreen; kit: SandboxKit }>;
        }),
      ]);
      setLoaded({ Screen: GameScreen, screen: data.screen, kit: data.kit, setup: freePlaySetup(data.screen) });
      // The round is taller than the picture: bring its top into view and put focus there, so keyboard users land in it.
      requestAnimationFrame(() => {
        frame.current?.focus({ preventScroll: true });
        frame.current?.scrollIntoView({ block: "nearest" });
      });
    } catch {
      setState("failed");
    }
  }

  if (loaded) {
    const { Screen } = loaded;
    return (
      <div ref={frame} tabIndex={-1} aria-label="Practice round" className={`${RISE} scroll-mt-20 outline-none`}>
        <p className={`m-0 mb-3 ${badgeClass()}`}>Picture of the game</p>
        <Screen screen={loaded.screen} mode="play" kit={loaded.kit} setup={loaded.setup} seed={11} variant="reference" parts={false} />
        <p className="m-0 mt-3 text-small text-ink-muted">A picture of the game, made up for practice. It never reads a live game.</p>
      </div>
    );
  }

  return (
    <div>
      {still}
      <div className="mt-5 flex justify-center">
        <Button variant="secondary" size="lg" onClick={start} disabled={state === "loading"} className="group w-full sm:w-auto">
          {state === "loading" ? "Loading the practice round…" : "Try the practice round here"}
          {state !== "loading" && <ArrowRightIcon size={20} className="transition-transform group-hover:translate-x-1" />}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {state === "loading" ? "Loading the practice round." : ""}
      </p>
      {state === "failed" && (
        <p className="m-0 mt-3 text-small text-ink-muted">The practice round didn&apos;t load here. It is on the cheat sheet too.</p>
      )}
    </div>
  );
}
