"use client";

import Link from "next/link";
import { useState } from "react";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { StarMark } from "@/components/game/StarMark";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/lesson/icons";
import { Badge } from "@/components/ui/Badge";
import { Collapse } from "@/components/ui/Collapse";
import { ordinal } from "@/lib/format";
import type { LobbyPeek as LobbyPeekData } from "@/lib/matches/lobby";

type State =
  | { status: "idle" | "loading" }
  | { status: "ready"; lobby: LobbyPeekData }
  | { status: "failed"; message: string };

/**
 * "Lobby" fold on a games-list card: all eight places with each player's name
 * and first few units. Nothing is sent until the fold is opened the first
 * time, so the list stays as light as before (one small request per game the
 * player actually opens). The full lobby is on the game's page.
 */
export function LobbyPeek({ matchId }: { matchId: string }) {
  const [state, setState] = useState<State>({ status: "idle" });

  async function load() {
    setState({ status: "loading" });
    try {
      const response = await fetch(`/api/matches/${encodeURIComponent(matchId)}/lobby`);
      const body = (await response.json()) as { lobby?: LobbyPeekData; error?: { message: string } };
      if (!response.ok || !body.lobby) throw new Error(body.error?.message ?? "We couldn't load this lobby.");
      setState({ status: "ready", lobby: body.lobby });
    } catch (error) {
      setState({ status: "failed", message: error instanceof Error ? error.message : "We couldn't load this lobby." });
    }
  }

  return (
    // Above the card's stretched link (relative z-10), so opening the fold never opens the game.
    <details
      className="motion-details group/peek relative z-10 mx-4"
      onToggle={(event) => {
        if (event.currentTarget.open && (state.status === "idle" || state.status === "failed")) void load();
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 border-t border-line text-small font-bold text-ink-muted transition-colors duration-fast hover:text-ink [&::-webkit-details-marker]:hidden">
        <span>
          Lobby<span className="font-normal"> · how all 8 finished</span>
        </span>
        <span aria-hidden="true" className="transition-transform duration-base ease-snap group-open/peek:rotate-180">
          <ChevronDownIcon size={16} />
        </span>
      </summary>
      <div className="pb-3" aria-live="polite" aria-busy={state.status === "loading"}>
        {/* The players grow in when they arrive while the loading line folds away, so the card never jumps. */}
        <Collapse open={state.status !== "ready"}>
          {state.status === "failed" ? (
            <p className="m-0 text-sm text-ink-muted">
              {state.message}{" "}
              <button type="button" onClick={() => void load()} className="cursor-pointer font-bold text-primary underline underline-offset-4">
                Try again
              </button>
            </p>
          ) : (
            <p className="m-0 text-sm text-ink-muted">Loading the lobby…</p>
          )}
        </Collapse>
        <Collapse open={state.status === "ready"}>{state.status === "ready" && <Peek lobby={state.lobby} matchId={matchId} />}</Collapse>
      </div>
    </details>
  );
}

function Peek({ lobby, matchId }: { lobby: LobbyPeekData; matchId: string }) {
  return (
    <>
      {!lobby.setKnown && <p className="m-0 mb-2 text-small text-ink-muted">A set {lobby.setNumber} game: units named from Riot&apos;s record.</p>}
      <ol aria-label="Players in finishing order" className="m-0 list-none space-y-1 p-0">
        {lobby.players.map((p, i) => (
          <li
            key={`${p.placement}-${i}`}
            className={`flex min-h-9 items-center gap-2 rounded-control px-2 py-1 text-sm ${p.isYou ? "bg-accent-tint ring-1 ring-accent" : ""}`}
          >
            <span className={`w-8 shrink-0 font-display tabular ${p.placement <= 4 ? "text-correct" : "text-ink-muted"}`}>
              {ordinal(p.placement)}
            </span>
            <span className="min-w-0 flex-1 truncate font-bold">
              {p.name}
              {p.isYou && <Badge tone="accent" className="ml-1.5 align-middle">You</Badge>}
              <span className="sr-only">
                , level {p.level}. Units: {p.units.map((u) => `${u.name}${u.stars >= 2 ? ` ${u.stars}-star` : ""}`).join(", ")}
                {p.more > 0 ? ` and ${p.more} more` : ""}.
              </span>
            </span>
            <span aria-hidden="true" className="flex shrink-0 items-center gap-1">
              {p.units.map((u, j) => (
                <span key={j} className="relative w-6 shrink-0">
                  {u.portraitUrl || u.splashUrl ? (
                    // Opens the unit's card on hover or a tap; the row's words above already list the units for screen readers.
                    <UnitPortrait unit={u.unit ?? u} keyboard={false} sizes="24px" quality={75} edge={u.cost > 0} className="size-6 rounded-sm" />
                  ) : (
                    <span className="flex size-6 items-center justify-center rounded-sm bg-sunken text-micro font-bold">
                      {u.name.charAt(0)}
                    </span>
                  )}
                  {u.stars >= 2 && (
                    <span className="pointer-events-none absolute inset-x-0 -top-1 flex justify-center" style={{ fontSize: u.stars >= 3 ? 9 : 8 }}>
                      <StarMark stars={u.stars} quiet />
                    </span>
                  )}
                </span>
              ))}
              <span className="w-6 text-right text-small text-ink-muted tabular">{p.more > 0 ? `+${p.more}` : ""}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link
        href={`/matches/${matchId}#lobby`}
        className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary no-underline hover:text-ink"
      >
        See every board and item
        <ArrowRightIcon size={16} />
      </Link>
    </>
  );
}
