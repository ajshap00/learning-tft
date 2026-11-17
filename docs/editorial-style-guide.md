# Editorial style guide

The one reference for anyone editing words on the site: lessons, replays, quizzes, coaching text, reference cards and the interface. Written 2026-11-14 from a count of the copy as it stands. Where the site already agreed with itself, the guide follows the majority, so most pages need no change. Each rule that will cause edits says roughly how many.

Read with it:
- `CLAUDE.md`, "Hard rules" and "Design". Those rules win over this guide.
- `docs/lesson-content.md`, "Lesson shape and wording rules", "Feedback wording rules" and "Replays": lesson structure, placeholders and accuracy. This guide agrees with it and does not repeat its limits.
- `docs/design-system.md`, "Rules for screens": where each label and button sits.

## 1. Voice by surface

| Surface | Voice | Shape |
|---|---|---|
| Lessons, replays, situations | A friendly, knowledgeable coach talking to one player. "You", contractions fine. | Connected sentences that carry the reason ("because", "so", "which means", "otherwise", "instead"). Explain each game word the first time it appears. Never clipped fact-sheet lines. |
| Quiz questions and explanations | The same coach. The question is a short moment; the explanation says why the answer wins and why the others lose here. | A `takeaway` is one line for future games, often a question then the move ("Low health? Build the best item your components make now, for a unit that can use it."). |
| Coaching (test results, report card, teacher's note) | Kind and specific. Start with one thing that went well; one fix, tied to a real number, linked to a lesson. | Never "bad" or "wrong": say "next time, try". A miss in any check is "Not quite". |
| Interface labels and buttons | Plain, short, the site's own words. | A button says what happens: "Open the cheat sheet", "Start learning", "Show me how". |
| Reference cards (boards tips, Play it when / Skip it when, cheat sheet) | Short imperative lines. | Stay within the word budget in code: `BUDGET` in `lib/boards/tips.ts`, `WHEN_LIMITS` in `lib/boards/when.ts`. A glossary word may appear as shorthand only when it is linked to the glossary. |
| Errors, empty and loading states | Calm, no blame. | See section 7. |

How to explain a mechanic in a lesson (owner, 2026-11-15). Walk through it in the order it happens in a game, one short step at a time, and end on a worked example with real numbers:
- Not this: "Most rounds pay you 5 gold to spend, though the first few rounds pay a little less. On top of that you earn interest on the gold you're holding, plus bonus gold for a streak."
- This: "At the start of each round, you earn gold. 5 is the base. You can earn bonus gold a few ways. Interest: every 10 gold you hold, up to 50, earns you 1 extra gold per round. So if you end a round on 10 gold, you start the next one earning +6 instead of +5. Another way is streak gold, which grows with the length of your win or loss streak."
- The numbers in lesson files still come through placeholders.

On every surface:
- Keep conditional advice conditional. Do not turn "usually", "often" or "at low health" into "always" or "never". Keep the four grades of advice apart: impossible (the game will not let you), unlikely, costly (works but spends health, gold or tempo), reasonable.
- No hype or filler ("let's dive in", "pro tip", "simply", "just"), no emoji, no exclamation marks. The one exception is the teacher's "try this next!" on the school sheets.
- Never tell the player what to do during a live game. Lessons are study material.
- Legibility over style: everyday words, short sentences, no puns that hide the topic.
- Do not imitate Riot's client wording or branding: no "Summoner", "Victory", "Defeat", "Little Legend" or "Find match". Game words the game itself shows inside a labelled game picture (Buy XP, Reroll, "Lvl 6") are fine there.

## 2. Capitalisation

Sentence case everywhere: capital on the first word and on proper nouns only. This is already the site's style (of 175 lesson headings, the only one with inner capitals is "Attack, Magic or Hybrid", which are role names; none among 45 lesson and situation titles; 4 of 114 interface labels have an inner capital, all for "Riot ID" or "Learning TFT").

| Item | Rule | Example |
|---|---|---|
| Page titles, section headings, lesson titles, card headings | Sentence case, no full stop | "Make your gold grow", "When to level up" |
| Buttons, nav, tabs, badges, chips | Sentence case | "Cheat sheet", "Sign out on every device", "Top 4", "Stronger with one" |
| Browser tab title | "<Page> · Learning TFT" | "Recommended boards · Learning TFT" |
| Game words in a sentence | Lower case | gold, interest, carousel, augment, trait, reroll, component, stage 4 |
| Official names (units, traits, items, augments, roles) | Exactly as the game data writes them | "Attack Caster", "Magic Tank" |
| Proper nouns | Capitalised | Riot ID, Riot Games, Teamfight Tactics, TFT, Learning TFT |
| A button or label named in running text | Its exact label, no quotes | "press Next", "Press Lose a fight" |

Feature names are capitalised as names on labels and at the start of a line, and lower case inside a sentence: "Open the cheat sheet" (button), "the cheat sheet has every recipe" (sentence).

## 3. Feature names

| Feature | Label | In a sentence | Not as a name for it |
|---|---|---|---|
| Lessons | Lessons | the lessons, lesson 3 | course, module |
| The three levels | Fundamentals, Intermediate, Advanced | "the Advanced lessons" (always capitalised: they are names) | beginner, expert, quick start, next steps (those are track ids) |
| Quizzes | Quizzes | a quiz, the quizzes | test, exam |
| Quiz groups and subjects | the lesson levels (Fundamentals, Intermediate, Advanced), each with a mixed quiz ("Start a mixed quiz"); subjects as `QUIZ_SUBJECTS` names them ("Shop and upgrades", "Health and losses", "Item decisions") | the Items quiz, the Fundamentals final quiz | |
| Practice round | Practice round | the practice round | sandbox, simulator, practice game |
| Cheat sheet | Cheat sheet | the cheat sheet | guide, reference |
| Boards | Boards (nav), Recommended boards (page title) | the recommended boards, a recommended board | comps, tier list, meta comps |
| Coaching grade | Coaching grade | your coaching grade | rank, rating, MMR, ELO, score as a standalone name |
| Riot-powered coaching (Riot ID, games, coaching grades, ranked standing) | For invited testers | "Riot-powered coaching is for invited testers" (add "for now" where it reads as a status) | |
| Grade subjects | Gold, Leveling, Upgrades, Items, Making the most of your team, Contested units | "subject" is the reader's word; "area" is the code name only | "Positioning" or "Scouting" as grade subjects (those are code keys only) |
| Grade words | Excellent, Strong, Solid, Getting there, Room to grow (`LETTER_LABELS`) | | |
| Board strength | Strong, Playable, Niche (tier names only) | | Owner, 2026-11-15: the Boards page is grouped in these tiers, but no number behind them is shown: no average place, rates, games counts or "how it's ranked" text with figures |
| School sheets | Report card (lessons and quizzes, on My progress for everyone), Coaching report card (games, testers), Test results, Student card | the report card, your coaching report card, your gradebook | |
| My progress (2026-11-16; was Profile) | My progress (nav, page title, links) | My progress, your games | match history, profile |

The last column bans those words only as names for the feature: "nervous beginners" and "Test results" stay.

Use "board" on the site, not "comp" (the Compare view, the one place "comp" appeared, was removed on 2026-11-15).

## 4. Terminology

One term per thing. Glossary `term` and `alsoCalled` entries in `content/glossary.json` keep the community slang on purpose (econ, comp, BIS, rolldown); do not "fix" them.

| Use | Not | Notes |
|---|---|---|
| 3-cost unit, a 2-star 3-cost | 3 gold unit, three-cost, 3-gold, tier 3 | Gold only for prices: "costs 3 gold". 352 uses of "N-cost"; 0 of "N gold unit". |
| 2-star, 3-star, 1-star | two-star, 2*, ★★ | "at 3 stars", "to 2 stars" after a preposition is fine. 539 uses; "two-star" only in code ids. |
| level 1 to level 10 | level 11 | The highest level is `maxLevel` (10). |
| experience | XP | 83 to 17 in content. "XP" only on the game's own labels inside game pictures ("Buy XP"), in tight table headings ("XP needed") and as the glossary term. |
| level up (verb and noun), leveling | level-up, levelling | Open in both uses: "right after a level up". No reader copy uses "level-up" today. |
| reroll (noun and verb), roll (verb) | re-roll, refresh the shop | "Reroll" is the word lesson 3 teaches; "roll" is the accepted verb for rerolling, in set phrases too ("roll at level 7", "slow roll"). "Refresh the shop" may follow once as a gloss for beginners; about 16 uses in quiz and grading text read as a synonym and should become "reroll". |
| roll down (verb), a roll-down (noun) | rolldown | Matches the 23 existing "roll-down" nouns. |
| health | HP, life, hit points | |
| knocked out | eliminated, dead | 46 to 0 in prose. Placeholders such as `{{eliminatedAtHealth}}` stay. |
| front line, back line (the units) | frontline, backline | "front-line unit", "back-line unit" before a noun. 86 "front line" to 7 one-word uses, and those are ids. |
| front row, back row (the hex rows) | | A position on the board, not a synonym for front line. |
| component | item part, part | Owner, 2026-11-15: the small pieces that combine into finished items. Lesson 6 ("Build powerful items") teaches the word; before it, gloss it on first use ("components, the small pieces that combine into items", as lesson 2 does). Bare "part" survives only in code, ids and keys (`"parts": 2`, `focus: "parts"`, `{{parts:ID}}`). |
| finished item | full item, completed item | 123 to 1. |
| carry, main tank, item holder | hyper carry, holder unit | Define on first use outside the glossary. |
| board (the space and the team on it), team (the units you own) | comp, composition | See section 3 for "comp". |
| win streak, loss streak | losing streak, winning streak, lose streak | 141 to 4. |
| game | match | The route is `/matches`; the reader never sees "match". |
| top 4 (noun), top-4 (before a noun), Top 4 (label) | top four, top-four | "the top-4 teams". `content/grading/index.ts` writes "the top 4 teams" twice: change to "top-4". |
| 1st, 2nd ... 8th (finishing places), 1st place | first place, eighth | About 6 "first place" / "second place" in quiz text to change. "First" stays for order: "the first carousel". |
| player, you | summoner | |
| Riot ID | Riot Id, summoner name, gamertag | |

Rank words: never "rank", "ranked", "ranking", "MMR", "ELO", "climb" or "ladder" for the coaching grade, the player or their progress (tests and loaders reject them in grade text, replays and boards tips). The only exception is Riot's own ranked standing, shown as Riot names it: "Ranked now · from Riot", "Gold II · 45 LP", "ranked games". No leaderboards. Boards are no exception (2026-11-14): they are grouped Strong, Playable or Niche and ordered "strongest first", never "ranked", "our ranking" or "tier list".

Taught words: pivot, tempo, slam and similar appear in lessons only once a lesson has taught them. Undefined shorthand is out of lesson and replay text altogether (econ, rolldown, cap, flex), and so is "unit waiting": say "a strong unit on the bench ready for the board" (`docs/lesson-content.md`; the replay test rejects "econ" and "rolldown"). One exception: "flex slot" is a taught term (Advanced lesson 10, "Win the late game"), so it may appear in that lesson once it is taught and in its replays; bare "flex" stays out.

## 5. Numbers, punctuation and spelling

Numbers
- Never type a game number into lesson, replay or situation text. Use the `{{placeholder}}` from `data/rules.json` or `data/levelling.json`, or say it without the number (`docs/lesson-content.md`). This overrides every rule below.
- Numerals for game quantities: gold, health, levels, stages, costs, stars, percentages and anything a placeholder fills ("34 gold", "level 7", "+3"). Words for small everyday counts in prose: "two pairs", "three items" (148 to 29 in content).
- Signed income: "+3 gold", "+{{maxInterest}}".
- Stage and round: `4-2` with a hyphen. Write "stage 4" in lower case inside a sentence. "Round 4-2." may open a sentence in quiz context lines. "Stages 2 and 3", "from stage 4".
- Ranges: "2 to 4", "levels 7 to 8". No en dash for ranges: a dash reads as a stage-round. The en dash "–" appears only as an empty table cell.
- Percentages: "40%", no space.

Dates
- American, month spelled out: "November 13, 2026" (owner, 2026-11-14). `longDate` in `lib/format.ts` writes it; use it rather than formatting a date by hand. Saved data keeps "2026-11-13".
- One exception: a game's start time in the games list (`components/matches/LocalTime.tsx`) follows the reader's own browser language and time zone ("Fri, Nov 13, 8:15 PM"), since it is a moment in their day.

Punctuation
- Straight quotes and apostrophes everywhere (no curly ones exist on the site today).
- No Oxford comma: "gold, the shop and items" (82 to 7). Add one only when a list would otherwise misread.
- No em dashes (none in reader copy). Use a colon, comma or full stop. The colon is the site's usual joiner: "Spend it: gold you hold when knocked out is wasted."
- "…" (one character) in loading states: "Loading the lesson…" (16 to 4).
- No "e.g." or "i.e." (none today): write "such as", "like" or "that is".
- No full stop on headings, buttons, labels or chips. Full stops on sentences in cards, notes and explanations.
- "·" separates short items in a line: "Fundamentals · Lesson 3 of 9".

Spelling
- American (owner, 2026-11-14): leveling, color, center, favor, stabilize, practice (noun and verb), canceled, gray. Applies to all site text; code identifiers, JSON keys, ids and routes keep their names.
- Game stat names as the game writes them: "armor", "magic resist", "attack speed".

Abbreviations
| Abbreviation | Rule |
|---|---|
| TFT | Fine anywhere, since the site is called Learning TFT. Spell out "Teamfight Tactics" once on the landing page and in page descriptions. In lessons, "the game" usually reads better. |
| XP | See "experience" in section 4. |
| AD, AP | "attack damage" and "ability power" in lessons, quizzes and coaching. AD and AP only as glossary terms and in tight stat chips. |
| MR | "magic resist" in prose; MR only as a glossary alias. |
| LP | Only inside Riot's ranked standing ("45 LP"). Never explained or used elsewhere. |
| PvP, PvE | Glossary only. In prose: "a fight against another player", "a monster round". |
| Avg | Not used. "Average place" for the player's own games; board averages are never shown. |

## 6. What editors must not change

- Official names of units, traits, items, augments and roles. They come from the game data, verbatim, even when they look odd.
- Numbers, game states and answers: `state`, `facts`, `board`, `bestOptionId`, `correctOptionId`, `answer`, health, gold, levels, rounds. Changing an option's wording must keep it as clearly better or worse as before.
- Ids and keys: every `id`, `track`, `lessonId`, `unitId`, `itemId`, track ids (`quick-start`, `next-steps`, `decisions`), quiz subject ids, `AreaKey`s. Saved progress is keyed by them.
- Placeholders, character for character: `{{unit:ID}}`, `{{item:ID}}`, `{{trait:ID}}`, `{{parts:ID}}`, `{{left:ID}}`, `{{maxInterest}}` and the rest. Do not split, merge or retype them.
- Text that works as a key: a glossary or lesson `term` (`see` links, the first-taught test and the sky underlining match it); a card `heading` (replay `figures` match it exactly); a card's last line (it becomes the card's bold takeaway, so reordering sentences changes it).
- Loader and test limits: `LESSON_LIMITS` and `TRACK_SHAPE` in `lib/lessons/types.ts`, `SCENARIO_LIMITS`, `REPLAY_LIMITS`, `CHECKLIST_LIMITS`, `SET_NOTES_LIMITS`, `BUDGET`, `WHEN_LIMITS`. These constants are the authority; do not restate their numbers in copy or docs.
- Wording that tests check: setup lines against the picture (`tests/lessons-advanced.test.ts`, `tests/lessons-replays.test.ts`), banned words in grade text (`tests/rating-describe.test.ts`) and boards tips (the banned-wording check in `lib/boards/tips.ts`).
- Generated copy: boards tips, Play it when / Skip it when lines and coaching summaries are built in code from facts. Edit the template in its source file, not a single output.
- The Riot notice in `components/site/SiteFooter.tsx`, word for word.
- Privacy and data statements (settings, sign-in, the privacy lines). They are factual claims about what the site stores: flag a wording problem instead of rewording it.
- No source credits. Pages never say where numbers or boards came from (no site names, no "data from"). Riot is the exception: "from Riot", "Riot's record shows only …" and the Riot notice stay. The only other allowed pointer is a plain "For more detailed data, see TFT Academy, MetaTFT or tactics.tools." Provenance stays in `_sources` and `source` fields.
- Developer strings (`npm run …`, thrown loader errors, code comments) are out of scope.

After any edit, run `npm test` and `npm run typecheck`. A loader that rejects a sentence is telling you a limit, not asking for a workaround.

## 7. Error, empty and loading states

| State | Pattern | Examples on the site |
|---|---|---|
| Loading | "Loading <the thing>…" | "Loading the lesson…", "Loading your profile…" |
| Empty, nothing yet | "No <things> yet" as the heading, then one line on how to get some | "No games yet", "No boards saved for this set yet." |
| Empty, filtered out | Say nothing matched, then the way out | "No comps match. Clear a filter or the search to see more." |
| Our failure | "Something went wrong" plus "Please try again in a minute." Never blame the reader. | "Something went wrong on our side. Please try again in a minute." |
| Could not find or reach | "We couldn't <verb> <thing>." plus what to check | "We couldn't find that Riot ID. Check the spelling and the part after the #, then try again." |
| Refused action in a picture | "Not yet." then why | The practice round's event line |
| Not enough data | Say what is missing, never guess | "No grade: not enough data" |

Use "we" for the site and "you" for the reader. No error codes, no technical words (network, server, 500) in the reader's text.

## 8. Flag, do not fix

If something reads as factually wrong (a rule of the game, a number, an answer that looks weaker than another option, an item that cannot be built, a claim about Riot or privacy), do not rewrite it. Facts are checked against the data before they ship, and a confident edit can make a correct line wrong.

Instead, leave the text as it is and add a line to your report:

```
FLAG <file>:<line or id> | "<quoted text>" | <what looks wrong> | <the source you checked, or "unchecked">
```

Wording fixes (voice, terms, punctuation, spelling) are yours to make. Anything that changes what a line claims is a flag.

## Open questions for the owner

- `docs/lesson-content.md` still says 2 to 4 sections (6 on deeper tracks); `TRACK_SHAPE` now allows 6 and 8. The code is right; the doc is stale.
- The cheat sheet's section menu says "When to level" while its heading and the glossary say "When to level up".
