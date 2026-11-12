"use client";

import { useState } from "react";
import { listWords } from "@/lib/quizzes/makers";
import { Stage } from "./Stage";

type Job = { id: string; name: string; does: string; wants: string[] };

/**
 * The six unit jobs and the stats each one wants from items. General
 * teaching text only: no units are named (this set's data does not give
 * every unit a class, so there are no examples).
 */
const JOBS: Job[] = [
  { id: "tank", name: "Tank", does: "Stands in front and takes the hits.", wants: ["Health", "Armor", "Magic resist"] },
  {
    id: "fighter",
    name: "Fighter",
    does: "Fights up close and needs to last.",
    wants: ["Some damage", "Healing", "Shields"],
  },
  { id: "assassin", name: "Assassin", does: "Deals a quick burst of damage.", wants: ["Burst damage", "Critical strikes"] },
  { id: "marksman", name: "Marksman", does: "Attacks from range, hit after hit.", wants: ["Attack damage", "Attack speed"] },
  { id: "caster", name: "Caster", does: "Wins fights with its ability.", wants: ["Ability power", "Mana"] },
  {
    id: "specialist",
    name: "Specialist",
    does: "Does something unusual.",
    wants: ["Read its ability"],
  },
];

export function ClassWants({ alt }: { alt: string }) {
  const [picked, setPicked] = useState<string>("tank");
  const job = JOBS.find((j) => j.id === picked) ?? JOBS[0];

  return (
    <Stage
      alt={alt}
      caption={
        <>
          <strong>{job.name}:</strong> {job.does}{" "}
          {job.id === "specialist"
            ? "Read its ability to see which stats help."
            : `It wants ${listWords(job.wants.map((w) => w.toLowerCase()))}.`} The first word on
          the card adds one more: Attack means attack damage items, Magic means ability power items.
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
    </Stage>
  );
}
