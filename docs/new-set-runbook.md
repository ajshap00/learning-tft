# New set runbook (Set 18 to Set 19)

Plan for moving the site to a new set. Written for Set 19 ("Prismatic Tour": PBE 2026-11-17, live 2026-12-01, owner); reuse it for later sets.

## Principles

- The live site stays on the old set until launch day. Set 19 is built beside it in `data/sets/19/` and previewed with `PREVIEW_SET=19` (local dev and Vercel preview only).
- Keep `data/sets/18/` and `public/sets/18/` forever: old matches are graded with their own set's data (`lib/matches/grading.ts`).
- Game facts come from the game files (CommunityDragon PBE until launch, then Data Dragon). Boards and unit items come from `npm run fetch-meta-boards` once the stats sites have data, facts only, as always.
- Launch day is one commit: `data/sets/current.json` points at 19, `config/patches.ts` has the right start date, and a push releases it.

## Phase 0: get ready (no game files needed) — done 2026-11-18

1. `PREVIEW_SET=<n>` (`lib/sets/preview.ts`, read by `currentSetNumber()` and `currentPatch()` in `lib/sets/index.ts`, and by `npm run review-content`): the site reads set n as current, on its first patch in `config/patches.ts` (else `n.1`). It applies only when `data/sets/<n>/manifest.json` exists and `VERCEL_ENV` is not `production`; otherwise `current.json` wins. Server only. Set it in `.env.local` for dev, or as a Preview-only variable on Vercel.
2. `scripts/fetch-set-data.mjs` flags:
   - `--no-current`: never writes `data/sets/current.json`.
   - `--pbe`: reads CommunityDragon `pbe/` instead of `latest/` (game files, map, strings, Team Planner, companions) and builds `tft-champion`, `tft-trait`, `tft-item` and `tft-augments.json` from it for that set only, in Data Dragon's shape (units: the set's units with traits; items and augments: the set's own lists). `tft-queues.json` is copied from live Data Dragon (CommunityDragon has none). It implies `--no-current`, skips the item-frame step, and goes on without Team Planner codes when the PBE list has none yet (add them later with `--planner --pbe`). The manifest says `"source": "communitydragon-pbe"` and the CommunityDragon build. It stops with "CommunityDragon PBE has no set N yet" before writing anything when the set is not there.
   - Shared files: without `--out`, a `--pbe` run also rewrites `data/companions.json` and adds pictures to `public/companions/` from the PBE tactician list (a superset of the live one), which the live site uses. Commit those before launch only on purpose, or restore them with git.
   - `--out <dir>`: writes every file into `<dir>` (same layout) instead of the repo, to try a run without touching it.
   - Checked on set 18 (PBE 16.24): the `--pbe` set-details matches the Data Dragon run for every unit, trait, recipe, item and augment they share; it leaves out only older sets' emblems and tutorial items. Its `tft-item.json` also lists the set's internal items (Set 18's wands); nothing shows them, since item lists come from set-details.
   - Known gap: item, trait and augment pictures point at Data Dragon (only unit portraits are saved locally), and Data Dragon has a new set's pictures only from launch. In a PBE preview those pictures are missing; the launch-day Data Dragon run fixes them. Picture names follow Data Dragon's patterns but some are guesses.
3. Loaders: `getQueues()` returns an empty list for a set without `tft-queues.json`. `lib/search/server.ts` already checked for `set-details.json`.
4. `scripts/fetch-meta-boards.mjs`: the stats sites' public lookups the script reads carry only live games (2026-11-18: MetaTFT's patch answer has no PBE entry and its comps and unit items name TFTSet18; TFT Academy's comps page lists only set-18 guides; tactics.tools names only TFTSet18). Asking for a coming set stops with "no Set N data on <site> yet". Run it after launch.
5. New-set mechanics the code does not handle yet (checked 2026-11-18; fix in Phase 2 once the Set 19 files show the facts):
   - 7-cost units: cost colors exist for 1 to 5 only (`app/globals.css` `--color-cost-*`; maps in `components/game/UnitPortrait.tsx`, `ShopPanel.tsx`, `components/guide/TraitsAndUnits.tsx` fall back to the 1-cost grey). Fixed 1 to 5 lists: `components/game/ShopOddsTable.tsx`, `components/guide/SellTable.tsx`, `components/lesson/visuals/ShopOdds.tsx`, `components/lesson/figures/EconomyFigures.tsx`, `lib/landing.ts` (home units by cost), `lib/lessons/figure-resolve.ts`. `fetch-set-data` `buildShopOdds` saves odds only when each row has exactly 5 costs, so a 7-cost row saves none. `data/rules.json` has `maxUnitCost` 5 and pool copies for costs 1 to 5. The cheat sheet's cost filter (`lib/sets/unit-filter.ts`) and `TraitsAndUnits` cost list read costs from the data, so they work.
   - Two-slot units: boards and stage boards read "takes up N team slots" from a unit's own one-unit trait text (`lib/boards/derive.ts` `unitEffects`, `lib/boards/tips.ts` `spacesOf`). A unit whose slot rule is written elsewhere (Baron Nashor) needs that text checked. The practice game counts units, not slots (`lib/game/sandbox.ts`, `state.board.length >= state.level`).
   - Units that start locked: nothing marks them. `lookup.setUnits()` returns every unit with traits, so they reach the practice shop (`lib/game/sandbox.ts`), cost lists and lesson pictures. Needs a flag in set-details (from the game files) and a filter wherever the shop or pool is drawn; the cheat sheet label goes in `set-notes.json`.
   - Traits counted by star level: every trait count adds 1 per different unit (`lib/boards/tips.ts`, `lib/game/sandbox.ts`, `lib/lessons/augment-choice.ts`, `lib/lessons/starter-boards.ts`, `lib/boards/database.ts`). A star-level trait needs its own count rule.
   - A trait that changes per game: traits are fixed set data; nothing supports one that varies. Leave it out of lesson pictures and boards, or describe it in `set-notes.json`.
6. Tests: tests pinned to 18 stay on 18 (its data stays). Tests that follow `currentSetNumber()` must pass with `PREVIEW_SET=19` once the Set 19 files exist.

## Phase 1: game files (when CommunityDragon PBE has Set 19)

- `npm run fetch-set-data -- 19 --pbe` (implies `--no-current`); then `npm run fetch-set-data -- 19 --planner --pbe` for team codes if the first run had none. Try it first with `--out <scratch dir>` if unsure.
- Check pool sizes and shop odds and update `data/rules.json` and `data/levelling.json` if they changed (each value keeps its source).
- `config/rating.ts` `MIN_COMPONENTS_PER_SET` against the new item list.

## Phase 2: hand-made set data (rebuilt for Set 19)

| File | What | Set 18 size |
|---|---|---|
| `set-notes.json` | Cheat sheet "New in this set" (unlockable units, bands, 7-costs) | 4 paragraphs |
| `unit-profiles.json`, `formation-intents.json` | Positioning rules for boards | 29, 15 |
| `board-notes.json` | Play it when / Skip it when tips | 5 |
| `item-effects.json`, `item-number-review.json` | Item text and number fixes the files lack | 12, 14 |
| `augment-examples.json` | Augment pictures in lessons | 51 |
| `advanced-quiz.json` | Advanced quiz scenarios | 37 |
| `search-aliases.json`, `source-aliases.json` | Search nicknames, source name fixes | 5, 1 |
| `data/sets/art-focus.json` | Splash-art crop per unit (add Set 19 ids) | 21 |
| `data/hero-rounds/19.1.json` | Home page "Try a round" | 1 round |

## Phase 3: boards (after stats sites have Set 19 data)

- `npm run fetch-meta-boards -- 19`; review strength tiers, unit items, stage tabs (`npm run audit-stage-boards`).
- Early in a set the data is thin: launch with fewer boards rather than guesses, and refresh in the first week.

## Phase 4: content check

- `PREVIEW_SET=19 npm test`, `npm run typecheck`, `PREVIEW_SET=19 npm run review-content`.
- Lessons and replays pick units at run time; re-read every lesson figure, replay and quiz with Set 19 units (blind solve, docs/content-review.md). Update `verified` stamps to 19.1.
- Visual pass with `PREVIEW_SET=19` at 1440 and 390 px: home, lessons, boards, cheat sheet, quizzes.

## Phase 5: launch day (2026-12-01)

1. Confirm the patch start date in `config/patches.ts` (19.1 starts 2026-12-01, the owner's date; check the real go-live, as 18.7 came 6 days after its scheduled date).
2. `npm run fetch-set-data -- 19` from Data Dragon (live files replace PBE ones; check for changes from PBE), then `npm run build-hero-atlas -- 19` for the home hero mural (`public/hero/19/`; until it exists the hero falls back to a few separate splash files, about 6 MB). On 18.7 CommunityDragon's set data lagged the live game by a patch (fixed with `data/sets/18/site-override.json`, owner 2026-11-19); check the new set's traits against the launch notes the same way (`data/sets/<set>/patch-notes-<patch>.json`, `tests/sets-patch-notes.test.ts`). Delete `data/sets/18/site-override.json` then: it applies only to 18.7.
3. Point `data/sets/current.json` at `{ "setNumber": 19, "patch": "19.1" }`.
4. Tests, typecheck, build, `npm run check-pages`; push.
5. Check learningtft.com: home, boards, cheat sheet, a lesson, a quiz, an old match's grade (still Set 18).
