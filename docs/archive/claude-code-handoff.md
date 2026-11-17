# Claude Code Handoff

## Before opening Claude Code (you do these)

1. Install Node.js (LTS) and Git.
2. Create a free GitHub account and an empty repository named `learning-tft`.
3. Create a Riot developer account at https://developer.riotgames.com and copy the development API key. It expires every 24 hours, so regenerate it each day you work.
4. Play or find one TFT account with recent games to test with (your own Riot ID works).
5. Create a free Postgres database (Neon or Supabase) and copy its connection string. Needed from milestone 2.

## Files to put in the repository first

Copy these project docs into a `/docs` folder in the repository:
- `app-instructions.md`
- `technical-spec.md`
- `riot-api-reference.md`
- `rating-spec.md`
- `lesson-content.md`

Then save the text below as `CLAUDE.md` in the repository root. Claude Code reads it at the start of every session.

## CLAUDE.md

```markdown
# Learning TFT

Web app that teaches Teamfight Tactics from day 1: quick tutorial, practice games with optional static stage tips, post-game coaching grades from Riot match data, advanced lessons, progress timeline.

## Read first
- docs/technical-spec.md — stack, layout, data model, routes, milestones. Source of truth.
- docs/riot-api-reference.md — endpoints, limits, policy rules.
- docs/rating-spec.md — grading formulas and test cases.
- docs/lesson-content.md — lesson and tip text.

## Stack
Next.js App Router, TypeScript, Prisma + PostgreSQL, Auth.js, Tailwind, Recharts, Vitest, Playwright.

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

## Commands
- npm run dev — start locally
- npm test — unit tests
- npm run typecheck
- npm run fetch-set-data — download current set data
```

## Kickoff prompt (paste into Claude Code for the first session)

```
Read CLAUDE.md and everything in /docs. Then build milestone 1 from docs/technical-spec.md:

- Set up the Next.js + TypeScript + Tailwind project with the folder layout in the spec.
- Create the lesson file format and add the 8 quick-start lessons from docs/lesson-content.md. Put the game numbers in data/rules.json.
- Build the landing page and the lesson player: one lesson per screen, check question, progress dots, finish screen.
- Use simple placeholder visuals for now.
- Add Vitest and one test for the lesson loader.

Before writing code, show me your plan and list anything in the docs that is unclear or contradictory. When done, tell me how to run it and what to look at.
```

## Prompts for later milestones

- Milestone 2: "Build milestone 2. Start by calling the three Riot endpoints with my development key for Riot ID {name#tag} and compare the real responses with docs/riot-api-reference.md. Report differences before building."
- Milestone 3: "Build milestone 3. Write the test cases in docs/rating-spec.md first, then the rating functions, then the match detail screen."
- Milestones 4 to 8: "Build milestone N from docs/technical-spec.md. Show the plan first."

## When to come back to the project chat

- A decision in `technical-spec.md` needs to change.
- Lesson wording, new lessons, or tip text.
- Tuning rating thresholds after real games are stored.
- New set launches (Set 19 is scheduled for 2026-12-01): review lessons and tips for rule changes.
- Writing the Riot production key application.

Update the project doc first, then copy it into `/docs` in the repository.
