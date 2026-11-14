"use client";

import Image from "next/image";
import { useState } from "react";
import { ItemIcon } from "@/components/game/ItemIcon";
import { UnitPortrait } from "@/components/game/UnitPortrait";
import { boardLabel, PICTURE_WHAT } from "@/lib/lessons/example-boards";
import {
  CHECKLIST,
  EXAMPLE_BOARD_TICKS,
  TOUGH_KINDS,
  TOUGH_WORDS,
  barScale,
  baseline,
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
import { Scene, SceneLabel, Stage, StageButton } from "./Stage";
import { pickLook, Toggle } from "./Switches";
import { focusRegion } from "@/lib/lessons/focus-regions";

const START: Slots = ["health", "health", "health"];

type Tank = { unit: UnitView; items: ItemView[]; stars: number; mixed: boolean };

/**
 * Two parts. (a) Stack or mix: fill a recommended board's tank's three item
 * slots with health, armor or magic resist finished items (picked by recipe
 * and saved stats, `toughItems`) and compare how much attack and magic damage
 * it can take, worked out with the game's damage-reduction rule from the
 * tank's real numbers at its star level and each item's stat and max-health
 * bonus (lib/lessons/team-strength.ts). Its saved build is shown under the
 * slots: called a mix only when it covers health, armor and magic resist,
 * else marked as not the example. Without those numbers it shows the alt text.
 * (b) The damage and tank checklists as tick boxes for a made-up board, with
 * "baseline met" once every box that is not optional is ticked.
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
  const [ticks, setTicks] = useState<Set<string>>(() => new Set(EXAMPLE_BOARD_TICKS));
  const base = baseline(ticks);
  const flip = (id: string) =>
    setTicks((now) => {
      const next = new Set(now);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="grid gap-4">
      {setup && tank ? (
        <StackOrMix alt={alt} setup={setup} tank={tank} madeUp={madeUp} />
      ) : (
        <Stage alt={alt}>
          <p className="text-base text-ink-muted">{alt}</p>
        </Stage>
      )}
      <Stage
        region="checklists"
        alt="The damage and tank checklists as tick boxes for a made-up board."
        verdict={base.met ? "good" : null}
        caption={
          <span className="font-bold">
            {base.met
              ? "Baseline met: every box that matters is ticked. Now push the scales higher."
              : `${base.ticked} of ${base.needed} boxes ticked. Still missing: ${base.missing.map((m) => m.label.toLowerCase()).join(", ")}.`}
          </span>
        }
      >
        <div>
          <p className="m-0 text-sm font-bold text-ink">The checklists, for a made-up board</p>
          <p className="mt-1 mb-0 text-xs text-ink-muted">Tick what the board has. Boxes marked optional can be skipped on some boards.</p>
          {(["damage", "tank"] as const).map((group) => (
            <div
              key={group}
              {...(group === "damage" ? focusRegion("damage-checklist") : focusRegion("tank-checklist"))}
              role="group"
              aria-label={group === "damage" ? "Damage checklist" : "Tank checklist"}
              className="mt-3 rounded-control"
            >
              <SceneLabel>{group === "damage" ? "Damage" : "Staying alive"}</SceneLabel>
              <div className="mt-1.5 grid gap-2 min-[440px]:grid-cols-2">
                {CHECKLIST.filter((c) => c.group === group).map((c) => (
                  <Toggle key={c.id} on={ticks.has(c.id)} onFlip={() => flip(c.id)}>
                    <span className="flex min-w-0 flex-col gap-0.5 text-sm">
                      <span>{c.label}</span>
                      <span className="text-xs font-normal text-ink-muted">
                        <span className="font-bold">
                          {c.kind === "yes-no" ? "yes or no" : "scale"}
                          {c.optional ? " · optional" : ""}
                        </span>
                        {" · "}
                        {c.hint}
                      </span>
                    </span>
                  </Toggle>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Stage>
    </div>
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
          <span className="text-sm font-bold text-ink-muted">{full ? "Slots full: press a slot to empty it" : "Add an item"}</span>
          <div role="group" aria-label="Add an item to the next empty slot" className="grid grid-cols-3 gap-2">
            {TOUGH_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={full}
                onClick={() => add(kind)}
                className={`flex flex-col items-center justify-center gap-1 px-2 py-2 text-center text-sm leading-tight font-bold disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-sunken ${pickLook(false)}`}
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
        <p className="m-0 text-sm font-bold text-ink">
          Stack or mix{" "}
          <span className="font-normal text-ink-muted">
            · {tank.unit.name}, {setup.base.stars}-star
          </span>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-center">
            <UnitPortrait unit={tank.unit} sizes="128px" edge className="size-16 rounded-sm" />
            <ul aria-label="The tank's item slots" className="-mt-2 flex list-none gap-1 p-0">
              {slots.map((kind, i) => (
                <li key={i}>
                  <button
                    type="button"
                    disabled={kind === null}
                    onClick={() => remove(i)}
                    aria-label={kind ? `Slot ${i + 1}: ${items[kind].name}, ${TOUGH_WORDS[kind].toLowerCase()}. Press to empty it.` : `Slot ${i + 1}: empty`}
                    className="flex size-11 cursor-pointer items-center justify-center rounded-[4px] bg-game-deep ring-1 ring-game-slate transition-shadow duration-150 enabled:hover:ring-2 enabled:hover:ring-accent disabled:cursor-default"
                  >
                    {kind && <KindPicture key={`${kind}-${i}`} kind={kind} items={items} size={38} pop />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <dl className="m-0 grid grid-cols-3 gap-x-3 text-xs text-ink-muted tabular">
            <dt>Health</dt>
            <dt>Armor</dt>
            <dt>Magic resist</dt>
            <dd className="m-0 font-display text-lg text-ink">{t.health}</dd>
            <dd className="m-0 font-display text-lg text-ink">{t.armor}</dd>
            <dd className="m-0 font-display text-lg text-ink">{t.magicResist}</dd>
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
      <div className="flex items-baseline justify-between gap-2 text-sm">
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
          className={`h-full w-full rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none ${worst ? "bg-retry" : "bg-correct"}`}
          style={{ transform: `translateX(${pct - 100}%)` }}
        />
      </div>
    </div>
  );
}
