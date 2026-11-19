# Learning TFT

Web app that teaches Teamfight Tactics from day 1: quick tutorial, practice games with optional static stage tips, post-game coaching grades from Riot match data, advanced lessons, progress timeline.

## Read first
- docs/README.md — index of every doc: what it is, when to read it.
- docs/code-map.md — where each area lives and "Where to change X". Use it to find files instead of searching the repo; fix it when it is wrong.
- docs/technical-spec.md — stack, layout, data model, routes, milestones. Source of truth.
- docs/riot-api-reference.md — endpoints, limits, policy rules.
- docs/rating-spec.md — grading formulas and test cases.
- docs/lesson-content.md — lesson and tip text.

## Hard rules
- Riot API key is server-only. Never import it into client code or log it.
- All Riot calls go through lib/riot with the shared rate limiter. Cache matches in the database.
- No feature may read live game state or tell the player what to do during a game. Stage tips are static text.
- The game score is a private "coaching grade". Never call it rank, MMR, or ELO. No leaderboards.
- No set-specific names in code. Units, traits, items load from data/sets.
- Rating thresholds live in config/rating.ts only.
- Confirm Riot endpoints against the live API before relying on them. If a response differs from the docs, stop and report.

## Working style
- One milestone at a time, in the order in technical-spec.md.
- Write tests for lib/rating and lib/riot before the screens that use them.
- Run tests and the type check before every commit. Small commits with clear messages.
- The owner is new to app development. Explain what you built in plain language at the end of each milestone, and say how to run it.
- Ask before adding a dependency, service, or cost that is not in the spec.
- This codebase is ours and we keep building on it. When a change touches code that repeats or has gone stale, tidy it as part of the work (share the common part, delete what is unused) instead of piling new code on top, and report problems you notice anywhere, not only next to your change.
- Leave nothing running. Run checks in the foreground with a timeout; no wait loops or background commands left behind. Before reporting work as done, stop every process you started (test browsers, scripts) and confirm none remain. A task is not complete while any part is unverified or still running (owner, 2026-11-13).
- Plan review (owner, 2026-11-19): every website task that is not a direct answer to a question or a short change gets its plan reviewed through the claudex-loop skill (Codex reviews, Claude revises) before building, and its finished change cross-inspected the same way before it is pushed. Skip it for questions, lookups and small edits.
- Sub-agents and reviewers write their chat replies and reports in caveman style (terse, every technical fact kept; rule in AGENTS.md). Code, comments, commits, docs and site text stay normal.
- Finish what was asked. Work through ordinary errors, timeouts and flaky tools yourself (diagnose, wait and retry, try another way) and stop only for a real blocker or a decision that is the owner's.

## Design
- Read docs/design-resources.md before building or restyling a screen.
- After finishing a screen, run /impeccable critique on it and fix the top issues.
- impeccable is installed as a project skill without hooks (owner's choice, 2026-11-11). Do not turn its hooks on, and never use live mode Apply. Product facts it reads are in PRODUCT.md. Its engine program is gitignored; `npx impeccable install --no-hooks --providers=claude --scope=project -y` restores it.
- The interface must not resemble TFT or the Riot client. One exception (owner, 2026-11-12): pictures inside lessons and the cheat sheet show the game as it looks (hex board, shop, trait list, cost colours) with real units, so beginners recognise it. They are labelled as pictures and built from set data; the site's own screens, menus and buttons stay our own look.
- Current look: "Studio Board" game-show world (docs/design-system.md) on a near-black graph-paper ground with cream text and five bright accents (palette 2026-11-11; owner found the all-purple scheme stale). Report card, test results and gradebook are dark ruled tiles in the site's own type, with the teacher's hand and red marker only for grades and notes. Owner wants it engaging, with motion; dark is fine.
- Game facts (units, traits, items, numbers) come from Data Dragon and CommunityDragon (docs/design-resources.md, "Game references"). One exception (owner, 2026-11-12): recommended boards and each unit's recommended items (with each item's best holders) come from TFT Academy, MetaTFT and tactics.tools through `npm run fetch-meta-boards -- <set>`, run by hand per patch. Facts only (units, items): no copied text, images, tier labels or positions, no scheduled or page-load fetching, and do not get around a site's blocks. Owner rule (2026-11-16, narrowed): general TFT knowledge stays wherever it came from (lineups, carries, items, play styles, level timings, difficulty, roles, stats, sorting data); anything copied one-to-one that would be recognizable as another site's work must go: their exact board positions, and text or plans that closely follow one guide's wording or structure. Board positioning is generated by our own rules (lib/boards/positioning.ts), never imported (docs/audits/provenance.md). Second exception (2026-11-12): where the public game files lack a game fact that the game itself shows (unit roles, ability numbers per star level), `npm run fetch-set-data` may take that fact from MetaTFT's public set lookup, marked with its source in the data; a value from the game files always wins, except (owner, 2026-11-19) on a live patch the game files have not caught up with: then `data/sets/<set>/site-override.json` lets MetaTFT's lookup replace stale values for the ids Riot's patch notes name, for that one patch only, each replaced value listed in set-details (`siteOverride`) and every note change checked by tests/sets-patch-notes.test.ts (scripts/lib/site-override.mjs). Mobalytics' item recipe pages may be consulted the same way for item effects our other sources lack (owner, 2026-11-13). bunnymuffins.lol blocks AI fetching: never fetch it; use only what the owner pastes, in our own words.
- No data-source credits in the UI (owner, 2026-11-12): pages do not say where numbers or boards came from (no "numbers from MetaTFT", no sources line, no wiki or guide mentions). Riot is the exception (the Riot disclaimer stays). A plain "for more detailed data, see ..." pointer to TFT Academy, MetaTFT or tactics.tools is allowed. Provenance stays in the data files (`_sources`, `source` fields) and in docs.
- Owner's references: magnetlover.com for colour and backgrounds; ruixen.com for UI parts. Ruixen components install through shadcn and need new packages, so ask before installing; adapting a pattern in our own Tailwind needs no ask.
- Owner prefers I use my own judgment and only ask when absolutely necessary (still ask before costs or new services).

## Commands
- npm run dev — start locally
- npm test — unit tests
- npm run typecheck
- npm run fetch-set-data -- <set> — download a set's game data, details, portraits, companions and Team Planner codes into data/sets/<set> (flags --portraits, --companions, --planner, --no-current, --pbe, --out: see the header of scripts/fetch-set-data.mjs; docs/new-set-runbook.md)
- npm run build-hero-atlas -- <set> — after fetch-set-data for a new set or patch: builds the home hero mural's atlas (one small WebP of champion splash art plus its tile list) in public/hero/<set>
- npm run review-content — after a patch (once data/sets/current.json names it): lists lessons, replays, quiz banks, cheat-sheet and board data last checked on an older patch or never (metadata in lib/sets/verified.ts)
- npm run collect-sample -- [--target=200] [--minutes=20] — by hand: sample Emerald+ NA ranked games into the Sample* tables (milestone 4b; `--clean-old-raw [--confirm]` trims raw copies older than the previous patch)
- npx prisma migrate dev --name <change> — change the database schema (uses DATABASE_URL_UNPOOLED)
- node scripts/dev-session.mjs — DEV ONLY: makes a marked test user (dev-test+…@example.invalid, Account provider "dev") with a session in the dev database and prints only its `authjs.session-token` cookie value (for the browser or `LTFT_SESSION=… npm run check-pages`); `--same-as <cookie>` adds a second device, `--cleanup` deletes every test user and everything tied to them. Refuses NODE_ENV=production. Never touch real users with it
