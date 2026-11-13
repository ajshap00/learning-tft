# Milestone 4b plan: our own comp stats from Riot match data

Phase 1 (audit and feasibility), written 2026-11-13. Nothing in the app changed in this phase. The storage questions are covered in depth in [`milestone-4b-storage.md`](milestone-4b-storage.md). The live API checks are recorded in [`riot-api-reference.md`](riot-api-reference.md) under "Live check 2026-11-13 (milestone 4b)".

## In plain words

**What we want.** Today the numbers on /boards (average place, top 4, 1st place) come from other sites. Milestone 4b collects a sample of high-ranked games straight from Riot's official API, works out which comp each final board was, and computes our own numbers. Later the coaching grade uses them too: a game is judged against the comp the player actually played.

**Can we do it?** Yes. Today's live checks:
- The ladder lists (Challenger 250, Grandmaster 500, Master 6,154 players in NA) carry each player's ID (`puuid`) directly. The old summoner-ID step is gone.
- From that ID we can list a player's recent games and download each game.
- Each game has all 8 players' final boards: units, stars, items, traits, level and placement.

**What we can't get.** Riot gives only the final board. It has no early boards, rolls, gold over time or positions. Augments are not in the data at all, so we can't do augment stats. The patch number isn't in the data either: the `game_version` field is the placeholder text "TFT Unreal Version ?.?.?.?". We work the patch out from the game's date.

**How fast.** A development or personal key allows 100 requests every 2 minutes. If we leave room for players' own syncs, the collector gets about 1,500 games an hour. One 45-minute run a day gives about 1,100 games a day, or roughly 16,000 per two-week patch. That is plenty for the popular comps.

**Where it's stored.** Our Neon database is on what looks like the Free plan: a 1 GB cap, of which we use 9.4 MB today. Each game takes about 4 KB once squeezed into compact rows with its comp label. Keeping a compressed copy of the original (minus player names and IDs) adds about 3 KB. We keep compact rows for the whole set and the original copy for the current and previous patch. That fits easily, and nothing needs to be bought now.

**Where it runs.** Website functions can't run for an hour, so the daily job needs to run somewhere else. The candidate is a GitHub Actions schedule. The repo appears to be private, so that uses about 1,400 of the roughly 2,000 free minutes a month. This is your decision.

**What you need to do.** Register the product in Riot's Developer Portal and ask for a **personal key**. The steps and suggested text are in section 10. A personal key keeps the same speed limits. Riot's portal says only development keys expire daily and gives no expiry for personal keys, so a personal key should not need renewing every day. That is inferred, not confirmed. It does **not** allow public use. Before these stats appear on a public site, the project needs a **production key**, which Riot grants after reviewing a working prototype. That is already planned for milestone 8.

## 1. Riot API research (official docs plus live checks)

Sources, read 2026-11-13: developer.riotgames.com/docs/tft, /docs/portal, /apis, /api-details/tft-league-v1 and /api-details/tft-match-v1. Live checks went through `lib/riot` (`createRiotClient` + `RateLimiter` with the app's own windows) from a scratch script. That was 9 calls in all: 3 league, 2 match-ID and 3 match, with one match fetched a second time to re-check its fields. Full results are in `riot-api-reference.md`.

| Question | Official docs | Live (2026-11-13) |
|---|---|---|
| Ranked players | `GET /tft/league/v1/{challenger,grandmaster,master}?queue=RANKED_TFT` on the platform host (`na1`). `entries/{tier}/{division}?page=` for Diamond and below. LeagueItemDTO lists `puuid` ("Player's encrypted puuid"), with no summonerId. | 200 for all three. Entries had `puuid` (250/250, 500/500, 6,154/6,154), `leaguePoints`, `rank`, `wins`, `losses`, `veteran`, `inactive`, `freshBlood`, `hotStreak`. **No `summonerId`.** The list itself had `tier`, `queue` and `entries`, **without the documented `leagueId` and `name`**. No entry had `miniSeries`. |
| Match IDs | `GET /tft/match/v1/matches/by-puuid/{puuid}/ids` on the regional host (`americas`). Takes `start` (default 0), `count` (default 20, no maximum stated) and `startTime`/`endTime` (epoch seconds; timestamps stored since 2021-06-16). | 200. `count=20` gave 20 IDs. `count=100&startTime=<3 days ago>` gave 13 IDs for the top Challenger player. |
| Match detail | `GET /tft/match/v1/matches/{matchId}` on `americas` | 200, about 18 KB of JSON each. Fields are listed below. |
| Routing for NA | Platform `na1` for league, region `americas` for match and account. The docs say "rate limits are enforced per region". | Matched. The app-limit counters for `na1` and `americas` moved separately, which suggests one bucket per host. Only 8 calls were seen, so this isn't proven. |

**Match fields seen live** (3 ranked set 18 games, queue 1100):
- `metadata`: `data_version` ("6"), `match_id`, `participants` (8 PUUIDs).
- `info`: `endOfGameResult` ("GameComplete"), `gameCreation`, `gameId`, `game_datetime` (ms), `game_length` (s), `game_version` ("TFT Unreal Version ?.?.?.?", **no patch**), `mapId` (22), `queue_id` and deprecated `queueId` (both 1100), `tft_game_type` ("standard"), `tft_set_core_name` ("TFTSet18"), `tft_set_number` (18), `participants`. Two fields aren't in the docs: `matchId` (a UUID) and `product_id` ("teamfighttactics"). The documented `game_variation` was absent.
- Each participant: `companion` {content_ID, item_ID, skin_ID, species}, `gold_left`, `last_round`, `level`, `missions` {PlayerScore2} (not in the docs), `placement`, `players_eliminated` (0 for all 24 players), `puuid`, `riotIdGameName`, `riotIdTagline`, `time_eliminated`, `total_damage_to_players` (0 for all 24), `traits` [{name, num_units, style, tier_current, tier_total}], `units` [{character_id, itemNames, name (empty), rarity, tier}], `win`.
- **Augments: absent** for all 24 players. The docs no longer list them, and 47 stored games from 2026-11-12 had none either. The documented `units[].items` (int IDs) and `chosen` were absent.

**Rate limits**

| Key | App limit | Source |
|---|---|---|
| Development | The portal page gives no numbers. This key's headers said `X-App-Rate-Limit: 100:120,20:1`. | Headers. The key's type can't be read from the headers; the memory note says the owner's key is a development key. |
| Personal | 20 / 1 s and 100 / 2 min | Portal page |
| Production | Starts at 500 / 10 s and 30,000 / 10 min. Can be raised for developers in good standing. | Portal page |

Method limits seen on this key: league lists 30 / 10 s and 500 / 10 min, match IDs 400 / 10 s, and match detail 200 / 10 s. A production key may have different method limits; that hasn't been checked.

**Discrepancies to note (docs versus live):** the league list has no `leagueId` or `name`, and entries have no `miniSeries`. Match info carries undocumented `matchId`, `product_id` and `missions`. The documented `game_variation`, `units[].items` and `chosen` were absent. `game_version` doesn't contain a patch, although our reference said "game version (patch)"; that line is now fixed. Damage and eliminations are always 0. None of this blocks 4b: no field we rely on is missing.

**Key facts that shape the design**
- **PUUIDs belong to the key's app.** Our reference (endpoint 4) found that a key from another app gets 400 for stored PUUIDs. So moving from the development key to a personal key, and later to a production key, makes every stored PUUID useless. Match IDs are not encrypted and stay valid. The collector therefore keeps **no** long-lived PUUID state: it re-reads the ladder each run.
- **A development key expires every 24 hours** (portal), so it can't drive an unattended daily job.
- **A personal key doesn't allow public use** (portal: no public use, "including open alpha or beta tests"). It's fine for building and for the private beta, but public pages showing these stats need the production key.

## 2. What we can and can't collect

| Can | Can't |
|---|---|
| All 8 final boards per game: units (`character_id`), stars (`tier`), items (`itemNames`, in order), traits with counts and tiers, level, placement, `last_round`, `gold_left`, `time_eliminated`, `win` | Earlier boards, rolls, gold or XP over time, when a player levelled, shop contents, positions on the board |
| Game time, length, set number and core name, queue, game type, end result | **Patch**: `game_version` is a placeholder, so the patch is derived from `game_datetime` (see below) |
| Tactician (cosmetic; not needed) | **Augments**: absent from the docs and from the live data |
| | Damage dealt and players eliminated (always 0) |
| | Which rank each lobby player had at game time. We only know the ladder at the time of the run. |

**Patch: worked out from the game date.** We keep a small hand-edited calendar, `config/patches.ts` (planned): set, patch, and the NA start time, taken from Riot's patch schedule page. The schedule says patches "release on a Wednesday (PT)" but gives no hour. Games within a buffer around each boundary (config, starting at 24 hours after the scheduled date) are marked `patchBoundary` and left out of the stats. **Open question found today:** Riot's schedule page lists TFT 18.7 on 2026-11-11, but our meta database (MetaTFT, checked 2026-11-13) and Data Dragon (16.22 ↔ 18.6) still say 18.6. Either 18.7 slipped or the other sources lag. The calendar must be confirmed by hand at each patch, and a mid-patch hotfix is invisible in the data. That risk is accepted, because the owner's rule is "whole patch".

## 3. Pipeline design

```
ladder (3 league calls, kept in memory only)
  → pick players (rotating daily order, Master+ by config)
  → match IDs per player (startTime = max(patch start, now − 3 days))
  → dedupe against SampleMatch (match ID primary key)  → queue new IDs
  → match details (queued, oldest first) → filter (ranked queue, standard, current set, GameComplete)
  → normalise all 8 boards in one transaction → compact rows + trimmed raw copy
  → aggregate in SQL for the current patch → run summary
```

**Separate tables, not `Match`.** Sample games go in their own tables, because account deletion removes any `Match` no user links to, and `Match.raw` keeps PUUIDs. Proposed schema for phase 2, not created yet:

- `SampleRun`: id, startedAt, finishedAt, keyKind, region, status (running / done / stopped / failed), counts as JSON (league, ids and detail calls, new / duplicate / skipped matches, 429s and errors), classifierVersion, message.
- `SampleMatch`: matchId (PK), region, setNumber, setCoreName, queueId, gameType, playedAt, gameLength, dataVersion, patch, patchBoundary, status (queued / fetched / skipped / failed), skipReason, runId, attempts.
- `SampleBoard`: id, matchId + seat (0 to 7, unique together), placement, level, lastRound, goldLeft, timeEliminated, win, plus `units`, `stars`, `items` (3 slots per unit) and `traits` as `smallint[]` through a per-set dictionary. **No PUUID or name.**
- `SampleRaw`: matchId (PK), gzip of the match JSON with names removed and PUUIDs replaced by seat numbers. Kept for the current and previous patch (storage doc).
- `RiotName`: id, setNumber, kind (unit / item / trait), apiName, unique per set. This is how set-specific IDs never mix across sets.
- `BoardComp`: boardId + classifierVersion (PK), compKey, confidence, needsReview.
- Aggregates: `CompStat`, `UnitItemStat` and friends, keyed by setNumber, patch, classifierVersion and rankBand, with computedAt (section 6).

**Properties**
- *Idempotent:* inserts use `ON CONFLICT DO NOTHING` on match ID and (match, seat). One match is normalised in one transaction, so a crash leaves a match either whole or still queued.
- *Resumable:* discovered IDs are stored as `queued` before details are fetched. A run stops at its deadline and the next run continues the queue. A Postgres advisory lock stops two runs from overlapping.
- *Incremental:* `startTime` limits ID lists to recent games, and a game is fetched once even when several sampled players were in it. Skipped matches (wrong queue or set) keep a `skipped` row, so they are never fetched again.
- *Set and patch separation:* every row carries setNumber and patch. Stats are only ever computed within one set and patch.
- *Logging:* `SampleRun` counts plus a plain run summary printed by the job (never the key or PUUIDs).
- *429 / Retry-After:* the existing client already pauses the limiter by `Retry-After` and retries. The collector builds its **own** `RateLimiter` (via `createRiotClient`'s `limiter` option) with lower windows (config, e.g. 15 / 1 s and 70 / 2 min), a long `maxWaitMs` and more retries. A 401/403 stops the run (key expired). 5xx errors back off and the run carries on. Too many errors in a row stop it.
- *Headroom:* the limiter lives inside one process. It can't see the website's syncs on Vercel, which use the same key. So the collector stays well under the key limit, and phase 2 adds a small client hook so it also slows down when Riot's `X-App-Rate-Limit-Count` header says the key is busy. Today's first call already showed 9 of 100 used, by another process sharing the key.
- *Small client additions (phase 2):* `getApexLeague(tier, queue)`, and `startTime` on `getMatchIds`.

**Request budget (americas host; league calls go to na1 and cost 3 per run)**

| Key | App limit | Collector ceiling | Requests per hour | Matches per hour* | One 45-min run* |
|---|---|---|---|---|---|
| Development | 100 / 2 min | 70 / 2 min | 2,100 | about 1,500 | 1,575 requests: 3 league + about 450 ID calls + about 1,120 matches (expires daily, so manual runs only) |
| Personal | 100 / 2 min | 70 / 2 min | 2,100 | about 1,500 | 1,575 requests, about 1,100 matches |
| Production (starting) | 30,000 / 10 min (180,000 an hour); match detail method limit 200 / 10 s seen on this key | e.g. 50% | up to about 36,000 by the detail method limit | not the bottleneck: the supply of new Master+ NA games is (unmeasured) | widen the sample to Diamond (`entries` endpoint) |

\*Assumes about 3 new matches per match-ID call, so roughly 1 ID call per 2.5 detail calls. **This yield is unmeasured**; phase 2 measures it. The ladder holds 6,904 Master+ players, so one ID call each would take about 3.3 hours at 2,100 requests an hour. A run therefore takes a rotating slice of players, for example 400 a day, and the order changes daily. The spec's "about 2,500 new games per hour" counted every request as a match download and left no headroom. The corrected figure is about 1,500.

**What 30 requests every 2 minutes leaves the players:** a new player's first sync costs 22 calls (our reference) and a returning player's about 2 to 5. So a few players can sync during a run without waiting. The web limiter's 10-second wait and "try again later" message cover the rest.

## 4. Storage (summary; details in [milestone-4b-storage.md](milestone-4b-storage.md))

Measured on our database and on today's 3 games:

| Shape | Size per match |
|---|---|
| Raw match as stored today (`jsonb`, pglz in TOAST), 47 real rows | 7.2 KB per column value, 9.6 KB counting the whole table |
| Raw with names and PUUIDs removed, gzipped into `bytea` | about 2.6 KB (+ overhead, call it 3.0 KB) |
| Spec's per-board JSON rows (`jsonb` units and traits) | 1,452 B per board, **11.6 KB per match: larger than the raw** |
| Compact per-board rows (`smallint[]` via dictionary) | 304 B per board measured (a floor: the prototype left out `rarity`, `tier_total` and inactive traits). About 3.5 KB per match with indexes and match row, **4.1 KB with the comp label** |

**Recommendation:** compact rows (B) for every game of the set, plus the trimmed gzip raw copy in Neon for the current and previous patch only (about 7.1 KB per match while hot, 4.1 KB after). Aggregation runs in SQL. No object storage for now. When old raw copies need keeping, the owner picks an archive (Neon Object Storage or Cloudflare R2; see the storage doc). The spec's "about 1 KB per board, no raw match" line is replaced by this.

## 5. Comp classification

`scripts/lib/comp-match.mjs` (`matchComps`) compares every pair of records. It was built for about 100 site records, not hundreds of thousands of boards. So classification is a **new upstream step**, and its result enters the existing matcher as a handful of records.

1. **Describe each board.** Units by name (the matcher's `keyOf`, so forms match). Value = cost × stars, with cost from set data, never `rarity`. Item holders. The active trait signature (trait and tier).
2. **Infer the carry and style.** The carry is the unit holding the most finished items, ties broken by value. Style: a 3-star 1-, 2- or 3-cost unit holding items means reroll at that cost's usual level, from `data/levelling.json`. Level 9 or more, with 4- and 5-cost units at 2 stars, means fast. Records are marked `carryInferred`, and style is marked inferred too.
3. **Assign to known comps first.** Seeds are the comps in `data/sets/<set>/meta-comps.json` (their core and flex units and carry). Scoring is **value-weighted containment**: the share of the board's value that sits in the comp's core, plus flex. Plain Jaccard is avoided because eliminated boards are smaller. The carry must be on the board, and `styleFit` must allow the pair. The thresholds are `SAME_COMP_OVERLAP` and friends, reused. A board above the threshold is matched with a confidence score. A board close to two comps is marked `needsReview`.
4. **Discover what's left.** Unmatched boards are grouped by (carry, top trait). Each group's core is the units on 60% of its boards (`CORE_SHARE`, reused). Groups whose cores overlap by 0.6 or more and whose carry and style fit are merged. A group with enough games becomes a *candidate comp* marked `needsReview` until the owner or a check confirms it.
5. **Variants versus different comps.** Same carry and style plus at least `VARIANT_MIN_SHARED` (3) shared units makes a variant, exactly the rule `meta-boards.mjs` uses. A different carry, or a fast versus reroll style, makes a different comp.
6. **Bias check.** Boards that place 7th or 8th are smaller and match less often. If unmatched boards are left out, comps look better than they are. Every board stays in the population: unmatched ones count as "other". Unmatched share is reported by placement, and if it is lopsided, the containment threshold is tuned.

**Validation (phase 4)**
- *Sanity:* over all boards of a patch, average place is exactly 4.5, 1st 12.5% and top 4 50%, the way the audit checked MetaTFT. Matched share should be 70% or more.
- *Against MetaTFT, through meta-comps.json:* for comps both sources have, compare the order of average places using rank correlation, plus play share. Expect an offset, because MetaTFT samples Platinum and up while we sample Master and up. A comp more than 0.3 average place apart gets a manual look.
- *Against the curated boards:* every saved board in `meta-boards.json` should have a matching Riot comp with enough games. A board with none is listed for review, never silently relabelled.
- *Hand check:* 50 random boards from a run, with their assigned comps, printed for the owner to review once.

## 6. Stats and policy

**Per comp, per set, patch and rank band:** games (boards), average place, top-4 rate, 1st rate, pick rate (boards ÷ all boards), average level, common items per unit (share), star levels per unit, variants (flex unit shares), common trait setups, and the "other" share. **Per unit and item:** games, average place and the difference from the unit's usual place (spec's `UnitItemStat`).

**Small samples.** A comp's numbers are pulled toward the average by an empirical Bayes prior:

- average place: (n·x̄ + k·4.5) / (n + k)
- top 4: (n·p + k·0.5) / (n + k)
- 1st: (n·p + k·0.125) / (n + k)

Start with k = 200 boards (config). Below a minimum (config, e.g. 300 boards in the patch), a comp shows "not enough games yet", and a missing number is never treated as weak (the owner's rule). This replaces the meta database's games / (games + 20,000) shrink, which was sized for sites with millions of games.

**Freshness.** Stats cover the whole current patch (owner, 2026-11-13: "whole patch, never mix patches"). This replaces the spec's 14-day rolling window. In the first days of a patch, the previous patch's numbers are not shown as current, and the page says "not enough games yet". Aggregates from older patches are kept so patches can be compared.

**Riot rules that apply** (developer.riotgames.com/docs/tft and /policies/general, read 2026-11-13):
- "Aggregate player stats (no specific players)" is an approved production use case **without** RSO. Our comp stats are exactly this.
- "Products cannot display win rates for Legends and Legend-based Augments." The data has neither. The rule stays and is written into the code comments.
- Augment stats would be allowed as pre-game metadata, but augments aren't in the data.
- No player tracking: no PUUIDs or names stored, no per-player pages, and the ladder is held in memory only during a run.
- No live use: nothing reads a game in progress, and stats are shown between games and after them. No scouting or lobby stats during a game.
- Not a ranking: these are comp numbers, never player ranks, MMR or ELO, and there are no leaderboards.
- Registration: required, and new features are audited (milestone 8).
- Riot's disclaimer must stay visible, and there are no other source credits (CLAUDE.md).
- Monetisation: there must be a free tier, with no betting. The site is free.

**Found while reading the policy (affects milestone 8, not 4b):** Riot's list of production use cases that *require* RSO includes "Showing (self) player stats" and "Training tools that allow players to view their own match histories and aggregate stats". Our typed-Riot-ID linking works on a development or personal key, but a public launch will probably need RSO for the player's own games. The spec already plans RSO after the production key. This confirms it is needed, not optional.

## 7. Static data

`npm run fetch-set-data -- <set>` already loads unit, trait and item names, costs, pictures and recipes from Data Dragon and CommunityDragon into `data/sets/<set>`. The collector stores Riot's API names (for example `DA_18_Sivir`, `DA_InfinityEdge`) through `RiotName`, keyed by set number. Names and costs are looked up from `data/sets/<set>` only when stats are built or shown. A set 19 game can never pick up a set 18 dictionary entry, because every key includes the set. An API name missing from the set data is counted in the run summary and never guessed (the existing resolver's rule).

## 8. Integration with the meta database, /boards and grading

- **New source reader:** `riot`, with `kind: "stats"`, `how: "collected"` (new value), `completeList: true` (every board is classified, so within-source z-scores are valid, as with MetaTFT), and `ranks: "Master+ NA"`.
- **What it reads:** a file the export step writes, `data/sets/<set>/riot-comps.json`. That keeps `fetch-meta-boards` offline-capable and /boards fully static.
- **What it produces:** one `SourceComp` per Riot comp, with the representative board (core units, the most common items per unit), the inferred carry and style, and whole-patch `stats`.
- **How it's used:** `matchComps` joins it to the site records as usual, and provenance stays per record. The other sources stay for comparison.
- **/boards:** at first the Riot numbers sit next to the others internally. Once the validation passes, the owner decides whether `BOARD_STRENGTH` reads the Riot numbers first. No source credits are shown.
- **Grading (rating spec v2, phase 6):** at grade time, the player's final board goes through the same classifier (step 3) against `CompStat` in the database for the game's patch.
  - Traits: compared with the comp's typical trait points at that level.
  - Board strength: compared with the comp's typical board at that level.
  - Items: named only when an item is clearly worse on that unit, with enough games.
  - Context line: "this comp averages X in high-ranked games".
  - Thresholds live in `config/rating.ts`.
- **Shared code:** the classifier has to run in the collector (a script) and in the app (TypeScript). It lives in TS under `lib/compstats/`. The collector runs TS with Node's built-in `--experimental-transform-types` plus a small resolve hook for `@/`, which is how phase 1 ran `lib/riot` with no new dependency. The fallback is adding `tsx`, which needs the owner's OK.

## 9. Runner (owner decision)

| Option | Cost | Fit | Notes |
|---|---|---|---|
| **GitHub Actions schedule (recommended)** | The repo looks private (unauthenticated API answered 404). The Free plan includes $12 of compute a month, about 2,000 Linux minutes at $0.006 a minute (derived; GitHub quotes dollars, not minutes). 45 min a day is about 1,400 minutes. Public repos are free. | Jobs may run up to 6 hours. A schedule runs only on the default branch, can be delayed under load, and in a public repo is disabled after 60 days without activity. | Secrets: `RIOT_API_KEY` and a database address for a **restricted Neon role** that can touch only the sample tables. A failed run emails the owner, which is GitHub's default. |
| Owner's WSL machine (cron) | Free | Works only while the PC is on | No new service, but it isn't reliable for daily data |
| Vercel cron | Hobby functions can't run for 45 minutes | Poor | Would need chunking into many short calls |

## 10. API access: what the owner does

1. Go to developer.riotgames.com, signed in with your Riot account (the one that has the development key).
2. On the portal's main page, click **Register Product**. Choose the **personal project** option, not the larger-scale product.
3. Fill in the form. The portal says personal keys "require a detailed description of the product". Suggested text:
   > Learning TFT is a free web app that teaches Teamfight Tactics to new players: lessons, a practice board, and a private post-game coaching grade. A player links their own Riot ID and sees only their own finished games. A once-a-day job downloads a sample of recent Emerald-and-above NA ranked games through tft-league-v1 (challenger, grandmaster, master, and the tier entries for Diamond and Emerald) and tft-match-v1, and computes aggregate comp statistics (average placement per team composition). No individual players are tracked, no names or player IDs are stored for the sample, nothing reads a game in progress, and the app shows no rankings or Legend/augment win rates. APIs: account-v1 (by-riot-id, by-puuid), tft-match-v1, tft-league-v1. Currently private, used by the developer and a few testers.
4. Finish the verification step the portal asks for. The portal says personal products "can be registered without the verification process", so this may be skipped. Then wait for Developer Relations; a rejection comes as a portal message.
5. When approved, put the new key in `.env.local` as `RIOT_API_KEY`, and add it as a GitHub Actions secret. The limits stay 20 / 1 s and 100 / 2 min, which the app is already set to. The portal says only development keys "deactivate every 24 hours". It states no expiry for personal keys, so the absence of an expiry is inferred, not confirmed.
6. **Later (milestone 8): production key.** Register the product again as a larger-scale product with a working prototype Riot can test, or mockups of the user flows. The portal says it "typically requires a working prototype" and that approval time varies. Keys are one per product. RSO setup follows production approval and is not needed for aggregate stats. Section 6 notes it will be needed for a public launch of the player's own games.

## 11. Phased build plan

| Phase | Deliverables | Verification | Owner decisions |
|---|---|---|---|
| **2. Collector foundation** | Migration for the sample tables. `lib/riot` additions (`getApexLeague`, `startTime`, header hook). `lib/compstats/normalise.ts` (dictionary, compact rows, trimmed raw). `scripts/collect-sample` run by hand with a deadline and budget. `config/riot.ts` collector windows. `config/patches.ts`. | Unit tests: normaliser on a fixture match, including a round-trip check that compact rows plus the dictionary rebuild every kept field of the raw; idempotent re-insert; budget pacing with the fake clock; 429 handling. A hand run of about 200 matches on the development key that **measures the new-match yield per ID call**. | Approve the schema. Register the personal key. |
| **3. Scheduled runner** | GitHub Actions workflow (daily, 45-min deadline). Restricted DB role. Run summary in the job log. Raw retention clean-up for older than the previous patch, behind an explicit flag, after an export check. | Two scheduled runs in a row: no duplicates, the queue carries over, and the summary counts add up. A forced 401 stops cleanly. | GitHub Actions and its minutes, the secrets, the run time of day. |
| **4. Classification and stats** | Board describer, carry and style inference, seeded assignment, discovery, variants. SQL aggregates (`CompStat`, `UnitItemStat`). Shrinkage config. A review report (`needsReview` list, unmatched share by placement). | The 4.5 / 12.5% / 50% sanity check, matched share of 70% or more, rank correlation against MetaTFT comps, the curated-board coverage list, and the owner's 50-board hand check. | Thresholds after seeing the report. Confirm the rank band (Master+). |
| **5. Meta database and /boards** | The `riot` reader plus the `riot-comps.json` export, with consensus and labels able to use it. | `tests/meta-database.test.ts` cases for the new reader. /boards unchanged until approved. | Whether Riot numbers lead the Strong / Playable / Niche labels. |
| **6. Grading v2** | Rating spec v2: comp-aware traits, board and items, and the context line. `RATING_CONFIG_VERSION` bump with regrades. | Rating-spec test cases, plus before/after grades on stored games. | Whether lobby strength changes the grade or is shown as context only (open since the spec). |

**Timing:** Set 19 starts 2026-12-01. Phases 2 and 3 can be built and tested on set 18 now, so collection runs from day one of set 19. The early days of a set are noisy (section 6 shrinkage), and set 19's seeds come from its first `fetch-meta-boards` run.

## Owner answers (2026-11-13)
- Runner: **GitHub Actions** schedule (private repo, ~1,400 of ~2,000 free minutes a month).
- Riot key: **register a personal key now** (section 10 text, checked with the owner first).
- Raw copies: **last 2 patches in Neon**, trimmed and compressed; older patches keep compact rows and stats.
- Labels: **our Riot numbers lead** Strong / Playable / Niche once a comp has a solid sample this patch (threshold set in phase 4, e.g. 300+ games); MetaTFT fills in until then and stays as a cross-check.
- Lobby strength: **context line only** under the grade; it never changes the letter.
- Player cap: **none for now**, and no player tags stored; revisit if phase 2 shows a few players dominating.
- Current patch: **18.6** (owner, playing; Riot's schedule listing 18.7 from 2026-11-11 is ahead of the live game).
- Rank band: **Emerald and above** (Emerald, Diamond, Master, Grandmaster, Challenger), not Master+ only. Emerald and Diamond come from the paged `entries/{tier}/{division}` league endpoint (confirm live before use); sample across the tiers so the lower, larger tiers don't swamp the top, and keep the tier on each sampled board so stats can be shown per band later.

## Owner decisions, all in one place

1. Register the product and request a personal key (section 10).
2. Runner: GitHub Actions (about 1,400 of about 2,000 private-repo minutes a month), the WSL machine, or something else. Then add the secrets.
3. Approve the sample-table schema (phase 2 migration).
4. Raw copies: keep 2 patches in Neon (recommended). If you want them kept longer, choose an archive (R2 or Neon Object Storage; a new dependency, `@aws-sdk/client-s3`).
5. Only if Node's built-in TypeScript running fails: adding `tsx` as a dev dependency.
6. Optional per-set keyed player hash to cap games per player (storage doc section 4). Off by default.
7. Whether Riot numbers lead the Strong / Playable / Niche labels (phase 5), and whether lobby strength changes the grade (phase 6).
8. Confirm the current patch: 18.6 or 18.7 (Riot's schedule lists 18.7 on 2026-11-11).

## Risks and open questions

- **The supply of Master+ NA games and the yield per ID call are unmeasured.** If supply is low, widen to Diamond I (one `entries` page call per 205 players or so; page size unconfirmed).
- **Patch boundaries come from a hand calendar.** The 18.6 versus 18.7 conflict found today shows the risk. A hotfix within a patch can't be seen.
- **Shared key, separate limiters.** Vercel instances and the runner each count on their own. Riot's 429 handling is the backstop, plus the header hook. This is also true of the website alone today: each Vercel server copy has its own limiter (noted in `lib/riot/index.ts`).
- **Key changes invalidate PUUIDs.** This is designed around, since no PUUID state is kept. Existing `LeagueEntries` and the lobby lookups on stored user games will break when the key changes. That is a separate, existing issue, noted for milestone 8.
- **Neon Free egress (5 GB a month) suspends compute when used up, taking the site down.** Aggregation must stay inside SQL, and raw archives must not be re-read casually.
- **Personal key versus public site.** Riot comp numbers can't be shown publicly until the production key.
- **Augments may come back.** They'd be stored only if Riot adds them. No Legend or Legend-augment win rates, ever.

## Corrections to `docs/technical-spec.md` "Comp stats" (to apply when phase 2 starts; another agent is editing that file now)

- "about 2,500 new games per hour" should be about 1,500 at a 70 / 2 min ceiling (section 3).
- "About 1 KB per board … no raw match" should be compact rows of about 0.35 KB per board, with JSON rows being about 1.5 KB. A trimmed raw copy is kept for 2 patches (section 4).
- "Riot no longer reports the patch … rolling window (14 days)" should be: patch derived from a dated calendar, stats over the whole patch (owner, 2026-11-13).
- `SampleBoard` columns: add seat, last round, gold left, time eliminated and win, with arrays instead of JSON. Add `SampleMatch`, `SampleRun`, `SampleRaw`, `RiotName` and `BoardComp`.
