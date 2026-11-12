"use client";

import { useState, type ReactNode } from "react";
import { ROLE_ESTIMATE_ACCURACY } from "@/config/roles";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { JOB_PLACE, type RoleChart as Chart } from "@/lib/lessons/role-chart";
import type { RoleDamage, RoleJob } from "@/lib/sets/roles";
import { Stage } from "./Stage";

const DAMAGE: { id: RoleDamage; name: string; does: string; tone: string }[] = [
  { id: "attack", name: "Attack", does: "Attack damage makes it stronger.", tone: "text-retry" },
  { id: "magic", name: "Magic", does: "Ability power makes it stronger.", tone: "text-sky" },
  { id: "hybrid", name: "Hybrid", does: "Both attack damage and ability power help.", tone: "text-correct" },
];

const JOB_NAME: Record<RoleJob, string> = {
  tank: "Tank",
  fighter: "Fighter",
  marksman: "Marksman",
  caster: "Caster",
  assassin: "Assassin",
  specialist: "Specialist",
};

/** Plain words for a job when the game's rule text was not downloaded. No numbers. */
const FALLBACK_RULE: Record<RoleJob, string[]> = {
  tank: ["Gains a little mana per attack.", "Gains mana from taking damage.", "More likely to be targeted."],
  fighter: ["Gains mana per attack.", "Gets a small fighting bonus."],
  marksman: ["Gains mana per attack."],
  caster: ["Gains less mana per attack.", "Gains mana over time."],
  assassin: ["Gains mana per attack.", "Takes less damage from enemies it is not hitting."],
  specialist: ["Gains its mana in its own way."],
};

/**
 * The set's unit roles as a chart: switch the damage type, then each job's
 * row shows its rule from the game files (how it gains mana, its extra
 * effect) and the set's units with that role, cheapest first, in cost
 * colours. Picking a job lights up where it normally stands on a small
 * board. Built from set data; units the files give no role are left out.
 */
export function RoleChart({ alt, chart }: { alt: string; chart: Chart | null }) {
  const [damage, setDamage] = useState<RoleDamage>("attack");
  const [picked, setPicked] = useState<RoleJob>("tank");

  if (!chart) {
    return (
      <Stage alt={alt}>
        <p className="text-base text-ink-muted">{alt}</p>
      </Stage>
    );
  }

  // The Hybrid tab shows only when some unit in the set is hybrid.
  const tabs = DAMAGE.filter((d) => d.id !== "hybrid" || chart.rows.some((r) => r.units.hybrid.length > 0));
  const total = chart.game + chart.estimated + chart.unknown;
  const kind = tabs.find((d) => d.id === damage) ?? tabs[0];
  const row = chart.rows.find((r) => r.job === picked) ?? chart.rows[0];
  const rule = row.rule ?? FALLBACK_RULE[row.job];
  const place = JOB_PLACE[row.job];

  return (
    <Stage
      alt={alt}
      picture="Picture of the game · roles from set data"
      caption={
        <>
          <strong>
            {kind.name} {JOB_NAME[row.job]}:
          </strong>{" "}
          {rule.join(" ")} It stands {place.words}. {kind.does}
        </>
      }
    >
      <div role="group" aria-label="Damage type" className="flex flex-wrap gap-2">
        {tabs.map((d) => {
          const on = d.id === damage;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => setDamage(d.id)}
              className={`min-h-11 cursor-pointer rounded-control px-4 py-2 text-base font-extrabold transition-[background-color,transform] duration-150 motion-reduce:transition-none ${
                on ? `-translate-y-0.5 bg-raised ring-2 ring-accent ${d.tone}` : "bg-sunken text-ink-muted hover:bg-raised"
              }`}
            >
              {d.name}
            </button>
          );
        })}
      </div>

      <div className="@container mt-4">
        <div className="arena flex flex-col items-center gap-3 rounded-control p-3 @md:flex-row">
          <div className="w-full max-w-56 shrink-0">
            <p className="m-0 text-center text-xs font-bold text-primary">Enemy side</p>
            <MiniBoard spaces={place.spaces} label={`Your board. A ${JOB_NAME[row.job].toLowerCase()} stands ${place.words}.`} />
            <p className="m-0 mt-1 text-center text-xs font-bold text-ink-muted">Your side</p>
          </div>
          <p className="m-0 text-base leading-snug">
            <strong>
              {kind.name} {JOB_NAME[row.job]}
            </strong>{" "}
            stands {place.words}.
          </p>
        </div>

        <ul className="m-0 mt-3 grid list-none gap-2 p-0" aria-label={`${kind.name} roles in this set`}>
          {chart.rows.map((r) => {
            const on = r.job === picked;
            const units = r.units[kind.id];
            const name = `${kind.name} ${JOB_NAME[r.job]}`;
            return (
              <li
                key={r.job}
                className={`grid gap-2 rounded-control p-2 transition-[background-color,box-shadow] duration-150 motion-reduce:transition-none @md:grid-cols-[12rem_minmax(0,1fr)] @md:items-center ${
                  on ? "bg-raised ring-2 ring-accent" : "bg-sunken"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(r.job)}
                  className="flex min-h-12 cursor-pointer items-start gap-2 rounded-control p-1 text-left"
                >
                  <span aria-hidden="true" className={`mt-0.5 shrink-0 ${on ? kind.tone : "text-ink-muted"}`}>
                    {JOB_ICON[r.job]}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base leading-tight font-extrabold">{name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-ink-muted">{(r.rule ?? FALLBACK_RULE[r.job]).join(" ")}</span>
                  </span>
                </button>
                {units.length > 0 ? (
                  <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={`${name} units, cheapest first`}>
                    {units.map((unit) => (
                      <li key={unit.id}>
                        <HoverCard
                          card={
                            <>
                              <UnitInfo unit={unit} />
                              {unit.role?.estimated && (
                                <p className="m-0 mt-2 text-xs text-ink-muted">Estimated role: the game&apos;s files name none for this unit.</p>
                              )}
                            </>
                          }
                          focusable
                          label={`${unit.name}, costs ${unit.cost}${unit.role?.estimated ? ", estimated role" : ""}`}
                          className="relative rounded-sm"
                        >
                          <UnitPortrait unit={unit} sizes="80px" edge className="size-10 rounded-sm" />
                          {unit.role?.estimated && (
                            <span aria-hidden="true" className="absolute -right-1 -bottom-1 rounded-sm bg-game-deep px-0.5 text-[12px] leading-none font-bold text-ink">
                              est.
                            </span>
                          )}
                        </HoverCard>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 px-1 text-xs text-ink-muted">No {name.toLowerCase()} units in this set&apos;s files.</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {chart.estimated + chart.unknown > 0 && (
        <p className="m-0 mt-3 text-xs text-ink-muted">
          The game&apos;s files name a role for {chart.game} of {total} units in this set.
          {chart.estimated > 0 &&
            ` The units marked est. are placed by our estimate from each unit's range, stats and ability (right about ${Math.round(
              ROLE_ESTIMATE_ACCURACY * 10,
            )} in 10 times on older sets).`}
          {chart.unknown > 0 && ` ${chart.unknown === 1 ? "One unit is" : `${chart.unknown} units are`} left out.`} Check the unit&apos;s card in the game.
        </p>
      )}
    </Stage>
  );
}

const HEX = "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)";

/** Your half of the board, 4 rows of 7 spaces (row 0 nearest the enemy), with some spaces lit. */
function MiniBoard({ spaces, label }: { spaces: [number, number][]; label: string }) {
  const lit = new Set(spaces.map(([r, c]) => `${r}-${c}`));
  const W = 100 / 7.5;
  const H = 100 / 3.25;
  return (
    <div role="img" aria-label={label} className="relative mx-auto mt-1 w-full max-w-60" style={{ aspectRatio: `7.5 / ${1.1547 * 3.25}` }}>
      {Array.from({ length: 28 }, (_, i) => {
        const r = Math.floor(i / 7);
        const c = i % 7;
        const on = lit.has(`${r}-${c}`);
        return (
          <span
            key={i}
            aria-hidden="true"
            style={{
              left: `${(c + (r % 2 ? 0.5 : 0)) * W}%`,
              top: `${r * H * 0.75}%`,
              width: `${W}%`,
              height: `${H}%`,
              clipPath: HEX,
            }}
            className={`absolute scale-90 transition-colors duration-200 motion-reduce:transition-none ${on ? "bg-accent" : "bg-ink/[0.12]"}`}
          />
        );
      })}
    </div>
  );
}

const icon = (path: ReactNode) => (
  <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);

/** Simple drawn marks for each job, our own shapes. */
const JOB_ICON: Record<RoleJob, ReactNode> = {
  tank: icon(<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />),
  fighter: icon(
    <>
      <path d="M5 19L17 7M17 7V3h4v4h-4" />
      <path d="M19 19L7 7M7 7V3H3v4h4" />
    </>,
  ),
  marksman: icon(
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </>,
  ),
  caster: icon(<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" />),
  assassin: icon(<path d="M14 4l6 6-9 9H5v-6zM4 20l3-3" />),
  specialist: icon(
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>,
  ),
};
