# Compliance notes: player data, Riot policy, deletion requests

Researched 2026-11-14. Not legal advice. Riot pages were read with plain HTTP fetches on 2026-11-14; quotes are copied from that text. Code citations are file:line at commit b5d8301 plus the working tree of that day.

## 1. What we store (findings)

**Our own users.** `RiotAccount` holds the linked PUUID, gameName, tagLine (prisma/schema.prisma:89-104). `PlayerMatch` and `Grade` hold their results and coaching grades (schema.prisma:120-157). All cascade from `User`.

**Self-service deletion already exists.** Settings has "Delete my data on this site" and "Delete account" (app/(app)/settings/page.tsx:58-106), calling `DELETE /api/account` (app/api/account/route.ts:15-22), which runs `deletePlayer` (lib/player/delete.ts:19-27): deletes the user, then `forgetPlayerData` (lib/player/forget.ts:37-54) deletes matches no other user links, removes the player's Riot ID from matches others keep, and deletes their `LeagueEntries` rows. So only **non-users** (other lobby players) have no deletion path today.

**`Match.raw`** (schema.prisma:106-117) is Riot's full match JSON, stored once per match and kept as long as any user has a `PlayerMatch` for it (forget.ts:43). It holds, for all 8 players: PUUID (in `metadata.participants` and `info.participants[].puuid`), placement, level, units, items, traits, tactician (`companion`), gold, elimination time. Riot IDs: other players' names are stripped before saving (`removeOtherPlayersNames`, lib/matches/extract.ts:97, called at lib/matches/sync.ts:74); only the first saving user's own name stays. Gaps:
- Account deletion removes a user's **name** from matches others keep (extract.ts:107) but never their **PUUID** or board.
- PUUIDs are app-scoped (docs/riot-api-reference.md, endpoint 4), but with our key a PUUID resolves to the player's current Riot ID, so every row is tied to an identifiable player.

**`LeagueEntries`** (schema.prisma:158-170): key `(platform, puuid)`, `entries` = slim list of `queueType, tier, rank, leaguePoints, wins, losses` (lib/riot/types.ts:91-100), `fetchedAt`. No names. Filled by `getLeagueEntriesCached` (lib/riot/league.ts) when a game page or Profile opens, for up to 8 PUUIDs per game, via `upsert` (lib/db/store.ts:81). **The one hour (`LEAGUE_CACHE_MAX_AGE_MS`, config/riot.ts:52) is the refresh age, not retention.** The only delete is in `forgetPlayerData` for our own users' PUUIDs (store.ts:125). Other players' rank rows therefore stay forever. docs/riot-api-reference.md ("kept ... for an hour") and the technical spec's "cached one hour" misdescribe this.

**Sample tables** (schema.prisma:172-319, written by scripts/collect-sample.ts). `SampleBoard` has seat 0-7, the board, and tier/division (schema.prisma:286-306). `SampleRaw` is the gzip match with names and PUUIDs replaced by seat (`trimRaw`, lib/compstats/normalise.ts:159-174), but it keeps `companion`, `gameId`, Riot's `info.matchId` and `metadata.match_id`. `SampleMatch.matchId` (schema.prisma:248) is Riot's match ID. **This is pseudonymous, not anonymous:** anyone with an API key can refetch the match by ID and map seat N back to `info.participants[N]` (PUUID, Riot ID). The schema banner "they never identify a player" (schema.prisma:173-177) overstates it. PUUIDs used during a run stay in memory only (lib/compstats/collect.ts:208, 266, 306). Raw copies are trimmed to two patches only when run with `--clean-old-raw`. `SampleBoard` and `SampleMatch` have no retention limit.

## 2. Riot policy (official pages, read 2026-11-14)

Pages: https://developer.riotgames.com/policies/general ("LAST UPDATED: MAY 29, 2025"), https://developer.riotgames.com/terms ("LAST UPDATED: DECEMBER 9, 2013", although it contains a GDPR section, so the date looks stale), https://developer.riotgames.com/docs/tft, https://developer.riotgames.com/docs/portal, https://developer.riotgames.com/docs/faqs. The support-developer.riotgames.com articles (TFT, General Policies) returned HTTP 403 and were not read.

- **Storage duration and caching:** no line on any of these pages sets a retention period or caching rule for API data. The only deletion duty is on termination (Terms): "Upon termination of these API Terms, You shall immediately cease using the Materials, including without limitation any Game Information in Your possession, as well as delete all of the Game Information in Your possession."
- **Deletion requests (Terms, "General Data Protection Regulation"):** "As a developer using the Riot Games API, you may have access to personal data subject to the GDPR. When Riot Games receives a request from an end user to delete their personal data, we will be passing the request to all active developers by sharing a list of identifiers (e.g. accountId) for the end users through Riot Channels." It sets no deadline or procedure. The only practical action is to watch the portal email and messages for those lists and act on them. No page mentions Riot account deletion.
- **Law compliance:** "Products cannot violate any laws" (General Policies, Core Policies). Terms, warranty (i): "Your Applications comply with, and shall at all times comply with, all applicable laws, rules, regulations and third party requirements". Licence: do not use the API "to violate anyone's privacy rights". This is how GDPR, where it applies, becomes a Riot condition too.
- **Showing other players:** "Products cannot de-anonymize players who cannot reasonably be identified from visible information" (General Policies). "Products cannot identify or analyze players who are deliberately hidden by the game" (docs/tft). Unapproved: "Scouting - tracking the champions opponents have on their boards" (docs/tft). Approved with RSO: "Training tools that allow players to view their own match histories and aggregate stats" (docs/tft). No page addresses showing lobby players' Riot IDs or ranks after a game. Our use (current name and rank, only to a player who was in that game) is not named either way. This is a point to describe plainly in the production application.
- **Privacy policy:** neither policy page requires one. The FAQ says, for production keys only: "We need to see a website to understand what your app does, view your Terms of Service and Privacy Policy, and to make sure your app is in a good state for a production key."
- **Key type (current issue):** the portal says "You may not maintain a public product with a development API key" and "You may not run your application for public consumption using a personal key ... public consumption includes open alpha/beta tests." The site is publicly reachable at learning-tft.vercel.app. A few invited testers likely fit "a small private community", but an open URL anyone can use does not. See open question 1 and section 4, item 5 (tester allowlist, 2026-11-14).

## 3. Data-protection law (plain terms, flagged uncertainty)

**CCPA/CPRA (California).** It applies only to a "business". The CPPA's own guide (https://cppa.ca.gov/pdf/business_comply.pdf, read 2026-11-14) asks first "Are you a for-profit entity?". It then needs one of: revenue "over $26,625,000", or to "Buy, sell, or share the personal information of 100,000 or more consumers or households", or 50%+ of revenue from selling or sharing it. A free, non-commercial hobby site with no ads meets none of these, so **CCPA very likely does not apply**. That changes if the site starts making money. Other US state laws were not checked in this pass. Most have numeric thresholds a few testers will not meet, but verify before launch.

**GDPR (EU) / UK GDPR.** There is no size threshold. Article quotes below are UK GDPR text from legislation.gov.uk, and some include UK amendments. The EU wording is recalled, not read, because EUR-Lex did not load. What matters is territorial scope. UK GDPR Art. 3(2), read on legislation.gov.uk 2026-11-14, catches a non-UK controller "offering of goods or services, irrespective of whether a payment of the data subject is required" to people in the UK. EU GDPR Art. 3(2) is the same (EUR-Lex did not load; from the regulation as recalled). Version 1 is NA-only (`na1`/`americas`), so EU/UK players are unlikely to be in our matches. If a European player uses the site anyway, the safe reading is that GDPR applies to them. The "purely personal or household activity" exemption (Art. 2) does not cover a public website. Where it applies:
- (a) **Own users:** right to erasure (Art. 17: erase "without undue delay" when a ground applies, e.g. consent withdrawn or data no longer needed). Already met by Settings deletion.
- (b) **Other lobby players:** also data subjects. They can ask for erasure or object, and we should honour it. Two points soften this. Art. 11 says a controller is "not ... obliged to maintain, acquire or process additional information in order to identify the data subject" only to comply. Art. 14(5) lets a controller skip telling each third party when that takes "disproportionate effort", but then it must make the information "available publicly", which means a privacy page.
- **Deadline:** EU Art. 12(3) is one month from receipt, extendable by two months (recalled; EUR-Lex not loaded). UK Art. 12(3), as amended, says "before the end of the applicable time period (see Article 12A)" (Art. 12A not loaded).
- **Verification:** Art. 12(6): with "reasonable doubts concerning the identity" the controller may ask for more information and delay until identity is confirmed.
- **EU/UK representative (Art. 27):** a non-EU controller usually must appoint one. The exemption covers processing that is "occasional ... and is unlikely to result in a risk". Our processing likely fits, but this is uncertain.

**Bottom line.** For an NA-only, non-commercial site with a few testers, no law clearly forces a formal process today. Riot's terms make "comply with all applicable laws" a condition, and Riot will forward deletion lists. Honouring verified requests from anyone is cheap and is the defensible position.

## 4. Obligations vs nice-to-have

Genuine obligations:
1. **Act on Riot's GDPR deletion lists** when they arrive (Terms, GDPR section above). Delete or scrub the listed players' data.
2. **Delete all Game Information if the API licence ends** (Terms, Termination).
3. **Comply with applicable law** (Terms warranty (i); General Policies). For any EU/UK user or lobby player this means honouring erasure requests within the GDPR deadline.
4. **Privacy Policy and Terms of Service on the site before the production-key application** (FAQ). The technical spec's milestone 8 already lists a "privacy page". **Done 2026-11-18:** `/privacy`, `/terms` and `/contact` (`app/(auth)/`), linked from the footer and the sign-in page. Contact address: support@learningtft.com (`CONTACT_EMAIL`, config/site.ts).
5. **Key type:** stop public use on a development or personal key (portal). **Built 2026-11-14, in effect once deployed with `RIOT_TESTERS` set:** every Riot-powered feature is limited on the server to the emails in `RIOT_TESTERS` (docs/technical-spec.md, "Riot access"); the public site only shows lessons, quizzes, cheat sheet, practice and boards, which use no Riot key. That fits the personal key's "small private community". Still needing Riot approval before opening Riot features to everyone: a production key (with the site, Terms of Service and Privacy Policy in place, item 4), and RSO if we want sign-in with Riot (not used today).

Nice to have now (cheap, recommended):
- A short privacy page now. It doubles as the Art. 14 public notice and carries the contact address.
- Put a retention limit on `LeagueEntries`, e.g. delete rows with `fetchedAt` older than a day on each write. Today they never expire.
- Fix the schema banner and doc wording on Sample tables ("pseudonymous") and on LeagueEntries ("refreshed after an hour, otherwise kept").
- Consider dropping `info.matchId`/`gameId` from `SampleRaw` (`SampleMatch.matchId` still re-links it).

## 5. Recommended manual process (no self-service UI)

1. **Contact:** one email address (e.g. a dedicated inbox) on the privacy page and in the footer. Also check the Riot portal for forwarded deletion lists.
2. **Verify:**
   - Users: ask them to use Settings (self-service). If they cannot, have them email from the sign-in email on their account.
   - Non-users: ask for their Riot ID. Resolve it to a PUUID through `lib/riot` (account-v1 by-riot-id) with **the same key that stored the data**, because PUUIDs are key-scoped. Ask for proof of ownership, e.g. a screenshot of their client profile. An icon or tactician check would need a Riot call `lib/riot` does not have and nobody has checked live, so that check is unconfirmed. Riot lists are trusted as is.
3. **Delete or scrub** (one transaction; run on production and on the Neon preview branch; note backups or point-in-time restore keep old copies until they age out). Outline:
   - User: run `deletePlayer(userId)`, the same path as Settings.
   - `DELETE FROM "LeagueEntries" WHERE puuid = $1;`
   - Match.raw for PUUID `$1`: for each `Match` where `raw->'metadata'->'participants' ? $1`, remove the `puuid` key, `riotIdGameName` and `riotIdTagline` from that player's `info.participants[]` entry, and replace the ID in `metadata.participants` with a placeholder such as `"removed"`. Write a small Prisma script reusing `removePlayerName` and add a PUUID scrub beside it. **Untested:** `allSeats` (lib/matches/lobby.ts:307-317) skips a participant without a string `puuid`. That seat then shows no rank or name lookup but still shows its board. Check the lobby page after scrubbing. Do not scrub a PUUID that is linked to one of our users.
   - The scrub is point-in-time. The next sync by any user who shared a lobby with that player stores their PUUID and board again, and opening that game re-creates their `LeagueEntries` row. Honouring a standing objection needs a suppression list, a code change (open question 6).
   - Sample tables: no PUUIDs to scrub. If the requester insists, delete `SampleMatch` rows by Riot match ID (cascades boards and raw). Their match IDs come from Riot's match list for their PUUID.
4. **Respond:** confirm by email within one month (the EU rule). Keep a one-line log (date, what was deleted) with no player identifiers beyond what is needed.
5. **Privacy page timing:** Riot requires it at production-key application. GDPR Art. 14 and the contact method argue for adding a short one now. Also check whether the Google or Discord sign-in consoles require a privacy-policy URL for the OAuth app (not checked).

## 6. Open questions for the owner

1. The site is publicly reachable while on a development key (personal key pending). Should it be limited to invited testers, e.g. behind Vercel protection, until the production key arrives? **Answered 2026-11-14:** the site stays public; only the Riot-powered features are limited to `RIOT_TESTERS` (section 4, item 5).
2. Which contact email should the privacy page use? **Answered 2026-11-18:** support@learningtft.com, in `config/site.ts` (`CONTACT_EMAIL`).
3. Will the stored PUUIDs still work after moving from the development key to the personal or production key? PUUIDs are tied to the app that owns the key. If they do not, deletion lookups and lobby names break for old matches. Ask Riot or test once the personal key arrives.
4. Should we add a short privacy page now (recommended), or wait for milestone 8? **Done 2026-11-18:** the Privacy Policy is at `/privacy`.
5. Should we add a retention limit for other players' `LeagueEntries` rows and a cap on how long `Match.raw` and Sample tables are kept?
6. Should we add a suppression list (PUUIDs whose data is never stored or looked up again) so a non-user's deletion sticks after later syncs? This is a code change.
