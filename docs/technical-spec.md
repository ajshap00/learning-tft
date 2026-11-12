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

#### New in this set (added 2026-11-12)

- **New in this set** (cheat sheet, after The screen): hand-written notes on the set's own mechanic in `data/sets/<set>/set-notes.json` (`title`, 3 to 6 `paragraphs`, `source` naming the patch, `checkedOn`), loaded and checked by `lib/sets/set-notes.ts` (sentences up to 30 words, no rank words), tested in `tests/sets-set-notes.test.ts`. Set-specific names are allowed there because the text is set data. The section says which patch it describes; a set without the file shows an empty state.
- Unit cards show health and attack damage at 1/2/3 stars (`lib/sets/star-stats.ts`): health from the 1-star value times `rules.healthStarMultipliers` (1, 1.8, 3.24); attack damage from the saved per-star values, else times `rules.attackDamageStarMultipliers` (1, 1.5, 2.25).
- The game-screen stage bar colours played fights blue if won and red if lost (`game-won`, `game-lost` tokens; demo results in `lib/sets/demo-screen.ts`, `withResults` in `lib/game/stage-rounds.ts`).

#### When to level and TFT words (added 2026-11-12)
Two more cheat sheet sections, both in the section nav (`#levels`, `#words`), both reference to read between games.
- **When to level up** (`components/guide/LevelGuide.tsx`): a paragraph on reading it, three Hold / Roll / Level lines, a table of about which round to reach levels 4 to 9 when winning a lot, with mixed results and when losing a lot, and three reroll plans (stay at level 4, 6 or 7 to 3-star 1, 2 or 3-cost units). Values in `data/levelling.json`: rules of thumb from a hand-written guide for set 18 pasted by the owner (`source`), not game rules; the page labels them "about when", "it depends on your gold and health" and shows `pageNote`. Checked by `lib/levelling` (levels in order, stage-round cells, no column going back in time). Beside it the shop odds from the game files (`ShopOddsTable`, rows up to `rules.maxLevel`), with one sentence built from those odds (where 2 and 3-cost units peak, the 4-cost share at level 8). The guide's own odds table is not used; it differs from the game files at level 2 and level 7, and the League of Legends wiki's table (TFT:Champion, read 2026-11-12) equals the game-file odds at every level, so the game-file odds stand. A small "Experience needed" column gives `rules.xpToLevelN` (owner, 2026-11-12).
- **TFT words** (`components/guide/GlossaryList.tsx`, client): `content/glossary.json`, 74 words in five groups (The basics, Gold and levels, Items, Your board and plan, How the game is going), each with optional other names, a one or two sentence meaning in our own words, an optional `lessonId` (a lesson that teaches it) and `see` links. Numbers go through the lessons' `{{placeholders}}` from `data/rules.json`. `lib/glossary` checks it (unique terms and other names, groups, `see` and `lessonId` resolve, placeholders, at most 40 words, no rank words) and `tests/glossary.test.ts` also checks that no current-set unit, trait or item name appears. A search box filters by term, other names and meaning as you type, with a live count; the server renders the full list, so it works without JavaScript. Left out on purpose: memes and streamer slang, single-item abbreviations, rank and matchmaking talk.

### Unit cards and unit data (added 2026-11-12)
The unit hover card (`UnitInfo` in `components/game/InfoCards.tsx`, shown by `HoverCard` on the cheat sheet, screen picture, lesson pictures, Boards page and games list) reads, in order: portrait with cost outline, name, cost, Melee/Ranged; role; traits with their icons; base stats (health, attack damage, attack speed, armour, magic resist, range in hexes, start / max mana; attack damage at 1/2/3 stars when known, health at 1 star); then the ability name, start / max mana and its lines, each number shown for 1/2/3 stars, highlighted, with a tag for what it scales with (AP, AD, Health, Armour, MR). A number no source gives is dropped and the sentence written around it; the card then says "Some numbers are only shown in the game." When any number came from MetaTFT the card ends with "Some numbers from MetaTFT's unit data." `HoverCard` keeps a tall card inside the window (below, above, or pinned to the edge).

Source rule (owner, 2026-11-12): where the public game files lack a game fact the game itself shows, `npm run fetch-set-data` takes it from MetaTFT's public set lookup (`data.metatft.com/lookups/TFTSet{n}_latest_en_us.json`; facts only, never text or pictures; robots.txt read first, one request, cached for the day under `.cache/set-data/`), marked with its source. A value from the game files always wins. Top-level `factSite` in set-details.json names the site. Read in `scripts/lib/site-facts.mjs`.

What it saves per unit in set-details.json (CommunityDragon's `cdragon/tft/en_us.json` first):
- `stats` (`scripts/lib/unit-stats.mjs`): 1 star values from the game files. `attackDamageByStar` from MetaTFT's `AutoAttackDamage` curve, used only when its 1 star value equals the game files' (`statsSource: "site"`). Health per star is in neither source, so health shows at 1 star.
- `ability`: `text` (plain, from the game files; lessons use it) plus `lines`, `placeholders` and `gaps` from `scripts/lib/ability-numbers.mjs`. A `@Placeholder@` in the game files' description is filled from the game files' variable of the same name or its base name (`ModifiedDamage` -> `Damage`); else from MetaTFT's number for the same name: a computed value only when MetaTFT marks it resolved and it is built from flat amounts, ability power and attack damage alone (one built on health, armour or another stat depends on star-level stats nobody gives, so it stays a gap), or a curve row read at stars 1 to 3 with its percent format. `abilitySource` is "site" when any number came from MetaTFT. Set 18 (2026-11-12): 317 of 356 numbers (89%) shown, 30 units keep 1 to 3 gaps; the fetch prints the share, the units with gaps and any game/site disagreement.
- `role` and `roleSource`: the game files' `role` ("game"), else MetaTFT's ("site", with `roleSite`). Set 18: 2 game, 72 MetaTFT; MetaTFT agrees with both game-file roles. The old estimate from stats is gone.
- Names: `tidyName` in `lib/sets/lookup.ts` writes short joining words in lower case ("Tear Of The Goddess" -> "Tear of the Goddess"), as the game's standard items do.

Trait and item cards fill their numbers from the files' `effects` (`scripts/lib/tft-text.mjs`).

### Practice round (added 2026-11-12)
A made-up moment of a game the player can play with: buy, sell, reroll, buy experience, move units between bench and board, give items (two parts join into the finished item), three copies join into a higher star level. Pure logic in `lib/game/sandbox.ts` (tests in `tests/game-sandbox.test.ts`), drawn by `components/game/GameScreen` with `mode="play"`. It never reads or advises on a live game and says so under the picture.

Numbers:
- From `data/rules.json`: reroll cost, XP cost, XP per buy, shop size, items per unit, copies to upgrade. (That file's own note still says its values need checking against the live patch.)
- Verified from the game files: shop odds per level, read by `npm run fetch-set-data` from `game/data/maps/shipping/map22/map22.bin.json` on CommunityDragon (`Maps/Shipping/Map22/Sets/TFTSet18` > `DropRateTables.Shop` > `mDropRatesByLevel`, levels of 5 costs) and saved as `shopOdds` in set-details.json, levels 1 to `rules.maxLevel` (10) only: the files carry an unused 11th row, which the fetch script drops. Checked 2026-11-12 against the League of Legends wiki (TFT:Champion): identical at every level. The highest practice level is `rules.maxLevel`, never the number of rows.
- Experience needed per level is the real table, `rules.xpToLevel2` to `xpToLevel10` (owner, 2026-11-12).
- Simplified, and labelled as such under the picture (`practiceSimplifications`): every unit of a cost is equally likely (the shared pool is not counted); a unit sells for everything its copies cost; no fights, rounds or income. Without saved shop odds, practice odds are used and labelled made up.

### Guided lessons (added 2026-11-12)
Each quick-start lesson has four tabs: The idea, Try it, Quick check, and an optional Read more (the old "In a real game" tips and "Watch out for this"). Try it = the practice round (or the look-around picture) with a coach panel giving one task at a time. Tasks and starting moments live in `content/lessons/practice.ts`, keyed by lesson id, picked from the catalogue by data (cost, range, traits, recipes), never by name; tested in `tests/lessons-practice.test.ts`. Tasks never block Next.

Step-by-step direction (2026-11-12): the lesson header shows the title, the subtitle under it, then "After this lesson you can ..." (`goal`). Each step opens with a strip, "Step 1 of 3" (counted from the steps the lesson has; no Try it means 2 steps; Read more is "Optional extra"), saying what to do now and "Up next: ...". The idea step shows the `sections` as numbered cards, the `terms` as a "New words" list, and the picture under a one-line `pictureTask`. Next buttons name the next step; after the last question the button is "Next lesson: <title>" (or "Finish: see what is next" on the track's last lesson). The board marks the first unfinished lesson "Start here" (or "Up next" once one is done) and shows each tile's title and subtitle. Wording rules: docs/lesson-content.md.

Lesson visuals look like the game (2026-11-12): the "Play with it" pictures reuse `components/game` parts instead of abstract bars and chips, and carry a small "Picture of the game · made-up example" tag (`Stage` `picture` prop). `health-bars` is the player list (tactician pictures, health, level, swords on the next opponent); win or lose your fight each round, players at 0 grey out with their place; players knocked out in the same round are placed by the game's rule (`orderKnockouts`: least far below 0 places higher, then more health before the round) (`lib/lessons/health-race.ts`, made-up damage, tested in `tests/lessons-health-race.test.ts`). `stage-timeline` is the stage bar with tappable round icons; `gold-interest` the gold tab and interest coin piles; `level-bar` the level box (working Buy XP), odds strip and a board that fills with real units; `trait-tracker` real units beside the game's trait list; `unit-merge` a shop card and the bench; `item-combine` item pictures and the carry with its items. Units come from `getLessonArt().team` (the demo screen's team), picked by data.

### Lesson tracks and routes (added 2026-11-12)
Two tracks, listed in `lib/lessons/types.ts` `TRACK_IDS` with their words in `content/lessons/tracks.json`: `quick-start` (9 lessons) and `next-steps` ("Plan your games", 10 lessons, "For after your first few games"; up to 6 sections of up to 4 lines, `TRACK_SHAPE` in `lib/lessons/types.ts`). Routes: `/lessons/[trackId]` (the track's board, then the other track's tiles below it, so `/lessons/quick-start` shows Quick start first), `/lessons/[trackId]/[lessonId]` and `/lessons/[trackId]/done`, all prerendered for both tracks; every old `/lessons/quick-start/...` address is unchanged. A lesson has `checks` (1 to 4 questions, asked one at a time; the lesson counts as done after the last). Progress is still `learning-tft:progress:v1`, keyed by lesson id (ids are unique across tracks), so lessons finished with the old single check stay done. "Start again" on a done page forgets only that track's lessons. Try it is left out when `content/lessons/practice.ts` has no plan for the lesson (most Next steps lessons; "Who gets the item" and "Tempo and slamming" have one). New visuals: `shop-odds` (the saved shop odds table), `role-chart` (the set's unit roles: an Attack / Magic / Hybrid switch, one row per job with its rule from the game files and the set's units of that role by cost (a role the game files name always wins; otherwise it comes from MetaTFT's unit data, `roleSource: "site"`, and a note under the chart says how many roles came from each; the Hybrid tab shows only when a unit is hybrid), and a small board lighting up where the picked job stands; `lib/lessons/role-chart.ts` and `lib/sets/roles.ts`, tested in `tests/lessons-role-chart.test.ts`), `starter-boards` (2 or 3 strong final boards from the saved recommended boards, `lessonBoards` in `lib/boards/derive.ts`: "Good first board" ones first, then the most popular, switched by name, each with its full board, stars, items, carry, switched-on traits, level needed and Plan line, drawn with `components/boards/BoardParts.tsx`; without a meta-boards file it falls back to the example boards from `lib/lessons/starter-boards.ts`, tested) `look-around` (the screen picture with the player list outlined), `board-stages` (one example board at early, mid and late game from `lib/lessons/board-stages.ts`, new units outlined, tested) and `streak-track` (win and loss buttons, the streak beside the gold, the streak gold it pays from `rules.streakStep*` (3 or 4 in a row +1, 5 +2, 6 or more +3; owner, 2026-11-12), example health; `lib/lessons/streaks.ts`, tested). Every lesson has its own picture (2026-11-12, tested: no two lessons share a `visual`): `item-handout` (hand finished items to a carry, main tank or others, verdict per item, item limit, stacked vs spread count; `lib/lessons/item-handout.ts`), `slam-or-wait` (slam two parts now or wait, then step through scripted rounds with example health; `lib/lessons/slam-or-wait.ts`), `fight-review` (the board after a lost fight, front or back fell first, pick the fix; `lib/lessons/fight-review.ts`) and `augment-choice` (three augment kinds as cards with rerolls under a made-up situation, the augment rounds from rules; `lib/lessons/augment-choice.ts`), all tested in `tests/lessons-new-pictures.test.ts`.

### Decisions track (added 2026-11-12)
A third lesson track, `decisions` ("Make better decisions", for after a handful of games), shown after `next-steps` in `TRACK_IDS`; same shape as Next steps (`TRACK_SHAPE` shares one `DEEP_SHAPE`). Lessons in `content/lessons/decisions/`: `spend-or-save` (gold, health and item parts trade against each other; roll, level, or level and roll; let the health band decide), `team-strength` (the damage and tank checklists, do not stack one stat, every unit earns its place) and `your-opening` (direction, an early item, the part you keep, the win-streak and loss-streak checklists). Pictures, each with pure logic tested in `tests/lessons-decisions.test.ts`: `spend-or-save` (controls for health band, pairs, a strong unit waiting, gold, a long win streak; the suggested move, its reason and the one change that would flip it; health in the player-list tag, gold on the gold tab; `lib/lessons/spend-or-save.ts`), `team-strength` (fill a tank's three slots with health, armour or magic resist items picked by saved `stats`, two bars from the damage-reduction rule 100 / (100 + resistance) with labelled example numbers; the two checklists as tick boxes with "baseline met"; `lib/lessons/team-strength.ts`) and `opening-check` (a small stage 2 board with the demo team, item parts, three augment kinds as plain cards, four switches for the win-streak checklist, "Play for wins" or "Save and accept some losses" with what each sets up; `lib/lessons/opening-check.ts`). The health bands (high, medium, low) are a teaching simplification in `config/quiz.ts` `HEALTH_BANDS`, shown only in the picture as "about", never in lesson text. `getLessonArt().parts` holds every pictured item part. Quiz kind `spend-or-save` (subject Decisions) asks "What is the best move?" for a seeded situation from the same table, four options (Hold, Level up, Roll, Level and roll), shown as facts; it is part of Mixed runs.

### Quizzes and the gradebook (`/quizzes`, added 2026-11-12)
Five questions per run, one subject or Mixed. Question makers in `lib/quizzes/makers.ts` are pure and seeded (a fresh seed per run in the browser); tests in `tests/quizzes-*.test.ts`. Kinds: `parts-make` and `who-holds-it` (Items), `completes-trait` (Traits), `level-or-roll` (Levelling: 10 authored moments in `content/quizzes/level-or-roll.json`, checked against the quick-start lesson and `LEVELLING.expectedLevelByStage` with the guide numbers in `config/quiz.ts` `LEVEL_OR_ROLL_GUIDE`), `keep-interest` (Gold, from the rules.json interest values), `spend-or-save` (Decisions, from the decision table in `lib/lessons/spend-or-save.ts`). The kit (`lib/quizzes/load.ts`, server only) holds plain catalogue values. `who-holds-it` uses only items whose text is borrowed from a standard item and whose standard stats are all defensive (Health, Armor, MagicResist) or all offensive (AD, AP, AS, CritChance): `npm run fetch-set-data` saves those keys as `stats` on the item in set-details.json (`scripts/lib/item-stats.mjs`; key names checked against the live CommunityDragon file); 13 items qualify in set 18.

Gradebook: pure logic in `lib/quizzes/gradebook.ts`, stored on this device under `learning-tft:quiz-gradebook:v1` (same approach as lesson progress; accounts come later). Per subject it keeps the last `QUIZ.windowSize` answers; the score is the share right; the letter comes from `QUIZ.letterCutoffs` once there are `QUIZ.minAnswers` answers. All in `config/quiz.ts`, separate from `config/rating.ts`: quiz grades are not the coaching grade, never a rank, never compared.

### Player card on the games list (added 2026-11-12)
A paper student card left of the report card (above it on phones): the player's tactician picture, Riot ID, date of the last stored game and the number of graded normal and ranked games. The tactician is read from `info.participants[].companion.content_ID` of the player's own participant (by PUUID) in the most recent stored `Match.raw`; no Riot call, no schema change. `data/companions.json` (saved by `npm run fetch-set-data` from CommunityDragon's `companions.json`) maps the content ID to a name and picture path. Without a match or a mapping the card shows the name's first letter.

### The whole lobby (match page and games list, added 2026-11-12)
The match page ends with "The whole lobby": all eight players of that one game in finishing order (place, tactician, name, level, round they went out, gold left, active traits, final units with stars and items), built by `lib/matches/lobby.ts` from the stored `Match.raw` with the same query as the page; the games list has a "Lobby" fold per game that fetches a small version (`GET /api/matches/[id]/lobby`) only when opened. No grade or score for anyone but the player; damage dealt and players knocked out are hidden while Riot reports 0 for everyone.
Names (owner, 2026-11-12): stored matches hold no names for the other players, only their PUUIDs. When a game is opened, their CURRENT game names are looked up with account-v1 by PUUID (`getAccountByPuuid` in `lib/riot`, through the shared rate limiter): at most 7 calls for a first open, none when the names are in the in-memory cache (`lib/riot/accountNames.ts`: 12 minutes, at most 500 names, per server process; failed lookups are not cached). The page shows "Player N" at once and each name streams in (Suspense); the fold's route waits for the names. The game name shows alone, with "#tag" only when two players in the lobby share a game name. A lookup that fails (no key, expired key, Riot down) leaves "Player N". Names are never written to the database or logs, and PUUIDs never reach the browser.

### Recommended boards (`/boards`, added 2026-11-12)
The boards popular in the current patch, as a reference to read between games (never reads a live game, never ranks players). Owner's decision 2026-11-12: boards come from TFT Academy, MetaTFT and tactics.tools, keeping those shown on at least two of the three.

- Data: `data/sets/<set>/meta-boards.json` = `{ checkedOn, patch, sources: [{ name, url, how: "fetched" | "read by hand" }], boards: [{ id, units: [{ unit, stars?, items, hex? }], carry, seenOn, popularity, guide?, rollLevel? }] }`. `guide` (from TFT Academy) = `{ from, style: { raw, kind: "fast-level" | "reroll" | "slow-roll" | "other", level?, carryCost? } | null, difficulty: "EASY" | "MEDIUM" | "HARD" | null, early: [{ unit, holdsItems? }], lateUpgrades: [{ unit, replaces } | { unit, atLevel }], carousel: [item], augmentKinds: [ECON | ITEMS | COMBAT | EMBLEM], augments?: [augment id], leftOut: [unit] }`; `augments` (added 2026-11-12) = up to five example augments from the guide, its `mainAugment` first, then its `augments` order, disabled ones left out, only ids in the set data's augments (unknown ids dropped and counted in the script output); `rollLevel` = `{ level, from: "MetaTFT" }` from MetaTFT's "lvl N" tag. Only facts: unit and item api names, board spaces, which sites show it and the guide's structured fields. No site text (tips, augment tips, titles), guide names, pictures or tier letters; the prose fields may be read only to understand what a structured field means (owner's decision 2026-11-12).
- Saved by hand with `npm run fetch-meta-boards -- <set>` (`scripts/fetch-meta-boards.mjs`) when a patch lands; never on a schedule, at build or at page load. It reads each site's robots.txt first, uses the data the page itself loads (TFT Academy's SvelteKit `__data.json`, MetaTFT's `comps_data` API, tactics.tools' `__NEXT_DATA__`), pauses between requests, sends a plain User-Agent and caches raw responses in `.cache/meta-boards/` (gitignored). It stops if a site is on another set, or if fewer than two sites can be read.
- Merging (`scripts/lib/meta-boards.mjs`, tested in `tests/meta-boards.test.ts`): two boards are the same when their units (by name, so forms match) overlap by Jaccard >= `SAME_BOARD_OVERLAP` (0.6). Kept when on `MIN_SOURCES` (2) sites, ordered by number of sites then the sites' own order, top `MAX_BOARDS` (8); a second take on a kept board is skipped. Each board uses the first site's version (TFT Academy, which gives spaces, then MetaTFT, then tactics.tools) whose carry is in the set catalogue; units not in the catalogue (summons) are left off and listed in `guide.leftOut`, unknown items dropped. A TFT Academy version keeps its whole finalComp (stars, items on every unit, spaces) so the picture matches its guide, and its facts are saved by `resolveGuide` (style parsed by `parseStyle`; early units and carousel items that exist; late upgrades whose predecessor is a unit on the board, or `TFT_Flex_LvN` = a spot from level N; upgrades with no predecessor dropped). Other versions keep items on the carry and one tank only.
- Everything else is derived by `lib/boards/derive.ts` (tested in `tests/boards-derive.test.ts`): the name ("<top trait> with <carry>", a second trait when two names clash), traits via `lib/sets/trait-rows`, the difficulty label (Easy / Medium / Hard to play, from the guide), the "Good first board" mark (only `beginner: true` in `board-notes.json`, the boards the hand-written tier list names as beginner boards; the earlier difficulty and cheap-carry heuristic is gone) and placement. "How to play it" is built in `lib/boards/tips.ts` (tested in `tests/boards-tips.test.ts`).
- Stars (owner, 2026-11-12): board pictures mark only 3-star units (`SHOWN_STARS` in `components/boards/BoardParts.tsx`; `HexBoard` hides the marker for `stars: 0`). Upgrading to 2 stars is implied; a 3-star changes how the board is played.
- How to play it (owner's feedback 2026-11-12, rebuilt twice the same day: tips must be correct, backed by data, about how to play the board, no item placement, a coach's voice; then "too wordy, not clear and concise enough"): a Plan line (the play style) and up to four short blocks of bullets. Each bullet is one imperative sentence with the fact that matters ("Level to 4 at 2-1, 5 at 2-5.", "Murkwolf holds items until you find Brambleback.", "Play Rakan if you miss Taric."). Budget (`BUDGET` in `lib/boards/tips.ts`): Plan at most 16 words; at most 3 bullets a block; a bullet at most 14 words (18 hard cap in `checkTips`; the saved boards' test holds 14); Plan and blocks together at most 110 words; at most 2 fact lines of at most 14 words. Kept in this order when a block is over: what to play, when to level, when to roll and for what, the one fallback that matters (`RANK`: core bullets never go; then trait goals and key units; then fallbacks, item holders and backups; last the missing-items fallback, which repeats "Play this when", saves, win streaks, plain swaps and extra units). A board unit a dropped bullet named moves into the fill line. Not on cards: explanations the lessons and glossary teach (what a win streak, slow roll, reroll or fast 8 is, shop odds, copies for a 3-star, the interest cap), the traits early units switch on and the trait steps the full board reaches (the picture's trait badges show them), the emblem note, "takes 9 copies". The first use on a card of a glossary word (fast 8/9, reroll board, slow roll, win streak, carousel; `GLOSSARY_TERMS`) is marked in `TipSentence.parts` / `BoardView.factParts` as `{ term, text }` so the page can link it to the cheat sheet glossary (`glossaryAnchor(term)`). Plan from the stage plan's pattern ("A fast 9 board: level up first, roll later." / "A reroll board: spend gold on rerolls to get key units to 3 stars."); without one from the parsed style (fast; reroll at the MetaTFT level; slow-roll; else "Build the board around X."), with Early (early units, item holder), Middle (the roll, the rest of the board and the leavers, 3-stars to keep buying) and Late (the level the board needs, a wide unit, swaps, extra units). Fact lines: "Carousel, best first: A, B, C." (as many picks as fit) and "Augments, best first: item, then combat, then economy." (or the guide's unranked kinds); "The picture leaves out N pieces..." only when there is room. No step says which item goes on which unit.
- Validation: every sentence carries its facts (`TipFact`: unit, cost, trait step, level, 3-star, shop odds, copies, gold). `checkTips` tests them against the board: named units are on the board, the early board or an upgrade and written in the sentence; costs, trait steps (early units or full board), levels (style, reroll, unit count, extra above it), 3-stars, odds, copies and gold match the data; every 3-star unit is mentioned; no sentence or fact twice on a card; no item-placement or rank words; the budget (Plan words, bullets a block, one sentence and at most 18 words a bullet, 110 words a card); every board unit named as a unit to play (not only in a swap). For the stage walk it also checks: the notes' pattern agrees with the Plan's style (fast vs reroll, the reroll cost); stages in order; a named unit is on the early board, the full board, an upgrade or a notes item holder; levels 1 to 10, never going down; rounds well-formed, inside their stage and never going back; a roll at the level reached by then, 8 or more on a fast board and 7 or less on a reroll board (no reroll board levels to 8 before Stage 5); roll targets on the full board at no more stars than shown (unmarked units count as 2, the implied upgrade); trait goals are breakpoints the set's units can reach and "fills some shops" only where true; a save is followed by a roll at that round or stage; a backup covers a roll target; "no other upgrades" follows a roll; room for a unit within the board's spaces. `tests/boards-derive.test.ts` runs it over the saved `meta-boards.json` and `board-notes.json` for the current set and fails on any problem.
- Hand-entered stage plans (owner, 2026-11-12): `data/sets/<set>/board-notes.json` = `{ source, patch, checkedOn, dropped: [text], boards: { <board id>: { pattern: "fast-8-9" | "reroll-1" | "reroll-2" | "reroll-3", beginner, when: { play: [signal], skip: [signal] }, bestAugments?: [augment id], itemHolders: [unit], stages: { "1-2", "3", "4", "5+": [step] }, augmentPriority: [[kind]] } } }`, typed and validated in `lib/boards/notes.ts`. Entered by hand from our own-words notes on the BunnyMuffins tier list (patch 18.6), which the owner pasted; the site blocks automated reading, so it is never fetched and never linked, and no fetch script touches the file. Only boards whose carry and core units match a tier-list entry get notes (5 of 8 for set 18; `dropped` records what was left out and why). Steps: `streak`, `holdItems`, `fallback` (items missing / shaky by a round → another board / a 4-cost board), `trait` (a breakpoint, `why: "shops"` only where that step's game text is about the shop), `level` (to N, at a round), `roll` (at a level and round, `slow`, `ordered`, for units at stars), `save` (for a round or stage), `backup` (a unit covering a missed target), `key` (buy every copy; at N stars it carries), `skipLuxury`, `play`, `add` (at a level). Levels and rounds the notes give without a round come from the same author's usual timings for the pattern. `validateBoardNotes` checks board ids, unit/item/trait ids, item kinds (part, finished, emblem), "stage-round" rounds inside their stage block and never going back, levels 1 to 10 never going down, stars 1 to 3, trait counts that are breakpoints, known augment kinds listed once; `loadBoardNotes` (`lib/boards/index.ts`) drops the whole file and logs the problems if any, and `tests/boards-notes.test.ts` and `tests/boards-derive.test.ts` fail on them. Two sources, one card: where the saved TFT Academy facts and the notes differ, the card prints the claim that fits the shown board (the Plan style line from the guide; item holder = one both name, else the guide's, which is on the shown early board, else the notes'; targets and stars only as the board shows them).
- Stage walk (boards with a stage plan): the Plan line, then four blocks, Stages 1-2, Stage 3, Stage 4, Stage 5 and later, built by `stagedSteps` in `lib/boards/tips.ts`. Stages 1-2 open with "Play <early units> early."; each stage then says the plan's steps in order as bullets: a stage's plain levels in one bullet ("Level to 6 at 3-2, 7 at 3-5."), a level and a roll at it in one ("Level to 8 at 4-2 and roll for 2-star Ahri and Sett first.", "first" = no other upgrades), an ordered roll with each star level beside its unit, a slow roll named and linked, not explained; a wide unit explains the level the full board needs on the step that reaches it ("Elder Dragon takes 2 spaces, so level to 9 at 5-2."); on a fast board the last 5-costs join Stage 5's roll or level. Stage 4 adds 3-star units no roll looked for ("Keep buying Leona: this board wants it at 3 stars.") and one fill line for the board units nothing else names (a unit named only in a swap does not count) with the early units that leave ("Add Krug and Sett; swap out Karma and Gromp."). Stage 5 adds what no step said (5-costs, a wide unit, the board level), the guide's swaps in one bullet ("Play Hecarim if you miss Taric; Alune can replace Karma.") and extra units above the board's spaces ("At level 9 there's room for Ashe too."). Boards without notes get a stage walk from the usual timings (see the review note below); that distinction stays in the data (`BoardView.planFrom`) and is never shown. Plan / Early / Middle / Late remains only for a board whose style has no levelling pattern.
- When to play it (owner, 2026-11-12: the old "Play this when" lines were "pretty unhelpful and aren't very much guidance"): a box above the picture with two short lists, "Play it when" (green tick, 2 to 3 lines for boards with notes) and "Skip it when" (orange cross, 1 to 2), side by side from tablet width, stacked on phones, glossary words linked. Each line is one sentence of at most 16 words that the player can check on their own screen at a stated round, with the signal, the moment and the reason ("You hold a 2-star Master Yi by 3-2: it needs 3 stars."). Signals (`WhenSignal` in `lib/boards/notes.ts`, sentences and checks in `lib/boards/when.ts`): play: a unit held (2-star or copies) by a round, pairs of units, two of the early units, a finished item or both its parts, an item part (or several), an emblem, N units of a trait, an augment kind offered at an augment round, a win streak, saving gold through a stage, gold at the interest cap, reaching level 9, nobody else collecting units when you scout; skip: another player collecting units, no item and no parts by a round, still losing at a round with no 2-star carry (the plan's fallback), already low on health. Reasons come from a fixed list (`WHY_KEYS`). Boards with notes enter their signals in `board-notes.json` `when` from the tier-list notes (conditions, the stage "if it goes badly" lines, tips); boards without get `derivedWhen` from the fetched facts only where backed (two early units by the first level timing, the first carousel pick that is a carry item or a part of one, saving gold through stage 3 on a fast board or pairs of the 3-star units by the stage-3 timing on a reroll board, skip when the carry is contested at the timing before the first roll). `checkWhen` checks the budget, units on the early or final board, stars no higher than shown and "needs 3 stars" only for 3-star units, items among the carry's items or their parts (an emblem's trait on the board; "both its parts" only for a two-part item), trait counts the early units reach, augment kinds among the board's two best and augment rounds from `rules.augmentRounds`, saving gold only on fast boards, gold at `maxInterestGold`, level 9 only when the plan levels to 9, a losing fallback the plan gives, rounds well-formed and not after the stage the board commits in (its first roll), and no skip line that contradicts a play line.
- Positioning and Good augments (owner, 2026-11-12): the board picture sits under a "Positioning" label (same label style as Items and Traits); under it, "Good augments" shows the board's example augments as chips (icon ringed in its tier colour, name; hover, tap or focus opens a card with name, tier and text; on phones four show, then "+N"). The list is the notes' `bestAugments` first, then the guide's `augments`, each once, only ids `lookup.augment` resolves, at most five (`shownAugments` / `checkAugments` in `lib/boards/derive.ts`). The starter-boards lesson picture has no augments row. Augment data: `npm run fetch-set-data` saves `set-details.json` `augments` = `{ <id>: { name, icon, tier?: 1 | 2 | 3, text? } }` for every augment Data Dragon's tft-augments.json lists, read from CommunityDragon's item list (`isAugment`; tier from one of three tag hashes, which match the icons' I/II/III endings for 1180 of 1208 augments; `scripts/lib/augments.mjs`). `lookup.augment(id)` gives name, the Data Dragon picture, tier (silver / gold / prismatic) and Data Dragon's filled-in description (the saved text as fallback).
- Review 2026-11-12 (independent check of the stage plans): every card now has the same shape, Plan then four stage blocks. `board-notes.json` gains `timings` (the levelling guide's usual rounds per pattern; fast 8/9 uses the rounds that sit in every column of the cheat sheet's level guide); `fillTimings` adds the levels a board's notes leave out (below their first level) to the right stages, and `derivedNotes` builds a stage plan for a board with no notes from the guide's style and the timings alone (fast: levels on time, the roll at the style level for the roll targets; 3-cost or 2-cost reroll: levels to the reroll level, a roll for the carry at 2 stars, then a slow roll for the 3-stars, then the levels the board needs). A reroll board's Plan names no level (its stages do), so it never says "stay at 5" before a roll at 6. Stage 5 adds the full board's top trait step (3 or more, not one already aimed at) and the emblem note. Swaps read "If you don't find X, play Y instead" (for a roll target or a 5-cost to add) or "Y can stand in for X". "Level to N so you can play K <trait> units" names the units that give the count (a board unit not yet named, or an early unit brought back). New `checkTips` checks: a trait goal must be reachable with the card's units (board, early board, upgrades) in the spaces of the level reached by then, 5-costs only from Stage 5 (`bestTraitCount`); a fast board's level rounds must be rounds the cheat sheet's level guide (`data/levelling.json`, passed as `levelGuide`) gives. Data fixes: Brambleback's "7 Riftbeast in Stage 4" removed (not reachable with the card's units before Elder Dragon) and level 6 at 3-1 added (win-streak timing); Karma's Leona moved out of the level-6 roll for 2-costs (it is a 1-cost; the card says to keep buying its copies); Master Yi gets the levelling guide's roll for a 2-star carry at 4-1 before the slow roll. Card layout: stage blocks are short lists, fold on phones (first open) and flow down two columns from tablet width; items on the board picture are drawn in a layer above every unit (`ItemLayer` in `BoardParts.tsx`, same geometry as `HexBoard`) so a close neighbour never covers them; the page has a "Jump to a board" index, and the "Good first boards" filter shows only when two or more boards carry the mark.
- Placement: saved spaces when every unit has one; otherwise melee in the front row as one centred block with the dearest non-carry melee unit in the middle (a melee carry beside it), ranged in the back row as one block from the left corner with the carry in the corner (centred when the carry is melee), more than seven spilling one row inward. Deterministic.
- Page: server component in the (player) group, no client fetches. No data-source credits (owner, 2026-11-12): a one-sentence intro ("Popular boards right now, each with a short plan to follow."), one line "Checked on <date>, patch <x>" (one patch number: the notes' when there are notes, else the fetched one, preferring the set-style number, `shownPatch` in `lib/boards/index.ts`), and "How to use this" in two short sentences (which board to start with, from the "Good first board" mark or the easiest difficulty; new words are in the cheat sheet). No sources line, no tier-list name, no "hand-entered" or "may lag" wording; at the bottom one plain pointer, "Want more detail? TFT Academy, MetaTFT and tactics.tools have deeper stats." (linked from the file's `sources`). A filter, "All boards" / "Good first boards" (`?show=first`, read on the server inside Suspense), left out when no board is a good first board. One wide card per row: header line (popularity, name, difficulty label, "Good first board"), "Play this when" (boards with notes), then from `lg` the picture on the left and the carry and trait chips on the right, and "How to play it" under both: with notes the Plan line and the four stage blocks (2x2 from `md`, one column on phones), otherwise a grid of up to four labelled steps; then the carousel and augment lines. Board pictures use `HexBoard` with unit and item cards and are labelled "Picture of the game". Nav link "Boards" from laptop width; the cheat sheet links to it. Without the file: "No boards saved for this set yet."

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
| `GET /api/matches/[id]/lobby` | Lobby peek for one of the player's games: places, current names (looked up, not stored; "Player N" when not found), first units |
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
- Other players in a match: lobby comparison numbers, and the lobby view of a game the player was in (place, units, items, traits, tactician from Riot's match record). Stored: their results and PUUIDs inside that match record, never their names (removed when the match is saved). Their current game names are looked up from Riot when the player opens that game, kept in server memory for 12 minutes, and shown only on that player's own match history.
- A match is stored once and shared by every site user who played in it. Deleting an account (not built yet) must delete that user's PlayerMatch and Grade rows, then delete any Match no other user still links to.
- Provide account deletion from day one.
