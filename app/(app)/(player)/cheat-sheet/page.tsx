import type { Metadata } from "next";
import { RecipePicker } from "@/components/guide/RecipePicker";
import { TraitsAndUnits } from "@/components/guide/TraitsAndUnits";
import { GlossaryList } from "@/components/guide/GlossaryList";
import { LevelGuide } from "@/components/guide/LevelGuide";
import { ScreenPractice } from "@/components/guide/ScreenPractice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import rules from "@/data/rules.json";
import { getGlossary } from "@/lib/glossary";
import { getLevelling } from "@/lib/levelling";
import { currentSetNumber, getSetLookup } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";

export const metadata: Metadata = { title: "Cheat sheet · Learning TFT" };

const SECTIONS = [
  { id: "screen", label: "The screen" },
  { id: "items", label: "Item recipes" },
  { id: "traits", label: "Traits" },
  { id: "units", label: "Units" },
  { id: "levels", label: "When to level" },
  { id: "words", label: "TFT words" },
];

/**
 * The cheat sheet: a labelled map of the game screen, then the current set
 * looked up from the set's catalogue (item recipes, traits and their unit
 * counts, every unit by cost), the same source every other screen uses,
 * then a rough guide to when to level (with the set's shop odds) and a
 * glossary of TFT words. Reference to read between games; it never reads a
 * live game.
 */
export default function CheatSheetPage() {
  const lookup = getSetLookup(currentSetNumber());
  const sheet = lookup ? toCheatSheet(lookup) : null;
  const screen = lookup ? toDemoScreen(lookup) : null;
  const kit = lookup && screen ? toSandboxKit(lookup) : null;
  // The game files hold one more odds row than the highest normal level; show up to that level.
  const odds = lookup?.shopOdds()?.slice(0, rules.maxLevel) ?? null;
  const glossary = getGlossary();
  const shown = (id: string) => (id === "screen" ? screen : ["levels", "words"].includes(id) || sheet);

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <h1 className="text-4xl sm:text-5xl">Cheat sheet</h1>
      <p className="mt-3 max-w-prose text-lg text-ink-muted">
        Things worth looking up between games: where everything is on the screen, what item parts make, and which
        units share a trait{sheet ? ` in set ${sheet.setNumber}` : ""}, about when to level, and what the words
        players use mean.
      </p>

      <nav aria-label="On this page" className="mt-6">
        <ul className="flex list-none flex-wrap gap-2 p-0">
          {SECTIONS.filter((s) => shown(s.id)).map((section) => (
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
            A game on a computer, with real units from the current set. Pick a part to see what it is for, or
            switch to the practice round to buy, sell and move units yourself. On a phone the same parts are there,
            packed tighter.
          </p>
          {kit && <ScreenPractice screen={screen} kit={kit} />}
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

          <TraitsAndUnits traits={sheet.traits} units={sheet.units} />
        </>
      )}

      <LevelGuide levelling={getLevelling()} odds={odds} />

      <section id="words" aria-labelledby="words-heading" className="mt-14 scroll-mt-6">
        <h2 id="words-heading" className="text-3xl">
          TFT words
        </h2>
        <p className="mt-2 max-w-prose text-base text-ink-muted">
          Words you&apos;ll hear from other players and in guides, in plain English. Where a lesson teaches the word,
          its link takes you there.
        </p>
        <GlossaryList glossary={glossary} />
      </section>

      <div className="mt-14 flex flex-col gap-3 sm:flex-row">
        <Button href="/lessons/quick-start" size="lg" fullWidth className="sm:w-auto">
          Back to the lessons
        </Button>
        <Button href="/boards" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Recommended boards
        </Button>
      </div>
    </Container>
  );
}
