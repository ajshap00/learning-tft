# Milestone 4b: sample tables (phase 2 schema proposal)

Written 2026-11-13 for phase 2 of [`milestone-4b-plan.md`](milestone-4b-plan.md), following [`milestone-4b-storage.md`](milestone-4b-storage.md). Status: **approved 2026-11-13** (main session) and migrated as `sample_tables`.

## In plain words

Five new tables hold the high-ranked game sample, apart from the players' own games:

- `RiotName`: a dictionary that gives each unit, item and trait name a small number, per set.
- `SampleMatch`: one row per game ID we've seen. It's the "already got it" list and the queue in one.
- `SampleBoard`: the 8 final boards of each game, packed as short number lists.
- `SampleRaw`: a trimmed, compressed copy of the original game, for the last 2 patches.
- `SampleRun`: one row per collector run, with its numbers.

No table holds player IDs (PUUIDs), names or Riot IDs. None links to the player tables, so deleting an account never touches them. Existing tables are not changed. Each game takes about **3.3 KB** once its raw copy has expired, and about **6.2 KB** while the raw copy is kept.

## Decisions

1. **Dictionary ids instead of text.** `RiotName` (smallserial id, unique `setNumber + kind + apiName`). The 47 stored games use 223 distinct names. A set needs about 250, so a `smallint` id (up to 32,767) lasts for 100+ sets. Each set has its own ids, so names can never mix across sets.
2. **Packed arrays, not one array per field.** Measured on our 47 stored games (376 boards, `pg_column_size` of a whole board row):

   | Layout | Bytes per board row |
   |---|---|
   | **Packed** (proposed): `units` [unit, stars, rarity, item1, item2, item3] × units; `traits` [trait, numUnits, style, tierCurrent, tierTotal] × traits | **312** |
   | Parallel (units, stars, rarity, items, and five trait arrays) | 456 |

   Every Postgres array costs a 24-byte header, so 9 arrays cost about 1.1 KB more per game than 2 arrays. Items use 3 slots per unit, with 0 for an empty slot. The most items seen on one unit is 3, and TFT allows at most 3. A unit with more than 3 is marked `failed` with that reason, never cut short. Inactive traits are kept.
3. **The match ID ledger is the dedupe and the queue.** `SampleMatch.matchId` is unique. A new ID is inserted as `queued` (`ON CONFLICT DO NOTHING`), and a match is fetched only from `queued`. After that it becomes `stored`, `skipped` (with a reason: not ranked, wrong set, not `GameComplete`) or `failed` (after 3 attempts, with a reason). It is never fetched twice. Boards and the raw copy reference the ledger's integer `id`, which costs 4 bytes per board instead of a 14-character text key. One match is stored in one transaction: the boards, the raw copy and the status flip happen together or not at all.
4. **Tier.** Riot gives the tier of the sampled player whose match list surfaced the game. That is `SampleMatch.seedTier`, always set. For each board, `SampleBoard.tier` and `division` hold that seat's tier when its PUUID is in a ladder list or entries page read during the same run. Those lists are held in memory only and never stored. Otherwise they are null. So Master+ seats are almost always known, and Emerald and Diamond seats only when their page was read. Approved as written. Lobbies mix tiers, so `seedTier` is not copied onto boards. Per-seat tiers are partial, and stats per rank band use the seat's tier where known and fall back to `seedTier`, saying so.
5. **Resumable without player IDs.** The queue is the `queued` rows. The player cursors (position per tier, and the next entries page per tier and division) go in the last run's `SampleRun.summary`. They are positions only, never PUUIDs. A Postgres advisory lock stops two runs from overlapping.
6. **Exact numbers.** `timeEliminated` and `gameLength` are `double precision`. Riot sends 17-digit floats, and `real` would round them, which would break the round-trip check. Times are stored to the millisecond (`game_datetime` and `gameCreation` are ms already).
7. **Patch.** `patch` comes from `config/patches.ts` by `playedAt`. `patchBoundary` marks games inside the buffer after a patch's scheduled start, so the stats leave them out.
8. **Retention.** `SampleRaw` carries `setNumber + patch` with an index. The clean-up deletes raw copies whose patch is older than the previous patch in the calendar, only when run with an explicit flag. Compact rows are never deleted by it.
9. Later phases add `BoardComp` and the aggregate tables. They are not in this migration.

## Models

The SQL below was produced by `prisma migrate diff` from the current schema to the proposed one. It only creates new tables, types and indexes.

```prisma
enum SampleTier { EMERALD DIAMOND MASTER GRANDMASTER CHALLENGER }
enum SampleMatchStatus { queued stored skipped failed }
enum SampleRunStatus { running done stopped failed }
enum RiotNameKind { unit item trait }

model RiotName {
  id        Int          @id @default(autoincrement()) @db.SmallInt
  setNumber Int          @db.SmallInt
  kind      RiotNameKind
  apiName   String
  @@unique([setNumber, kind, apiName])
}

model SampleRun {
  id         Int             @id @default(autoincrement())
  startedAt  DateTime        @default(now())
  finishedAt DateTime?
  status     SampleRunStatus @default(running)
  region     String
  platform   String
  requests   Int             @default(0)
  newMatches Int             @default(0)
  duplicates Int             @default(0)
  summary    Json?           // calls by kind, per-tier counts, yield per ID call, skips, 429s, errors, cursors
  message    String?
}

model SampleMatch {
  id            Int               @id @default(autoincrement())
  matchId       String            @unique
  status        SampleMatchStatus @default(queued)
  seedTier      SampleTier
  discoveredAt  DateTime          @default(now())
  runId         Int
  processedAt   DateTime?
  attempts      Int               @default(0) @db.SmallInt
  reason        String?
  setNumber     Int?              @db.SmallInt
  setCoreName   String?
  queueId       Int?              @db.SmallInt
  gameType      String?
  endResult     String?
  dataVersion   String?
  playedAt      DateTime?
  gameCreation  DateTime?
  gameLength    Float?
  patch         String?
  patchBoundary Boolean?
  boards        SampleBoard[]
  raw           SampleRaw?
  @@index([status, id])
  @@index([setNumber, patch])
}

model SampleBoard {
  matchId        Int
  match          SampleMatch @relation(fields: [matchId], references: [id], onDelete: Cascade)
  seat           Int         @db.SmallInt   // 0-7, position in info.participants
  placement      Int         @db.SmallInt
  level          Int         @db.SmallInt
  lastRound      Int         @db.SmallInt
  goldLeft       Int         @db.SmallInt
  timeEliminated Float?
  win            Boolean?
  tier           SampleTier?
  division       Int?        @db.SmallInt   // 1-4 = IV-I, null for apex tiers
  units          Int[]       @db.SmallInt   // stride 6
  traits         Int[]       @db.SmallInt   // stride 5
  @@id([matchId, seat])
}

model SampleRaw {
  matchId   Int         @id
  match     SampleMatch @relation(fields: [matchId], references: [id], onDelete: Cascade)
  setNumber Int         @db.SmallInt
  patch     String
  gzip      Bytes
  createdAt DateTime    @default(now())
  @@index([setNumber, patch])
}
```

## Size per match

"Measured" means taken from the 47 stored games, read-only (`pg_column_size` on literal values, no table written). The rest is arithmetic.

| Part | Bytes per match | Basis |
|---|---|---|
| 8 board rows | 2,500 | measured 312 B per row × 8 |
| Line pointers, PK index (int + smallint), about 10% page slack | 450 | estimate |
| `SampleMatch` row + 3 indexes | 330 | estimate: row about 170 B, matchId unique about 40 B, PK and two btrees about 120 B |
| **Compact total (kept for the whole set)** | **about 3,300** | |
| `SampleRaw`: trimmed gzip JSON | 2,660 | measured: average 2,661 B (2,420 to 2,851) |
| `SampleRaw` row, TOAST chunk overhead, PK + patch index | 250 | estimate |
| **Raw total (current and previous patch only)** | **about 2,900** | |
| **While the raw copy is kept** | **about 6,200** | |

That's against the storage doc's 3.5 KB (compact, before comp labels) and 3.0 KB (raw). At 1,100 games a day, a 16,000-game patch is about 53 MB compact plus about 46 MB raw. A whole set (about 130,000 games) is about 430 MB compact, plus about 93 MB for the 2-patch raw window. That is inside the 500 MB collector budget only until late in a set. The storage doc's export at the set change and its upgrade triggers still apply. Phase 2's run measures real table sizes, and they are recorded below after the run.

## Measured after the first run (2026-11-13)

First hand run on the development key: 200 matches stored in 485 s using 286 requests (11 league, 52 match-ID, 223 match). There were no 429s and no errors, 23 games were skipped (queues 1230 and 1160), and 5 were left queued for the next run. Sizes are `pg_total_relation_size`. At 200 games the fixed page and index overhead is still a large share, so the per-game figures run high:

| Table | Bytes | Per stored match |
|---|---|---|
| SampleBoard (1,600 rows) | 614,400 | 3,072 |
| SampleMatch (228 rows, skipped and queued ones included) | 163,840 | 819 |
| SampleRaw (200 rows, gzip 2,585 B on average) | 663,552 | 3,318 |
| RiotName (237 names) | 106,496 | (fixed: mostly empty index pages) |
| SampleRun (1 row) | 32,768 | (fixed) |

Compact rows come to 3.9 KB a game and the raw copy to 3.3 KB, against the 3.3 KB and 2.9 KB estimated above. The difference is the minimum page sizes, and it should shrink as the tables grow. Checks on this data:
- Every stored match has 8 boards with placements 1 to 8.
- Every raw copy decodes and rebuilds exactly its stored boards (the clean-up's check, run without deleting).
- No `puuid` or `riotId` appears in the decoded raw copies or the run summary.
- Re-queueing known IDs adds 0, and re-saving a stored match is refused.
