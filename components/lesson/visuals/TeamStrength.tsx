"use client";

import Image from "next/image";
import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import {
  TOUGH_KINDS,
  TOUGH_WORDS,
  barScale,
  buildVerdict,
  toughness,
  weakSpot,
  type Slots,
  type ToughKind,
  type ToughSetup,
} from "@/lib/lessons/team-strength";
import type { ItemView, UnitView } from "@/lib/sets/catalog";
import { listWords } from "@/lib/quizzes/makers";
import { Delta, TickNumber, useChange } from "./Change";
import { Scene, Stage, StageButton } from "./Stage";
import { pickLook } from "./Switches";

const START: Slots = ["health", "health", "health"];

type Tank = { unit: UnitView; items: ItemView[]; stars: number; mixed: boolean };

/**
 * Stack or mix: fill a recommended board's tank's three item
 * slots with health, armor or magic resist finished items (picked by recipe
 * and saved stats, `toughItems`) and compare how much attack and magic damage
 * it can take, worked out with the game's damage-reduction rule from the
 * tank's real numbers at its star level and each item's stat and max-health
 * bonus (lib/lessons/team-strength.ts). Its saved build is shown under the
 * slots: called a mix only when it covers health, armor and magic resist,
 * else marked as not the example. Without those numbers it shows the alt text.
 */
export function TeamStrength({
  alt,
  setup,
  tank,
  madeUp = false,
}: {
  alt: string;
  setup: ToughSetup | null;
  tank: Tank | null;
  madeUp?: boolean;
}) {
  return setup && tank ? (
    <StackOrMix alt={alt} setup={setup} tank={tank} madeUp={madeUp} />
  ) : (
    <Stage alt={alt}>
      <p className="text-body text-ink-muted">{alt}</p>
    </Stage>
  );
}

function StackOrMix({ alt, setup, tank, madeUp }: { alt: string; setup: ToughSetup; tank: Tank; madeUp: boolean }) {
  const [slots, setSlots] = useState<Slots>(START);
  const { items, adds } = setup;
  const scale = barScale(setup);
  const t = toughness(slots, setup);
  const full = slots.every((s) => s !== null);
  const weak = full ? weakSpot(t) : null;
  const pct = (n: number) => Math.round(n * 100);

  const add = (kind: ToughKind) => {
    const i = slots.indexOf(null);
    if (i !== -1) setSlots(slots.map((s, n) => (n === i ? kind : s)));
  };
  const remove = (i: number) => setSlots(slots.map((s, n) => (n === i ? null : s)));

  return (
    <Stage
      alt={alt}
      region="tank"
      picture={boardLabel({ madeUp }, PICTURE_WHAT.tank)}
      noteLabel="How the bars are worked out"
      note={
        <>
          {tank.unit.name} at {setup.base.stars} stars starts with {setup.base.health} health, {setup.base.armor} armor and {setup.base.magicResist} magic
          resist. Each item adds its stat and its max health bonus; other effects are left out. Each bar is health × (100 + resistance) / 100, because the
          game multiplies damage taken by 100 / (100 + resistance).
        </>
      }
      caption={
        <>
          {full && (
            <span className="font-bold">
              Can take {t.vsAttack} attack damage and {t.vsMagic} magic damage.{" "}
            </span>
          )}
          {buildVerdict(slots, setup)}
        </>
      }
      controls={
        <div className="grid w-full gap-1.5">
          <span className="text-small font-bold text-ink-muted">{full ? "Slots full: press a slot to empty it" : "Add an item"}</span>
          <div role="group" aria-label="Add an item to the next empty slot" className="grid grid-cols-3 gap-2">
            {TOUGH_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={full}
                onClick={() => add(kind)}
                className={`flex flex-col items-center justify-center gap-1 px-2 py-2 text-center text-small leading-tight font-bold disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-sunken ${pickLook(false)}`}
              >
                <KindPicture kind={kind} items={items} size={32} />
                {TOUGH_WORDS[kind]}
                <span className="text-xs font-normal text-ink-muted">{items[kind].name}</span>
                <span className="text-xs font-normal text-ink-muted">
                  +{adds[kind].stat}
                  {adds[kind].maxHealth > 0 && `, +${pct(adds[kind].maxHealth)}% max health`}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            <StageButton tone="quiet" onClick={() => setSlots(["health", "armor", "magicResist"])}>
              One of each
            </StageButton>
            <StageButton tone="quiet" onClick={() => setSlots([null, null, null])}>
              Empty the slots
            </StageButton>
          </div>
        </div>
      }
    >
      <Scene>
        <p className="m-0 text-small font-bold text-ink">
          Stack or mix{" "}
          <span className="font-normal text-ink-muted">
            · {tank.unit.name}, {setup.base.stars}-star
          </span>
        </p>
        <div className="mt-2 flex items-center gap-4 min-[440px]:gap-6">
          <div className="flex shrink-0 flex-col items-center gap-2">
            <UnitPortrait unit={tank.unit} sizes="128px" edge className="size-16 rounded-sm" />
            <ul aria-label="The tank's item slots" className="m-0 flex list-none gap-1.5 p-0">
              {slots.map((kind, i) => (
                <li key={i}>
                  <button
                    type="button"
                    disabled={kind === null}
                    onClick={() => remove(i)}
                    aria-label={kind ? `Slot ${i + 1}: ${items[kind].name}, ${TOUGH_WORDS[kind].toLowerCase()}. Press to empty it.` : `Slot ${i + 1}: empty`}
                    className={`flex size-11 cursor-pointer items-center justify-center rounded-control border transition-[background-color,box-shadow,border-color] duration-fast motion-reduce:transition-none enabled:hover:ring-2 enabled:hover:ring-accent disabled:cursor-default ${
                      kind ? "border-game-slate bg-game-deep" : "border-dashed border-game-slate bg-sunken"
                    }`}
                  >
                    {kind && <KindPicture key={`${kind}-${i}`} kind={kind} items={items} size={32} pop />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <dl className="m-0 grid grid-cols-[auto_auto] items-baseline gap-x-4 gap-y-1 text-small whitespace-nowrap text-ink-muted tabular">
            <dt>Health</dt>
            <dd className="m-0 text-right font-display text-lg text-ink">{t.health}</dd>
            <dt>Armor</dt>
            <dd className="m-0 text-right font-display text-lg text-ink">{t.armor}</dd>
            <dt>Magic resist</dt>
            <dd className="m-0 text-right font-display text-lg text-ink">{t.magicResist}</dd>
          </dl>
        </div>

        {tank.items.length > 0 && !madeUp && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-bold text-ink">{tank.unit.name} on a recommended board:</span>
            <span className="flex gap-1">
              {tank.items.map((item, i) => (
                <ItemIcon key={`${item.id}-${i}`} item={item} size={28} focusable className="rounded-[3px] ring-1 ring-game-trim/50" />
              ))}
            </span>
            <span>
              {tank.mixed
                ? `${listWords([...new Set(tank.items.flatMap((item) => item.statWords ?? []))])}: a mix.`
                : "its own build; the slots above are an example, not this build."}
            </span>
          </div>
        )}

        <div className="mt-4 grid gap-2">
          <Bar label="Against attack damage" value={t.vsAttack} scale={scale} worst={weak === "attack"} />
          <Bar label="Against magic damage" value={t.vsMagic} scale={scale} worst={weak === "magic"} />
        </div>
      </Scene>
    </Stage>
  );
}

function KindPicture({
  kind,
  items,
  size,
  pop = false,
}: {
  kind: ToughKind;
  items: Record<ToughKind, ItemView>;
  size: number;
  pop?: boolean;
}) {
  const item = items[kind];
  if (item?.imageUrl) return <Image src={item.imageUrl} alt="" width={size} height={size} className={`rounded-[3px] ${pop ? "animate-pop" : ""}`} />;
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="flex items-center justify-center rounded-[3px] bg-game-slate text-xs font-bold"
    >
      {TOUGH_WORDS[kind][0]}
    </span>
  );
}

function Bar({ label, value, scale, worst }: { label: string; value: number; scale: number; worst: boolean }) {
  const pct = Math.round((value / scale) * 100);
  const change = useChange(value);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-small">
        <span className="font-bold">
          {label}
          {worst && <span className="ml-1.5 text-xs font-bold text-retry">weak spot</span>}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Delta key={change.count} value={change.delta} />
          <TickNumber value={value} className="font-display text-lg" />
        </span>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-game-navy" aria-hidden="true">
        {/* Full width, slid in from the left: a transform animates smoothly where width would re-lay out the page. */}
        <div
          className={`h-full w-full rounded-full transition-transform duration-slow ease-out motion-reduce:transition-none ${worst ? "bg-retry" : "bg-correct"}`}
          style={{ transform: `translateX(${pct - 100}%)` }}
        />
      </div>
    </div>
  );
}
