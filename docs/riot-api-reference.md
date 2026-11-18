# Riot API Reference (for the build)

Researched 2026-11-10. Riot changes APIs and policies. Confirm every endpoint in the official API Reference (https://developer.riotgames.com/apis) before coding against it.

## Keys

| Key | Use | Limits | Notes |
|---|---|---|---|
| Development | Local tinkering | 20 requests / 1 s, 100 requests / 2 min (the portal page gives no numbers; seen in this key's `X-App-Rate-Limit: 100:120,20:1` header, 2026-11-13) | "They also deactivate every 24 hours" (portal). "You may not maintain a public product with a development API key." |
| Personal | "Products that are intended for just the developer or a small private community" | 20 / 1 s, 100 / 2 min (portal) | Needs a registered product ("Register Product" in the portal, personal project); "require a detailed description of the product", "can be registered without the verification process". No public use, "including open alpha or beta tests". Not approved for rate-limit increases. The portal states no expiry for personal keys (only development keys deactivate every 24 hours). Does not include RSO. |
| Production | "Products that are intended for large communities or the Internet as a whole" | Starts at 500 requests / 10 s, 30,000 requests / 10 min | Needs Riot approval, "typically requires a working prototype". Required for RSO. One product per key. |

Rate limits are enforced per region. A 429 response carries a `Retry-After` header: wait that long, then retry.

Plan: build with a development key, register a personal key once the prototype runs, apply for production when it is ready for other players.

## Routing

- Platform hosts: `{platform}.api.riotgames.com`, for example `na1`, `euw1`, `kr`.
- Regional hosts: `americas`, `europe`, `asia`, `sea` + `.api.riotgames.com`.
- Account lookups and TFT match endpoints use regional hosts. League (rank) endpoints use platform hosts (confirmed 2026-11-13 for tft-league-v1 on `na1`). The app sends both through one limiter, which is stricter than Riot's per-routing-value limits.
- Version 1 supports NA only: platform `na1`, region `americas`. Keep both as config values so more regions can be added.

## Endpoints needed for version 1

All requests send the key in the `X-Riot-Token` header, from the server only.

1. Riot ID to PUUID
   `GET https://americas.api.riotgames.com/riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine}`
2. Match ID list
   `GET https://americas.api.riotgames.com/tft/match/v1/matches/by-puuid/{puuid}/ids?start=0&count=20`
3. Match detail
   `GET https://americas.api.riotgames.com/tft/match/v1/matches/{matchId}`
4. Current Riot ID for a PUUID (names in a game's lobby)
   `GET https://americas.api.riotgames.com/riot/account/v1/accounts/by-puuid/{puuid}`, response `{ puuid, gameName, tagLine }`. Checked live 2026-11-12 with one call: matched. PUUIDs are tied to the app that owns the API key, so a key from another app cannot look up stored PUUIDs (Riot answers 400); the lobby then shows "Player N". Counts against the same app rate limits as every call. Results are kept in memory for 12 minutes, never stored.
5. Current rank (tft-league-v1, lobby ranks and the My progress summary)
   `GET https://{platform}.api.riotgames.com/tft/league/v1/by-puuid/{puuid}` on the PLATFORM host (`RIOT_PLATFORM`, default `na1`), not the regional one. Checked live 2026-11-13 (status 200): an array with one entry per ranked queue played this set (Riot documents an empty array for an unranked player; not seen live, the app treats it as Unranked). A RANKED_TFT entry had `puuid`, `queueType`, `tier` (for example MASTER), `rank` (division, "I" even for Master and above), `leaguePoints`, `wins`, `losses`, `veteran`, `inactive`, `freshBlood`, `hotStreak`. Riot's API page (api-details/tft-league-v1) also lists `leagueId` and `miniSeries`; neither came back. Turbo (Hyper Roll) entries carry `ratedTier` / `ratedRating` instead of a tier. Method limit seen in the headers: 20,000 per 10 s and 1,200,000 per 10 min; the app limit applies as for every call.
   - `wins` / `losses`: Riot's page says "First placement" and "Second through eighth placement", but the live entry showed 72 wins of 125 games for a Master player whose stored games are 56% top 4, which reads like top 4s. Unclear, so the app uses only `wins + losses` (ranked games this set); top 4 and 1st place rates come from the games stored here.
   - The app calls it through `getLeagueEntries` in `lib/riot` (same shared limiter as the regional calls), only when a game page or the My progress page is opened, and keeps the slimmed entries in the `LeagueEntries` table and refreshes a row once it is over an hour old (`LEAGUE_CACHE_MAX_AGE_MS` in `config/riot.ts`); rows are not deleted on a timer. A failed lookup is not stored. A first open of a game page costs up to 8 league calls plus up to 7 name calls.

Cost per new player: 1 account call + 1 list call + 1 call per match. Twenty matches is 22 calls, which fits the development limit. Cache every match forever: finished matches never change.

## Match data (tft-match-v1)

`metadata`: `data_version`, `match_id`, `participants` (list of PUUIDs).

`info`: game datetime, game length, `game_version` (NOT the patch: live data carries the literal "TFT Unreal Version ?.?.?.?", checked 2026-11-11 and again 2026-11-13), `queue_id`, `tft_set_number`, `tft_set_core_name`, `tft_game_type`, `endOfGameResult`, `participants`. Full live field list: "Live check 2026-11-13 (milestone 4b)" below.

Each participant:

| Field | Meaning |
|---|---|
| `puuid`, `riotIdGameName`, `riotIdTagline` | Who |
| `placement` | 1 to 8 |
| `level` | Player level at the end |
| `last_round` | Round eliminated in, counted from the start of the game. Eliminated in stage 2-1 gives 5. |
| `gold_left` | Gold when eliminated |
| `players_eliminated` | Players this player knocked out |
| `total_damage_to_players` | Damage dealt to other players |
| `time_eliminated` | Seconds until eliminated |
| `traits` | List: name, `num_units`, `style` (0 none, 1 bronze, 2 silver, 3 gold, 4 chromatic), `tier_current`, `tier_total` |
| `units` | List: `character_id`, star level (`tier`), cost (`rarity`), item names |
| `win` | Boolean |
| `companion` | `{ content_ID, item_ID, skin_ID, species }` (species is empty in live data) |
| `missions` | `{ PlayerScore2 }`, not used |

All eight players are in every match, so the app can compare the player with their own lobby after the game.

Not available: round-by-round gold, shop contents, rerolls, when the player levelled, positioning. Augments are not in the live response (checked 47 stored set 18 matches, 2026-11-12). `units[].name` is always empty; `total_damage_to_players` and `players_eliminated` are 0 for every player. Stored matches keep `riotIdGameName` / `riotIdTagline` for the linked player only (removed for others at storage); every participant's `puuid` is kept.

`last_round` to stage (verify against a real match from the live set):
- Rounds 1 to 4 are stage 1.
- For `last_round` r of 5 or more: stage = 2 + floor((r - 5) / 7), round = ((r - 5) mod 7) + 1.

Filter matches to standard queues (ranked and normal). Read queue IDs from `tft-queues.json` in Data Dragon rather than hard-coding them.

## Live check 2026-11-13 (milestone 4b)

Nine calls through `lib/riot` (`createRiotClient` with a `RateLimiter` on the app's windows; the three league-list calls and the startTime call used the same limiter and `X-Riot-Token` header directly, as the client has no method for them yet; one of the 3 matches was fetched a second time to re-check its fields) from a scratch script, owner's key from `.env.local` (never printed). PUUIDs are written `{puuid}` here. Plan: `docs/milestone-4b-plan.md`.

| Call | Status | Rate-limit headers |
|---|---|---|
| `GET https://na1.api.riotgames.com/tft/league/v1/challenger?queue=RANKED_TFT` | 200 | app `100:120,20:1` (count `9:120,1:1` on the first call, so probably another process had used the key in the previous 2 minutes; inferred), method `500:600,30:10` |
| `GET https://na1.api.riotgames.com/tft/league/v1/grandmaster?queue=RANKED_TFT` | 200 | method `500:600,30:10` |
| `GET https://na1.api.riotgames.com/tft/league/v1/master?queue=RANKED_TFT` | 200 | method `500:600,30:10` |
| `GET https://americas.api.riotgames.com/tft/match/v1/matches/by-puuid/{puuid}/ids?start=0&count=20` | 200, 20 ids | app count `8:120` (lower than na1's 11 at the same moment, so app counters look per routing host; 8 calls only, not proven), method `400:10` |
| `GET https://americas.api.riotgames.com/tft/match/v1/matches/by-puuid/{puuid}/ids?start=0&count=100&startTime=<now − 3 days, epoch s>` | 200, 13 ids | method `400:10` |
| `GET https://americas.api.riotgames.com/tft/match/v1/matches/{matchId}` × 3 | 200 each, 18.1 to 18.7 KB JSON | method `200:10` |

League lists (tft-league-v1, platform host; Riot's page also lists `entries/{tier}/{division}?queue=&page=` for Diamond and below and `rated-ladders/RANKED_TFT_TURBO/top`):
- Body keys `tier`, `queue`, `entries`. Riot's LeagueListDTO also lists `leagueId` and `name`: **not returned**.
- Entries: Challenger 250, Grandmaster 500, Master 6,154. Every entry had `puuid`, `leaguePoints`, `rank`, `wins`, `losses`, `veteran`, `inactive`, `freshBlood`, `hotStreak`. **No `summonerId`** (Riot's page no longer lists it either) and no `miniSeries`. The ladder gives PUUIDs directly; no summoner step.

Second check, 2026-11-13 (milestone 4b phase 2): one call each, through `lib/riot`'s `RateLimiter`, owner's development key (never printed):
- `GET https://na1.api.riotgames.com/tft/league/v1/challenger?queue=RANKED_TFT`: 200. Same shape as above: `tier`, `queue`, `entries` (250); entry fields `puuid`, `rank`, `leaguePoints`, `wins`, `losses`, `veteran`, `inactive`, `freshBlood`, `hotStreak`. App count `1:120,1:1`, method `500:600,30:10`.
- `GET https://na1.api.riotgames.com/tft/league/v1/entries/DIAMOND/I?queue=RANKED_TFT&page=1`: 200, a **bare array** of 205 entries (page size 205, as the plan guessed). Every entry had `puuid`, `queueType` ("RANKED_TFT"), `tier` ("DIAMOND"), `rank` ("I"), `leaguePoints`, `wins`, `losses`, `veteran`, `inactive`, `freshBlood`, `hotStreak`. **No `leagueId`, `summonerId` or `miniSeries`** (Riot's LeagueEntryDTO lists `leagueId`; same gap as `by-puuid`). Non-blocking: the sample needs only `puuid`, `tier` and `rank`, which are present (main session, 2026-11-13). Method limit `250:10` (method count `1:10`). What a page past the end returns was not checked; the client treats an empty array as the end, and the collector also stops a division on a short page or a 404.
- Client methods: `getApexLeague(tier)` and `getLeagueEntriesPage(tier, division, page)` in `lib/riot/client.ts` (the existing `getLeagueEntries(puuid)` is the by-puuid call). Both keep only `puuid`, `tier`, `rank` and `leaguePoints`. `getMatchIds` takes optional `startTime` / `endTime` (epoch seconds). The client's `onRateLimit` option hands each answer's rate-limit headers to the caller (`lib/riot/rateLimitHeaders.ts`).

Match IDs: Riot's page lists `start` (default 0), `count` (default 20, no maximum stated), `startTime` and `endTime` (epoch seconds; "The matchlist started storing timestamps on June 16th, 2021"). Both forms worked.

Match detail (3 ranked set 18 games, queue 1100, played 2026-11-12):
- `metadata`: `data_version` ("6"), `match_id`, `participants`.
- `info`: `endOfGameResult` ("GameComplete"), `gameCreation`, `gameId`, `game_datetime`, `game_length`, `game_version` ("TFT Unreal Version ?.?.?.?"), `mapId` (22), `matchId` (a UUID, **not in Riot's docs**), `participants`, `product_id` ("teamfighttactics", **not in Riot's docs**), `queueId` (deprecated) and `queue_id` (both 1100), `tft_game_type` ("standard"), `tft_set_core_name` ("TFTSet18"), `tft_set_number` (18). Documented but absent: `game_variation` (deprecated).
- Participant: `companion`, `gold_left`, `last_round`, `level`, `missions` (`PlayerScore2`, not in Riot's docs), `placement`, `players_eliminated` (0 for all 24), `puuid`, `riotIdGameName`, `riotIdTagline`, `time_eliminated`, `total_damage_to_players` (0 for all 24), `traits`, `units`, `win`.
- Unit: `character_id`, `itemNames`, `name` (empty), `rarity`, `tier`. Documented but absent: `items` (int ids), `chosen`.
- Trait: `name`, `num_units`, `style`, `tier_current`, `tier_total`.
- **Augments: absent** from every participant, and not in Riot's ParticipantDto any more.
- Size: 18.1 to 18.7 KB of JSON, gzip 3.2 to 3.4 KB; stored in `Match.raw` (jsonb, pglz) 7.2 KB on average over our 47 games.

## Static game data

- Data Dragon version list: `https://ddragon.leagueoflegends.com/api/versions.json`
- TFT files per patch under `cdn/{version}/data/en_US/`: `tft-champion.json`, `tft-trait.json`, `tft-item.json`, `tft-augments.json`, `tft-queues.json`. Images under `cdn/{version}/img/tft-champion` and similar folders.
- Data Dragon is updated by hand and can lag a patch.
- Data Dragon has no unit traits, trait breakpoints or item recipes. Those come from CommunityDragon, the public mirror of the game's files: `https://raw.communitydragon.org/latest/cdragon/tft/en_us.json` (checked 2026-11-12: `sets["18"]` has `champions` with `traits`, `traits` with `effects[].minUnits`; top-level `items` have `composition`). It is downloaded once by `npm run fetch-set-data`, never while the app runs.
  - Ability numbers are not in the file: each champion's `ability.variables` are empty, so ability text is saved and shown without numbers (`scripts/lib/tft-text.mjs` writes around the gaps, for example "for a short time"). Numbers are never made up.
  - Trait numbers are in the file, in `effects[].variables`. A template placeholder finds its value by name (any letter case) or by the FNV-1a hash of the lower-cased name, written as `{xxxxxxxx}`.
  - Item text: `items[].desc` with numbers from `items[].effects` (keyed by name or hash), cleaned by `itemText` in `scripts/lib/tft-text.mjs` and saved as `items[id].text` in set-details.json for every item a recipe names plus the items in `tests/fixtures/match.json`. Flavour-only text and text with a hole the game fills in at runtime (`{{Keyword}}` inside a sentence) are left out. Checked 2026-11-12: set 18's own items (`DA_*`, parts and finished items) have `desc: null` and empty `effects` in both `latest` and `pbe`, and `game/en_us/data/menu/en_us/tft.stringtable.json` only carries their names, so set 18 items have no description of their own. Since 2026-11-12 `npm run fetch-set-data` borrows the text of a standard item (`TFT_Item_*`) only when it has the same display name AND the same recipe (parts compared by display name, order-free); an item part needs the same name only; if matching standard items disagree, nothing is borrowed (`scripts/lib/borrow-item-text.mjs`). Saved as `items[id].text` plus `textFrom` (the standard item's ID); the card adds "From the standard version of this item." Set 18: 34 items got borrowed text; the rest still say "What it does is shown in the game".
  - Unit class/role: checked 2026-11-12, `sets["18"].champions[].role` is set for 2 of 74 units and `plugins/rcp-be-lol-game-data/global/default/v1/tftchampions.json` has no role field (only name, rarity, traits, icon). Not usable, so cards keep Melee/Ranged from attack range.
  - Shop odds per level: `https://raw.communitydragon.org/latest/game/data/maps/shipping/map22/map22.bin.json` (about 70 MB, read only by the download script). Checked 2026-11-12: `Maps/Shipping/Map22/Sets/TFTSet18.DropRateTables.Shop` names a `TftDropRateTable` whose `mDropRatesByLevel` has 11 rows (levels 1 to 11) of 5 chances (costs 1 to 5), keyed by a hashed field name. Saved as `shopOdds` in set-details.json. The same file has no TFT experience-per-level table (its `ExperienceCurveData` is League's), so the practice round simplifies experience.
  - Tacticians (Little Legends): `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/companions.json`, an array of `{ contentId, itemId, name, loadoutsIcon, ... }` (checked 2026-11-12, 2040 entries). A match participant's `companion` is `{ content_ID, item_ID, skin_ID, species }`; `content_ID` equals `contentId`. Saved slim as `data/companions.json` (content ID to name and lower-cased picture path, only pictures under `ASSETS/Loadouts/Companions/`). Picture address: `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/` + saved path (for example `assets/loadouts/companions/tooltip_..._tier1.png`). Remote image host: `next.config.ts` allows `raw.communitydragon.org` only under `/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/**`, for these pictures only. The player card reads only the player's own companion; the lobby view on a game's page shows every player's tactician picture from the same record.
  - Square unit portraits for the board pictures come from `https://raw.communitydragon.org/latest/game/<squareIcon path, lower-cased, .tex changed to .png>` and are saved into `public/sets/<set>/units/`.
- Write a script that downloads these files per patch into `data/sets/{set}/`. Never hard-code unit, trait, or item names.

## Riot Sign On (later, production key only)

- Send the player to `https://auth.riotgames.com/authorize` with `client_id`, `redirect_uri`, `response_type=code`, `scope=openid offline_access`.
- Exchange the code for tokens on the server, then call `GET /riot/account/v1/accounts/me` with `Authorization: Bearer {accessToken}`.
- Riot starts RSO setup through Developer Portal messages after approving the production key.

## Policy rules that affect features

Source: Riot TFT developer policy.

Allowed:
- Post-game analysis and tools that build skill over time.
- Training tools showing a player's own match history and stats.
- Static, pre-game recommendations, even if visible for the whole game.
- Highlighting important decisions and offering several options.

Not allowed:
- Real-time data that changes with the live game, or direct instructions on what to do.
- Tracking or predicting opponents during a game, including lobby-wide stats.
- Alternatives to the official ranking system, including MMR or ELO calculators.
- Win rates for Legends or Legend-based Augments.
- Exposing a player's past Riot IDs or identifying hidden players.
- Betting or gambling features. API keys in client code.

From Riot's General Policies and TFT page (read 2026-11-13, developer.riotgames.com/policies/general and /docs/tft):
- "Products cannot closely resemble Riot's games or products in style or function" and "Do not create or develop games utilizing Riot's Intellectual Property (IP)".
- "Products that help players improve their skills over time are encouraged"; "Pre-game best practices or post-game analysis are great spaces for this". Limits: "Products cannot bypass a skill test for the player", "Protect the learning curve".
- Registration: "If your product serves players, you must register it with us … regardless of whether or not your product uses official documented APIs"; changes and new features are audited too.
- Review evidence: a "Prototype that is mostly testable by Riot" or "Mockups where Riot can clearly express your intent and the user flow".
- Assets: Data Dragon, the Press Kit and "TFT Assets" may be used; the non-endorsement boilerplate must be "readily visible to players".

From Riot's TFT page, "Game Policy" → "Use Cases" (read 2026-11-13), for production keys:
- "Examples of Approved Use Cases for Production Keys requiring RSO integration": "Showing (self) player stats", "Running tournaments", "Training tools that allow players to view their own match histories and aggregate stats", "LFG tools", "Game overlays that provide static data that is available prior to the game".
- "Examples of Approved Use Cases for Production Keys not requiring RSO integration": "Aggregate player stats (no specific players)", "Official Ladder Leaderboards".
- So milestone 4b's comp stats need no RSO, but showing a player their own games on a production key probably does (milestone 8 already plans RSO).
- "Products cannot display win rates for Legends and Legend-based Augments"; augment statistics as pre-game metadata are allowed.

Consequences for this app:
- **Game pictures** (owner, 2026-11-13): lesson and cheat-sheet pictures may look authentic to TFT so beginners recognise the game; the site's own navigation and controls keep the site's identity. The practice round stays a labelled teaching tool (no round timer, fights, opponents or game loop), never a playable recreation of the client. Before launch, register the product and submit a working prototype showing the user flows (milestone 8).
- **Game rating**: present it as a private coaching grade on skill areas. Never present it as a rank, MMR, or ELO. No leaderboards comparing players.
- **In-game tips**: fixed tips per stage that the player steps through. Nothing reads the live game. An overlay drawn over the game counts as a production use that needs RSO, so version 1 uses a companion page on a second screen or phone instead.
- **Lobby comparison**: only after the game ends, and only shown to the linked player.
- **Other players' ranks** (2026-11-13): the game page shows each lobby player's CURRENT standard ranked tier, division and LP, after the game, only to the linked player who played in it. This is match information about one finished game, not a leaderboard or a comparison between the site's users; the page says the rank is today's, not the rank at game time. Ranks are Riot's own (no MMR or ELO estimate). They are cached in the database by PUUID, without names (`LeagueEntries`); a cached rank is asked for again once it is more than an hour old and a page showing it is opened (`LEAGUE_CACHE_MAX_AGE_MS`). The hour is a refresh age, not a retention period: rows are not removed on a timer. A player's own cached ranks are deleted when they delete their account or replace their Riot ID (`lib/player/forget.ts`).
- **Other players' names**: never stored. Only the CURRENT Riot ID from account-v1 is shown, looked up when the game is opened, so a past Riot ID is never shown. Players Riot returns without a name stay "Player N".
- Add the "not endorsed by Riot Games" notice from Riot's Legal Notices page to the site footer.

## Timing note

Set 18 (Enchanted Wilds) is live. Set 19 is scheduled for 2026-12-01 with patch 19.1. The app will launch into a new set, so all set-specific content must load from data files and be easy to swap.

## Sources

- https://developer.riotgames.com/docs/tft
- https://support-developer.riotgames.com/hc/en-us/articles/22698732381587-Teamfight-Tactics
- https://developer.riotgames.com/docs/portal
- https://developer.riotgames.com/apis
- https://developer.riotgames.com/api-details/tft-league-v1 and /api-details/tft-match-v1 (read 2026-11-13)
- https://support.riotgames.com/en-us/tft/events/patch-schedule-teamfight-tactics
