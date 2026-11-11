import { AREA_INFO, LETTER_LABELS } from "@/content/grading";
import type { PlayerProfile } from "@/lib/matches/profile";
import { AREA_KEYS } from "@/lib/rating/types";
import { GradeTile } from "./GradeTile";

/** Same colours as GradeTile, so a letter looks the same everywhere. */
const LETTER_FILL: Record<string, string> = {
  S: "var(--color-accent)",
  A: "var(--color-correct-tint)",
  B: "var(--color-raised)",
  C: "var(--color-sunken)",
  D: "var(--color-sunken)",
  none: "var(--color-sunken)",
};
const LETTER_TEXT: Record<string, string> = {
  S: "var(--color-on-accent)",
  A: "var(--color-correct)",
  B: "var(--color-ink)",
  C: "var(--color-ink)",
  D: "var(--color-ink-muted)",
  none: "var(--color-ink-muted)",
};

const SIZE = 320;
const CENTER = SIZE / 2;
const RADIUS = 100;

function point(index: number, fraction: number): [number, number] {
  const angle = (-90 + index * (360 / AREA_KEYS.length)) * (Math.PI / 180);
  return [CENTER + Math.cos(angle) * RADIUS * fraction, CENTER + Math.sin(angle) * RADIUS * fraction];
}

function polygon(fractions: number[]): string {
  return fractions.map((f, i) => point(i, f).join(",")).join(" ");
}

/**
 * The player's profile: one point per grade area, the average of their recent
 * games, with each area's letter beside it. Letters and a word list carry the
 * meaning, so the shape is never the only signal.
 */
export function ProfileRadar({ profile }: { profile: PlayerProfile }) {
  const fractions = AREA_KEYS.map((key) => (profile.areas[key].average ?? 0) / 100);
  const description = AREA_KEYS.map((key) => {
    const a = profile.areas[key];
    return `${AREA_INFO[key].name}: ${a.letter ? `${a.letter}, ${LETTER_LABELS[a.letter]}` : "not enough data"}`;
  }).join("; ");

  return (
    <section aria-labelledby="profile-heading" className="rounded-card bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="profile-heading" className="text-2xl">
          Your profile
        </h2>
        <p className="text-sm text-ink-muted">Average of your last {profile.games} graded games. Private to you.</p>
      </div>

      <div className="mt-2 grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <svg
          role="img"
          aria-label={`Profile chart. ${description}.`}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="mx-auto block w-full max-w-sm"
        >
          {[0.25, 0.5, 0.75, 1].map((ring) => (
            <polygon
              key={ring}
              points={polygon(AREA_KEYS.map(() => ring))}
              fill="none"
              stroke="var(--color-line)"
              strokeWidth={ring === 1 ? 2 : 1}
            />
          ))}
          {AREA_KEYS.map((key, i) => {
            const [x, y] = point(i, 1);
            return <line key={key} x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="var(--color-line)" strokeWidth={1} />;
          })}
          <polygon
            points={polygon(fractions)}
            fill="var(--color-correct)"
            fillOpacity={0.22}
            stroke="var(--color-correct)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            className="origin-center animate-pop"
          />
          {AREA_KEYS.map((key, i) => {
            const [x, y] = point(i, 1.32);
            const letter = profile.areas[key].letter;
            return (
              <g key={key}>
                <text
                  x={x}
                  y={y - 14}
                  textAnchor="middle"
                  className="fill-ink text-[13px] font-bold"
                >
                  {AREA_INFO[key].name}
                </text>
                <rect x={x - 15} y={y - 6} width={30} height={24} rx={6} fill={LETTER_FILL[letter ?? "none"]} />
                <text
                  x={x}
                  y={y + 12}
                  textAnchor="middle"
                  className="font-display text-[15px]"
                  fill={LETTER_TEXT[letter ?? "none"]}
                >
                  {letter ?? "–"}
                </text>
              </g>
            );
          })}
        </svg>

        <div>
          <dl className="grid grid-cols-3 gap-3">
            <div className="rounded-control bg-sunken px-3 py-3">
              <dt className="text-sm text-ink-muted">Games</dt>
              <dd className="font-display text-2xl tabular">{profile.games}</dd>
            </div>
            <div className="rounded-control bg-sunken px-3 py-3">
              <dt className="text-sm text-ink-muted">Average place</dt>
              <dd className="font-display text-2xl tabular">{profile.averagePlacement}</dd>
            </div>
            <div className="rounded-control bg-sunken px-3 py-3">
              <dt className="text-sm text-ink-muted">Top 4</dt>
              <dd className="font-display text-2xl tabular">{profile.top4Rate}%</dd>
            </div>
          </dl>
          <ul className="mt-4 list-none space-y-2 p-0">
            {AREA_KEYS.map((key) => {
              const a = profile.areas[key];
              return (
                <li key={key} className="flex items-center gap-3 text-base">
                  <GradeTile letter={a.letter} decorative className="size-9! text-lg!" />
                  <span className="font-bold">{AREA_INFO[key].name}</span>
                  <span className="text-ink-muted">
                    {a.average === null ? "not enough data" : `${Math.floor(a.average)} of 100`}
                  </span>
                </li>
              );
            })}
          </ul>
          {profile.variety.games > 0 && (
            <p className="mt-4 text-sm text-ink-muted">
              Variety: you built around {profile.variety.mainUnits} different main{" "}
              {profile.variety.mainUnits === 1 ? "unit" : "units"}.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
