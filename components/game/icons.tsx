// Small original glyphs for the game-screen picture (stage tracker, shop
// panel, player list). Drawn here in simple strokes and shapes, not traced
// from the game's art. Decorative: the picture's parts are named in text.
import type { ReactNode } from "react";
import { QuestionIcon } from "@/components/lesson/icons";
import type { RoundKind } from "@/lib/game/stage-rounds";

type GlyphProps = { size?: number; className?: string };

function Glyph({ size = 16, className, children, fill = false }: GlyphProps & { children: ReactNode; fill?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

/** Two crossed swords: a fight against another player. */
export function SwordsIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M4 4l11 11M15 15l-2 2M15 15l2-2M16.5 16.5l3 3" />
      <path d="M20 4L9 15M9 15l2 2M9 15l-2-2M7.5 16.5l-3 3" />
    </Glyph>
  );
}

/** A wheel with spokes: the carousel, where everyone picks a unit in turn. */
export function CarouselIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </Glyph>
  );
}

/** A faceted diamond: the monster round at the end of a stage. */
export function MonsterIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 2.8l8 9.2-8 9.2-8-9.2z" />
      <path d="M12 7.5l3.8 4.5-3.8 4.5-3.8-4.5z" />
    </Glyph>
  );
}

/** A four-point spark in a ring: a round that also offers an augment. */
export function AugmentIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 4.5c.6 4.2 3.3 6.9 7.5 7.5-4.2.6-6.9 3.3-7.5 7.5-.6-4.2-3.3-6.9-7.5-7.5 4.2-.6 6.9-3.3 7.5-7.5z" />
    </Glyph>
  );
}

/** The right glyph for a round in the stage tracker. */
export function RoundIcon({ kind, ...props }: GlyphProps & { kind: RoundKind }) {
  if (kind === "carousel") return <CarouselIcon {...props} />;
  if (kind === "monster") return <MonsterIcon {...props} />;
  if (kind === "augment") return <AugmentIcon {...props} />;
  // The opening encounter: a random event, so a question mark.
  if (kind === "encounter") return <QuestionIcon size={props.size ?? 16} className={props.className} />;
  return <SwordsIcon {...props} />;
}

/** A little figure: the tactician, beside the stage number. */
export function TacticianIcon(props: GlyphProps) {
  return (
    <Glyph {...props} fill>
      <circle cx="12" cy="7" r="3.6" />
      <path d="M5 20.5c0-4.4 3-7.5 7-7.5s7 3.1 7 7.5z" />
    </Glyph>
  );
}

export function ClockIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Glyph>
  );
}

export function CaretUpIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M6 15l6-6 6 6" />
    </Glyph>
  );
}

/** A rounded helmet: the team-size mark on the board. */
export function HelmetIcon(props: GlyphProps) {
  return (
    <Glyph {...props} fill>
      <path d="M12 2.5c-5.2 0-9 3.9-9 9.2V20h5.5v-5.5H6.8v-2.2h10.4v2.2h-1.7V20H21v-8.3c0-5.3-3.8-9.2-9-9.2zM10.6 14.5h2.8V20h-2.8z" />
    </Glyph>
  );
}

/** A flame: the win or loss streak. */
export function FlameIcon(props: GlyphProps) {
  return (
    <Glyph {...props} fill>
      <path d="M12.5 2.5c.6 3.4-1.4 5-3 6.8-1.6 1.8-3 3.6-3 6.2 0 3.6 2.6 6 5.5 6s5.5-2.4 5.5-6c0-2.6-1.2-4.2-2.2-5.6-.3 1.4-1 2.4-2 2.8.6-3.6-.4-7.6-.8-10.2z" />
    </Glyph>
  );
}

/** Two chevrons pointing up: buy experience. */
export function ChevronsUpIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M5 13l7-7 7 7M5 19l7-7 7 7" />
    </Glyph>
  );
}

/** A circular arrow: refresh the shop. */
export function RerollIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M19.5 3.8v4.6h-4.6" />
    </Glyph>
  );
}

/**
 * The shape beside each cost in the shop odds strip, so the costs differ by
 * shape as well as colour: circle (1), square (2), triangle (3), diamond (4),
 * pentagon (5). Colour comes from the caller.
 */
export function CostShape({ cost, size = 10, className }: GlyphProps & { cost: number }) {
  const shapes: Record<number, ReactNode> = {
    1: <circle cx="12" cy="12" r="8" />,
    2: <rect x="5" y="5" width="14" height="14" rx="2" />,
    3: <path d="M12 3.5l9 16H3z" />,
    4: <path d="M12 2.5l9 9.5-9 9.5-9-9.5z" />,
    5: <path d="M12 2.5l9.5 7-3.6 11H6.1L2.5 9.5z" />,
  };
  return (
    <Glyph size={size} className={className} fill>
      {shapes[cost] ?? shapes[1]}
    </Glyph>
  );
}

/*
 * Stat glyphs for item stats (components/game/ItemStats). Drawn here, one per
 * stat an item can give; the stat's name is spoken and shown as a tooltip by
 * the caller.
 */

/** A blade: attack damage. */
export function AttackDamageIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M19 5l-9.5 9.5M19 5v4M19 5h-4M7 13l4 4M5.5 18.5l3-3" />
    </Glyph>
  );
}

/** A four-point sparkle: ability power. */
export function AbilityPowerIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z" />
      <path d="M19 17v4M17 19h4" />
    </Glyph>
  );
}

/** Two chevrons pointing on: attack speed. */
export function AttackSpeedIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M5 6l6 6-6 6M12 6l6 6-6 6" />
    </Glyph>
  );
}

/** A crosshair: critical strike chance. */
export function CritChanceIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
    </Glyph>
  );
}

/** A shield: armor. */
export function ArmorIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
    </Glyph>
  );
}

/** A shield with a star inside: magic resist. */
export function MagicResistIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      <path d="M12 8.5l1 2.3 2.5.2-1.9 1.6.6 2.4-2.2-1.3-2.2 1.3.6-2.4-1.9-1.6 2.5-.2z" strokeWidth={1.6} />
    </Glyph>
  );
}

/** A heart: health. */
export function HealthIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </Glyph>
  );
}

/** A drop: mana regen. */
export function ManaIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3c3.5 4.5 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.5 12 3z" />
    </Glyph>
  );
}

/** A heart with a plus: omnivamp (healing from damage dealt). */
export function OmnivampIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      <path d="M12 9.5v5M9.5 12h5" strokeWidth={1.8} />
    </Glyph>
  );
}

/** An arrow rising from a bar: damage amp. */
export function DamageAmpIcon(props: GlyphProps) {
  return (
    <Glyph {...props}>
      <path d="M12 19V5M6 11l6-6 6 6M5 21h14" />
    </Glyph>
  );
}
