# Code map

Where things live, so you can open the right file first. One line per folder: what it holds, then the files to open first. Rules live in `CLAUDE.md` and the docs named at the end; this page only points.

## app/ (pages and server routes)

- `app/layout.tsx`, `app/globals.css`: root layout; design tokens (colors, type) as CSS variables in `globals.css`.
- `app/(marketing)/`: home page. `app/(marketing)/page.tsx`, `app/(marketing)/layout.tsx` (uses `components/site/SiteHeader.tsx`).
- `app/(auth)/`: sign-in, the "your data" page and the plain legal pages (`privacy/`, `terms/`, `contact/`). `app/(auth)/sign-in/page.tsx`, `app/(auth)/your-data/page.tsx`, `app/(auth)/privacy/page.tsx`.
- `app/(app)/lessons/`: lessons hub, track page, lesson player, track done and final quiz. `app/(app)/lessons/[trackId]/[lessonId]/page.tsx`.
- `app/(app)/(player)/`: player pages: `boards/`, `cheat-sheet/`, `quizzes/`, `matches/` (My progress), `link/` (link Riot ID). Each has a `page.tsx`.
- `app/(app)/settings/`: account settings. `app/(app)/settings/page.tsx`.
- `app/api/`: server routes: `account/`, `auth/[...nextauth]/`, `lessons/`, `matches/`, `practice-round/`, `quizzes/`, `riot/link/`, each with its own `route.ts` files.
- `proxy.ts`, `next.config.ts`: lowercase redirect and the unknown-lesson 404 rewrites (with `config/lesson-routes.ts`).

## components/

- `components/ui/`: shared building blocks (buttons, cards, inputs, notices, progress bar, celebrations). `components/ui/Button.tsx`, `components/ui/Card.tsx`, `components/ui/PageHeader.tsx`, `components/ui/ProgressBar.tsx`, `components/ui/Celebrate.tsx`.
- `components/site/`: header, nav, footer, account menu, legal page frame. `components/site/AppHeader.tsx`, `components/site/sections.ts`, `components/site/SiteFooter.tsx`, `components/site/LegalPage.tsx`.
- `components/home/`: home page sections. `components/home/Hero.tsx`, `components/home/PracticeRound.tsx`, `components/home/Steps.tsx`.
- `components/stage/`: home hero backdrop, champion mural and video. `components/stage/HeroBackdrop.tsx`, `components/stage/HeroMural.tsx` (canvas drawing), `components/stage/mural.ts` (per-size compositions: phone, tablet, laptop, wide; three depths; picture placement, crops, the edge fade and the coverage check the tests use). Pictures come from `lib/sets/showcase.ts` (`getShowcaseArt`: the set's atlas `public/hero/<set>/atlas.webp` + `atlas.json`, built by `npm run build-hero-atlas -- <set>` (`scripts/build-hero-atlas.ts`); without one, a few separate splash files).
- `components/lesson/`: lesson player, steps, checks, recap. `components/lesson/LessonPlayer.tsx`, `components/lesson/LessonVisual.tsx`, `components/lesson/TryIt.tsx`.
- `components/lesson/visuals/`, `components/lesson/figures/`: lesson pictures and card figures. `components/lesson/visuals/Positioning.tsx`, `components/lesson/figures/CardFigure.tsx`.
- `components/game/`: game-look pictures (hex board, shop, traits, items, portraits). `components/game/HexBoard.tsx`, `components/game/GameScreen.tsx`, `components/game/ShopPanel.tsx`.
- `components/boards/`: Boards page. `components/boards/BoardsBrowser.tsx`, `components/boards/BoardDetails.tsx`, `components/boards/BoardCard.tsx`.
- `components/guide/`: cheat sheet sections. `components/guide/TraitsAndUnits.tsx`, `components/guide/RecipePicker.tsx`, `components/guide/LevelGuide.tsx`.
- `components/quiz/`: quizzes hub, questions, review; `final/` holds the track final quiz. `components/quiz/QuizHub.tsx`, `components/quiz/QuizQuestionView.tsx`, `components/quiz/final/FinalQuiz.tsx`.
- `components/hub/`: parts shared by the lessons and quizzes hubs. `components/hub/Hub.tsx`.
- `components/grade/`, `components/paper/`: report card, test paper, grade marks. `components/grade/ReportCard.tsx`, `components/paper/Sheet.tsx`, `components/paper/grades.ts`.
- `components/matches/`: My progress page (profile, match list, lobby). `components/matches/MatchList.tsx`, `components/matches/Lobby.tsx`, `components/matches/ProfileHeader.tsx`.
- `components/account/`: guest data, sync, claim, delete. `components/account/AccountSync.tsx`, `components/account/actions.ts`.
- `components/riot/`: Riot ID form and private-test notice. `components/riot/LinkRiotIdForm.tsx`.

## lib/

- `lib/riot/`: Riot API client, rate limiter, match cache, types. `lib/riot/client.ts`, `lib/riot/rateLimiter.ts`, `lib/riot/matchCache.ts`.
- `lib/rating/`: coaching grade (pure functions). `lib/rating/areas.ts`, `lib/rating/grade.ts`, `lib/rating/notes.ts`.
- `lib/matches/`: sync, grading and views for stored games. `lib/matches/sync.ts`, `lib/matches/grading.ts`, `lib/matches/detail-view.ts`.
- `lib/lessons/`: lesson loader, placeholders, picture logic per lesson. `lib/lessons/index.ts`, `lib/lessons/types.ts`, `lib/lessons/figures.ts`.
- `lib/quizzes/`: question banks, makers, attempts, gradebook. `lib/quizzes/bank.ts`, `lib/quizzes/makers.ts`, `lib/quizzes/final.ts`.
- `lib/boards/`: recommended boards, strength labels, positions, tips, Team Planner codes. `lib/boards/index.ts`, `lib/boards/positioning.ts`, `lib/boards/stage-boards.ts`, `lib/boards/tips.ts`, `lib/boards/team-code.ts`.
- `lib/sets/`: set data loader and catalog, cheat sheet, verified stamps. `lib/sets/index.ts`, `lib/sets/catalog.ts`, `lib/sets/verified.ts`.
- `lib/game/`: practice round sandbox and game math. `lib/game/sandbox.ts`, `lib/game/practice-frame.ts`.
- `lib/auth/`: Auth.js setup, adapter, callbacks, sign-in rules. `lib/auth/index.ts`, `lib/auth/sign-in.ts`.
- `lib/access/`: Riot tester gate. `lib/access/riot-gate.ts`, `lib/access/riot-testers.ts`.
- `lib/player/`: current player (user or guest), linking, claims, deletion. `lib/player/session.ts`, `lib/player/link.ts`, `lib/player/delete.ts`.
- `lib/account/`: parsing and merging saved learning data. `lib/account/learning.ts`, `lib/account/parse.ts`.
- `lib/db/`: Prisma client and database helpers. `lib/db/prisma.ts`, `lib/db/store.ts`.
- `lib/compstats/`: milestone 4b sample collector. `lib/compstats/collect.ts`, `lib/compstats/store.ts`.
- `lib/search/`: cheat sheet search index. `lib/search/build.ts`, `lib/search/server.ts`.
- `lib/glossary/`, `lib/levelling/`, `lib/hero-rounds/`: glossary loader, level timings, home hero rounds. `lib/glossary/index.ts`, `lib/levelling/index.ts`, `lib/hero-rounds/load.ts`.
- `lib/landing.ts`, `lib/format.ts`, `lib/util/`, `lib/api/respond.ts`: home page data, formatting, small helpers, API responses.
- `lib/generated/prisma/`: generated Prisma client (do not edit). `lib/review/` is an empty placeholder.

## config/, content/, data/, prisma/

- `config/`: tunable numbers and settings. `config/rating.ts` (grade), `config/boards.ts` (strength labels), `config/riot.ts`, `config/regions.ts`, `config/auth.ts`, `config/quiz.ts`, `config/items.ts`, `config/patches.ts`, `config/lesson-routes.ts`, `config/site.ts` (contact email, legal pages' date and links).
- `content/lessons/`: lesson JSON per track (`quick-start/`, `next-steps/`, `decisions/`), registry and track list. `content/lessons/index.ts`, `content/lessons/tracks.json`, `content/lessons/practice.ts`.
- `content/lessons/replays/`: replay situations per track. `content/lessons/replays/index.ts`.
- `content/quizzes/`: hand-written quiz banks; `final/` per track. `content/quizzes/level-or-roll.json`, `content/quizzes/final/quick-start.json`.
- `content/grading/`: words shown with the coaching grade. `content/grading/index.ts`.
- `content/glossary.json`: glossary entries. `content/tips/` is empty for now.
- `data/rules.json`, `data/levelling.json`: core game numbers for lessons; level timings.
- `data/sets/current.json`: current set and patch. `data/sets/18/`: downloaded set files plus hand-made data (`set-details.json`, `meta-boards.json`, `board-notes.json`, `formation-intents.json`, `unit-profiles.json`, `advanced-quiz.json`, `augment-examples.json`, `set-notes.json`).
- `data/companions.json`, `data/hero-rounds/`: tactician names and pictures; home hero rounds per patch.
- `prisma/`: database schema and migrations. `prisma/schema.prisma`, `prisma/migrations/`.

## scripts/

- `scripts/build-hero-atlas.ts` (`npm run build-hero-atlas -- <set>`): the home hero mural's atlas, one WebP of the showcase champions' Data Dragon splash art cropped around each face, plus its tile list, in `public/hero/<set>/`. Run after `fetch-set-data` for a new set or a patch that changes units or art.
- `scripts/fetch-set-data.mjs` (`npm run fetch-set-data`): downloads set data, portraits, companions, Team Planner codes (`--planner` fetches only those); `scripts/lib/site-override.mjs` for a patch whose game files lag.
- `scripts/fetch-meta-boards.mjs` (`npm run fetch-meta-boards`): recommended boards and unit items, by hand per patch.
- `scripts/review-after-patch.mjs` (`npm run review-content`): lists content last checked on an older patch.
- `scripts/collect-sample.ts` (`npm run collect-sample`): milestone 4b sample; runs through `scripts/ts-hooks.mjs`.
- `scripts/check-pages.mjs` (`npm run check-pages`), `scripts/check-client-bundle.mjs` (`npm run check-bundle`): page error check; no secrets in the client bundle.
- `scripts/dev-session.mjs`: dev-only test user and session cookie.
- `scripts/lib/`: helpers the scripts share (boards, items, stats, augments, content review). `scripts/lib/meta-boards.mjs`, `scripts/lib/content-review.mjs`.

## tests/

- Flat `tests/<area>-<topic>.test.ts` (Vitest, `vitest.config.mts`), area prefix matching `lib/` (`boards-`, `lessons-`, `riot-`, `rating-`, `quizzes-`).
- `tests/helpers/`: fakes (`riotFakes.ts`, `ratingFakes.ts`, `fakeClock.ts`). `tests/fixtures/`: sample match JSON. `tests/stubs/server-only.ts`.

## Where to change X

- Lesson text: `content/lessons/<track>/NN-<id>.json`; new lesson also goes in `content/lessons/index.ts`.
- Lesson pictures: `components/lesson/visuals/`, logic in `lib/lessons/<picture>.ts`.
- Lesson "Try it" practice: `content/lessons/practice.ts`, `lib/game/sandbox.ts`.
- Replays: `content/lessons/replays/<track>/`.
- Quiz questions: generated in `lib/quizzes/makers.ts`; hand-written in `content/quizzes/`, `data/sets/18/advanced-quiz.json`; settings in `config/quiz.ts`.
- Final quizzes: `content/quizzes/final/<track>.json`, `lib/quizzes/final.ts`.
- Glossary words: `content/glossary.json`.
- Game numbers used in text: `data/rules.json`, `data/levelling.json`.
- Spending advice: `docs/rules/spending.md`, `lib/lessons/spend-or-save.ts`, `data/levelling.json`.
- Board positions: `lib/boards/positioning.ts`, `data/sets/18/unit-profiles.json`, `data/sets/18/formation-intents.json`.
- Board panel's Early / Mid / Late boards (Positioning section tabs): units, stars, items and sentences in `lib/boards/stage-boards.ts` (on top of `lib/boards/examples.ts` and `example-steps.ts`), sent by `lib/boards/detail.ts`, drawn by `components/boards/GuidedBoard.tsx`; tests `tests/boards-stage-boards.test.ts`; review list `docs/audits/stage-boards.md` (`npm run audit-stage-boards`).
- Board pictures: `components/game/HexBoard.tsx`, `components/boards/BoardCard.tsx`.
- Board tips: `lib/boards/tips.ts`, `data/sets/18/board-notes.json`.
- Board tile requirement corner (a required emblem or special item as its picture, top right): rule `lib/boards/requirements.ts` (`BOARD_REQUIRES` in `config/boards.ts`), names and pictures set in `lib/boards/database.ts` (`requires`), drawn in `components/boards/CompCard.tsx`.
- Board strength labels (Strong / Playable / Niche by average place; Too weak and Not rated yet left off; each version its own, shown on its tab in `components/boards/BoardsBrowser.tsx` via `tabs` from `app/(app)/(player)/boards/page.tsx`): `config/boards.ts` `BOARD_STRENGTH`, `lib/boards/strength.ts`.
- Boards page Meta row (the 5 Strong boards with the best average place this patch, numbered, violet `meta` token in `app/globals.css`; its boards leave their tier while the row shows): rule `config/boards.ts` `BOARD_META`, ranking `lib/boards/meta.ts` (tests `tests/boards-meta.test.ts`), ids from `boardsPage` in `lib/boards/database.ts`, row in `components/boards/BoardsBrowser.tsx` (place badge in `CompCard.tsx`), heading words in `lib/boards/tiers.ts`, same-patch gate in `app/(app)/(player)/boards/page.tsx` and `loading.tsx`.
- Boards page order within a tier (best games-weighted average place first, no numbers last): `pageOrder` in `lib/boards/database.ts` (tests `tests/boards-page.test.ts`).
- Owner rulings on saved boards that survive `npm run fetch-meta-boards` (a version under another carry's board, a difficulty no source gives, a required emblem, a board nickname): `data/sets/<set>/meta-boards-owner.json`, applied by `applyOwnerRulings` (`scripts/lib/meta-boards.mjs`) and `ownerEmblemFlags` (`scripts/lib/meta-comps.mjs`); nicknames (`name`) are read at load time by `loadNicknames` (`lib/boards/index.ts`) into `toBoardViews` (`name` shown everywhere, rule name kept as `plainName` for search, version tabs and the panel's small line under the title in `components/boards/BoardCard.tsx`); tests `tests/boards-nicknames.test.ts`.
- Team codes ("Copy team code" on a board): built by `lib/boards/team-code.ts` in `lib/boards/derive.ts` (`teamCode`) from each unit's `teamPlannerCode` and the set's `teamPlannerSet` in `data/sets/<set>/set-details.json` (`npm run fetch-set-data -- <set> --planner`); button in `components/boards/CopyTeamCode.tsx`.
- Coaching grade weights and thresholds: `config/rating.ts`; formulas in `lib/rating/areas.ts`; grade words in `content/grading/index.ts`.
- Riot calls and limits: `lib/riot/client.ts`, `lib/riot/rateLimiter.ts`, `config/riot.ts`.
- Design tokens and colors: `app/globals.css`.
- Buttons and shared UI: `components/ui/Button.tsx`, `components/ui/`.
- Cheat sheet: `app/(app)/(player)/cheat-sheet/page.tsx`, `components/guide/`, `lib/sets/cheat-sheet.ts`.
- Home page: `app/(marketing)/page.tsx`, `components/home/`, `lib/landing.ts`.
- Nav and header: `components/site/sections.ts`, `components/site/AppHeader.tsx`, `components/site/MainNav.tsx`.
- Set data after a patch: `data/sets/current.json`, then `npm run fetch-set-data`, `npm run build-hero-atlas -- <set>`, `npm run fetch-meta-boards`, `npm run review-content`. Write the patch notes' changes in our own words into `data/sets/<set>/patch-notes-<patch>.json` (checked by `tests/sets-patch-notes.test.ts`); if the game files lag the live game, `data/sets/<set>/site-override.json` (`scripts/lib/site-override.mjs`) lets MetaTFT's numbers replace them for that patch only. A new set is built beside the live one (`fetch-set-data -- <n> --pbe`, then `PREVIEW_SET=<n>` in dev or a Vercel preview; `lib/sets/preview.ts`): docs/new-set-runbook.md.
- Content verified stamps: `_verified` blocks in data files, `verified` in lessons; read by `lib/sets/verified.ts`.
- Auth and sign-in: `lib/auth/index.ts`, `lib/auth/sign-in.ts`, `config/auth.ts`, `app/(auth)/sign-in/page.tsx`.
- Tester access (Riot features): `RIOT_TESTERS` env, `lib/access/riot-testers.ts`, `lib/access/riot-gate.ts`.
- Database tables: `prisma/schema.prisma`, then `npx prisma migrate dev`.
- Privacy Policy, Terms, Contact: `app/(auth)/privacy/page.tsx`, `app/(auth)/terms/page.tsx`, `app/(auth)/contact/page.tsx` (frame in `components/site/LegalPage.tsx`); contact email and "Last updated" date in `config/site.ts` (`CONTACT_EMAIL`, `LEGAL_LAST_UPDATED`); footer links in `components/site/SiteFooter.tsx`.

## Which doc rules which area

- Stack, routes, data model, milestones: `docs/technical-spec.md`.
- `lib/riot`, `config/riot.ts`: `docs/riot-api-reference.md`.
- `lib/rating`, `config/rating.ts`: `docs/rating-spec.md`.
- `content/lessons`, replays, quizzes: `docs/lesson-content.md`, `docs/content-review.md`.
- All site text: `docs/editorial-style-guide.md`.
- Spending advice anywhere: `docs/rules/spending.md`.
- `lib/boards/positioning.ts`: `docs/rules/positioning.md`.
- Screens and `components/`: `docs/design-system.md`, `docs/design-resources.md`.
- Board data import: `docs/meta-database-audit.md`, `docs/audits/provenance.md`.
- Player data and deletion: `docs/compliance-notes.md`.
- `lib/compstats`, sample tables: `docs/milestone-4b-plan.md`, `docs/milestone-4b-schema.md`.
