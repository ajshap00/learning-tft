# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
People who have never played Teamfight Tactics (TFT), or have only just started. They are often nervous about a complex strategy game. They use the app on a laptop or phone: the tutorial and stage tips on a phone held beside the game, match review and progress on a desktop after playing.

## Product Purpose
Teach TFT from day 1: a 10-minute quick-start tutorial, practice games with optional static stage tips, advanced lessons, quizzes, a cheat sheet and recommended boards, open to everyone. Riot-powered coaching (a private coaching grade for each finished game from Riot match data, and a progress timeline) is for invited testers for now. Success: a beginner understands how a game works and plays; an invited tester also sees one specific thing to improve after each game.

## Positioning
Built for complete beginners, not ranked grinders: one idea per screen, every game word explained where it appears, and feedback after a game that is kind, specific, tied to a real number from that game, and linked to a lesson.

## Operating Context
- Riot-powered coaching is for invited testers: only signed-in accounts on the server's tester list can link a Riot ID (typed name#tag), sync finished games and see grades. Everyone else sees a short notice in their place. The app never reads a live game.
- Stage tips are static text the player taps through on a second screen.
- Match detail and the timeline are read after a game, usually on desktop.

## Capabilities and Constraints
- Riot policy: nothing may read live game state or tell the player what to do during a game.
- The per-game score is a private "coaching grade" (letter first, number second). Never called rank, rating, MMR or ELO. No leaderboards or comparing players.
- Other players in a match are used only for lobby comparison numbers; their names are never shown.
- Unit and item pictures from Riot's official Data Dragon, used to identify things in match history. The one addition: square unit portraits for the board pictures are downloaded from CommunityDragon (the public mirror of the game's files) by `npm run fetch-set-data` and served by this site.
- No set-specific names in code; units, traits and items load from downloaded set data.
- The interface must not resemble TFT or the Riot client. One exception (owner, 2026-11-12): pictures inside lessons and the cheat sheet show the game as it looks (hex board, shop, trait list, cost colours) with real units, so beginners recognise it. They are labelled as pictures and built from set data; the site's own screens, menus and buttons stay our own look.
- Free. No account is needed: a guest's progress stays in that browser. Signing in with Google or Discord keeps lessons and quiz grades on any device (and, for invited testers, the Riot ID and games); Settings can sign out everywhere or delete the account.

## Brand Commitments
Name: Learning TFT. Voice: plain words, calm and encouraging; never "bad" or "wrong", say "next time, try". "Not endorsed by Riot Games" notice in the footer.

## Evidence on Hand
Real lesson text (content/lessons), real match data for the owner's own games. No testimonials, user counts or press exist; do not invent any.

## Product Principles
1. One idea per screen, one main action per screen.
2. Explain every game term where it first appears.
3. Start feedback with something that went well; give one fix with its number and a lesson.
4. Motion is a reward, used sparingly and never looping.
5. Stay inside Riot's rules: after-game data only, private grades.

## Accessibility & Inclusion
Beginners of any background: large type (18px body), high contrast, 48px tap targets, never colour alone (always icon or word too), reduced-motion respected, keyboard usable.
