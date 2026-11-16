# Learning TFT

Learning TFT is a web app that teaches Teamfight Tactics to people who have never played.
It explains the game one small idea at a time, in plain words, with a quick question after each idea.

## What exists today (milestones 1 to 3)

The look is "Studio Board", a game-show world at night on a near-black, graph-paper ground with
four bright accents (`docs/design-system.md`).

- A landing page laid out as a game-show board of lessons.
- **Lessons** (`/lessons/quick-start`): a board of 9 short lessons you can open in any order. Each
  lesson walks you through in short steps: the idea with an interactive visual (play rounds, drag
  gold, buy copies of a real unit, combine real item parts, move units), then **Try it**: a practice
  round of the game screen with a coach beside it giving one small task at a time (with a "Show me
  how" hint), then three check questions. A fourth tab, "Read more", keeps the "In a real game" tips
  and the common beginner mistake. A strip of numbered chips jumps to any lesson. Progress is saved
  on this device.
- **Next steps** (`/lessons/next-steps`): a second track of 7 lessons for after your first games
  (scouting and pivoting, unit classes, who gets the item, front or back line, augments, shop odds
  with the real table, easy boards to start with). Every lesson now ends with 3 check questions,
  one at a time.
- **Quizzes** (`/quizzes`): five questions at a time about moments from a game (what two item parts
  make, who should hold an item, which unit switches a trait on, buy experience or refresh or save,
  how much gold you can spend and keep your interest), built from the set's data. A **gradebook**
  on paper keeps a letter per subject from your recent answers, on this device only. Quiz grades
  are separate from the coaching grade on games.
- **Cheat sheet** (`/cheat-sheet`): a picture of the game screen drawn with real units (pick a part
  to see what it is for; item storage sits under the traits, as in the game; switch to "Practice
  round" to buy, sell, reroll, buy experience, move units and give items yourself; a short note
  under it lists which rules the practice round simplifies), every item recipe
  (pick a part to see what it makes), traits with how many units switch them on and their units as
  portraits (pick a trait to grey out every unit without it), and every unit by cost, one tile per
  unit with a sharp square portrait (forms of one unit share a tile).
- Everywhere a unit, trait or item is pictured (cheat sheet, lessons, a game's final team, the games
  list), pointing at it shows the same card: a unit's cost, traits and ability, what a trait does and
  which units have it, or what an item is made from and what it does. All of it comes from one
  catalogue (`lib/sets/catalog.ts`).
- **Sign in** (`/sign-in`, optional): Google or Discord. The first sign-in makes your account and
  moves this browser's lessons, quiz grades, Riot ID and games into it. The header's Account menu
  has Profile, Settings and Sign out.
- **Link your Riot ID** (`/link`): type your name and tag, confirm the account, save it.
- **Your games** (`/matches`): a paper student card with your tactician picture (from your last
  saved game), Riot ID, last game date and games graded, next to a small report card of your recent games (six subjects, one per
  lesson, graded in red pen; "Read the full report" opens a write-up of each subject from your own
  numbers, with one thing to practise), then your normal
  and ranked games as picture cards with placement, a private **coaching grade** (S, A, B, C or D)
  and the subject to try next. A button loads new games from Riot (at most once every
  2 minutes).
- **Game details** (`/matches/<game>`): placement, then the game marked like a test paper: the
  coaching grade circled in red (with a note that your place isn't part of it), the six subjects behind it (Gold, Levelling, Upgrades, Items,
  Positioning, Scouting) as numbered questions with a grade each, and the teacher's comments (one
  thing that went well, one thing to try, a lesson button), what the grade can't see, and the
  whole lobby: all 8 players in finishing order with their final units and items, your row marked.

The coaching grade (version 3) is built only from end-of-game data (`docs/rating-spec.md`). It is private to
you and is never called a rank. Its numbers are first guesses in `config/rating.ts`; plan a tuning
pass once 50 or more of your games are stored. After changing a number (or a summary sentence),
raise `RATING_CONFIG_VERSION` in the same file and every stored game is re-graded the next time
you open your games.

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
- `npm run check-pages`: with `npm run dev` running, open every page (lessons included) and fail if
  one shows a server error inside the page, which a working status code can hide. Set `LTFT_GUEST`
  to a guest player id to include the games pages.
- `npx impeccable install --no-hooks --providers=claude --scope=project -y`: restore the
  impeccable design-review tool (its program is not stored in git). Then `/impeccable critique`
  in Claude Code reviews a screen.
- `npm run fetch-set-data -- 18`: download the game data (units, traits, items, modes) for set 18
  from Riot's Data Dragon into `data/sets/18/`, plus unit traits, trait breakpoints, item recipes,
  item text and shop odds from CommunityDragon, and `data/companions.json` (tactician names and
  pictures). Run it with the new number when a new set starts.
- `npm run fetch-meta-boards -- 18`: save the boards popular right now (from TFT Academy, MetaTFT and
  tactics.tools, kept when two of the three show them) into `data/sets/18/meta-boards.json` for the
  Recommended boards page (units, stars and items only: where units stand is worked out by our own
  rules in `lib/boards/positioning.ts`, never imported). Run it by hand when a patch lands; raw pages
  are cached in `.cache/`.

## Where things live

- Lesson text: `content/lessons` (tracks in `tracks.json`, Try it tasks in `practice.ts`)
- Quiz makers and gradebook: `lib/quizzes`; authored "level or roll" moments: `content/quizzes`;
  quiz numbers (questions per run, answers counted, letter cutoffs): `config/quiz.ts`
- Game numbers (health, gold, costs): `data/rules.json`
- Downloaded set data: `data/sets/{set}` (Data Dragon files, plus `set-details.json` with unit traits,
  trait breakpoints and item recipes from CommunityDragon)
- Riot API client, rate limiter and errors: `lib/riot`
- Match sync, the match list, game details and storing grades: `lib/matches`
- Coaching grade formulas (pure functions, tested): `lib/rating`
- Coaching grade numbers (thresholds, weights, tables): `config/rating.ts`
- Grade words (area names, letter labels, lesson links, limits): `content/grading`
- Database tables: `prisma/schema.prisma`
- Limits and settings (rate limits, sync cooldown, which modes count as standard): `config/`
- Design rules: `docs/design-system.md`
- Plans and specs: `docs/`

## Privacy notes

- The Riot key stays on the server and is never sent to the browser.
- When a game is saved, the other seven players' Riot IDs are removed. Their numbers are used
  only to compare your final team with the top 4 in that game; their names are never shown.
- Only you can open your games: a game's address shows nothing to anyone else.
- No account is needed. As a guest the app remembers you with a cookie and keeps lessons and quiz
  grades in this browser. Signing in (Google or Discord) moves them, with your Riot ID and games,
  into your account, so they follow you to any device. We keep your email and the provider's ID
  for you, nothing else from Google or Discord.
- Settings (`/settings`) can sign you out on every device or delete your account and everything
  tied to it (guests can delete their data too).

Learning TFT isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
