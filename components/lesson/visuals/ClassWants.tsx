"use client";

import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { listWords } from "@/lib/quizzes/makers";
import type { ItemView } from "@/lib/sets/catalog";
import { Stage } from "./Stage";

/** `stats` are the saved stat words (lib/sets/catalog STAT_WORDS) that suit the job. */
type Job = { id: string; name: string; does: string; wants: string[]; stats: string[] };

/**
 * The six unit jobs and the stats each one wants from items, then this
 * set's item parts with the stat each gives (from the saved item stats; a
 * part without one is left out). Picking a job lights up the parts that
 * suit it. General teaching text only: no units are named.
 */
const JOBS: Job[] = [
  {
    id: "tank",
    name: "Tank",
    does: "Stands in front and takes the hits.",
    wants: ["Health", "Armor", "Magic resist"],
    stats: ["health", "armor", "magic resist"],
  },
  {
    id: "fighter",
    name: "Fighter",
    does: "Fights up close and needs to last.",
    wants: ["Some damage", "Health", "Healing or shields"],
    stats: ["attack damage", "health"],
  },
  {
    id: "assassin",
    name: "Assassin",
    does: "Deals a quick burst of damage.",
    wants: ["Attack damage", "Critical strike"],
    stats: ["attack damage", "critical strike chance"],
  },
  {
    id: "marksman",
    name: "Marksman",
    does: "An attack carry: hits from range, hit after hit.",
    wants: ["Attack damage", "Attack speed", "Critical strike"],
    stats: ["attack damage", "attack speed", "critical strike chance"],
  },
  {
    id: "caster",
    name: "Caster",
    does: "A magic carry: wins fights with its ability.",
    wants: ["Ability power", "Mana"],
    stats: ["ability power", "mana"],
  },
  {
    id: "specialist",
    name: "Specialist",
    does: "Does something unusual.",
    wants: ["Read its ability"],
    stats: [],
  },
];

export function ClassWants({ alt, parts = [] }: { alt: string; parts?: ItemView[] }) {
  const [picked, setPicked] = useState<string>("tank");
  const job = JOBS.find((j) => j.id === picked) ?? JOBS[0];
  const suits = (part: ItemView) => (part.statWords ?? []).some((w) => job.stats.includes(w));
  const matching = parts.filter(suits);

  return (
    <Stage
      alt={alt}
      caption={
        <>
          <strong>{job.name}:</strong> {job.does}{" "}
          {job.id === "specialist"
            ? "Read its ability to see which stats help."
            : `It wants ${listWords(job.wants.map((w) => w.toLowerCase()))}.`}
          {parts.length > 0 &&
            (matching.length > 0
              ? ` Parts that suit it: ${listWords(matching.map((p) => p.name))}.`
              : " No single part suits it, so read its card.")}
        </>
      }
    >
      <div role="group" aria-label="Unit jobs" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {JOBS.map((j) => {
          const on = j.id === picked;
          return (
            <button
              key={j.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(j.id)}
              className={`flex min-h-20 cursor-pointer flex-col items-start justify-center gap-1 rounded-control p-3 text-left transition-[background-color,transform] duration-150 ${
                on ? "-translate-y-0.5 bg-raised ring-2 ring-accent" : "bg-sunken hover:bg-raised"
              }`}
            >
              <span className="text-base font-extrabold">{j.name}</span>
              <span className="text-sm leading-snug text-ink-muted">{j.wants.join(" · ")}</span>
            </button>
          );
        })}
      </div>
      {parts.length > 0 && (
        <>
          <h3 className="mt-5 text-base font-bold text-ink-muted">This set&apos;s item parts and the stat each gives</h3>
          <ul className="mt-2 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
            {parts.map((part) => {
              const on = suits(part);
              return (
                <li
                  key={part.id}
                  className={`flex min-h-14 items-center gap-2 rounded-control p-2 transition-[opacity,background-color] duration-200 ${
                    on ? "bg-raised ring-2 ring-accent" : "bg-sunken opacity-60"
                  }`}
                >
                  <ItemIcon item={part} size={36} focusable className="shrink-0 rounded-md" />
                  <span className="min-w-0 text-sm leading-tight">
                    <span className="block font-bold break-words">{part.name}</span>
                    <span className="block text-ink-muted">{listWords(part.statWords ?? [])}</span>
                    {on && <span className="sr-only">Suits a {job.name.toLowerCase()}.</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Stage>
  );
}
