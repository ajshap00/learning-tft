# Lesson Content — First Draft

> Update 2026-11-12 (wording rewrite): the live lesson text is in `content/lessons/*/*.json` and follows "Lesson shape and wording rules" just below. The drafts further down are history; edit the JSON files.

## Lesson shape and wording rules (2026-11-12)

Shape (`lib/lessons/types.ts`, checked by the loader with `LESSON_LIMITS`):
- `title`: 2 to 6 words, at most 40 characters.
- `subtitle`: one line under the title, at most 13 words and 80 characters. It says exactly what the lesson covers; it is not a second hook.
- `goal`: finishes "After this lesson you can ..." (leave that lead-in out).
- `pictureTask`: one line telling the learner what to do with the picture ("Press Lose a fight and watch your health drop").
- `sections`: the counts per track live in `TRACK_SHAPE` (`lib/lessons/types.ts`), which is the authority; at the time of writing (raised 2026-11-13) Fundamentals allows 2 to 6 sections and Intermediate and Advanced 2 to 8, every track 2 to 4 `lines` a section, one sentence each. Each section has a plain `heading` of at most `LESSON_LIMITS.headingWords` (5) words. The reader shows one card (section) at a time, its lines joined as one short paragraph. Order: what it is, how it works, what you do. The deeper tracks get depth from more sections (what it is, why it matters, how to do it, when not to), never longer paragraphs. No sentence over `LESSON_LIMITS.sentenceWords` (30) words in sections, `inGame` or `mistake` (the loader checks).
- `terms` (optional, "New words"): every game word the lesson teaches first, meaning under 12 words. A word appears only in the lesson that first teaches it (a test checks).
- `seeAlso` (optional): `{ label, href }`, a link to another page of this site shown as a button at the end of "The idea". `href` must be a site path starting with one "/" (the loader rejects outside links). The label says where it goes ("See the recommended boards"); a lesson line should mention that page in plain words too.
- `recap` (2026-11-14, "What you learned"): 2 to 3 takeaways shown under the finished quick check, each at most `LESSON_LIMITS.recapWords` words. Each restates a reason the lesson itself teaches (never a new fact), in different words from its headings, its cards' first and last lines, `inGame` and `mistake`. Numbers only through `{{placeholders}}`; hedges stay as conditional as in the lesson. Where a quiz kind names the lesson (`KIND_LESSON`), the tile links to the quizzes page with that subject's name.
- Unchanged: `id`, `track`, `order`, `visual`, `visualAlt`, `inGame` (Read more tips), `mistake`, `checks`, `{{placeholders}}`. Ids never change: saved progress is keyed by them.
- Unit costs (owner, 2026-11-12): name a unit by its cost tier, "a 1-cost unit", "3-cost units", "a 2-star 3-cost"; never "a 1 gold unit". Gold is only for prices and totals ("costs 3 gold to buy", "a reroll costs 2 gold"). There is no level 11: the highest level is `maxLevel` (10).
- Level timings (2026-11-12): `{{level4Round}}` to `{{level9Round}}` give the "mixed results" cell of `data/levelling.json` (the cheat sheet table), so a lesson's "level 7 around ..." always matches the table. Never type a level timing by hand.

Wording (voice rules, 2026-11-12, replacing the old "under 15 words, one idea each" rule):
- Title: engaging and concrete, says what the learner gets or does ("Make your gold grow", "Level up or reroll?"). No bare topic nouns, no hype, no exclamation marks, no puns that hide the topic: a beginner scanning the board must still see which lesson covers gold, items or traits.
- Voice: a friendly coach talking to one new player. Say "you". Contractions are fine.
- Connected sentences that carry the reason: what to do, why, what happens if you don't, and what to do instead. Use "because", "so", "which means", "otherwise", "instead". A reason must itself be a fact the lesson already teaches, a rule from `data/rules.json`, or a plain consequence of those; if unsure, leave the reason out.
- Where it helps, one concrete moment ("Say you own two copies and a third shows up in the shop..."), with every number through a `{{placeholder}}` or phrased without a number.
- Still plain: explain each game word the first time it appears; no undefined shorthand (econ, rolldown, cap, flex; pivot and tempo only once taught); everyday words; American spelling (owner, 2026-11-14).
- No hype or filler ("let's dive in", "pro tip", "simply", "just"), no exclamation marks, no emoji, no jokes at the reader's expense, never rank, MMR, ELO, climbing or ladder talk.
- Natural sentence length, most between 10 and 25 words, none over about 30. A section is a short paragraph of 2 to 7 short sentences (at most 120 words). Prefer several short sentences that walk through the idea in order, with a worked example, over a few dense ones (owner, 2026-11-15). Do not pad: add the reason, not waffle.
- `mistake`: 2 to 3 sentences: the mistake, why it hurts, what to do instead. `terms[].meaning` stays short (under 12 words). `visualAlt` stays factual.
- Coverage: keep every fact the lesson teaches; fill gaps only with core rules that are stable across sets. Numbers only through `{{placeholders}}` from `data/rules.json`; if a fact needs a number that is not there, say it without the number. Never name a unit, trait, item or augment (pictures pick them from set data). Never tell the player what to do in a live game; this is study material.
- Checks: each question is answerable from that lesson's own sections. A miss is "Not quite".
- Never call anything rank, MMR or ELO.

## Card figures (2026-11-13)

Every reading card (a `sections` entry) can carry one small picture, its `figure`, drawn inside the card: under the text, or beside it once the card is wide enough. The spec names a **kind** and **rules**, never a unit, item, trait or augment, so the picture refills itself from the next set's data. The loader checks every spec (`lib/lessons/figures.ts`: unknown kinds, unknown keys and values outside the choices below fail `npm test`), `lib/lessons/figure-resolve.ts` turns it into plain props on the server, and `components/lesson/figures/*` draws it. A spec the set cannot fill (no saved boards, no augments) draws nothing, and `tests/lessons-figures.test.ts` fails, so a refresh never silently loses a picture.

Rules for writing them:
- Aim for a figure on every card. Pick the kind that shows the card's own point, not the lesson's main picture again; vary kinds within a lesson where the text allows.
- The "New words" card is not a section and never has a figure: it is drawn as a word list in the cards' shape (a sky book where a card has its number, one ruled row per word, the word in sky beside its meaning, over it on phones).
- Game pictures carry the "Picture of the game" label (added for you: "· example numbers" when a number is made up, "· a recommended board" when units come from a saved board). Only `checklist` is the site's own look and has no label. Do not draw game colours or hexes anywhere else.
- Every number comes from `data/rules.json`, the set's files or a stated example; alt text is generated from the spec. Do not change lesson text to fit a figure; pick a figure that fits the text.
- Checklist lines are lesson text: same voice and placeholder rules, at most 12 words a line (title at most 6), 2 to 6 lines, no names.
- Keep it to one figure per card. If no kind fits a card, use a `checklist` of the card's own steps rather than a loosely related picture.

| Kind | Parameters | Shows | Use for | Example |
|---|---|---|---|---|
| `units` | `pick`: `costs` (one unit per cost; add `"show": "pool"` for the shared pool's copies), `carry-and-tank`, `roles` (one per job), `damage-types` (Attack, Magic, Hybrid; when no unit in the whole set has a Hybrid role the picture says so: "This set has no Hybrid units, so only Attack and Magic show"), `front-line` (tanks and fighters), `back-line` (marksmen and casters), `upgraded-vs-dearer` (a 2-star cheap unit beside a 1-star dearer one, with health), `board` (a recommended board's units) | Faces in cost frames with a note under each | Costs, roles, the shared pool, which units matter | `{ "kind": "units", "pick": "costs", "show": "pool" }` |
| `starup` | `stars`: `2` or `3` | Three copies, an arrow, the upgraded unit, health before and after | Upgrading, copies | `{ "kind": "starup", "stars": 2 }` |
| `bench` | `show`: `pairs` (nine slots, two pairs ringed), `sell` (a 3-cost unit at 1, 2 and 3 stars with what each sells for) | The bench | Pairs, rolling, selling | `{ "kind": "bench", "show": "pairs" }` |
| `shop` | `show`: `row` (five shop cards), `upgrade` (a card glowing because it completes a pair on the bench), `buttons` (gold, the level box, Buy XP and Reroll with their costs); with `buttons`, optional `level` 1 to 10 (default 6; at 10 the box reads "max" and there is no experience to buy) | The shop bar | The shop, rerolls, buying experience | `{ "kind": "shop", "show": "buttons", "level": 8 }` |
| `trait` | `show`: `members` (three units sharing a trait and its badge), `bench` (one on the board, one on the bench, the trait still off), `ladder` (the trait's steps, the one reached lit) | Trait badge and steps | Traits switching on, breakpoints | `{ "kind": "trait", "show": "bench" }` |
| `recipe` | `item`: `carry` (a recommended carry's item), `tank`, `opening` (an early holder's first item), `emblem` (component + special component), `special` (two special components) | Component + component = item, and who holds it | Building items, slamming, the component you keep | `{ "kind": "recipe", "item": "carry" }` |
| `items` | `show`: `stacked` (the carry with its full build), `spread` (the same items one per unit), `carry` (build plus the stats it gives), `tank` (build plus health, armor and magic resist ticked or crossed), `holder` (early holder, arrow, final carry), `components` (every standard component with the stats it gives) | Items on units | Who gets items, stacking, mixing stats, holders | `{ "kind": "items", "show": "tank" }` |
| `board` | `step`: `early`, `mid`, `final`; `highlight`: `none`, `front`, `back` (rows lit), `carry`, `tank` (one unit outlined; early on the item holder or front unit stands in), `weak-side` (the side with fewer units lit), and with `final` only: `carry-and-tank` (the carry and main tank outlined together) or `melee-carry` (a saved board whose melee carry has its main tank on a touching space, both outlined; the note says "right beside it", "just in front of it" or "just behind it" from their spaces); optional `traits`: `true` adds that step's trait list beside the board (under it when narrow): up to six badges with their counts, traits several units switch on first, then one-unit traits, then traits still off | Your half of the board, front at the top | Positioning, the front and back line, how a board grows, traits switching on | `{ "kind": "board", "step": "mid", "highlight": "none", "traits": true }` |
| `stages` | `stage`: a stage-round such as `"3-2"`; `focus` (optional): `fight`, `augment`, `carousel`, `monster` | The stage tracker at that round and a key to its round icons, the focus lit | Rounds, carousels, augment rounds, timings | `{ "kind": "stages", "stage": "2-4", "focus": "carousel" }` |
| `gold` | `show`: `interest` (with `gold`, 0 to 80: the gold tab and the interest steps lit), `income` (one round's gold line by line), `growth` (saved gold growing over five rounds, interest marked) | Gold and interest | Interest, income, saving | `{ "kind": "gold", "show": "interest", "gold": 34 }` |
| `level` | `level`: 1 to 10 | The level box, team size, spaces lit and the shop odds there | Levels, board size | `{ "kind": "level", "level": 7 }` |
| `odds` | `levels`: 1 to 4 levels; `cost` (optional): 1 to 5 to keep one cost bright with its percentage | One cost-coloured bar per level | Shop odds, where to roll | `{ "kind": "odds", "levels": [4, 6, 8], "cost": 3 }` |
| `streak` | `results`: up to 10 rounds as `W` and `L`, oldest first | Rounds, the streak beside the gold, the streak steps with the one reached lit | Streaks, mixed results | `{ "kind": "streak", "results": "LLLLL" }` |
| `health` | `show`: `lobby` (eight players' health bars), `places` (1st to 8th, the top lit), `loss` (with `stage` and `survivors`: base damage + units left = health lost; optional `health`, 1 to 100, the health before the fight, default 100; its bar is measured against the starting health, so low health reads as a short bar) | Health and places | Winning, losing health, good finishes | `{ "kind": "health", "show": "loss", "stage": 4, "survivors": 3 }` |
| `augments` | `show`: `kinds` (one card per kind), `economy` (economy augments that pay in different ways) | Real augment cards from `augment-examples.json` | Augments | `{ "kind": "augments", "show": "kinds" }` |
| `checklist` | `title`, `items` (2 to 6 lines), `ticked` (optional: positions in `items`) | The site's own checklist tile, no game look | Abstract cards: habits, questions to ask, checklists | `{ "kind": "checklist", "title": "Before you roll", "items": ["Hold {{maxInterestGold}} gold first", "Count your pairs"] }` |

Models: `quick-start/03-gold.json`, `next-steps/03-streaks.json` and `decisions/02-team-strength.json` have a figure on every card.

## Picture focus (2026-11-13)

A lesson's main picture can guide the eye one part at a time, so a busy picture opens with one clear starting point instead of everything at once. A section may name the part of the picture it is about in `focus`; while that card is open, `lesson/PictureGuide` outlines that part with a dashed line and leaves the rest of the picture as it is. The `pictureTask` line sits inside the picture's frame, under its label. Cards without `focus` show the picture plainly.

- The part names and their words live in `lib/lessons/focus-regions.ts` (`PICTURE_REGIONS`, keyed by `visual`). The loader rejects a `focus` that is not listed for the lesson's visual, and a test checks that each visual's component marks every listed part (`focusRegion("name")` spread on the element, or `region="name"` on `Stage`/`Scene`).
- To add parts to a picture: list them in `PICTURE_REGIONS` with a short lower-case label (at most 8 words, it finishes the card's "In the picture: ..." link on phones), mark the elements in the component, and add the visual's file to the map in `tests/lessons-focus.test.ts`. Parts may nest; the lit part's parents and children are never dimmed.
- Writing rules: when a lesson uses `focus`, card 1 must have one and it should be a part visible near the top of the picture, because it is the lesson's starting point. Point each card at the part its text is about; leave `focus` out for cards about habits or ideas the picture does not show (often the last card). Do not change card text to fit a part.
- Lessons with parts so far (2026-11-14): how-you-win (the player list, what your fight did, your own row), spend-or-save, team-strength, your-opening, starter-boards, unit-classes, who-gets-the-item, frontline-or-backline, augments, scouting-and-pivoting (the game screen: its parts are the screen areas, and the picture starts on the card's part). The lighter pictures (one control and one result) do without.

Earlier update (2026-11-11): each lesson added a one-line teaser (now `subtitle`), `inGame` points and an optional `mistake`; ideas from two beginner guides were folded in; a ninth lesson, "Your first game plan", was added.

All numbers below are core TFT rules that have been stable across sets, but each set can change them. Check every number against the live patch before shipping. Keep numbers in a data file (`data/rules.json`) so one edit updates every lesson.

Set-specific things (unit names, traits, the set mechanic) are left out on purpose. Examples that need a unit or trait should pull one from the current set data.

## Part 1: Fundamentals, "Learn the basics" (`quick-start`, 9 lessons)

The three tracks, their levels and words live in `content/lessons/tracks.json`: **Fundamentals** "Learn the basics" (`quick-start`, 9 lessons), **Intermediate** "See how it fits together" (`next-steps`, 10 lessons) and **Advanced** "Make the right call" (`decisions`, 10 lessons). Track ids never change, so saved progress keeps working.

The drafts below are the first version (one screen, one visual, 3 or 4 short lines, one check); the headings carry each lesson's current title and id. The live text is in `content/lessons/quick-start/`.

### Lesson 1: Win the survival game (`how-you-win`)
- Eight players. Everyone starts with 100 health.
- Your team fights another player's team automatically each round.
- Lose a fight and you lose health. At 0 you are out.
- Finishing in the top 4 counts as a good game. First place is the goal.
- "Stage" is taught here (a lesson 1 term), because losses grow each stage; lesson 2 teaches reading "3-2". The picture's key also says what the level badge means (2026-11-14).

Visual: 8 player portraits with health bars.
Check: "You finish 3rd. Good result or bad result?" Answer: good, top 4.

### Lesson 2: Know your rounds (`game-flow`)
- A game is split into stages (1, 2, 3...) and each stage into rounds (2-1, 2-2...).
- Most rounds are fights against other players.
- Some rounds are against monsters. They drop components and gold (lesson 2 glosses "components" on first use as the small pieces that combine into items; lesson 6 teaches the word, owner 2026-11-15).
- "Set" is explained where it first appears, at augments (a season with its own units and items), and is in the glossary (2026-11-14).
- Carousel rounds let every player grab one unit with an item from a shared circle. Players with the lowest health pick first.

Visual: a stage timeline with icons for player fight, monster round, carousel.
Check: "Who picks first on the carousel?" Answer: players with the lowest health.

### Lesson 3: Make your gold grow (`gold`)
- You earn gold every round.
- Interest: +1 gold for every 10 gold you are holding, up to +5 at 50 gold.
- Win streaks and loss streaks pay bonus gold.
- Gold is spent on three things: units, rerolling the shop (2 gold), and buying experience (4 gold).
- Joining rule with lesson 4 (2026-11-14): until the big spending (stage 4's big roll, then stage 5 on), spend only the gold above your last full 10; lessons 7 and 9 show when the big spending comes.

Visual: gold pile with interest markers at 10, 20, 30, 40, 50.
Check: "You have 34 gold at the end of the round. How much interest?" Answer: 3.

### Lesson 4: Upgrade your units (`shop-and-upgrades`)
- The shop offers 5 units each round. Units cost 1 to 5 gold.
- Three copies of the same unit combine into a 2-star version. It is much stronger.
- Three 2-star copies combine into a 3-star.
- Units you are not using sit on your bench. You can sell them back.
- Read more repeats lesson 3's rule: buy early pairs with only the gold above your last full 10, and points to lesson 7 for the big spending (2026-11-14).

Visual: three identical units merging.
Check: "How many copies of a unit make a 3-star?" Answer: 9.

### Lesson 5: Build trait bonuses (`traits`)
- Every unit has traits (shown under its name).
- Put enough units with the same trait on the board and the trait turns on, giving a bonus.
- More units of that trait make the bonus stronger (bronze, silver, gold).
- A board of units that share traits beats a board of random strong units.

Visual: trait tracker lighting up as units are added.
Check: "A trait needs 2 units to activate. You have 1 on the board and 1 on the bench. Is it active?" Answer: no, bench units do not count.

### Lesson 6: Build powerful items (`items`)
- Components (the small pieces that combine into finished items) drop from monster rounds and the carousel.
- Two components combine into a completed item.
- A unit can hold 3 items.
- Items are strongest stacked on your main damage dealer (your "carry") and your main tank.

Visual: two components combining, then placed on a unit.
Check: "Better: 3 items on your best unit, or 1 item each on 3 units?" Answer: usually 3 on the best unit.

### Lesson 7: Level up or reroll? (`level-or-reroll`)
- Your level sets how many units you can field. Level 6 means 6 units.
- Higher levels also make expensive units appear more often in the shop.
- Buying experience makes your board bigger. Rerolling helps you find copies to upgrade.
- Beginner rule: once you have 50 gold, do not spend below it before your big roll-down unless you are losing a lot of health.
- The big roll-down comes at level 8 in stage 4 for most plans; plans built on cheap units roll down earlier, at a low level (2026-11-14).

Visual: level bar with board slots unlocking.
Check: "You are level 5. How many units can you put on the board?" Answer: 5.

### Lesson 8: Position for success (`positioning`)
- Tanks go in the front rows. Damage dealers go in the back.
- Units mostly attack the nearest enemy.
- Keep your carry away from the corner the enemy is attacking, and away from the enemy's strongest units (the default).
- "Put a carry that hits the back row on the same side as the enemy carry" is not taught in Fundamentals (removed 2026-11-14; it needs unit roles, so it belongs in Intermediate).
- You can move units freely between fights.

Visual: board with front row and back row highlighted.
Check: "Where does a fragile ranged damage dealer go?" Answer: back row.

### Lesson 9: Your first-game gameplan (`first-game-plan`)
Added after the first draft: the earlier lessons joined into one plan for a first game, with the `game-plan` picture.

One spending timeline (owner, 2026-11-14), used in the cards, the picture (`components/lesson/visuals/GamePlan.tsx`), Read more, lesson 3's "big spending" line and lesson 7:
- Early game, stage 1: pairs of cheap units, combined items, strongest board.
- Middle, stages 2 and 3: save toward 50 gold, spending only on level ups that keep you on pace and on cheap copies from the gold above your last full 10.
- Stage 4: the big roll at level 8, carry and main tank first.
- Stage 5 on: spend freely, because gold held when you are knocked out is wasted.
- Exceptions stay conditional: losing a lot of health means spending earlier; plans built on cheap units roll earlier at a low level.
- Riot-powered coaching is for invited testers: the "After each game" card and recap work for everyone (the checklist), and only testers are told about the coaching grade.

### Finish screen
The track's `finishTitle` and `finishMessage` in `content/lessons/tracks.json` ("You are ready to play": play `{{practiceGames}}` games without worrying about winning, then come back). The "Link your Riot ID" prompt shows only to invited testers (`getRiotTester`); everyone else is pointed to lesson 9's checklist and the recommended boards.

### Check questions (rules, 2026-11-12)
Each lesson has 3 questions, asked one at a time (`checks` in the lesson JSON, 1 to 4 allowed). Each tests understanding of that lesson's own text (a short situation, "which of these", "what happens if"), never trivia, and never a fact the lesson did not teach. 3 options, one clearly best; the explanation restates the idea. A miss is "Not quite", never "wrong". The text lives in `content/lessons/*/*.json`.

## Part 1b: Intermediate, "See how it fits together" (`next-steps`, 10 lessons, reworked 2026-11-12)

Files in `content/lessons/next-steps/`, numbered by `order`. Same shape as quick-start, deeper (more sections, up to the deeper tracks' maximum in `TRACK_SHAPE`; 3 to 5 `inGame` points; a `mistake`). No numbers except from `data/rules.json` or set data; no unit, trait, item or augment names (pictures pick them from the catalogue). Streak gold uses the real steps from `data/rules.json` (`streakStep1Length` ... `streakStep3Length`, `streakStep1Gold`, `streakStep2Gold`, `maxStreakGold`: 3 or 4 in a row +1, 5 +2, 6 or more +3; owner, 2026-11-12, agreeing with the League wiki). Loss damage (`playerDamageBaseByStage` plus `playerDamagePerUnit` per surviving enemy unit; owner, 2026-11-12) is written through the placeholders from `lib/game/player-damage.ts` (`damageStageN`, `knockoutStage`, `knockoutDamage`, `lossStage<S>With<N>Units`), never typed in. Star multipliers and worked copy counts come from `lib/lessons/rule-examples.ts` the same way: `healthMultiplier2Star`, `attackDamageMultiplier2Star` (and `3Star`), `poolLeftCost<C>With<N>Taken` (copies left once N are taken) and `toTwoStarWith<N>Held` / `toThreeStarWith<N>Held` (copies still needed); add a row to its example lists for a new worked example. Every value in `data/rules.json` now names its source in `_sources`.

| # | Lesson (id) | Idea | Visual | Try it |
|---|---|---|---|---|
| 1 | Master two go-to boards (`starter-boards`) | Play one or two boards for several games; piloting; how to pick one; notes after a game; when to add another | starter-boards | none |
| 2 | Grow your board step by step (`board-transitions`) | Early, mid, late; swap one or two units at a time; upgraded cheap units early; move items when the new carry is ready | board-stages | none |
| 3 | Win streaks and loss streaks (`streaks`) | Both streaks pay growing bonus gold; mixed results pay none; win streak keeps health; loss streak gets an earlier carousel pick but spends health; stabilize by stage 4, sooner if health drops fast | streak-track | none |
| 4 | Build items now or later? (`tempo-and-slamming`) | Tempo vs greedy; slamming; when to slam and when to wait | slam-or-wait | slam two components into an item on a board unit |
| 5 | Know your unit roles (`unit-classes`) | A role's two halves (Attack, Magic or Hybrid; a job); mana; how tanks, fighters, marksmen, casters, assassins and specialists gain mana and their extra effect; where each stands; building a team from roles (items get one line, lesson 6 covers them) | role-chart (the set's units by role, rules from the game files) | none |
| 6 | Who gets the item? (`who-gets-the-item`) | Carry and main tank first; stack up to the item limit; match items; item holders; selling returns items | item-handout | give a defensive component to the front unit, an offensive component to the back unit |
| 7 | Front line or back line? (`frontline-or-backline`) | Watch how you lose; strengthen the side that gave way; balance | fight-review | none |
| 8 | Level for the units you need (`shop-odds`) | Refers back to Fundamentals for odds and the pool; roll where your carry's cost peaks (3-cost carry at 7, 4-cost carry levels to 8 first); count copies before a big roll | shop-odds (real table) | none |
| 9 | Augments: economy or combat? (`augments`) | Economy, combat and item, trait; choose by health and board, as tendencies (owner, 2026-11-15): economy needs a reason to save, such as a strong opening or being ahead, and a trait or emblem card fits when your units share its trait; only economy is risky; one line: by the last augment round the team plan decides (Advanced 9) | augment-choice (its 4-2 moments follow the team-plan rule) | none |
| 10 | Scout others, then adapt (`scouting-and-pivoting`) | How, when and what to scout; contested units; good reasons to pivot; how to pivot safely; when not to | look-around | none |

Every lesson has its own visual (tested). The item, fight and augment pictures are made-up examples: units and items picked by data, round results and health are example numbers, augments are shown as kinds only.

Softened: the role wording says "many unit cards" (the set data gives a role to only some units; on 2026-11-12 the current set's files named a role for 2 of 74 units, so the role chart fills the rest with estimated roles from each unit's range, stats and ability, marked "est.", with a note on how often the estimate was right on older sets). The fighter bonus is described without numbers ("a small bonus that can change between sets"); the picture shows the game's own rule text. The streak picture's lengths where the bonus grows are made up and labelled so.

## Part 1c: Advanced, "Make the right call" (`decisions`, first three lessons, added 2026-11-12)

Files in `content/lessons/decisions/`, for after a handful of games, same shape and voice rules as Intermediate. The track has 10 lessons; these are the first three, and Part 1d covers lessons 4 to 10: "Let health decide your spending" (`spend-or-save`), "Spot what your team lacks" (`team-strength`) and "Your opening: win or save?" (`your-opening`). Ideas come from the owner's notes on a hand-written guide, rewritten in our own words; no unit, trait, item or augment names, and the health bands are described in words only (their "about" numbers live in `config/quiz.ts` as a teaching simplification). Left out on purpose: patch-specific level timings by round, exact decision rounds, and the guide's item and augment rankings.

## Part 2: Stage tips for practice games (static)

Shown on the companion page. The player taps to move to the next stage. Tips never change based on the live game. Each tip names a decision and gives options, not an order.

| Stage | Tip |
|---|---|
| 1 (opening) | Buy cheap units and pairs. Any 2-star helps early. Check which traits your first units share. |
| 2-1 | Decide: are you strong enough to win fights, or better off saving gold? Both are fine. |
| 2 (rest) | Try to end rounds on 10, 20, or 30 gold for interest. Combine components if it makes your board stronger now. |
| 2 carousel | Think about which component finishes an item you can use. |
| 3-1 | Look at your gold. Near 50 means your economy is healthy. |
| 3-2 | Common moment to level up. Ask: would one more unit turn on a trait? |
| 3 (rest) | Check your health. Above 70 you can keep saving. Below 50 consider spending to get stronger. |
| 4-1 | A big decision round. Options: level up for a bigger board, or reroll to upgrade what you have. |
| 4 (rest) | Are your 3 best items on one unit? Is that unit protected in the back? |
| 5 and later | Spend your gold. Unspent gold when you are eliminated is wasted. Move your carry between fights. |

Settings: tips on or off, chosen before each game and changeable any time.

## Part 3: Review lessons (outline only, unlock after first review)

The original plan for lessons the first review unlocks (milestone 5). Most of these ideas are now taught in the Intermediate and Advanced tracks; the review links to those. Each maps to a rating skill area so the review can recommend it.

| Lesson | Skill area |
|---|---|
| Interest and when to break it | Economy |
| Win streaks and loss streaks | Economy |
| Levelling timings: standard, fast 8, slow roll | Leveling |
| Shop odds by level | Leveling |
| Slamming items versus holding components | Items |
| Choosing a carry and a tank for items | Items |
| Trait breakpoints and when to stop chasing a trait | Traits |
| Flex play: picking a composition from what you are offered | Traits |
| Unit quality: when 2-stars beat higher-cost 1-stars | Board strength |
| Capping your board in the late game | Board strength |
| Augment choices | Set-specific |
| The current set mechanic | Set-specific |
| Scouting and positioning against threats | Positioning (no rating data) |
| Reading the lobby and contested compositions | Consistency |

## Sources of teaching ideas

- 2026-11-12: ideas from hand-written guides the owner pasted (bunnymuffins.lol: fundamentals, levelling and economy, items, augments, tier list, openers) were folded into the existing lessons in our own words. Notes: `.cache/reference/bunnymuffins/`. The site blocks AI fetching: never fetch it.
- Kept out of lesson text: the guides' set-specific level timings, pool sizes, odds tables, tier opinions and names. Numbers stay in `data/rules.json`; stage-round labels appear only as rules of thumb.

## Feedback wording rules

- Start with one thing that went well.
- One fix per skill area, tied to a real number from the game: "You finished 6th holding 38 gold. Spending it in stage 5 could have bought upgrades."
- Never say "bad" or "wrong". Say "next time, try".
- Always link the fix to a lesson.

## Part 1d: Advanced lessons with worked situations (added 2026-11-13)

The course has three levels (`level` and `levelLine` in `content/lessons/tracks.json`, shown on the lessons page): `quick-start` is **Fundamentals** ("How TFT works"), `next-steps` is **Intermediate** ("How the mechanics work together") and `decisions` is **Advanced** ("Judge the moment and make better decisions"). Track ids are unchanged, so saved progress still works. Intermediate and Advanced carry a `needs` line naming what to finish first.

The Advanced track keeps its first three lessons and adds seven built around realistic game moments. Order, so ideas build on each other:

| # | Lesson (id) | Idea | Situations (the decision in each) |
|---|---|---|---|
| 4 | When to spend your savings (`roll-down-or-save`) | Saved gold buys a board; a roll-down needs the right level and pairs; reroll and fast 8 plans spend at different moments; tempo is cheap early and dear late; when interest stops mattering | 4-1, 4-cost carry at level 7, medium health: level to 8 then roll. 3-3, 2-cost carry at level 6, high health: slow roll the gold above 50. 4-5, low health, 1-star carry at level 8: roll down now |
| 5 | Ride the streak or stabilize? (`streak-or-stabilise`) | Strength is relative to the lobby; what a win streak is worth; power spikes; a loss streak's deadline; pick a lane | 3-3 win streak of 4, weaker opponents, pairs: roll some to keep it. 4-1 after six losses, low health, plenty of gold: level and roll to stabilise |
| 6 | Switch to your final board (`transitions-and-holders`) | Transitions; item holders and when to move items; commit or stay flexible; upgrades that last; collect then swap | 2-5 opening with magic items and no signal: stay flexible. 4-1 carry arrives on the bench: level, sell the holder, move its items |
| 7 | Choose items your board needs (`item-calls`) | Flexible and specific items; judge by the actual holder; choose by how you lose; items that set plans (early) or not (late); components you keep | 2-5 three components and a 3-cost unit with a pair: build for it, keep the most useful component. 4-2 front line falls first: build the tank's item |
| 8 | When rivals want your units (`contested-boards`) | Count copies against pool sizes; 2-star vs 3-star needs; when contesting is fine; position for the matchup; change plans for the lobby | 3-3 one rival on a 2-cost carry, plenty left: keep slow rolling. 4-1 two rivals hold 8 of a 3-cost carry: take the 2-star, level and add stronger units |
| 9 | Augments that fit this game (`augments-in-context`) | Value depends on board and moment; power now or scaling (early picks, as tendencies: economy when healthy with a reason to save, such as a strong opening or being ahead; a trait card or emblem when your units share its trait; combat at low health or in close fights; owner, 2026-11-15: never full health or a weak opening alone); by 4-2 the team plan decides (owner, 2026-11-14: level 9 for 5-cost units takes economy, a reroll or level 8 board takes combat, important units missing key items take an item card); strong but not for you; when an augment changes the plan; everything works together | 2-1 strong opening: economy card (the opening covers the fights; with a weak opening economy is no longer the clear pick). 4-2 low health, level 8 board mostly built: combat card (the plan decides; economy and off-board trait are weak here) |
| 10 | Win the late game (`late-game-cap-out`) | What a final board needs; core units and flex slots; roll or level late; capping out; play the matchup; safe or bold | 5-2 level 9, 1-star carry and tank: roll at 9. 5-5 a board that jumps your carry: move it beside the tank. 6-2 three left, third nearly out: take the bold roll for first |

**The situation part** (`scenarios` on a lesson whose `visual` is `"situations"`; `lib/lessons/scenarios.ts`, checked by the loader). Each lesson has 2 or 3. A situation has:
- `id`, `title` (up to 8 words), `setup` (2 to 4 sentences);
- `state`: `stage` (a player-fight round from stage 2), `health` (at least 5 away from a health band's edge in `config/quiz.ts`, so its band is clear), `gold`, `level`, optional `xp` (towards the next level), `results` (W and L, oldest first) and `copies` (`{ mine, seen }`, needs `scene.carryCost`);
- `scene`, the picture by rule (`lib/lessons/scenario-scene.ts`): `plan` (`reroll` or `fast-level`) and optional `carryCost` pick the first general recommended board of that kind, most popular first, drawn at the situation's own stage and level as that board's stage walk has it (it must fill exactly the level). Extras make it a made-up moment and the label says so: `upgraded` (every board unit at least 2-star, for a late board), `carryStars`, `pairs` (board units at 1 star with a copy on the bench, the carry first when it is 1-star), `waiting` (the next unit the walk adds, on the bench: "a strong unit ready for the board"), `parts` (parts of the carry's saved items it doesn't hold yet); plus `highlight` (`carry`, `tank`, `carry-and-tank`; the early item holder stands in for a carry not yet on the board) and `traits`;
- `question`, three `options` (`text` up to 14 words, `risk`), `bestOptionId`;
- the walkthrough: `matters` (2 to 4 lines), `why` (2 to 4), `changes` (2 to 4 `{ if, then }`: how the answer changes with other health, gold, board or lobby), optional `exception` (when the usual rule bends) and optional `figure` (any card figure kind).

Numbers in a situation's text come from its own moment through extra placeholders worked out from `data/rules.json`: `{{interest}}`, `{{spareGold}}`, `{{rolls}}`, `{{xpToNext}}`, `{{levelGold}}`, `{{goldAfterLevel}}`, `{{rollsAfterLevel}}`, `{{stageDamage}}`, `{{lossWith2}}` to `{{lossWith6}}`, `{{streakLength}}`, `{{streakGold}}`, and with `copies` `{{pool}}`, `{{poolLeft}}`, `{{toTwoStar}}`, `{{toThreeStar}}`. Shop odds are never typed: use an `odds` figure.

On the page (`components/lesson/ScenarioWalk.tsx`), the situations are a step of their own, "Try it" (or "Situations" in a replay that also has the practice round; "Moments" on phones), between the idea and the quick check; the idea step has no picture of its own (the cards' figures still show). A row of tabs picks a situation; the moment's numbers show as the site's own fact tiles (stage, health with its band, gold with interest, level with experience, streak), the board as a labelled picture of the game (`ScenarioScene.tsx`). The player may pick a move first (locked once picked, "Not quite" for a weaker one) or open the walkthrough without picking; it is never gated. A lesson also lists `buildsOn` (lesson ids), shown under the title as links.

Writing rules for situations, on top of the usual voice rules:
- Teach judgement, not rules: say what information matters, the risk of every option, why the best one wins in this moment, and how the answer changes. A pure economy choice agrees with the spend-or-save table (`lib/lessons/spend-or-save.ts`) for that health band, board type, pairs, waiting unit, gold and streak; since 2026-11-15 the table slow rolls the gold above the top interest step only on a board that stays at its level on purpose, and a leveling board puts that gold toward its next level or the level 8 roll-down (owner: gold above the top step is not disposable; early rolls need a purpose), and where the answer rests on something the table leaves out (late-game interest has few rounds to pay back, a contest), the walkthrough says so. Options are shown shuffled (seeded per situation).
- `tests/lessons-advanced.test.ts` checks what each setup says about its picture (carry cost and stars, holder's items, tank's items) against the board the scene draws, and the shop-odds facts the lessons rely on; add a claim there for every new situation.
- The text never names a unit, trait, item or augment; it says "your 4-cost carry", "the holder", "a combat card". The picture names them (alt text too). Check the setup against what the picture will show (stars, items, bench) before committing.
- Checks test judgement with a short situation, never recall: the player first ("It's 4-1 and you…"), only the facts the decision needs, then one direct question. Wrong options are moves that are right in a different moment, and the explanation says why each loses here (2026-11-15).
- Build on Intermediate, don't repeat it. Where an Intermediate card already teaches the rule, the Advanced card opens with a one-line callback ("As Front line or back line? showed, …", that lesson listed in `buildsOn`) and spends the rest on the exceptions and when the rule bends.
- Left out for lack of data: what happens to a knocked-out player's units, exact carousel picks, augment-by-augment advice, and how specific jumping units choose targets (written only as "watch where they landed").

## Replays (added 2026-11-13)

When a player opens a lesson they have already finished, they get one of its **replays**: the same idea through fresh worked situations, fresh quick-check questions and, for some cards, a fresh small picture. The first visit, and any lesson not finished yet, is always the lesson itself.

**Files.** `content/lessons/replays/<track>/<lesson>.json` (registered in `content/lessons/replays/index.ts`): `{ lessonId, track, replays: [...] }` with at least 3 replays. Each replay has `id` (unique in the lesson), `label` (the subtle marker, under 8 words: "New situation: low health in stage 5"), 1 or 2 `situations` (the shape in Part 1d), `checks` (as many as the lesson's own, none repeating the lesson's or another replay's question) and optional `figures`, a fresh card picture keyed by a card's exact heading, the same kind as that card's own picture.

**Checks.** `lib/lessons/replays.ts` runs every file through the lesson rules (situations, figures, checks, placeholders, sentence limits); a broken file fails the lesson page and the build, like a broken lesson. `tests/lessons-replays.test.ts` adds the writers' checks: reachable health, boards that draw at the level, a unit ready on the bench that the level's shop can offer, the wording bans, words that match each picture (add a claim there for every new quick-start or Advanced replay situation) and the spend-or-save table for pure economy moments.

**A good replay.**
- Teach the same idea through a different game moment, not the same template with new numbers: vary the stage, health, gold, level, streak, board and upgrades in ways that matter. An economy lesson's replays might cover keeping a win streak, rolling down to stabilise at low health, and whether levelling is worth the gold.
- Each replay on its own covers the lesson's `goal`, so a player learns the same thing whichever replay they get.
- Checks test applying the idea to a short situation, never recall of the lesson's wording; the explanation teaches why.
- Beginner (Fundamentals) replays stay beginner-level: one idea per situation, plain words, game terms explained. Where an idea does not fit the situation shape (stage 1 ideas, pure definitions), lean on checks and figures.
- Voice as everywhere else: a friendly coach in connected sentences with reasons; "N-cost unit", never "N gold"; the highest level is `maxLevel` (10); no source credits; never "unit waiting", say what is meant ("a strong unit on the bench ready for the board").

**Accuracy** (owner's hard rule).
- Every number comes from `data/rules.json` or `data/levelling.json`, written through the placeholders situations already use (Part 1d), never typed. Every unit, item, trait and augment comes from the current set's data. No impossible boards, invalid item recipes or contradictory states.
- Exactly one defensible best option per situation and check. For each other option, say why it loses in this moment; if you can't, add a fact or rewrite.
- The strategy matches what the lesson and earlier lessons teach and never contradicts them; a pure economy moment agrees with the spend-or-save table.
- Before committing, run `npm test`: the lesson rules and `tests/lessons-replays.test.ts` must pass, with a picture claim added for every new quick-start or Advanced situation.

**On the page** (`components/lesson/LessonPlayer.tsx`). The lesson page (`app/(app)/lessons/[trackId]/[lessonId]/page.tsx`) reads only that lesson's replays on the server (`getReplays` in `lib/lessons/replays.ts`), resolves their situations and figures, and passes them to the player, so replay files never reach a client bundle. The replay is picked once, when the finished lesson is opened, from a device-only history (`lib/lessons/replay-store.ts`, `learning-tft:replays:v1`, no table, never sent): a replay never picked first, else the one picked longest ago. It is kept for a refresh or a later visit until it is finished or the player presses "Try another situation". A quiet bar names it ("Replay · <label>" without its "New situation:" start, "Replayed 2 times") with "See the original lesson". Steps: **Refresher** (`components/lesson/Refresher.tsx`; "Recap" on phones: the cards in order, folded to heading and takeaway; "Read the card" puts the body back above the takeaway, fresh pictures shown open as "New example", the lesson's picture beside them with its focus), **Practice** (the replay's situations; "Situations" on Advanced lessons), Try it, the replay's Quick check, Read more. Finishing a replay counts as practice: the lesson's own result and its account sync never change.
