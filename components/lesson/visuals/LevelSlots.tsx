"use client";

import { useState } from "react";
import { HexBoard, type HexPiece } from "@/components/game/HexBoard";
import { UnitInfo } from "@/components/game/InfoCards";
import { LevelBox, OddsStrip } from "@/components/game/ShopPanel";
import { TeamSizeMark } from "@/components/game/TeamSizeMark";
import rules from "@/data/rules.json";
import { oddsPercents, shopOddsFor, xpToNextLevel } from "@/lib/game/sandbox";
import type { UnitView } from "@/lib/sets/catalog";
import { Delta, useChange } from "./Change";
import { Scene, SceneLabel, Stage, StageButton } from "./Stage";

/** Spaces filled as the level grows: the front row from the middle out, then the back row. */
const SPOTS = [
  ...[3, 2, 4, 1, 5, 0, 6].map((col) => ({ row: 0, col })),
  ...[3, 2, 4, 1, 5].map((col) => ({ row: 3, col })),
];
const FALLBACK_TOP_LEVEL = 10;

/**
 * The level box from the game's shop panel (level, experience bar, Buy XP
 * and Reroll with their costs), the shop odds for that level, and your
 * board with the team-size mark: one more unit fits for every level. Buy
 * XP works; Level up / Level down jump a whole level. Units are real ones
 * from the current set, picked by data.
 */
export function LevelSlots({ alt, levels, units = [] }: { alt: string; levels: number[][] | null; units?: UnitView[] }) {
  // The highest level is rules.maxLevel, never the number of odds rows.
  const top = levels ? Math.min(levels.length, rules.maxLevel) : FALLBACK_TOP_LEVEL;
  const [level, setLevel] = useState(3);
  const [xp, setXp] = useState(0);
  const need = xpToNextLevel(level);
  const odds = oddsPercents(shopOddsFor(level, { shopOdds: levels }));

  function jump(to: number) {
    setLevel(Math.min(top, Math.max(1, to)));
    setXp(0);
  }

  function buyXp() {
    let l = level;
    let x = xp + rules.xpPerBuy;
    while (l < top && x >= xpToNextLevel(l)) {
      x -= xpToNextLevel(l);
      l++;
    }
    setLevel(l);
    setXp(l >= top ? 0 : x);
  }

  const levelChange = useChange(level);
  const pieces: HexPiece[] = units.slice(0, Math.min(level, SPOTS.length)).map((unit, i) => ({
    ...SPOTS[i],
    unit,
    card: <UnitInfo unit={unit} />,
  }));
  const shown = odds
    .map((p, i) => ({ cost: i + 1, p }))
    .filter((o) => o.p > 0)
    .map((o) => `${o.cost}-cost ${o.p}%`)
    .join(", ");

  return (
    <Stage
      alt={alt}
      picture
      caption={`Level ${level}: up to ${level} units on the board. Buy XP costs ${rules.xpCost} gold for ${rules.xpPerBuy} experience${
        level < top ? `, and level ${level + 1} needs ${need} more` : ""
      }. Shop odds at this level: ${shown}.`}
      controls={
        <>
          <StageButton tone="quiet" onClick={() => jump(level - 1)} disabled={level <= 1}>
            Level down
          </StageButton>
          <StageButton onClick={() => jump(level + 1)} disabled={level >= top}>
            Level up
          </StageButton>
        </>
      }
    >
      <Scene>
        <SceneLabel className="mb-1 flex items-center gap-1.5 tabular">
          Units allowed on the board: {level}
          <Delta key={levelChange.count} value={levelChange.delta} />
        </SceneLabel>
        <div className="relative">
          <span className="absolute inset-x-0 top-[38%] flex justify-center">
            <TeamSizeMark fielded={pieces.length} allowed={level} />
          </span>
          <HexBoard className="relative mx-auto max-w-md" pieces={pieces} label={`Your board at level ${level}: ${pieces.length} units.`} />
        </div>
        <div className="mt-3 rounded-b-sm border-t-2 border-game-trim/60 bg-game-navy p-2.5">
          <OddsStrip percents={odds} level={level} spoken />
          <div className="mt-2 max-w-52">
            <LevelBox
              level={level}
              xpText={level >= top ? "max" : `${xp}/${need}`}
              xpShare={level >= top ? 1 : xp / need}
              xpCost={rules.xpCost}
              rerollCost={rules.rerollCost}
              onBuyXp={level < top ? buyXp : undefined}
            />
          </div>
        </div>
      </Scene>
    </Stage>
  );
}
