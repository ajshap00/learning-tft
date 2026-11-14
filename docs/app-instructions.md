# LEARNING TFT PROJECT — App Instructions

## Goal

Build an app that teaches a brand-new player how to play Teamfight Tactics (TFT) from day 1, then keeps coaching them as they improve. The app links to the player's Riot account, reviews their real games, and turns that data into lessons, per-game ratings, and a progress timeline.

## Target user

Someone who has never played TFT, or has played only a few games. Assume no knowledge of auto-battlers. Use plain language and define every game term the first time it appears.

## User journey

### 1. Create an account
- Sign up with email and password (or a social login).
- Store profile, lesson progress, and linked Riot account.

### 2. Link Riot account
- Player connects their Riot account so the app can read their past TFT games.
- Version 1: player types their Riot ID (name#tag). The app looks up their PUUID and pulls match history.
- Later version: proper "Sign in with Riot" (RSO). This needs a production API key approved by Riot.
- If the player has no games yet, skip analysis and go straight to the tutorial.

### 3. Quick-start tutorial (basics only)
Short, interactive, about 10 minutes. Does not go in depth. Covers:
- What TFT is and how you win (last player standing; a top 4 finish is a good game)
- Rounds and stages, the shared carousel
- Gold, interest, and the shop
- Buying units and upgrading them (3 copies make a 2-star)
- Traits and why matching units matters
- Items: components and combining them
- Levelling up versus rerolling
- Board positioning: frontline and backline

Each topic is one short screen with a visual and a one-question check.

### 4. Guided practice games
- The app encourages the player to play 3 to 5 games on their own.
- Optional guidance pop-ups appear at the important stages of the game. The player can turn them on or off at any time.
- Pop-ups are general, stage-based reminders, for example: "Stage 2: try to hold gold in multiples of 10 for interest." or "Stage 3-2: check whether your items are on your strongest unit."
- Pop-ups must NOT read the live game and tell the player what to buy, sell, or build. See "Riot rules" below.

### 5. First review
- After the practice games, the app pulls the match data and points out 2 or 3 areas to improve.
- Keep feedback specific and kind. Tie each point to a game the player actually played, and link it to the matching lesson.
- Example areas: economy, levelling tempo, item use, trait building, board strength, final placement consistency.

### 6. Advanced tutorials unlock
After the first review, unlock in-depth lessons, such as:
- Economy strategies (win streak, loss streak, fast 8, slow roll)
- Item slamming versus holding for best-in-slot
- Augment selection
- Scouting and positioning against specific threats
- Flexing between compositions and reading the lobby
- Current set mechanics and meta comps

Recommend lessons based on the player's weakest areas.

### 7. Game ratings
- Every game gets an overall rating plus a sub-score per skill area.
- Show a short written summary: what went well, what to fix next game.
- Be honest about what the data can and cannot show (see "Data limits").

### 8. Progress timeline
- A timeline showing overall rating and each skill area over time.
- Show average placement, top-4 rate, and rank changes.
- Mark milestones (first win, first top 4 streak, lessons completed).

## Riot rules that shape the design

The app must follow Riot's developer policies, or Riot can refuse or revoke API access.

- Allowed and encouraged: tools that help players improve over time, pre-game best practices, and post-game analysis.
- Allowed: in-game overlays that show static information available before the game starts.
- Not allowed: real-time information that changes based on the live game, anything that tells the player which decision to make during a game, and scouting opponents for the player.
- Because of this, in-game pop-ups in step 4 must be fixed, pre-written tips triggered by stage or timer, not by the player's board, gold, or shop.
- Riot Sign On (RSO) is only available with a production API key. The product must be registered and approved in the Riot Developer Portal.
- The product needs a free tier. No betting or gambling features.
- Never put the API key in client code. All Riot API calls go through the app's own server.
- Re-read the TFT policy page before building each Riot-facing feature, since policies change: https://developer.riotgames.com/docs/tft

## Data limits

The Riot match API returns end-of-game data: placement, final level, last round reached, final board, items, traits, augments, gold left, damage dealt. It does not give a round-by-round record of every decision. So:
- Ratings in version 1 are based on end-of-game results and trends across games.
- Round-by-round feedback (for example, "you broke interest on 3-1") is not possible from the match API alone. Treat it as a later idea, and only if it can be done within Riot's rules.
- Set data (units, traits, items) changes every set and patch. Keep it in data files that are easy to update, not hard-coded.

## Build order

1. **Prototype**: quick-start tutorial only, no accounts. Test whether the lessons make sense to a new player.
2. **Riot data**: Riot ID lookup, match history pull, first review screen. Uses a personal API key.
3. **Accounts and progress**: sign-up, saved lesson progress, linked Riot ID.
4. **Ratings and timeline**: per-game rating, skill sub-scores, progress chart.
5. **Advanced tutorials**: unlocked lessons with recommendations.
6. **Guided-game pop-ups**: static stage tips, built last because they carry the most policy risk.
7. **Production key and RSO**: apply to Riot once the prototype shows the use case.

## Suggested tech (can change)

- Web app first (works on desktop and phone): React front end, Node back end, Postgres database.
- Server-side Riot API client with rate-limit handling and caching of match data.
- A desktop companion is only needed for the in-game pop-ups, and can wait.

## Tone and content rules

- Teach, do not overwhelm. One idea per screen.
- Encouraging and specific. Never mock a bad game.
- Always explain why an action is good, not just what to do.
- Include the standard disclaimer that the app is not endorsed by Riot Games.

## Open questions

- Web only, or desktop app too (needed for in-game pop-ups)?
- Which regions to support first?
- How should the rating be weighted across skill areas?
- Free only, or free tier plus paid extras?
