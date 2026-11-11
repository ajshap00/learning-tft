# Learning TFT

Learning TFT is a web app that teaches Teamfight Tactics to people who have never played.
It explains the game one small idea at a time, in plain words, with a quick question after each idea.

## What exists today (milestones 1 and 2)

- A landing page that explains what the app is.
- The quick-start tutorial: 8 short lessons, each with a picture and one check question.
- **Link your Riot ID** (`/link`): type your name and tag, confirm the account, save it.
- **Your games** (`/matches`): your recent normal and ranked games with placement, level and
  the stage your game ended at. A button loads new games from Riot (at most once every 2 minutes).

Grades for each game arrive in milestone 3.

## How to run it

1. Install the pieces the app needs (once): `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values:
   - `DATABASE_URL` and `DATABASE_URL_UNPOOLED`: the Neon database addresses (pooled and direct).
   - `RIOT_API_KEY`: from https://developer.riotgames.com. A development key **expires every
     24 hours**; when it does, the app says "The app's connection to Riot has expired". Paste a
     fresh key into `.env.local` and restart `npm run dev`.
3. Create the database tables (once, and again after the schema changes): `npx prisma migrate deploy`
4. Start the app: `npm run dev`
5. Open http://localhost:3000 in your browser, or go straight to http://localhost:3000/link.

## Other commands

- `npm test`: run the automatic tests.
- `npm run typecheck`: check the code for type mistakes.
- `npm run lint`: check the code style.
- `npm run build`: build the app the way it will run in production.
- `npm run fetch-set-data -- 18`: download the game data (units, traits, items, modes) for set 18
  from Riot's Data Dragon into `data/sets/18/`. Run it with the new number when a new set starts.

## Where things live

- Lesson text: `content/lessons`
- Game numbers (health, gold, costs): `data/rules.json`
- Downloaded set data: `data/sets/{set}`
- Riot API client, rate limiter and errors: `lib/riot`
- Match sync and the match list: `lib/matches`
- Database tables: `prisma/schema.prisma`
- Limits and settings (rate limits, sync cooldown, which modes count as standard): `config/`
- Design rules: `docs/design-system.md`
- Plans and specs: `docs/`

## Privacy notes

- The Riot key stays on the server and is never sent to the browser.
- When a game is saved, the other seven players' Riot IDs are removed. Their numbers are kept
  for comparing you with your lobby later; their names are never shown.
- Until accounts arrive (milestone 4), the app remembers you with a cookie. Clearing cookies
  means linking your Riot ID again; saved games are reused.

Learning TFT isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
