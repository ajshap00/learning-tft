import type { Metadata } from "next";
import Image from "next/image";
import { CheatSheetSearch } from "@/components/guide/CheatSheetSearch";
import { RecipePicker } from "@/components/guide/RecipePicker";
import { LearnLink, ScopeTag, SectionKind } from "@/components/guide/ReferenceTags";
import { TraitsAndUnits } from "@/components/guide/TraitsAndUnits";
import { GlossaryList } from "@/components/guide/GlossaryList";
import { LevelGuide } from "@/components/guide/LevelGuide";
import { ScreenPractice } from "@/components/guide/ScreenPractice";
import { SectionNav } from "@/components/guide/SectionNav";
import { SpecialItems } from "@/components/guide/SpecialItems";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { PageHeader, SectionHeading } from "@/components/ui/PageHeader";
import rules from "@/data/rules.json";
import { longDate } from "@/lib/format";
import { getGlossary } from "@/lib/glossary";
import { getLevelling } from "@/lib/levelling";
import { LESSONS_HREF } from "@/lib/lessons/types";
import { cheatSheetReference } from "@/lib/search/server";
import { currentPatch, getSetLookup } from "@/lib/sets";
import { toCheatSheet } from "@/lib/sets/cheat-sheet";
import { toDemoScreen, toSandboxKit } from "@/lib/sets/demo-screen";
import { getSetNotes } from "@/lib/sets/set-notes";

export const metadata: Metadata = { title: "Cheat sheet · Learning TFT" };

const SECTIONS = [
  { id: "screen", label: "The screen" },
  { id: "new", label: "New in this set" },
  { id: "items", label: "Item recipes" },
  { id: "radiant", label: "Radiant items" },
  { id: "artifacts", label: "Artifacts" },
  { id: "traits", label: "Traits" },
  { id: "units", label: "Units" },
  { id: "levels", label: "When to level" },
  { id: "words", label: "TFT words" },
];

/**
 * The cheat sheet: a labelled map of the game screen, what is new in this
 * set (hand-written set notes, data/sets/<set>/set-notes.json), then the current set
 * looked up from the set's catalogue (item recipes, traits and their unit
 * counts, every unit by cost), the same source every other screen uses,
 * then a rough guide to when to level (with the set's shop odds) and a
 * glossary of TFT words. Reference to read between games; it never reads a
 * live game. A search box at the start of the sticky section bar finds any unit, item, trait, augment or
 * word (index built here, lib/search) and opens its entry on the page. Set
 * sections carry the set and patch; the rest say they hold for every set.
 * "Learn it" links come from the lessons' taught words (lib/search/lesson-links).
 */
export default function CheatSheetPage() {
  const { setNumber, patch } = currentPatch();
  const lookup = getSetLookup(setNumber);
  const sheet = lookup ? toCheatSheet(lookup) : null;
  const screen = lookup ? toDemoScreen(lookup) : null;
  const kit = lookup && screen ? toSandboxKit(lookup) : null;
  // The game files hold one more odds row than the highest normal level; show up to that level.
  const odds = lookup?.shopOdds()?.slice(0, rules.maxLevel) ?? null;
  const notes = getSetNotes(setNumber);
  const reference = cheatSheetReference(setNumber, lookup, sheet, getGlossary());
  const { glossary, topics } = reference;
  const setLabel = `Set ${setNumber} · patch ${patch}`;
  const setTag = <ScopeTag setLabel={setLabel} />;
  const anySetTag = <ScopeTag />;
  const shown = (id: string) =>
    id === "screen"
      ? screen
      : id === "radiant"
        ? (sheet?.radiants.length ?? 0) > 0
        : id === "artifacts"
          ? (sheet?.artifacts.length ?? 0) > 0
          : ["new", "levels", "words"].includes(id) || sheet;

  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      <PageHeader
        title="Cheat sheet"
        intro={
          <>
            Things worth looking up between games: where everything is on the screen, what is new in this set, what components make, the
            special items you can&apos;t build, which
            units share a trait{sheet ? ` in set ${sheet.setNumber}` : ""}, about when to level and what the words
            players use mean.
          </>
        }
      />

      <SectionNav
        sections={SECTIONS.filter((s) => shown(s.id))}
        search={<CheatSheetSearch payload={reference.search} setLabel={`set ${setNumber}, patch ${patch}`} augmentsLesson={topics.augments} />}
      />

      {screen && (
        <section id="screen" aria-labelledby="screen-heading" className="mt-10 scroll-mt-20">
          <SectionHeading
            id="screen-heading"
            title="The screen"
            aside={anySetTag}
            eyebrow={<SectionKind kind="tool" />}
            className="mb-5"
            intro={
              <>
                A picture of the game on a computer, with real units from this set. The phone game has the same parts; on a
                small screen this picture stacks them. Pick a part to see what it is for, or switch to the practice round to
                buy, sell and move units yourself.
              </>
            }
          />
          {kit && <ScreenPractice screen={screen} kit={kit} />}
        </section>
      )}

      <section id="new" aria-labelledby="new-heading" className="mt-16 scroll-mt-20">
        <SectionHeading
          id="new-heading"
          title="New in this set"
          eyebrow={<SectionKind kind="learn" />}
          // The tag names the patch the notes were checked on, which is the current one once they are rechecked.
          aside={notes?.patch && notes.patch !== patch ? <ScopeTag setLabel={`Set ${setNumber} · checked on patch ${notes.patch}`} /> : setTag}
          intro={notes ? `What set ${setNumber} adds to the usual rules. Later patches can change the details.` : undefined}
        />
        {notes ? (
          <Card padding="lg" className="mt-5 max-w-3xl">
            <h3 className="text-xl text-accent">{notes.title}</h3>
            {notes.patch && notes.patch !== patch ? (
              // Never shown as current: notes last checked on an older patch say so first.
              <p className="mt-2 rounded-control bg-sunken px-3 py-2 text-sm text-ink">
                <strong className="font-bold text-retry">Possibly out of date.</strong> Last checked on patch {notes.patch}
                {notes.checkedOn ? ` (${longDate(notes.checkedOn)})` : ""}; the game is on patch {patch} now.
              </p>
            ) : (
              notes.checkedOn && (
                <p className="mt-1 text-sm text-ink-muted">
                  Checked against patch {notes.patch} on {longDate(notes.checkedOn)}.
                </p>
              )
            )}
            <ul className="mt-4 grid list-none gap-3 p-0">
              {notes.paragraphs.map((p) => (
                <li key={p} className="max-w-prose border-l-2 border-line-strong pl-3 text-base">
                  {p}
                </li>
              ))}
            </ul>
            {notes.examples.length > 0 && (
              <ul className="mt-5 grid list-none gap-2 p-0 sm:grid-cols-2">
                {notes.examples.map((e) => (
                  <li key={e.name} className="flex items-center gap-3 rounded-control bg-sunken p-2">
                    <Image src={e.imageUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-md" />
                    <span className="min-w-0 text-sm">
                      <strong className="block font-bold text-ink">{e.name}</strong>
                      <span className="text-ink-muted">{e.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {notes.unconfirmed && (
              <div className="mt-6 rounded-control border-2 border-dashed border-line-strong p-4">
                <p className="text-base font-bold">Not confirmed on patch {patch}</p>
                <p className="mt-1 max-w-prose text-sm text-ink-muted">
                  These come from notes on patch {notes.unconfirmed.lastSeen} and aren&apos;t in the current game data, so
                  they may have changed.
                </p>
                <ul className="mt-3 grid list-none gap-2 p-0">
                  {notes.unconfirmed.paragraphs.map((p) => (
                    <li key={p} className="max-w-prose text-sm text-ink-muted">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        ) : (
          <Card padding="lg" className="mt-5">
            <p className="max-w-prose text-base text-ink-muted">
              No notes on set {setNumber}&apos;s own mechanic yet. The lessons and the rest of this page cover the rules
              every set shares.
            </p>
          </Card>
        )}
      </section>

      {!sheet ? (
        <Card padding="lg" className="mt-16">
          <h2 className="text-2xl">Set details are not downloaded yet</h2>
          <p className="mt-2 max-w-prose text-base text-ink-muted">
            Item recipes, traits and units show here once the set files are downloaded with{" "}
            <code>npm run fetch-set-data</code>.
          </p>
        </Card>
      ) : (
        <>
          <section id="items" aria-labelledby="items-heading" className="mt-16 scroll-mt-20">
            <SectionHeading
              id="items-heading"
              title="Item recipes"
              aside={setTag}
              eyebrow={<SectionKind kind="tool" />}
              intro="Any two components combine into one finished item. Put one component on a unit, then drop a second component on the same unit."
            />
            <LearnLink lesson={topics.items} />
            <div className="mt-5">
              <RecipePicker components={sheet.components} recipes={sheet.recipes} />
            </div>
          </section>

          {sheet.radiants.length > 0 && (
            <section id="radiant" aria-labelledby="radiant-heading" className="mt-16 scroll-mt-20">
              <SectionHeading
                id="radiant-heading"
                title="Radiant items"
                aside={setTag}
                eyebrow={<SectionKind kind="quick" />}
                intro="Radiant items are much stronger versions of finished items. You can't build them from components: they come from certain rewards during a game."
              />
              <div className="mt-5">
                <SpecialItems items={sheet.radiants} label="Radiant items" />
              </div>
            </section>
          )}

          {sheet.artifacts.length > 0 && (
            <section id="artifacts" aria-labelledby="artifacts-heading" className="mt-16 scroll-mt-20">
              <SectionHeading
                id="artifacts-heading"
                title="Artifacts"
                aside={setTag}
                eyebrow={<SectionKind kind="quick" />}
                intro="Artifacts are special items with stats and an unusual, strong effect. Like radiant items, they aren't built from components: they come from certain rewards."
              />
              <div className="mt-5">
                <SpecialItems items={sheet.artifacts} label="Artifacts" />
              </div>
            </section>
          )}

          <TraitsAndUnits
            traits={sheet.traits}
            units={sheet.units}
            aside={setTag}
            learn={{ traits: <LearnLink lesson={topics.traits} />, units: <LearnLink lesson={topics.units} /> }}
          />
        </>
      )}

      <LevelGuide levelling={getLevelling()} setNumber={setNumber} odds={odds} aside={anySetTag} learn={<LearnLink lesson={topics.levels} />} oddsTag={setTag} />

      <section id="words" aria-labelledby="words-heading" className="mt-16 scroll-mt-20">
        <SectionHeading
          id="words-heading"
          title="TFT words"
          aside={anySetTag}
          eyebrow={<SectionKind kind="learn" />}
          intro={
            <>
              Words you&apos;ll hear from other players and in guides, in plain English. Where a lesson teaches the
              word, its link takes you there.
            </>
          }
        />
        <GlossaryList glossary={glossary} />
      </section>

      <div className="mt-16 flex flex-col gap-3 border-t border-line pt-8 sm:flex-row">
        <Button href={LESSONS_HREF} size="lg" fullWidth className="sm:w-auto">
          Back to the lessons
        </Button>
        <Button href="/boards" variant="secondary" size="lg" fullWidth className="sm:w-auto">
          Recommended boards
        </Button>
      </div>
    </Container>
  );
}
