# Technical Spec — Version 1

Where this differs from `app-instructions.md`, this document wins.

## Decisions made (change any of these before coding starts)

| Question | Decision | Why |
|---|---|---|
| Platform | Web app only, works on desktop and phone | One codebase. No overlay needed. |
| In-game tips | Companion page on phone or second screen, player taps through stages | Stays inside Riot rules, no game hooking, no production key needed |
| Region | NA first (`na1` / `americas`), region stored as config | Simplest start |
| Riot linking | Typed Riot ID in version 1, Riot Sign On after production key | RSO needs Riot approval |
| Rating | Private coaching grade, letter first | Riot bans ranking alternatives |
| Pricing | Free | Required free tier, and simplest |
| AI-written feedback | Not in version 1, templates only | Cheaper, predictable, testable |
| Meta comp data | Our own stats, built from a daily sample of high-ranked games through the Riot API (milestone 4b) | MetaTFT and tactics.tools have no public API or data licence (checked 2026-11-11). Grading a game against the comp being played needs comp and item stats. |

## Stack

- Next.js (App Router) with TypeScript: front end and server routes in one project
- PostgreSQL with Prisma
- Auth.js for accounts (email + password, add Google later)
- Tailwind CSS for styling
- Recharts for the timeline
- Vitest for unit tests, Playwright for a few end-to-end checks
- Hosting: Vercel for the app, Neon or Supabase for Postgres

## Project layout

```
/app                  pages and API routes
  /(marketing)        landing page
  /(auth)             sign-up, sign-in
  /(app)              dashboard, lessons, practice, matches, review, timeline, settings
  /api                server routes
/components           shared UI
/lib
  /riot               Riot API client, rate limiter, types
  /rating             scoring functions (pure, tested)
  /review             first-review logic
  /lessons            lesson loader
/content
  /lessons            lesson files (JSON or MDX)
  /tips               stage tips
/data
  /sets/{set}         downloaded Data Dragon files
  rules.json          core game numbers used in lessons
/config               rating thresholds, regions
/prisma               schema and migrations
/scripts              fetch-set-data, backfill
/tests
```

## Screens

1. **Landing**: what the app does, sign-up button, Riot disclaimer in footer.
2. **Sign up / Sign in**
3. **Link Riot ID**: enter name#tag, confirm the found account, skip option.
4. **Dashboard**: next step card (tutorial, play games, see review), latest game grade, progress snapshot.
5. **Lesson player**: one screen per lesson, visual, check question, next button, progress dots.
6. **Practice hub**: "play 3 games" tracker, tips on/off toggle, open companion.
7. **Game companion**: big stage buttons, current stage tip, next stage. Built for a phone held beside the game.
8. **Match list**: games with placement and grade, sync button.
9. **Match detail**: final board, grade per area, summary, lesson link.
10. **Review**: 2 or 3 focus areas, example games, unlocked lessons.
11. **Lesson library**: quick-start and advanced, locked and recommended states.
12. **Timeline**: overall and per-area lines, placement, milestones.
13. **Settings**: Riot ID, tips default, delete account.

### Cheat sheet (`/cheat-sheet`, added 2026-11-12)
Reference to read between games, built from saved set files: a labelled map of the game screen, item recipes (pick a part, see what it makes), traits with the unit counts that switch them on, and every unit by cost with its traits. Static: it never reads a live game. A switch above the screen picture turns it into the practice round ("Look around" / "Practice round").

### Unit cards and unit data (added 2026-11-12)
The unit hover card (`UnitInfo` in `components/game/InfoCards.tsx`, shown by `HoverCard` on the cheat sheet, screen picture, lesson pictures, Boards page and games list) reads, in order: portrait with cost outline, name, cost, Melee/Ranged; role ("(our estimate)" only for estimated roles); traits with their icons; base stats (health, attack damage, attack speed, armour, magic resist, range in hexes, start / max mana) at 1 star; then the ability name, start / max mana and its lines. Where the files give an ability number it is shown for 1/2/3 stars, highlighted, with a tag for what it scales with (AP, AD, Health, Armour, MR). A number the files lack is dropped and the sentence written around it; the card then says "Some numbers are only shown in the game." (or "Exact numbers are shown in the game." when none are known). `HoverCard` keeps a tall card inside the window (below, above, or pinned to the edge).

What `npm run fetch-set-data` saves per unit in set-details.json, from CommunityDragon's `cdragon/tft/en_us.json`:
- `stats` (`scripts/lib/unit-stats.mjs`): the 1 star values. The star multipliers for health and attack damage were looked for and not found in the public game files (character records, `map22.bin.json`), so 2 and 3 star stats are not shown.
- `ability`: `text` (plain, numbers it cannot fill left out; lessons use it) plus `lines`, `placeholders` and `gaps` from `scripts/lib/ability-numbers.mjs` (tested in `tests/ability-numbers.test.ts`). A `@Placeholder@` is filled from the variable of the same name, or its base name (`ModifiedDamage`, `TotalDamage`, `DamageTotal` read as `Damage`), with `*100`-style multipliers applied; anything else is a gap, never guessed. Checked 2026-11-12: set 18's public files carry ability variables for only 2 of 74 units and its spell files hold placeholder values, so 1 of 356 set 18 numbers is filled (set 17's files: 209 of 286). The fetch prints the share each run.
- `role` and `roleSource`: the game files' `role` wins ("game"); else the role from MetaTFT's public set lookup (`data.metatft.com/lookups/TFTSet{n}_latest_en_us.json`, role only, robots.txt read first, cached for the day under `.cache/set-data/`; "site", with `roleSite` and a top-level `roleSite` naming the source); else our estimate ("estimated"). Set 18: 2 game, 72 MetaTFT, 0 estimated; MetaTFT agrees with both game-file roles, and the fetch prints any disagreement. tactics.tools' data and TFT Academy's pages carry no unit roles.

Trait and item cards already fill their numbers from the files' `effects` (`scripts/lib/tft-text.mjs`).

### Practice round (added 2026-11-12)
A made-up moment of a game the player can play with: buy, sell, reroll, buy experience, move units between bench and board, give items (two parts join into the finished item), three copies join into a higher star level. Pure logic in `lib/game/sandbox.ts` (tests in `tests/game-sandbox.test.ts`), drawn by `components/game/GameScreen` with `mode="play"`. It never reads or advises on a live game and says so under the picture.

Numbers:
- From `data/rules.json`: reroll cost, XP cost, XP per buy, shop size, items per unit, copies to upgrade. (That file's own note still says its values need checking against the live patch.)
- Verified from the game files: shop odds per level, read by `npm run fetch-set-data` from `game/data/maps/shipping/map22/map22.bin.json` on CommunityDragon (`Maps/Shipping/Map22/Sets/TFTSet18` > `DropRateTables.Shop` > `mDropRatesByLevel`, 11 levels of 5 costs) and saved as `shopOdds` in set-details.json. The highest practice level is the number of rows.
- Simplified, and labelled as such under the picture (`practiceSimplifications`): every unit of a cost is equally likely (the shared pool is not counted); XP needed for the next level is `xpPerBuy x (level - 1)`, at least `xpPerBuy` (the real table was not found in the game data: the only `ExperienceCurveData` there is League's); a unit sells for everything its copies cost; no fights, rounds or income. Without saved shop odds, practice odds are used and labelled made up.

### Guided lessons (added 2026-11-12)
Each quick-start lesson has four tabs: The idea, Try it, Quick check, and an optional Read more (the old "In a real game" tips and "Watch out for this"). Try it = the practice round (or the look-around picture) with a coach panel giving one task at a time. Tasks and starting moments live in `content/lessons/practice.ts`, keyed by lesson id, picked from the catalogue by data (cost, range, traits, recipes), never by name; tested in `tests/lessons-practice.test.ts`. Tasks never block Next.

Step-by-step direction (2026-11-12): the lesson header shows the title, the subtitle under it, then "After this lesson you can ..." (`goal`). Each step opens with a strip, "Step 1 of 3" (counted from the steps the lesson has; no Try it means 2 steps; Read more is "Optional extra"), saying what to do now and "Up next: ...". The idea step shows the `sections` as numbered cards, the `terms` as a "New words" list, and the picture under a one-line `pictureTask`. Next buttons name the next step; after the last question the button is "Next lesson: <title>" (or "Finish: see what is next" on the track's last lesson). The board marks the first unfinished lesson "Start here" (or "Up next" once one is done) and shows each tile's title and subtitle. Wording rules: docs/lesson-content.md.

Lesson visuals look like the game (2026-11-12): the "Play with it" pictures reuse `components/game` parts instead of abstract bars and chips, and carry a small "Picture of the game · made-up example" tag (`Stage` `picture` prop). `health-bars` is the player list (tactician pictures, health, level, swords on the next opponent); win or lose your fight each round, players at 0 grey out with their place (`lib/lessons/health-race.ts`, made-up damage, tested in `tests/lessons-health-race.test.ts`). `stage-timeline` is the stage bar with tappable round icons; `gold-interest` the gold tab and interest coin piles; `level-bar` the level box (working Buy XP), odds strip and a board that fills with real units; `trait-tracker` real units beside the game's trait list; `unit-merge` a shop card and the bench; `item-combine` item pictures and the carry with its items. Units come from `getLessonArt().team` (the demo screen's team), picked by data.

### Lesson tracks and routes (added 2026-11-12)
Two tracks, listed in `lib/lessons/types.ts` `TRACK_IDS` with their words in `content/lessons/tracks.json`: `quick-start` (9 lessons) and `next-steps` ("Plan your games", 10 lessons, "For after your first few games"; up to 6 sections of up to 4 lines, `TRACK_SHAPE` in `lib/lessons/types.ts`). Routes: `/lessons/[trackId]` (the track's board, then the other track's tiles below it, so `/lessons/quick-start` shows Quick start first), `/lessons/[trackId]/[lessonId]` and `/lessons/[trackId]/done`, all prerendered for both tracks; every old `/lessons/quick-start/...` address is unchanged. A lesson has `checks` (1 to 4 questions, asked one at a time; the lesson counts as done after the last). Progress is still `learning-tft:progress:v1`, keyed by lesson id (ids are unique across tracks), so lessons finished with the old single check stay done. "Start again" on a done page forgets only that track's lessons. Try it is left out when `content/lessons/practice.ts` has no plan for the lesson (most Next steps lessons; "Who gets the item" and "Tempo and slamming" have one). New visuals: `shop-odds` (the saved shop odds table), `role-chart` (the set's unit roles: an Attack / Magic / Hybrid switch, one row per job with its rule from the game files and the set's units of that role by cost (a role the game files name always wins; otherwise the fetch script estimates it with `scripts/lib/estimate-role.mjs`, saved as `roleSource: "estimated"` and shown with an "est." mark and a note quoting `ROLE_ESTIMATE_ACCURACY` in `config/roles.ts`; the Hybrid tab shows only when a unit is hybrid), and a small board lighting up where the picked job stands; `lib/lessons/role-chart.ts` and `lib/sets/roles.ts`, tested in `tests/lessons-role-chart.test.ts`), `starter-boards` (2 or 3 strong final boards from the saved recommended boards, `lessonBoards` in `lib/boards/derive.ts`: "Good first board" ones first, then the most popular, switched by name, each with its full board, stars, items, carry, switched-on traits, level needed and Plan line, drawn with `components/boards/BoardParts.tsx`; without a meta-boards file it falls back to the example boards from `lib/lessons/starter-boards.ts`, tested) `look-around` (the screen picture with the player list outlined), `board-stages` (one example board at early, mid and late game from `lib/lessons/board-stages.ts`, new units outlined, tested) and `streak-track` (win and loss buttons, the streak beside the gold, streak gold as a size word with no amounts, example health; `lib/lessons/streaks.ts`, tested). Every lesson has its own picture (2026-11-12, tested: no two lessons share a `visual`): `item-handout` (hand finished items to a carry, main tank or others, verdict per item, item limit, stacked vs spread count; `lib/lessons/item-handout.ts`), `slam-or-wait` (slam two parts now or wait, then step through scripted rounds with example health; `lib/lessons/slam-or-wait.ts`), `fight-review` (the board after a lost fight, front or back fell first, pick the fix; `lib/lessons/fight-review.ts`) and `augment-choice` (three augment kinds as cards with rerolls under a made-up situation, the augment rounds from rules; `lib/lessons/augment-choice.ts`), all tested in `tests/lessons-new-pictures.test.ts`.

### Quizzes and the gradebook (`/quizzes`, added 2026-11-12)
Five questions per run, one subject or Mixed. Question makers in `lib/quizzes/makers.ts` are pure and seeded (a fresh seed per run in the browser); tests in `tests/quizzes-*.test.ts`. Kinds: `parts-make` and `who-holds-it` (Items), `completes-trait` (Traits), `level-or-roll` (Levelling: 10 authored moments in `content/quizzes/level-or-roll.json`, checked against the quick-start lesson and `LEVELLING.expectedLevelByStage` with the guide numbers in `config/quiz.ts` `LEVEL_OR_ROLL_GUIDE`), `keep-interest` (Gold, from the rules.json interest values). The kit (`lib/quizzes/load.ts`, server only) holds plain catalogue values. `who-holds-it` uses only items whose text is borrowed from a standard item and whose standard stats are all defensive (Health, Armor, MagicResist) or all offensive (AD, AP, AS, CritChance): `npm run fetch-set-data` saves those keys as `stats` on the item in set-details.json (`scripts/lib/item-stats.mjs`; key names checked against the live CommunityDragon file); 13 items qualify in set 18.

Gradebook: pure logic in `lib/quizzes/gradebook.ts`, stored on this device under `learning-tft:quiz-gradebook:v1` (same approach as lesson progress; accounts come later). Per subject it keeps the last `QUIZ.windowSize` answers; the score is the share right; the letter comes from `QUIZ.letterCutoffs` once there are `QUIZ.minAnswers` answers. All in `config/quiz.ts`, separate from `config/rating.ts`: quiz grades are not the coaching grade, never a rank, never compared.

### Player card on the games list (added 2026-11-12)
A paper student card left of the report card (above it on phones): the player's tactician picture, Riot ID, date of the last stored game and the number of graded normal and ranked games. The tactician is read from `info.participants[].companion.content_ID` of the player's own participant (by PUUID) in the most recent stored `Match.raw`; no Riot call, no schema change. `data/companions.json` (saved by `npm run fetch-set-data` from CommunityDragon's `companions.json`) maps the content ID to a name and picture path. Without a match or a mapping the card shows the name's first letter.

### Recommended boards (`/boards`, added 2026-11-12)
The boards popular in the current patch, as a reference to read between games (never reads a live game, never ranks players). Owner's decision 2026-11-12: boards come from TFT Academy, MetaTFT and tactics.tools, keeping those shown on at least two of the three.

- Data: `data/sets/<set>/meta-boards.json` = `{ checkedOn, patch, sources: [{ name, url, how: "fetched" | "read by hand" }], boards: [{ id, units: [{ unit, stars?, items, hex? }], carry, seenOn, popularity, guide?, rollLevel? }] }`. `guide` (from TFT Academy) = `{ from, style: { raw, kind: "fast-level" | "reroll" | "slow-roll" | "other", level?, carryCost? } | null, difficulty: "EASY" | "MEDIUM" | "HARD" | null, early: [{ unit, holdsItems? }], lateUpgrades: [{ unit, replaces } | { unit, atLevel }], carousel: [item], augmentKinds: [ECON | ITEMS | COMBAT | EMBLEM], leftOut: [unit] }`; `rollLevel` = `{ level, from: "MetaTFT" }` from MetaTFT's "lvl N" tag. Only facts: unit and item api names, board spaces, which sites show it and the guide's structured fields. No site text (tips, augment tips, titles), guide names, pictures or tier letters; the prose fields may be read only to understand what a structured field means (owner's decision 2026-11-12).
- Saved by hand with `npm run fetch-meta-boards -- <set>` (`scripts/fetch-meta-boards.mjs`) when a patch lands; never on a schedule, at build or at page load. It reads each site's robots.txt first, uses the data the page itself loads (TFT Academy's SvelteKit `__data.json`, MetaTFT's `comps_data` API, tactics.tools' `__NEXT_DATA__`), pauses between requests, sends a plain User-Agent and caches raw responses in `.cache/meta-boards/` (gitignored). It stops if a site is on another set, or if fewer than two sites can be read.
- Merging (`scripts/lib/meta-boards.mjs`, tested in `tests/meta-boards.test.ts`): two boards are the same when their units (by name, so forms match) overlap by Jaccard >= `SAME_BOARD_OVERLAP` (0.6). Kept when on `MIN_SOURCES` (2) sites, ordered by number of sites then the sites' own order, top `MAX_BOARDS` (8); a second take on a kept board is skipped. Each board uses the first site's version (TFT Academy, which gives spaces, then MetaTFT, then tactics.tools) whose carry is in the set catalogue; units not in the catalogue (summons) are left off and listed in `guide.leftOut`, unknown items dropped. A TFT Academy version keeps its whole finalComp (stars, items on every unit, spaces) so the picture matches its guide, and its facts are saved by `resolveGuide` (style parsed by `parseStyle`; early units and carousel items that exist; late upgrades whose predecessor is a unit on the board, or `TFT_Flex_LvN` = a spot from level N; upgrades with no predecessor dropped). Other versions keep items on the carry and one tank only.
- Everything else is derived by `lib/boards/derive.ts` (tested in `tests/boards-derive.test.ts`): the name ("<top trait> with <carry>", a second trait when two names clash), traits via `lib/sets/trait-rows`, the difficulty label (Easy / Medium / Hard to play, from the guide), the "Good first board" mark (the guide's difficulty EASY; `goodFirstBoardIds` — carry costing `GOOD_FIRST_MAX_CARRY_COST` (3) or less with the fewest switched-on traits — only for boards without a guide difficulty) and placement. "How to play it" is built in `lib/boards/tips.ts` (tested in `tests/boards-tips.test.ts`).
- Stars (owner, 2026-11-12): board pictures mark only 3-star units (`SHOWN_STARS` in `components/boards/BoardParts.tsx`; `HexBoard` hides the marker for `stars: 0`). Upgrading to 2 stars is implied; a 3-star changes how the board is played.
- How to play it (owner's feedback 2026-11-12, rebuilt the same day: tips must be correct, backed by data and read like a coach talking): up to four steps, Plan, Early, Middle, Late, each one to three conversational sentences of at most 30 words, "you", British spelling, game words explained the first time (fast 8, reroll, carousel). Every sentence comes from saved facts, the catalogue (names, costs, traits, breakpoints, shop odds) or `data/rules.json`; a sentence whose fact is missing is left out, and a reason is given only when it is true in general (shop odds, copies for a 3-star, interest gold). Plan from the parsed style: fast-level ("This is a fast N board…", reroll at level N for the carry when the style names its cost, else for the board's dearest units, with the shop odds at N and N−1 as the reason), reroll (stay at the MetaTFT reroll level, with the odds when that level shows the cost most; keep rolling until the board's 3-star units reach 3 stars, then level), slow-roll (reroll with the gold above `maxInterestGold`), otherwise no style claim (the carry and the 3-star units). Early: the guide's early units, the traits they switch on (first breakpoint 2 or more and more than one unit in the set), and who holds items early when that is not the carry and the carry is not in the early board. Middle: the board's other units in cost order (fast-level roll targets left out), and copies to keep buying for 3-star units Plan did not name. Late: the level the board needs (unit count) unless Plan said that level, the traits the full board reaches (not repeating Early), the guide's swaps, and extra units for a level above the board size. Two fact lines under the steps: the carousel picks in order (item names) and the augment kinds in the augments lesson's words (economy, item, combat, emblem). No step says which item goes on which unit; the stand-in guess and the cost-based plan guesses are gone.
- Validation: every sentence carries its facts (`TipFact`: unit, cost, trait step, level, 3-star, shop odds, copies, gold). `checkTips` tests them against the board: named units are on the board, the early board or an upgrade and written in the sentence; costs, trait steps (early units or full board), levels (style, reroll, unit count, extra above it), 3-stars, odds, copies and gold match the data; every 3-star unit is mentioned; no sentence or fact twice on a card; no item-placement or rank words; at most 30 words. `tests/boards-derive.test.ts` runs it over the saved `meta-boards.json` for the current set and fails on any problem.
- Placement: saved spaces when every unit has one; otherwise melee in the front row as one centred block with the dearest non-carry melee unit in the middle (a melee carry beside it), ranged in the back row as one block from the left corner with the carry in the corner (centred when the carry is melee), more than seven spilling one row inward. Deterministic.
- Page: server component in the (player) group, no client fetches. One sources line at the top (no per-board sources; `seenOn` stays in the file). A filter, "All boards" / "Good first boards" (`?show=first`, read on the server inside Suspense), left out when no board is a good first board. One wide card per row: header line (popularity, name, difficulty label, "Good first board"), then from `lg` the picture on the left and the carry and trait chips on the right, and "How to play it" as a grid of up to four labelled steps under both (one column on phones), then the carousel and augment lines. Board pictures use `HexBoard` with unit and item cards and are labelled "Picture of the game". Nav link "Boards" from laptop width; the cheat sheet links to it. Without the file: "No boards saved for this set yet."

## Data model

```
User            id, email, passwordHash, createdAt, tipsEnabled
RiotAccount     id, userId, puuid, gameName, tagLine, platform, region, linkedAt
Match           id (Riot match_id), region, setNumber, patch, queueId, playedAt, raw (JSON)
PlayerMatch     id, userId, matchId, placement, level, lastRound, goldLeft,
                damageToPlayers, playersEliminated, units (JSON), traits (JSON)
Grade           id, playerMatchId, overall, letter, areas (JSON), summary (JSON), configVersion
LessonProgress  id, userId, lessonId, status, checkCorrect, completedAt
Review          id, userId, createdAt, matchIds, focusAreas (JSON)
Milestone       id, userId, type, achievedAt
```

Notes:
- Store the full raw match once in `Match.raw`. Finished matches never change.
- `Grade.configVersion` lets grades be recomputed when thresholds are tuned.
- Lessons live in files, not the database.

## Server routes

| Route | Does |
|---|---|
| `POST /api/riot/link` | Riot ID → PUUID, save RiotAccount |
| `POST /api/matches/sync` | Fetch new match IDs, fetch and store missing matches, grade them |
| `GET /api/matches` | List the player's games with grades |
| `GET /api/matches/[id]` | One game with full grade detail |
| `GET /api/review/latest` | Latest review, creating one when 3 ungraded-in-review games exist |
| `GET /api/lessons` | Lesson list with lock and progress state |
| `POST /api/lessons/[id]/complete` | Save progress |
| `GET /api/timeline` | Series for charts |
| `DELETE /api/account` | Delete user and all their data |

## Riot client rules

- Key read from `RIOT_API_KEY` on the server only. Never sent to the browser.
- One shared rate limiter: 20 per second and 100 per 2 minutes per region. Respect `Retry-After` on 429.
- Check the database before every match fetch.
- Sync is triggered by the player (button or page load), limited to once per 2 minutes per user.
- Clear errors for: Riot ID not found, key expired (403), rate limited (429), Riot down (5xx).

## Environment variables

```
DATABASE_URL
AUTH_SECRET
RIOT_API_KEY
RIOT_REGION=americas
RIOT_PLATFORM=na1
```

## Build milestones

1. **Skeleton**: project set up, landing page, lesson player with the 8 quick-start lessons from files. No accounts.
2. **Riot data**: Riot client with limiter, link Riot ID, sync and store matches, match list.
3. **Grading**: rating functions with tests, match detail screen.
4. **Accounts**: sign-up, saved progress, data tied to users.
4b. **Comp-aware grading**: register the personal key, daily sample of high-ranked games, comp and item stats, grade each game against the comp being played (see "Comp stats" below).
5. **Review and unlocks**: first review, lesson library with locks.
6. **Timeline**: charts and milestones.
7. **Companion**: stage tips page.
8. **Polish and apply**: disclaimer, privacy page, delete account, register product with Riot.

Each milestone ends with working, tested, committed code.

## Comp stats (milestone 4b, planned)

Goal: judge a game against what is normal for the comp the player was playing and for their lobby, instead of fixed tables. A comp that is meant to run few traits should not lose Traits points; an item that does poorly on a unit can be named after the game.

### Data collection
- A daily job samples recent ranked games of high-ranked players (Master and above to start; the band lives in config). Endpoints to confirm against the live API before relying on them: the TFT league lists by tier (platform host), then match IDs by PUUID and matches (regional host).
- Calls go through `lib/riot` and its rate limiter, and the job leaves headroom for players' own syncs, because both share one key's limits. Respect `Retry-After`.
- Budget: with a personal key (100 requests / 2 minutes) about 2,500 new games per hour of running. A match is fetched once even when several sampled players were in it.
- Keep only what the stats need, per board: placement, level, units (unit ID, stars, items), traits. No PUUIDs, no names, no raw match. About 1 KB per board, so 35,000 games is about 35 MB.
- Riot no longer reports the patch in match data, so stats cover a rolling window (config, start with 14 days) within the current set.
- Runner: a scheduled job outside the web host, because a run lasts up to an hour (GitHub Actions scheduled workflow is the first candidate; confirm with the owner before adding it, with the Riot key and database address as secrets).

### Data model additions
```
SampleBoard     id, matchId, setNumber, playedAt, placement, level, units (JSON), traits (JSON)
Comp            id, setNumber, key (core unit IDs), coreUnits (JSON), games, avgPlacement,
                top4Rate, winRate, typicalTraitPoints (by level), typicalBoardValue (by level), computedAt
UnitItemStat    setNumber, characterId, itemId, games, avgPlacement, placementDelta, computedAt
```
`Comp` and `UnitItemStat` are rebuilt from `SampleBoard` after each run. Comp names are generated from set data (main trait plus carry units), never written in code.

### Identifying the player's comp
- Group sample boards into comps by their core: the highest-value units (cost x stars) and the units holding finished items.
- Match the player's final board to the comp with the most similar core, weighted by unit value. Below a similarity threshold, or when the comp has too few games, the board is "not matched" and grading uses the current fixed rules.
- Thresholds (similarity, minimum games, item delta) live in `config/rating.ts`.

### Grading changes (rating spec version 2)
- Traits: expected trait points come from the matched comp's typical points at that level, not the fixed table.
- Board strength: compared with the matched comp's typical board at that level, as well as the lobby's top 4 (current rule).
- Items: name finished items whose average placement on that unit is clearly worse than the unit's usual items (only with enough games).
- Context line after the game: how the comp usually places in high-ranked games and how strong the lobby was, so a 5th with a weak comp in a strong lobby reads differently from a 5th with a strong comp.
- Every one of these is after-game only. No tier-list page and nothing shown during a game in this milestone.

### Open questions for 4b
- Rank band of the sample and how many games a comp needs before it is trusted.
- Whether lobby strength adjusts the grade itself or is shown as context only.

## Privacy basics

- Store only what the features need.
- Show only the linked player's own data. Do not build public profile pages.
- Other players in a match: use for lobby comparison numbers only, do not display their names.
- Provide account deletion from day one.
