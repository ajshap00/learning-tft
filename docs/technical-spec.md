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
5. **Review and unlocks**: first review, lesson library with locks.
6. **Timeline**: charts and milestones.
7. **Companion**: stage tips page.
8. **Polish and apply**: disclaimer, privacy page, delete account, register product with Riot.

Each milestone ends with working, tested, committed code.

## Privacy basics

- Store only what the features need.
- Show only the linked player's own data. Do not build public profile pages.
- Other players in a match: use for lobby comparison numbers only, do not display their names.
- Provide account deletion from day one.
