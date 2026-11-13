# Milestone 4b: storage audit and plan

Supplement to [`milestone-4b-plan.md`](milestone-4b-plan.md), written 2026-11-13 in phase 1. Everything here was read-only: no migrations, config changes, new services or deletions. "Measured" means taken today from our database or from 3 games fetched live. "Estimate" means arithmetic on top of those measurements.

## In plain words

- **We can start on Neon's Free plan.** Our database uses about 18 MB of its 1 GB today, counting both databases on the branch.
- **Squeezing each game into compact rows** takes about 4 KB, including its comp label. Within a 500 MB slice that leaves room for the website itself, that is about **120,000 games**, roughly one whole set at a daily 45-minute run.
- **Keep the original Riot data, but trimmed and compressed,** and only for the current and previous patch. The trimming removes names, and player IDs are replaced by seat numbers. About 3 KB per game, around 100 MB at most. It lets us redo everything for recent patches if our compact rows ever turn out wrong.
- **Don't add an outside storage service yet.** It saves little at our size. Decide when the first patch's raw copies would otherwise be deleted, about 4 weeks after collection starts.
- **Upgrade, or archive the old set's rows,** when the database passes about 700 MB, monthly network use passes about 3 GB, or compute passes about 70 hours. Neon's paid Launch plan would then cost roughly $5 to $8 a month (estimate).

## 1. Our infrastructure today (read-only checks)

| Item | Finding | How we know |
|---|---|---|
| Neon project and branch | Branch `main` (`NEON_BRANCH` in `.env.local`). Database `neondb` on an AWS us-east-1 endpoint. The project, branch and endpoint IDs are present in `neon.*` settings and not copied here. | Env var names and values that aren't secret; `pg_settings` |
| Postgres | 18.7. `default_toast_compression = pglz`, and `lz4` is available | `version()`, `pg_settings` |
| Plan | **Probably Free:** `neon.max_cluster_size = 1024 MB`, which matches Free's 1 GB per project. This is an inference: the plan itself is visible only in the Neon console. | `pg_settings` |
| Database size | `neondb` 9.4 MB, of which our tables are about 1.7 MB and the rest is Postgres's own catalog. The branch also has the default `postgres` database (7.7 MB). **About 18 MB in all** (Neon counts the branch's logical data size). | `pg_database_size` |
| Largest tables | `Match` 440 KB (47 games: 416 KB of it in TOAST, the stored raw JSON). `Grade` 376 KB (96 rows). `PlayerMatch` 368 KB (100 rows). `LeagueEntries` 80 KB (64 rows). Every other table is 64 KB or less, mostly empty-index pages. | `pg_total_relation_size`, `pg_indexes_size`, TOAST size |
| Raw match size | `Match.raw` stored is 7,225 B on average (6,526 to 7,979), from 20,122 B of JSON text: pglz gets about 2.8×. All 47 rows are pglz. No `Match` row is unreferenced. | `pg_column_size`, `pg_column_compression` |
| Unused or bloated data | Nothing big. `Grade` has 58 dead rows to 96 live ones, from regrades; autovacuum ran 2026-11-13. A few small tables have dead rows from tests. No expired sessions. No `LeagueEntries` older than a day. | `pg_stat_user_tables` |
| Duplication noticed | `PlayerMatch.units` and `.traits` (about 1.4 KB per row) repeat what `Match.raw` already holds. Each `Grade.areas` JSON is about 3 KB. Fine at today's size. Worth trimming if user games grow into the tens of thousands. | `pg_column_size` |
| Object storage | **None.** No S3, R2, Blob or bucket package or code in the app. | `package.json`, code search |

**Room for the app itself.** A synced user game costs about 17 KB: `Match` 9.6 KB, plus `PlayerMatch` 3.7 KB and `Grade` 4.0 KB per row, from today's table sizes. Reserving **300 MB** covers about 17,000 user games. With 15% headroom for indexes and vacuum, the collector's budget on Free is about **500 MB**.

## 2. Neon's plans today (official pages, read 2026-11-13)

Sources: neon.com/pricing, neon.com/docs/introduction/plans, neon.com/docs/introduction/usage-metrics, neon.com/docs/storage/overview and neon.com/blog/neon-backend-is-beta.

| | Free | Launch | Scale |
|---|---|---|---|
| Postgres storage | "1 GB/project, 20 GB account total" | $0.35 per GB-month | $0.35 per GB-month |
| Compute | "100 CU-hours/project" a month. Scale to zero after 5 min, always on. | $0.106 per CU-hour | $0.222 per CU-hour |
| Network transfer (egress) | "5 GB per project included", shared by Postgres, Object Storage and Functions | 500 GB per project, then $0.10 per GB | same as Launch |
| History (point-in-time restore) | 6 hours, up to 1 GB of changes | Up to 7 days | Up to 30 days |
| Projects and branches | 100 projects, 10 branches per project | | |
| Object Storage | "5 GB per project included" | "$0.023/GB-month (stored volume only, no per-operation charge)" | same as Launch |
| Monthly minimum | none | "Pay for what you use" | "Pay for what you use" |

**What happens at a limit (confirmed):**
- At the storage cap, writes that grow storage fail, while reads and exports keep working.
- "Running out of CU-hours or egress (5 GB) suspends compute until the next billing period." **That takes the whole site down.** "None of these limits delete your data", and upgrading lifts a limit at once.

**How storage is counted:** root branches by logical data size, and child branches by the smaller of their changes or their logical size.

**Neon Object Storage** is S3-compatible ("a subset of the S3 API"), and each branch gets its own copy-on-write view. It launched in beta on 2026-07-15, and an update on the same post says the backend is now generally available. Under heavy use it throttles with `503 SlowDown`. Its reads count toward the same 5 GB of egress.

## 3. Size estimates

**Per match (measured where stated)**

| Approach | KB per match | Basis |
|---|---|---|
| **A**: full raw match `jsonb` in Postgres (pglz TOAST) + comp label | about 10.2 | Measured 9.6 KB counting the whole table (450,560 B ÷ 47; the column alone is 7.2 KB), plus 0.6 KB of classification rows (estimate) |
| **B**: compact board rows (8 × `smallint[]` rows) + match row + comp label | about 4.1 (a floor: the prototype row left out `rarity`, `tier_total` and inactive traits, about +40 B per board) | Measured row of 304 B (`pg_column_size` of a prototype row from today's games, via a 141-name dictionary for 3 games). Estimate: about 10% page overhead, about 70 B of indexes per board (PK, match + seat, patch + comp), about 0.2 KB match row and 0.6 KB `BoardComp` |
| Not recommended: spec's per-board `jsonb` rows | about 12 | Measured 1,452 B per board row (values under 2 KB aren't compressed by TOAST) |
| Trimmed raw, gzip in `bytea` (names removed, PUUIDs replaced by seat number) | about 3.0 | Measured 2.5 to 2.6 KB gzip, brotli 2.2 KB, plus TOAST and key overhead. PUUIDs are 78-character random strings, 16 per game, and make up about a quarter of a compressed game |
| **C**: B in Neon + raw in object storage, as gzip batches per run | 4.1 in Neon + about 2.0 outside | Measured: 3 games gzipped together are 31% smaller than gzipped separately |
| **R (recommended)**: B for all games + trimmed raw in Neon for 2 patches | 4.1 + 3.0 while recent | as above |

Aggregates per patch (comp stats, unit-item stats, trait setups) come to about 1 MB (estimate: about 150 comps × about 3 KB, plus about 3,000 unit-item rows × about 100 B). Run logs are negligible.

**Totals.** Days to reach each size assume about 1,100 games a day on a personal key. A patch is about 16,000 games and a set (about 8 patches) about 130,000.

| Matches | Time to reach | A: raw in Neon | B: compact rows | C: Neon + objects | R: rows + 2-patch raw (Neon) |
|---|---|---|---|---|---|
| 1,000 | 1 day | 10 MB | 4 MB | 4 MB + 2 MB | 7 MB |
| 10,000 | 9 days | 102 MB | 41 MB | 41 MB + 20 MB | 71 MB |
| 25,000 | 3 weeks | 255 MB | 103 MB | 103 MB + 50 MB | 178 MB |
| 50,000 | 6.5 weeks | 510 MB | 205 MB | 205 MB + 100 MB | 301 MB (raw capped at about 32k games, 96 MB) |
| 100,000 | 3 months | **1,020 MB (over Free)** | 410 MB | 410 MB + 200 MB | 506 MB |
| 250,000 | 7.5 months | 2.6 GB | **1,025 MB (over Free)** | 1,025 MB + 500 MB | 1,121 MB |
| 500,000 | 15 months | 5.1 GB | 2.05 GB | 2.05 GB + 1.0 GB | 2.15 GB |

With the 500 MB collector budget: **A fits about 49k games (3 patches). B fits about 120k, close to one set. R fits about 98k, plus the 2-patch raw window.** External storage (C) saves only the 96 MB raw window in Neon at our pace, so it is not a meaningful win until raw copies are kept for longer than 2 patches.

## 4. What we must keep, and what we lose without raw JSON

**Keep permanently (compact rows):**
- *Match:* match ID, region, set number and core name, queue, game type, `game_datetime`, `gameCreation`, game length, `data_version`, `endOfGameResult`, derived patch and boundary flag, run ID.
- *Board (all 8):* seat, placement, level, `last_round`, `gold_left`, `time_eliminated` and `win`. Every unit (API name, stars and `rarity`, items in order). **All** traits including inactive ones (name, `num_units`, `tier_current`, `tier_total`, `style`); inactive ones show "one short of a breakpoint" and cost about 32 B per board.
- The per-set name dictionary is append-only, so an unknown new item or unit is stored, never lost.

With these we can re-classify comps, change core and flex rules, re-pick carries, recompute average place, top 4, 1st and pick rate, study unit and item combinations, compare patches and rebuild every aggregate, without refetching.

**Discard:** `riotIdGameName` and `riotIdTagline` (never stored), `puuid` (replaced by seat), `companion`, `missions`, `players_eliminated` and `total_damage_to_players` (always 0 now), `units[].name` (empty), `info.matchId` (duplicate UUID), `gameId`, `mapId`, `product_id`, and the deprecated `queueId`.

**What we lose without any raw copy:**
1. Fields we chose to drop, or that Riot adds later (augments, if they return), for past games.
2. A way to check the normaliser against the original if it ever had a bug. Phase 2's round-trip test (rows plus dictionary rebuild every kept field) covers this before any raw copy is deleted.
3. Without PUUIDs we can't tell whether one player appears in many sample games. One prolific player could tilt a niche comp's numbers. **Optional (owner):** a per-set keyed hash (HMAC with a secret, new each set) would allow capping games per player without making profiles possible. It is off by default.

## 5. Object storage options (only if we keep raw copies beyond 2 patches)

| | Neon Object Storage | Cloudflare R2 | Backblaze B2 | Amazon S3 |
|---|---|---|---|---|
| Free allowance | 5 GB per project | 10 GB-month, 1M Class A and 10M Class B ops a month | First 10 GB | New accounts: up to $200 in credits within 12 months; 100 GB a month egress free |
| Price after | $0.023 per GB-month, no per-request charge | $0.015 per GB-month; $4.50 per M Class A, $0.36 per M Class B | $6.95 per TB a month (about $0.007 per GB); Class A to C calls free, Class D $0.004 per 10k after 2,500 a day | List price about $0.023 per GB-month and $0.005 per 1k PUTs. **Not confirmed today:** the pricing tables didn't load |
| Egress | **Counts toward Neon's shared 5 GB.** Running out suspends the database | Free | Free up to 3× stored, then $0.01 per GB | Charged after the free 100 GB |
| S3 API | Subset | Yes | Yes | Native |
| From Node and GitHub Actions | `@aws-sdk/client-s3` (new dependency); same vendor and account | same SDK; new account (whether a payment method is required wasn't stated on the page) | same SDK; new account | same SDK; new account and IAM set-up |
| Notes | Branches with the database; GA since 2026. Still young. | Best when archives are re-read (zero egress) | Cheapest per GB | Most mature, most set-up |

Sources: neon.com/pricing, developers.cloudflare.com/r2/pricing/, backblaze.com/cloud-storage/pricing and aws.amazon.com/s3/pricing/, all read 2026-11-13. Every option needs the owner's approval and a new dependency, and all but Neon need a new account.

At our size (1 GB of raw a year), every option is free or under $0.25 a month. The choice is about safety. Neon is simplest, but re-reading archives uses the egress that keeps the site up. R2 avoids that risk at the cost of a second vendor. **Recommendation:** none now. When needed, use R2 if archives will be re-read for rebuilds, or Neon Object Storage if they are only a safety copy. Batch one gzip file per run (about 2 MB), so request counts stay tiny.

## 6. Retention rules

1. **Dedupe:** the match ID is the primary key, and a game is never fetched twice. Skipped games keep a row with the reason.
2. **Hot window:** compact rows for the current set. Trimmed raw only for the current and previous patch.
3. **Aggregates are kept forever** per set, patch, classifier version and rank band (about 1 MB per patch). This is the history used for patch comparisons and for checking our grading later.
4. **Clean-up is explicit, never automatic in the first version.**
   - A clean-up command deletes raw copies older than the previous patch only after (a) the round-trip check passed for those games, and (b) an export or archive step succeeded, if the owner chose an archive.
   - It prints what it will delete and runs only with a flag.
   - It never touches aggregates or the current patch.
5. **New set:** at the set change, the old set's compact rows are exported, as gzip NDJSON (about 1.2 KB a game) to the archive or the owner's disk. Its aggregates stay. The rows are deleted only after the export is checked, which frees about 530 MB.
6. **Reprocessing:** a classifier change writes new `BoardComp` rows under a new `classifierVersion` and rebuilds aggregates for that version. The old version is deleted only after the new one is accepted. While both exist, add about 0.6 KB a game temporarily.
7. **Safety:** Free's 6-hour restore window is short, so a clean-up runs only right after a successful run and its export.

## 7. Long-term options

| | 1. Neon Free, rows only | 2. Neon Free, rows + external raw | 3. Paid Neon (Launch), all in Postgres | 4. Recommended now: R on Free |
|---|---|---|---|---|
| Capacity | about 120k games (one set) | same in Neon; raw unlimited for practical purposes | grows with use | about 98k games + 2-patch raw |
| Monthly cost | $0 | $0 (inside free allowances) | Estimate: storage $0.35 per GB (2 GB = $0.70) + compute about 30 to 60 CU-hours (about $3 to $6) = **$4 to $8** | $0 |
| Complexity | lowest | + a vendor, SDK and secrets | low | low |
| Performance | fine (aggregates in SQL) | same | same, plus bigger compute if needed | fine |
| Scalability | one set at a time | same in Neon | many sets | one set at a time |
| Maintenance | export at the set change | + archive checks | almost none | export at the set change |
| Risks | normaliser bugs can't be checked after 2 patches; egress cap | egress if Neon storage is re-read; vendor sprawl | small bill; Launch has no free cap to stop runaway use | same as 1, but recent patches stay re-checkable |

**Upgrade triggers** (whichever comes first):
- Database logical size over **700 MB** (70% of the cap).
- Network transfer over **3 GB** in a month.
- Compute over **70 CU-hours** in a month.
- Wanting rows for more than one set in Postgres.
- User games past about **10,000**.
- A production key that raises collection to more than about **5,000 games a day**: about 20 MB a day, so the cap is reached within a month.

## 8. Direct answers

- **Can we start on Neon Free?** Yes. About 18 MB of 1,024 MB is used, and the collector needs about 4 to 7 KB a game.
- **How many matches can we store?** About 100k to 120k games, roughly one set at personal-key pace, while keeping 300 MB for the app.
- **Should we keep complete raw Riot responses?** Keep them *trimmed*: everything except names, with PUUIDs replaced by seats, gzip-compressed, for 2 patches. Don't keep untrimmed responses, because they hold every player's ID and name, which conflicts with the no-tracking rule.
- **Should raw JSON live outside Neon?** Not yet. At 2 patches it is about 100 MB in Neon. Move it outside only if the owner wants raw copies kept longer: R2 if they will be re-read, Neon Object Storage if they are only a safety copy.
- **What triggers an upgrade?** The triggers listed in section 7: 700 MB of storage, 3 GB of egress or 70 CU-hours a month, multi-set rows, about 10k user games, or a production key's volume.
- **What keeps costs low without losing flexibility?** Compact dictionary rows for every game (lossless for every analysis we plan), recent-patch raw copies to check the normaliser, aggregates kept forever, aggregation inside SQL (protects egress), and an explicit export at each set change.
