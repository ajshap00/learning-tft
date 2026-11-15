import type { ReactNode } from "react";
import { ShopOddsTable, bestLevelIndex } from "@/components/game/ShopOddsTable";
import { LossTable } from "@/components/guide/LossTable";
import { SectionKind } from "@/components/guide/ReferenceTags";
import { SellTable } from "@/components/guide/SellTable";
import rules from "@/data/rules.json";
import { xpToNextLevel } from "@/lib/game/sandbox";
import type { Levelling } from "@/lib/levelling";

const COLUMNS = [
  { key: "winning", label: "Winning a lot" },
  { key: "mixed", label: "Mixed results" },
  { key: "losing", label: "Losing a lot" },
] as const;

const percent = (share: number | undefined) => Math.round((share ?? 0) * 100);

/**
 * The cheat sheet's "When to level up": a rough timing table from a
 * guide's rules of thumb (data/levelling.json, labelled as such), the reroll
 * plans, and the shop odds from the set's own game files beside it. The
 * sentence about the odds is built from those files, so it follows the set.
 */
export function LevelGuide({
  levelling,
  odds,
  aside,
  learn,
  oddsTag,
  setNumber,
}: {
  levelling: Levelling;
  odds: number[][] | null;
  /** The current set (lib/sets currentPatch), filled into the page note's {{set}}. */
  setNumber: number;
  /** Set to the right of the heading (what the section is about). */
  aside?: ReactNode;
  /** A "Learn it" link under the intro. */
  learn?: ReactNode;
  /** Beside the shop odds heading: the odds are this set's (the rest of the section holds for every set). */
  oddsTag?: ReactNode;
}) {
  const oddsLine = odds ? oddsSentence(odds) : null;

  return (
    <section id="levels" aria-labelledby="levels-heading" className="mt-16 scroll-mt-20">
      <SectionKind kind="quick" />
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="levels-heading" className="text-2xl sm:text-3xl">
          When to level up
        </h2>
        {aside}
      </div>
      <p className="mt-2 max-w-prose text-base text-ink-muted">
        Find your level, then read across to how your game is going. When you&apos;re winning a lot, you can level a
        little earlier to keep the streak going. When you&apos;re losing a lot, keep the streak gold while your health
        allows, then spend a round earlier than everyone else in stage 4, or sooner if your health drops, because you
        need to win most of those fights to catch up. On a reroll plan, stay at your chosen level until your 3-star
        units are done or you settle for 2-stars, or until your plan&apos;s round to level comes (where its line
        below names one), and level sooner if your health gets low.
      </p>
      {learn}
      <ul className="mt-4 grid max-w-prose list-none gap-2 p-0 text-base">
        <li className="rounded-control bg-surface px-4 py-2.5 shadow-card">
          <span className="font-extrabold text-accent">Hold</span> in stages 2 and 3 while you&apos;re healthy and on
          pace: saving toward {rules.maxInterestGold} gold pays the most interest and pays for your big roll later.
        </li>
        <li className="rounded-control bg-surface px-4 py-2.5 shadow-card">
          <span className="font-extrabold text-accent">Level</span> when your next level is due, even if it takes you
          below {rules.maxInterestGold}. From stage 5, level when one more unit helps your board more than an upgrade
          would.
        </li>
        <li className="rounded-control bg-surface px-4 py-2.5 shadow-card">
          <span className="font-extrabold text-accent">Roll</span> when your health is low; at your plan&apos;s level on
          a reroll plan, only the gold above {rules.maxInterestGold} while you&apos;re healthy; at level 8 for a 4-cost
          carry, or 9 for a 5-cost carry; or a roll or two for pairs of units you&apos;ll keep, or to keep a strong
          win streak.
        </li>
      </ul>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="text-xl">About when, in a normal game</h3>
          <p className="mt-1 text-sm text-ink-muted">
            4-2 means stage 4, round 2. These are about when, not exact: it depends on your gold and health.
          </p>
          <div className="mt-3 rounded-card bg-surface p-2 shadow-card sm:p-3">
            <table className="w-full border-collapse text-center text-sm tabular sm:text-base">
              <caption className="sr-only">
                About which round to reach each level, by how the game is going. A rough guide, not a rule.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="px-1 py-2 text-left font-bold text-ink-muted">
                    Level
                  </th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} scope="col" className="px-1 py-2 font-bold text-ink-muted">
                      {c.label}
                    </th>
                  ))}
                  <th scope="col" className="px-1 py-2 font-bold text-ink-muted">
                    XP needed
                  </th>
                </tr>
              </thead>
              <tbody>
                {levelling.normal.map((row) => (
                  <tr key={row.level} className="border-t border-line">
                    <th scope="row" className="px-1 py-2 text-left font-display text-lg text-accent">
                      {row.level}
                    </th>
                    {COLUMNS.map((c) => (
                      <td key={c.key} className="px-1 py-2">
                        {row[c.key]}
                      </td>
                    ))}
                    <td className="px-1 py-2 text-ink-muted">{xpToNextLevel(row.level - 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-ink-muted">{xpLine(levelling)}</p>

          <h3 className="mt-6 text-xl">Reroll plans</h3>
          <p className="mt-1 text-sm text-ink-muted">
            Staying at a low level to get cheap units to 3 stars. While you&apos;re healthy, roll only the gold above{" "}
            {rules.maxInterestGold}; roll down when your health gets low, or when the plan&apos;s window is closing and
            your carry is still 1-star.
          </p>
          <ul className="mt-3 grid list-none gap-2 p-0">
            {levelling.reroll.map((plan) => (
              <li key={plan.cost} className="flex gap-3 rounded-control bg-surface p-3 shadow-card">
                <span className="flex w-14 shrink-0 flex-col items-center justify-center rounded-control bg-sunken py-1">
                  <span className="text-xs text-ink-muted">level</span>
                  <span className="font-display text-xl text-accent">{plan.stayAt}</span>
                </span>
                <span className="text-base">
                  <span className="font-extrabold">3-star {plan.cost}-cost units.</span> {plan.when}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-muted">{levelling.pageNote.replaceAll("{{set}}", String(setNumber))}</p>
          {/* Here rather than beside the shop odds, so the two columns end close together on a wide screen. */}
          <div className="mt-8">
            <SellTable />
          </div>
        </div>

        <div className="grid content-start gap-8">
          {odds && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-xl">Shop odds by level</h3>
                {oddsTag}
              </div>
              <p className="mt-1 max-w-prose text-sm text-ink-muted">
                {oddsLine}
              </p>
              <div className="mt-3">
                <ShopOddsTable levels={odds} cost={null} />
              </div>
            </div>
          )}
          <LossTable />
        </div>
      </div>
    </section>
  );
}

/** Why each level suits one cost band, in numbers from the saved odds. */
export function oddsSentence(odds: number[][]): string {
  const parts: string[] = [];
  for (const cost of [2, 3]) {
    const best = bestLevelIndex(odds, cost);
    if (percent(odds[best]?.[cost - 1]) > 0) {
      parts.push(`${cost}-cost units are most common at level ${best + 1} (${percent(odds[best][cost - 1])}%)`);
    }
  }
  const lead = parts.length
    ? `Each level suits one cost best: ${parts.join(" and ")}, which is where reroll plans for them sit`
    : "Each level suits one cost best";
  const eight = odds[7]?.[3];
  return eight
    ? `${lead}; at level 8, 4-cost units fill ${percent(eight)}% of the shop, which is why fast 8 plans wait for it before rolling.`
    : `${lead}.`;
}

/**
 * The experience needed for the levels the table leaves out, from data/rules.json:
 * "XP needed is the experience from the level before. Level 2 takes 2 (given after the first round), ..."
 */
function xpLine(levelling: Levelling): string {
  const shown = new Set(levelling.normal.map((row) => row.level));
  const others = Array.from({ length: rules.maxLevel - 1 }, (_, i) => i + 2).filter((level) => !shown.has(level));
  const list = others.map((level) => `level ${level} takes ${xpToNextLevel(level - 1)}${level === 2 ? " (given after the first round)" : ""}`);
  const tail = list.length ? ` Of the others, ${list.slice(0, -1).join(", ")}${list.length > 1 ? " and " : ""}${list[list.length - 1]}.` : "";
  return `XP needed is the experience from the level before, for this set.${tail}`;
}
