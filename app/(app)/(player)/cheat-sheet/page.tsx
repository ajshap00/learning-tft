import type { Metadata } from "next";
import Image from "next/image";
import { RecipePicker } from "@/components/guide/RecipePicker";
import { GameScreen } from "@/components/game/GameScreen";
import { HoverCard } from "@/components/game/HoverCard";
import { UnitInfo } from "@/components/game/InfoCards";
import { CoinIcon } from "@/components/lesson/icons";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";
import { toDemoScreen } from "@/lib/sets/demo-screen";

export const metadata: Metadata = { title: "Cheat sheet · Learning TFT" };

const SECTIONS = [
  { id: "screen", label: "The screen" },
  { id: "items", label: "Item recipes" },
  { id: "traits", label: "Traits" },
  { id: "units", label: "Units" },
];

/**
 * The cheat sheet: a labelled map of the game screen, then the current set
 * looked up from saved set files (item recipes, traits and their unit counts,
 * every unit by cost). Reference to read between games; it never reads a
 * live game.
 */
export default function CheatSheetPage() {
  const lookup = getSetLookup(currentSetNumber());
  const sheet = lookup ? toCheatSheet(lookup) : null;
  const screen = lookup ? toDemoScreen(lookup) : null;

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="text-4xl sm:text-5xl">Cheat sheet</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Things worth looking up between games: where everything is on the screen, what item parts make, and which
        units share a trait{sheet ? ` in set ${sheet.setNumber}` : ""}.
      </p>

      <nav aria-label="On this page" className="mt-6">
        <ul className="flex list-none flex-wrap gap-2 p-0">
          {SECTIONS.filter((s) => (s.id === "screen" ? screen : sheet)).map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-12 items-center rounded-control bg-surface px-4 text-base font-bold text-ink no-underline shadow-card hover:bg-raised"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {screen && (
        <section id="screen" aria-labelledby="screen-heading" className="mt-12 scroll-mt-6">
          <h2 id="screen-heading" className="text-3xl">
            The screen
          </h2>
          <p className="mt-2 mb-5 max-w-prose text-base text-ink-muted">
            A game on a computer, with real units from the current set. Pick a part to see what it is for. On a
            phone the same parts are there, packed tighter.
          </p>
          <GameScreen screen={screen} />
        </section>
      )}

      {!sheet ? (
        <Card padding="lg" className="mt-12">
          <h2 className="text-2xl">Set details are not downloaded yet</h2>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            Item recipes, traits and units show here once the set files are downloaded with{" "}
            <code>npm run fetch-set-data</code>.
          </p>
        </Card>
      ) : (
        <>
          <section id="items" aria-labelledby="items-heading" className="mt-14 scroll-mt-6">
            <h2 id="items-heading" className="text-3xl">
              Item recipes
            </h2>
            <p className="mt-2 max-w-prose text-base text-ink-muted">
              Any two item parts combine into one finished item. Put one part on a unit, then drop a second part on
              the same unit.
            </p>
            <div className="mt-5">
              <RecipePicker components={sheet.components} recipes={sheet.recipes} />
            </div>
          </section>

          <section id="traits" aria-labelledby="traits-heading" className="mt-14 scroll-mt-6">
            <h2 id="traits-heading" className="text-3xl">
              Traits
            </h2>
            <p className="mt-2 max-w-prose text-base text-ink-muted">
              A trait switches on when enough different units that share it are on your board. The numbers are how
              many units it takes: the first switches it on, later ones make it stronger. Two copies of the same unit
              count once.
            </p>
            <ul className="mt-5 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {sheet.traits.map((trait) => (
                <li key={trait.id} className="rounded-card bg-surface p-4 shadow-card">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-xl">{trait.name}</h3>
                    <p className="flex items-center gap-1 font-display text-base text-accent">
                      <span className="sr-only">Switches on at </span>
                      {trait.breakpoints.map((n, i) => (
                        <span key={n} className="flex items-center gap-1">
                          {i > 0 && (
                            <span aria-hidden="true" className="text-ink-muted">
                              ·
                            </span>
                          )}
                          {n}
                        </span>
                      ))}
                      <span className="sr-only"> units</span>
                    </p>
                  </div>
                  {trait.summary && <p className="mt-2 text-sm leading-snug text-ink-muted">{trait.summary}</p>}
                  {trait.steps.length > 0 && (
                    <ul className="m-0 mt-2 list-none space-y-1 p-0 text-sm leading-snug">
                      {trait.steps.map((step, i) => (
                        <li key={`${step.units}-${i}`} className="flex gap-2">
                          <span className="font-display text-accent">{step.units}</span>
                          <span className="text-ink-muted">{step.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-ink-muted">
                    {trait.units.map((unit, i) => (
                      <span key={unit.id}>
                        {i > 0 && ", "}
                        <span className="text-ink">{unit.name}</span>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section id="units" aria-labelledby="units-heading" className="mt-14 scroll-mt-6">
            <h2 id="units-heading" className="text-3xl">
              Units
            </h2>
            <p className="mt-2 max-w-prose text-base text-ink-muted">
              Every unit by what it costs in the shop, with its traits. Point at a unit (or tab to it) to read its
              ability. Cheap units show up early and often; costly ones appear as your level goes up.
            </p>
            {sheet.unitsByCost.map((group) => (
              <div key={group.cost} className="mt-7">
                <h3 className="flex items-center gap-2 text-xl">
                  <span className="flex items-center gap-1 font-display text-accent">
                    <CoinIcon size={20} />
                    {group.cost}
                  </span>
                  gold units
                  <span className="text-base font-normal text-ink-muted">({group.units.length})</span>
                </h3>
                <ul className="mt-3 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
                  {group.units.map((unit) => (
                    <li key={unit.id}>
                      <HoverCard
                        focusable
                        label={unit.name}
                        card={<UnitInfo unit={unit} />}
                        className="h-full overflow-hidden rounded-card bg-surface shadow-card"
                      >
                      <div className="relative aspect-[2/1] bg-sunken">
                        {unit.imageUrl && (
                          <Image
                            src={unit.imageUrl}
                            alt=""
                            fill
                            sizes="(min-width: 1024px) 220px, (min-width: 640px) 33vw, 50vw"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="px-3 pt-2 pb-3">
                        <p className="text-base leading-tight font-bold">{unit.name}</p>
                        <p className="mt-1 text-sm leading-snug text-ink-muted">{unit.traits.join(" · ")}</p>
                      </div>
                      </HoverCard>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}

      <div className="mt-14 flex flex-col gap-3 sm:flex-row">
        <Button href="/lessons/quick-start" size="lg" fullWidth className="sm:w-auto">
          Back to the lessons
        </Button>
      </div>
    </Container>
  );
}
