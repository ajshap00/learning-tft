# Learning TFT

Learning TFT is a web app that teaches Teamfight Tactics to people who have never played.
It explains the game one small idea at a time, in plain words, with a quick question after each idea.

## What exists today (milestone 1)

- A landing page that explains what the app is.
- The quick-start tutorial: 8 short lessons, each with a picture and one check question.

## How to run it

1. Install the pieces the app needs (once): `npm install`
2. Start the app: `npm run dev`
3. Open http://localhost:3000 in your browser.

## Other commands

- `npm test`: run the automatic tests.
- `npm run typecheck`: check the code for type mistakes.
- `npm run lint`: check the code style.
- `npm run build`: build the app the way it will run in production.

## Where things live

- Lesson text: `content/lessons`
- Game numbers (health, gold, costs): `data/rules.json`
- Design rules: `docs/design-system.md`
- Plans and specs: `docs/`

Learning TFT isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
