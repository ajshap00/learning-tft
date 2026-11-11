// Placeholder illustrations for the quick-start lessons. Abstract shapes in the
// app's own notebook style: circles, rounded squares, square grids. Nothing may
// resemble the game or the Riot client (no hexagons, no game art, no HUD look).
// Every number shown comes from data/rules.json. Static: no animation.
import type { ReactNode } from "react";
import rules from "@/data/rules.json";

type LessonVisualProps = {
  visual: string;
  alt: string;
};

type LegendItem = { swatch: ReactNode; label: string };

const LABEL = "font-sans fill-ink-muted";
const LABEL_STRONG = "font-sans fill-ink font-bold";

function Frame({
  alt,
  viewBox,
  children,
  legend,
  caption,
}: {
  alt: string;
  viewBox: string;
  children: ReactNode;
  legend?: LegendItem[];
  caption?: string;
}) {
  return (
    <figure className="m-0 rounded-card border border-line bg-surface px-4 py-5 shadow-card sm:px-6 sm:py-6">
      <div role="img" aria-label={alt}>
        <svg aria-hidden="true" viewBox={viewBox} className="mx-auto block h-auto w-full max-w-md">
          {children}
        </svg>
      </div>
      {legend && (
        <ul className="mt-4 flex list-none flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-ink-muted">
          {legend.map((item) => (
            <li key={item.label} className="inline-flex items-center gap-2">
              <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
                {item.swatch}
              </svg>
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {caption && (
        <figcaption className="mt-3 text-center text-sm text-ink-muted">{caption}</figcaption>
      )}
    </figure>
  );
}

/** Abstract player or unit token: a rounded square with a small circle on it. */
function Token({
  x,
  y,
  size,
  tone = "primary",
}: {
  x: number;
  y: number;
  size: number;
  tone?: "primary" | "muted" | "out";
}) {
  const body =
    tone === "primary"
      ? "fill-primary-tint stroke-primary"
      : tone === "muted"
        ? "fill-sunken stroke-line-strong"
        : "fill-paper stroke-line-strong";
  return (
    <g>
      <rect
        x={x - size / 2}
        y={y - size / 2}
        width={size}
        height={size}
        rx={size * 0.3}
        className={body}
        strokeWidth={2}
        strokeDasharray={tone === "out" ? "4 3" : undefined}
      />
      {tone !== "out" && (
        <circle
          cx={x}
          cy={y - size * 0.08}
          r={size * 0.18}
          className={tone === "primary" ? "fill-primary" : "fill-line-strong"}
        />
      )}
    </g>
  );
}

function Star({ x, y, r, className }: { x: number; y: number; r: number; className: string }) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    return `${(x + radius * Math.cos(angle)).toFixed(1)},${(y + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(" ");
  return <polygon points={points} className={className} strokeLinejoin="round" strokeWidth={1.5} />;
}

function Arrow({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g className="stroke-ink-muted" strokeWidth={2.5} strokeLinecap="round" fill="none">
      <path d={`M${x1} ${y}H${x2}`} />
      <path d={`M${x2 - 6} ${y - 6}L${x2} ${y}L${x2 - 6} ${y + 6}`} strokeLinejoin="round" />
    </g>
  );
}

function Plus({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}`}
      className="stroke-ink-muted"
      strokeWidth={2.5}
      strokeLinecap="round"
    />
  );
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

// ---------------------------------------------------------------------------

function HealthBars({ alt }: { alt: string }) {
  const { players, startingHealth, topPlacementCutoff } = rules;
  const cols = Math.ceil(players / 2);
  const cellW = 320 / cols;
  const jitter = [0, -5, 4, -3, 5, -4, 3, 0];
  const healths = Array.from({ length: players }, (_, i) => {
    const base = (startingHealth * 0.9 * (players - 1 - i)) / Math.max(1, players - 1);
    const value = i === players - 1 ? 0 : base + (jitter[i % jitter.length] ?? 0);
    return Math.max(0, Math.min(startingHealth, Math.round(value)));
  });

  return (
    <Frame
      alt={alt}
      viewBox="0 0 320 196"
      legend={[
        {
          swatch: <rect x="1" y="1" width="14" height="14" rx="4" className="fill-primary-tint stroke-primary" strokeWidth={1.5} />,
          label: `Top ${topPlacementCutoff}: a good game`,
        },
        {
          swatch: <rect x="1" y="5" width="14" height="6" rx="3" className="fill-primary" />,
          label: `Health, out of ${startingHealth}`,
        },
      ]}
    >
      {healths.map((health, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = cellW * col + cellW / 2;
        const top = 8 + row * 96;
        const isTop = i < topPlacementCutoff;
        const out = health <= 0;
        const barW = cellW - 22;
        return (
          <g key={i}>
            {isTop && (
              <rect
                x={cx - cellW / 2 + 4}
                y={top}
                width={cellW - 8}
                height={86}
                rx={12}
                className="fill-primary-tint/60 stroke-primary/40"
                strokeWidth={1.5}
              />
            )}
            <Token x={cx} y={top + 26} size={30} tone={out ? "out" : isTop ? "primary" : "muted"} />
            <rect x={cx - barW / 2} y={top + 50} width={barW} height={8} rx={4} className="fill-sunken stroke-line" strokeWidth={1} />
            {health > 0 && (
              <rect
                x={cx - barW / 2}
                y={top + 50}
                width={(barW * health) / startingHealth}
                height={8}
                rx={4}
                className={isTop ? "fill-primary" : "fill-ink-muted"}
              />
            )}
            <text x={cx} y={top + 76} textAnchor="middle" fontSize={12} className={isTop ? LABEL_STRONG : LABEL}>
              {out ? "out" : ordinal(i + 1)}
            </text>
          </g>
        );
      })}
    </Frame>
  );
}

type RoundKind = "player" | "monster" | "carousel";

function RoundMarker({ kind, x, y }: { kind: RoundKind; x: number; y: number }) {
  if (kind === "player") return <circle cx={x} cy={y} r={9} className="fill-primary" />;
  if (kind === "monster")
    return <rect x={x - 8.5} y={y - 8.5} width={17} height={17} rx={4} className="fill-ink-muted" />;
  return (
    <g>
      <circle cx={x} cy={y} r={8.5} className="fill-paper stroke-primary-strong" strokeWidth={2.5} />
      <circle cx={x} cy={y} r={3} className="fill-primary-strong" />
    </g>
  );
}

function StageTimeline({ alt }: { alt: string }) {
  // An illustrative opening: stage 1 is a carousel then monster rounds; later
  // stages are mostly player fights with one carousel and one monster round.
  const stages: { label: string; rounds: RoundKind[] }[] = [
    { label: "Stage 1", rounds: ["carousel", "monster", "monster", "monster"] },
    { label: "Stage 2", rounds: ["player", "player", "player", "carousel", "player", "player", "monster"] },
    { label: "Stage 3", rounds: ["player", "player", "player", "carousel", "player", "player", "monster"] },
  ];
  const startX = 92;
  const step = 32;
  return (
    <Frame
      alt={alt}
      viewBox="0 0 320 178"
      legend={[
        { swatch: <circle cx="8" cy="8" r="6.5" className="fill-primary" />, label: "Player fight" },
        { swatch: <rect x="1.5" y="1.5" width="13" height="13" rx="3" className="fill-ink-muted" />, label: "Monster round" },
        {
          swatch: (
            <g>
              <circle cx="8" cy="8" r="6" className="fill-paper stroke-primary-strong" strokeWidth={2} />
              <circle cx="8" cy="8" r="2" className="fill-primary-strong" />
            </g>
          ),
          label: "Carousel",
        },
      ]}
    >
      {stages.map((stage, s) => {
        const y = 26 + s * 58;
        const stageNumber = s + 1;
        const lastX = startX + (stage.rounds.length - 1) * step;
        return (
          <g key={stage.label}>
            <text x={4} y={y + 5} fontSize={13} className={LABEL_STRONG}>
              {stage.label}
            </text>
            <path d={`M${startX} ${y}H${lastX}`} className="stroke-line-strong" strokeWidth={2} />
            {stage.rounds.map((kind, r) => {
              const x = startX + r * step;
              return (
                <g key={r}>
                  <RoundMarker kind={kind} x={x} y={y} />
                  <text x={x} y={y + 25} textAnchor="middle" fontSize={10.5} className={LABEL}>
                    {stageNumber}-{r + 1}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </Frame>
  );
}

function GoldInterest({ alt }: { alt: string }) {
  const { interestPerGold, interestPerStep, maxInterestGold, maxInterest } = rules;
  const steps = Math.max(1, Math.floor(maxInterestGold / interestPerGold));
  const left = 24;
  const right = 296;
  const scale = (gold: number) => left + ((right - left) * gold) / maxInterestGold;
  const example = Math.min(maxInterestGold, Math.round(interestPerGold * 2.2));
  const exampleInterest = Math.min(maxInterest, Math.floor(example / interestPerGold) * interestPerStep);

  return (
    <Frame
      alt={alt}
      viewBox="0 0 320 150"
      caption={`Holding ${example} gold pays +${exampleInterest}. Interest stops growing at ${maxInterestGold} gold (+${maxInterest}).`}
    >
      <text x={left} y={18} fontSize={12} className={LABEL}>
        Gold you are holding
      </text>
      <rect x={left} y={36} width={right - left} height={26} rx={13} className="fill-sunken stroke-line-strong" strokeWidth={1.5} />
      <rect x={left} y={36} width={scale(example) - left} height={26} rx={13} className="fill-primary" />
      {Array.from({ length: steps + 1 }, (_, k) => {
        const gold = k * interestPerGold;
        const x = scale(gold);
        const reached = gold > 0 && gold <= example;
        return (
          <g key={k}>
            <path d={`M${x} 30V68`} className="stroke-ink" strokeWidth={k === 0 ? 0 : 1.5} strokeDasharray="3 3" />
            <text x={x} y={86} textAnchor="middle" fontSize={13} className={LABEL_STRONG}>
              {gold}
            </text>
            {k > 0 && (
              <g>
                <rect
                  x={x - 17}
                  y={98}
                  width={34}
                  height={24}
                  rx={12}
                  className={reached ? "fill-primary-tint stroke-primary" : "fill-surface stroke-line-strong"}
                  strokeWidth={1.5}
                />
                <text x={x} y={114.5} textAnchor="middle" fontSize={12.5} className={reached ? LABEL_STRONG : LABEL}>
                  +{Math.min(maxInterest, k * interestPerStep)}
                </text>
              </g>
            )}
          </g>
        );
      })}
      <text x={left} y={142} fontSize={11.5} className={LABEL}>
        Interest each round
      </text>
    </Frame>
  );
}

function UnitMerge({ alt }: { alt: string }) {
  const { copiesToUpgrade } = rules;
  const gap = copiesToUpgrade > 3 ? 40 : 54;
  const xs = Array.from({ length: copiesToUpgrade }, (_, i) => 24 + i * gap);
  const lastX = xs[xs.length - 1] ?? 24;
  return (
    <Frame alt={alt} viewBox="0 0 320 140" caption={`${copiesToUpgrade} copies of the same unit become one 2-star unit.`}>
      {xs.map((x, i) => (
        <g key={i}>
          <Token x={x} y={74} size={32} />
          <Star x={x} y={44} r={6} className="fill-line-strong stroke-line-strong" />
          {i < xs.length - 1 && <Plus x={x + gap / 2} y={74} />}
        </g>
      ))}
      <Arrow x1={lastX + 26} x2={lastX + 60} y={74} />
      <Token x={262} y={80} size={58} />
      <Star x={250} y={36} r={9} className="fill-primary stroke-primary" />
      <Star x={274} y={36} r={9} className="fill-primary stroke-primary" />
      <text x={262} y={130} textAnchor="middle" fontSize={12} className={LABEL_STRONG}>
        2-star
      </text>
    </Frame>
  );
}

function TraitTracker({ alt }: { alt: string }) {
  const traitNeeded = 2;
  const board = [true, false, true, false, false];
  const cell = 40;
  const boardX = 20;
  const traitMark = (x: number, y: number) => (
    <path d={`M${x} ${y - 6}L${x + 6} ${y + 5}H${x - 6}Z`} className="fill-primary-strong" strokeLinejoin="round" />
  );
  return (
    <Frame
      alt={alt}
      viewBox="0 0 320 176"
      legend={[
        {
          swatch: <path d="M8 2L14 13H2Z" className="fill-primary-strong" strokeLinejoin="round" />,
          label: "Has the trait",
        },
      ]}
    >
      <text x={boardX} y={16} fontSize={12} className={LABEL_STRONG}>
        Board
      </text>
      {board.map((filled, i) => {
        const x = boardX + i * (cell + 6);
        return (
          <g key={i}>
            <rect
              x={x}
              y={26}
              width={cell}
              height={cell}
              rx={10}
              className={filled ? "fill-primary-tint stroke-primary" : "fill-paper stroke-line-strong"}
              strokeWidth={1.5}
              strokeDasharray={filled ? undefined : "4 3"}
            />
            {filled && traitMark(x + cell / 2, 46)}
          </g>
        );
      })}

      {/* Trait badge: lit because enough units with the trait are on the board. */}
      <g>
        <rect x={252} y={22} width={60} height={48} rx={14} className="fill-primary" />
        <text x={282} y={42} textAnchor="middle" fontSize={11} className="font-sans fill-on-primary font-bold">
          Trait on
        </text>
        <text x={282} y={60} textAnchor="middle" fontSize={13} className="font-sans fill-on-primary font-bold">
          {traitNeeded} / {traitNeeded}
        </text>
      </g>

      <path d="M14 92H306" className="stroke-line" strokeWidth={1.5} />
      <text x={boardX} y={114} fontSize={12} className={LABEL_STRONG}>
        Bench
      </text>
      <text x={boardX + 46} y={114} fontSize={12} className={LABEL}>
        does not count toward traits
      </text>
      {[0, 1, 2].map((i) => {
        const x = boardX + i * (cell + 6);
        const filled = i === 0;
        return (
          <g key={i} opacity={0.75}>
            <rect
              x={x}
              y={124}
              width={cell}
              height={cell * 0.8}
              rx={10}
              className={filled ? "fill-sunken stroke-line-strong" : "fill-paper stroke-line"}
              strokeWidth={1.5}
              strokeDasharray={filled ? undefined : "4 3"}
            />
            {filled && traitMark(x + cell / 2, 140)}
          </g>
        );
      })}
    </Frame>
  );
}

function ItemCombine({ alt }: { alt: string }) {
  const { componentsPerItem, itemsPerUnit } = rules;
  const compXs = Array.from({ length: componentsPerItem }, (_, i) => 20 + i * 50);
  const lastComp = compXs[compXs.length - 1] ?? 20;
  const itemX = lastComp + 70;
  const unitX = 262;
  const slotW = 18;
  const slotsTotal = itemsPerUnit * slotW + (itemsPerUnit - 1) * 5;
  return (
    <Frame alt={alt} viewBox="0 0 320 150">
      {compXs.map((x, i) => (
        <g key={i}>
          {i % 2 === 0 ? (
            <circle cx={x} cy={60} r={12} className="fill-surface stroke-primary" strokeWidth={2.5} />
          ) : (
            <rect x={x - 11} y={49} width={22} height={22} rx={5} transform={`rotate(45 ${x} 60)`} className="fill-surface stroke-primary" strokeWidth={2.5} />
          )}
          {i < compXs.length - 1 && <Plus x={x + 25} y={60} />}
        </g>
      ))}
      <text x={(compXs[0] + lastComp) / 2} y={98} textAnchor="middle" fontSize={11.5} className={LABEL}>
        {componentsPerItem} components
      </text>
      <Arrow x1={lastComp + 22} x2={itemX - 24} y={60} />
      <g>
        <circle cx={itemX} cy={60} r={17} className="fill-primary" />
        <rect x={itemX - 7} y={53} width={14} height={14} rx={3} transform={`rotate(45 ${itemX} 60)`} className="fill-primary-tint" />
      </g>
      <text x={itemX} y={98} textAnchor="middle" fontSize={11.5} className={LABEL}>
        1 item
      </text>
      <Arrow x1={itemX + 26} x2={unitX - 38} y={60} />
      <Token x={unitX} y={54} size={52} />
      {Array.from({ length: itemsPerUnit }, (_, i) => {
        const x = unitX - slotsTotal / 2 + i * (slotW + 5);
        const filled = i === 0;
        return (
          <rect
            key={i}
            x={x}
            y={88}
            width={slotW}
            height={slotW}
            rx={5}
            className={filled ? "fill-primary stroke-primary" : "fill-paper stroke-line-strong"}
            strokeWidth={1.5}
            strokeDasharray={filled ? undefined : "3 3"}
          />
        );
      })}
      <text x={unitX} y={128} textAnchor="middle" fontSize={11.5} className={LABEL}>
        {itemsPerUnit} item slots
      </text>
    </Frame>
  );
}

function LevelBar({ alt }: { alt: string }) {
  // Illustrative level, matching the lesson text ("Level 6 means 6 units").
  const level = 6;
  const shown = level + 3;
  const pip = 26;
  const gap = 6;
  const width = shown * pip + (shown - 1) * gap;
  const startX = (320 - width) / 2;
  return (
    <Frame alt={alt} viewBox="0 0 320 150" caption={`Level ${level}: ${level} units on the board. The next slot opens when you level up.`}>
      <text x={startX} y={18} fontSize={13} className={LABEL_STRONG}>
        Level {level}
      </text>
      {Array.from({ length: shown }, (_, i) => {
        const x = startX + i * (pip + gap);
        const on = i < level;
        return (
          <rect
            key={`pip-${i}`}
            x={x}
            y={28}
            width={pip}
            height={10}
            rx={5}
            className={on ? "fill-primary" : "fill-sunken stroke-line-strong"}
            strokeWidth={1}
          />
        );
      })}
      <text x={startX} y={70} fontSize={12} className={LABEL}>
        Board slots
      </text>
      {Array.from({ length: shown }, (_, i) => {
        const x = startX + i * (pip + gap) + pip / 2;
        return i < level ? (
          <Token key={`slot-${i}`} x={x} y={100} size={pip} />
        ) : (
          <g key={`slot-${i}`}>
            <rect x={x - pip / 2} y={100 - pip / 2} width={pip} height={pip} rx={pip * 0.3} className="fill-paper stroke-line-strong" strokeWidth={1.5} strokeDasharray="3 3" />
            <path d={`M${x - 4} ${100}H${x + 4}`} className="stroke-line-strong" strokeWidth={2} strokeLinecap="round" />
          </g>
        );
      })}
    </Frame>
  );
}

function BoardRows({ alt }: { alt: string }) {
  const cols = 7;
  const rows = 4;
  const cell = 30;
  const gap = 5;
  const gridW = cols * cell + (cols - 1) * gap;
  const startX = 320 - gridW - 8;
  const startY = 34;
  const rowY = (r: number) => startY + r * (cell + gap);
  return (
    <Frame
      alt={alt}
      viewBox="0 0 320 186"
      legend={[
        { swatch: <rect x="1.5" y="1.5" width="13" height="13" rx="4" className="fill-primary stroke-primary" />, label: "Tank" },
        { swatch: <circle cx="8" cy="8" r="6.5" className="fill-surface stroke-primary-strong" strokeWidth={2.5} />, label: "Damage dealer" },
      ]}
    >
      <text x={startX + gridW / 2} y={16} textAnchor="middle" fontSize={11.5} className={LABEL}>
        Toward the enemy
      </text>
      <path d={`M${startX + gridW / 2 - 50} 22H${startX + gridW / 2 + 50}`} className="stroke-line-strong" strokeWidth={1.5} strokeDasharray="4 4" />
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const front = r < 2;
          return (
            <rect
              key={`${r}-${c}`}
              x={startX + c * (cell + gap)}
              y={rowY(r)}
              width={cell}
              height={cell}
              rx={7}
              className={front ? "fill-primary-tint stroke-primary/50" : "fill-sunken stroke-line-strong"}
              strokeWidth={1.25}
            />
          );
        }),
      )}
      <text x={4} y={rowY(0) + cell + 6} fontSize={13} className={LABEL_STRONG}>
        Front
      </text>
      <text x={4} y={rowY(0) + cell + 22} fontSize={11} className={LABEL}>
        rows
      </text>
      <text x={4} y={rowY(2) + cell + 6} fontSize={13} className={LABEL_STRONG}>
        Back
      </text>
      <text x={4} y={rowY(2) + cell + 22} fontSize={11} className={LABEL}>
        rows
      </text>
      {[2, 3, 4].map((c) => (
        <rect
          key={`tank-${c}`}
          x={startX + c * (cell + gap) + 5}
          y={rowY(0) + 5}
          width={cell - 10}
          height={cell - 10}
          rx={5}
          className="fill-primary"
        />
      ))}
      {[1, 5].map((c) => (
        <circle
          key={`carry-${c}`}
          cx={startX + c * (cell + gap) + cell / 2}
          cy={rowY(3) + cell / 2}
          r={9}
          className="fill-surface stroke-primary-strong"
          strokeWidth={3}
        />
      ))}
    </Frame>
  );
}

function Fallback({ alt }: { alt: string }) {
  return (
    <figure className="m-0 flex min-h-40 items-center justify-center rounded-card border-2 border-dashed border-line-strong bg-sunken px-6 py-8 text-center">
      <figcaption className="max-w-sm text-base text-ink-muted">{alt}</figcaption>
    </figure>
  );
}

const VISUALS: Record<string, (props: { alt: string }) => ReactNode> = {
  "health-bars": HealthBars,
  "stage-timeline": StageTimeline,
  "gold-interest": GoldInterest,
  "unit-merge": UnitMerge,
  "trait-tracker": TraitTracker,
  "item-combine": ItemCombine,
  "level-bar": LevelBar,
  "board-rows": BoardRows,
};

export function LessonVisual({ visual, alt }: LessonVisualProps) {
  const Visual = VISUALS[visual] ?? Fallback;
  return <Visual alt={alt} />;
}
