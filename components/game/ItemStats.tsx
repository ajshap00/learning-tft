import type { ComponentType } from "react";
import { statText, statWord } from "@/lib/sets/catalog";
import type { ItemStat } from "@/lib/sets/lookup";
import {
  AbilityPowerIcon,
  ArmorIcon,
  AttackDamageIcon,
  AttackSpeedIcon,
  CritChanceIcon,
  DamageAmpIcon,
  HealthIcon,
  MagicResistIcon,
  ManaIcon,
  OmnivampIcon,
} from "./icons";

/** Each stat's glyph and colour (attack and magic match the unit card's scaling words). */
export const STAT_ICONS: Record<string, { Icon: ComponentType<{ size?: number; className?: string }>; tone: string }> = {
  AD: { Icon: AttackDamageIcon, tone: "text-attack" },
  AP: { Icon: AbilityPowerIcon, tone: "text-magic" },
  AS: { Icon: AttackSpeedIcon, tone: "text-attack" },
  CritChance: { Icon: CritChanceIcon, tone: "text-attack" },
  Armor: { Icon: ArmorIcon, tone: "text-accent" },
  MagicResist: { Icon: MagicResistIcon, tone: "text-sky" },
  Health: { Icon: HealthIcon, tone: "text-correct" },
  ManaRegen: { Icon: ManaIcon, tone: "text-sky" },
  Omnivamp: { Icon: OmnivampIcon, tone: "text-correct" },
  DamageAmp: { Icon: DamageAmpIcon, tone: "text-attack" },
};

/**
 * The stats an item gives as a wrapping row of glyph + value ("+35%"), the
 * stat's name spoken with the value and shown as a plain tooltip. A stat
 * without a glyph falls back to its words ("+35% attack damage"). Every item
 * stat on the site is drawn here, so none is formatted by hand.
 */
export function ItemStats({ stats, size = 15, className = "" }: { stats: readonly ItemStat[]; size?: number; className?: string }) {
  if (stats.length === 0) return null;
  return (
    <ul className={`m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0 text-sm font-semibold text-ink tabular ${className}`}>
      {stats.map((stat) => {
        const text = statText(stat);
        if (!text) return null;
        const icon = STAT_ICONS[stat.key];
        const word = statWord(stat.key) ?? "";
        const value = text.slice(0, text.length - word.length).trim();
        return (
          <li key={stat.key} className="flex items-center gap-1 whitespace-nowrap" title={icon ? word.charAt(0).toUpperCase() + word.slice(1) : undefined}>
            {icon ? (
              <>
                <icon.Icon size={size} className={`shrink-0 ${icon.tone}`} />
                <span aria-hidden="true">{value}</span>
                <span className="sr-only">{text}</span>
              </>
            ) : (
              text
            )}
          </li>
        );
      })}
    </ul>
  );
}
