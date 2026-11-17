"use client";

import { useState, type ReactNode } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import rules from "@/data/rules.json";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import { PART_ARRIVES_AFTER, ROUNDS, healthTrack, itemInRound, resultsOf, winsOf, type Path, type SlamExample } from "@/lib/lessons/slam-or-wait";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { Delta, TickNumber, useChange } from "./Change";
import { Scene, SceneLabel, Stage, StageButton } from "./Stage";

const PATH_WORDS: Record<Path, string> = { slam: "Slam now", wait: "Wait" };

/**
 * Two real item parts on the bench and a recommended board's carry: the
 * waited-for item is on its saved build, the slammed one a weaker item from
 * its recommended list (lib/lessons/slam-or-wait `slamFromCarry`). Choose Slam now (the parts
 * become an item on the carry this round) or Wait (the parts stay on the
 * bench until a wanted part arrives), then step through a few scripted
 * rounds: win and loss markers with example health. At the end both paths'
 * health stand side by side. Example numbers, the same every time.
 */
export function SlamOrWait({ alt, example, carry, madeUp = false }: { alt: string; example: SlamExample | null; carry: UnitView | null; madeUp?: boolean }) {
  const [path, setPath] = useState<Path | null>(null);
  const [round, setRound] = useState(0);

  if (!example) {
    return (
      <Stage alt={alt}>
        <p className="text-body text-ink-muted">This set&apos;s item recipes are not downloaded yet, so there is no example.</p>
      </Stage>
    );
  }

  const start = rules.startingHealth;
  const done = path !== null && round >= ROUNDS;
  const onUnit: ItemView | null =
    path === "slam" ? example.slammed : path === "wait" && itemInRound("wait", round) === "waited" ? example.waited : null;
  const benchParts: ItemView[] =
    path === "slam" ? [] : path === "wait" && round > PART_ARRIVES_AFTER ? [example.parts[1]] : [...example.parts];
  const health = (p: Path) => (round === 0 ? start : healthTrack(p, start)[round - 1]);

  let caption: ReactNode = (
    <>
      {example.parts[0].name} and {example.parts[1].name} make {example.slammed.name} now. Waiting for {example.arriving.name} would make{" "}
      {example.waited.name}, which suits your carry a little better. Slam now, or wait?
    </>
  );
  if (path && round === 0)
    caption =
      path === "slam" ? (
        <>{example.slammed.name} goes on your carry straight away. Press Next round.</>
      ) : (
        <>The components stay on the bench, waiting for {example.arriving.name}. Press Next round.</>
      );
  else if (path && !done) {
    const result = resultsOf(path)[round - 1];
    const arrived = path === "wait" && round === PART_ARRIVES_AFTER + 1;
    caption = (
      <>
        Round {round}: {result === "win" ? "win" : "loss"}, health {health(path)}.{" "}
        {path === "slam"
          ? "The item helps in every fight."
          : arrived
            ? `${example.arriving.name} arrived. ${example.waited.name} is built at last.`
            : "Components on the bench don't help in any fight."}
      </>
    );
  } else if (done) {
    const slamHealth = healthTrack("slam", start)[ROUNDS - 1];
    const waitHealth = healthTrack("wait", start)[ROUNDS - 1];
    caption = (
      <>
        Slamming kept {slamHealth - waitHealth} more health. Waiting ended with {example.waited.name}, a slightly better item, but it helped in fewer
        fights. An item helps only once it is on a unit.
      </>
    );
  }

  function choose(p: Path) {
    setPath(p);
    setRound(0);
  }

  return (
    <Stage
      alt={alt}
      picture={boardLabel({ madeUp }, PICTURE_WHAT.carry)}
      caption={caption}
      note="Example numbers: a made-up run of rounds, the same every time."
      controls={
        path === null ? (
          <>
            <StageButton onClick={() => choose("slam")}>Slam now</StageButton>
            <StageButton onClick={() => choose("wait")}>Wait</StageButton>
          </>
        ) : !done ? (
          <StageButton onClick={() => setRound(round + 1)}>Next round</StageButton>
        ) : (
          <>
            <StageButton onClick={() => choose(path === "slam" ? "wait" : "slam")}>Try {PATH_WORDS[path === "slam" ? "wait" : "slam"]}</StageButton>
            <StageButton tone="quiet" onClick={() => setPath(null)}>
              Start again
            </StageButton>
          </>
        )
      }
    >
      <Scene>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <SceneLabel>Bench</SceneLabel>
            <div className="mt-1 flex min-h-14 items-center gap-2">
              {benchParts.length === 0 && <span className="text-xs text-ink-muted">Empty</span>}
              {benchParts.map((part) => (
                <ItemIcon key={part.id} item={part} size={44} focusable className="rounded-md ring-1 ring-game-trim/50" />
              ))}
              {path === "wait" && round <= PART_ARRIVES_AFTER && (
                <span className="flex size-11 items-center justify-center rounded-md border-2 border-dashed border-game-slate text-center text-xs leading-tight text-ink-muted">
                  waiting
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              {carry ? (
                <UnitPortrait unit={carry} sizes="112px" edge className="size-14 rounded-sm" />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-sm bg-game-slate text-xs font-bold">Carry</span>
              )}
              <span className="-mt-2 flex gap-px" role="img" aria-label={onUnit ? `Your carry holds ${onUnit.name}` : "Your carry holds no item"}>
                {onUnit?.imageUrl ? (
                  <ItemIcon key={onUnit.id} item={onUnit} size={20} className="animate-pop rounded-[3px] ring-1 ring-paper" />
                ) : (
                  <span className="size-5 rounded-[3px] bg-game-deep ring-1 ring-game-slate" />
                )}
              </span>
            </div>
            <p className="m-0 max-w-32 text-xs text-ink-muted">
              <span className="block text-small font-bold text-ink">{carry?.name ?? "Your carry"}</span>
              {onUnit ? onUnit.name : "no item yet"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {(done ? (["slam", "wait"] as Path[]) : path ? [path] : []).map((p) => (
            <RoundRow key={p} path={p} played={done ? ROUNDS : round} health={done ? healthTrack(p, start)[ROUNDS - 1] : health(p)} />
          ))}
          {path === null && <p className="m-0 text-small text-ink-muted">Choose, then play {ROUNDS} rounds.</p>}
        </div>
      </Scene>
    </Stage>
  );
}

function RoundRow({ path, played, health }: { path: Path; played: number; health: number }) {
  const results = resultsOf(path);
  const change = useChange(health);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-small">
        <span className="font-bold">{PATH_WORDS[path]}</span>
        <span className="tabular">
          {change.delta < 0 && <Delta key={change.count} value={change.delta} className="mr-1.5" />}
          Health <TickNumber value={health} className="font-display text-lg" />
          <span className="text-xs text-ink-muted"> · {winsOf(path, played)} wins</span>
        </span>
      </div>
      <ol aria-label={`${PATH_WORDS[path]}: ${played} of ${ROUNDS} rounds played`} className="mt-1 grid list-none grid-cols-5 gap-1 p-0">
        {results.map((r, i) => {
          const shown = i < played;
          return (
            <li
              key={i}
              className={`flex h-9 items-center justify-center rounded-sm text-xs font-extrabold ${
                !shown ? "bg-game-navy text-ink-muted/50" : r === "win" ? "animate-pop bg-correct-tint text-correct" : "animate-pop bg-retry-tint text-retry"
              }`}
            >
              <span aria-hidden="true">{shown ? (r === "win" ? "W" : "L") : i + 1}</span>
              <span className="sr-only">{shown ? `Round ${i + 1}: ${r === "win" ? "win" : "loss"}` : `Round ${i + 1}: not played`}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
