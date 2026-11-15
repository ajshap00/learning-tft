# First-visit audit: Learning TFT (set 18, patch 18.6)

Date: 2026-11-15. This report merges four read-only audits of the site as a brand-new player meets it:

- design and UX of the home page, lessons, quizzes, profile and account (source tag DC);
- design and UX of the cheat sheet and boards (DR: CS-, B-, G-);
- TFT accuracy and teaching in lessons, replays, practice tasks, glossary and cheat sheet (TL);
- TFT accuracy and teaching in quizzes, boards and coaching-grade text (TQB).

Every item keeps its source tag so a fixer can find the full notes. Facts were checked against `data/sets/18/` (mainly `set-details.json` and `meta-boards.json`), `data/rules.json` and `data/levelling.json`. The four source reports are in the session scratchpad (temporary, may be cleared): `/tmp/claude-1000/-home-ajshap00-learning-tft/464a90c5-5384-440c-b955-9dc715ef1a7c/scratchpad/audit/`. This report is written to stand on its own without them. Where the source auditor could not check a claim, this report says "unsure".

**Severity:** Critical 0. Nothing is broken outright, and no single wrong fact sits at the center of what a lesson teaches. The worst problems are rules that disagree with each other, one button that deletes progress, and wrong data on the boards page. Those are High.

**Counts (report items):** Critical 0 · High 9 · Medium 60 · Low 54, plus 1 item already decided by the owner (L-56). Some Low items bundle several small source findings.

---

## 1. First impressions

A new player sees a bright, confident quiz-show page. "Learn TFT. Play smarter." and a pink "Start learning" button make the next step obvious, and the site feels polished and fun. Nothing on the first screen says it is for complete beginners or that TFT means Teamfight Tactics, so a nervous newcomer may wonder if it is for them; the reassurance ("Built for new players") sits near the bottom of a 5,800px page. The first thing they are asked to do is a quiz about combining Negatron Cloak and Tear of the Goddess, so they start by guessing at words they have never seen. Scrolling on, four numbered steps, a real lesson card and a playable board make the path clear, though a whole step and the biggest graphic sell a coaching grade only invited testers can use.

---

## 2. Top 10 highest-impact improvements

1. **Make the spending rules agree** (High). The Advanced 1 picture, Advanced 4-5 keys, two "keep spending" pictures and a Fundamentals quiz give different moves for the same moment. Fix: one rule set that names the real deciding facts (stage, streak, level pace). L-2, L-4, L-5, L-6.
2. **Stop teaching losing on purpose** (High). The Intermediate Augments replay treats winning as a risk, and the glossary's "sac a stage" links to the lesson that says "never lose on purpose". Fix: "save and accept some losses"; re-link the glossary entry. L-3.
3. **Make "Start again" safe** (High). One tap on the done page wipes a level in the browser and the account, with no confirm, and the page says "You are ready to play" at 0 lessons. Fix: a not-yet state like `/final`, plus a confirm. L-1.
4. **Boards: stop calling a tank the "Carry"** (High). Malphite and Hecarim boards; "Karma holds items until you find Malphite" is false. Fix: the unit with the most damage items is the Carry. B-1.
5. **Boards: show every active trait** (High). Nine boards hide traits such as Vanguard 2 because the list is cut at 8. Fix: never cut an active trait. B-2.
6. **Boards: fix "Five or more rivals"** (High). The walk-away line on Hecarim and Tristana needs six players on one 3-cost unit. Fix: reroll boards target 3 stars ("Another player contests…"). B-3.
7. **Cheat sheet: lookups first** (High). Recipes, units and traits sit below a 1,200px picture and a prose block on a 16,700px page. Fix: reorder and clamp trait text. C-1.
8. **Board tiles: readable text over art** (High, also on the home page). The "Elderwood Emblem" badge is about 2:1 and cut off on phones; names drop to 1.6:1. Fix: solid badge ground, stronger fade. B-4, B-5.
9. **Fix wrong game facts in lesson situations** (Medium). "1-cost copies are most common at level 5", "5-cost carry… big roll at 8", "3-5… Stage 4 starts next round", a carousel at 5-1. Fix: the corrections in section 4. L-7 to L-10, L-51.
10. **Explain wrong answers in lesson Quick checks** (Medium). They only say "Not quite… Look back at the cards", while quizzes say why. Fix: reuse the quiz's "Why not your pick" line. L-11.

---

## 3. Full list by page

Format: **Severity · Type · Source**, then Where, Problem, Why it matters, Fix. Items are sorted by severity inside each group.

### Global / Navigation

#### G-1. Each level has three or four names
- Medium · UX · DC-1
- Where: lessons hub, track pages, done pages, quiz hub, profile, home page step 1.
- Problem: One level is "Fundamentals", "Learn the basics" and the URL `quick-start`. Home page rows say "Fundamentals · How TFT works". The done page button says "Next: See how it fits together", not "Next: Intermediate". Page titles use the track title ("Make the right call · Learning TFT") while the h1 says "Lessons".
- Why it matters: A beginner can't tell that "See how it fits together" and "Intermediate" are the same place.
- Fix: Use the level name ("Intermediate") in all navigation and buttons. Keep the track title as a subtitle only. Page title: "Intermediate lessons · Learning TFT".

#### G-2. Faces with no visible name have no accessible name either
- Medium · Accessibility · DR G-1
- Where: all 405 cheat-sheet images use `alt=""`. The problem cases are trait member faces (C-5), the "Best on" faces in item cards (C-7) and the board positioning hexes (B-10).
- Problem: `alt=""` is right where the name is printed next to the image. A face with no visible name relies on a `title` or an aria-label elsewhere.
- Why it matters: Screen-reader users hear empty list items, and touch users can't hover for the name.
- Fix: Rule of thumb: any face without a visible name gets `alt={name}`.

#### G-3. Small text carries key facts
- Low · Design / Responsive · DR G-2 (see also L-15, B-18)
- Where: item names under icons in the board panel, trait ladders "2 › 4 › 6", tile difficulty lines (11–12px).
- Problem: Key facts are set at 11–12px in cream on dark, for a beginner audience.
- Why it matters: The facts a beginner most needs are the hardest to read.
- Fix: Use 13px as the minimum for text that carries information.

#### G-4. Level accent colors clash with fixed color meanings
- Low · Design · DC-3
- Where: Advanced level (orange `retry`), quiz hub buttons, mobile menu.
- Problem: design-system.md fixes orange as "try again / common mistakes" and solid yellow as "the next step". Advanced uses the same orange as "Tried" and "Not quite" for its title, badge and quiz button. Solid yellow also fills the Fundamentals "Start a mixed quiz" button and the current mobile menu item. Intermediate gets a third button style.
- Why it matters: The color meanings get muddied, though every use also has a word.
- Fix: Keep level accents to title text, badges and textures. Give quiz start buttons one secondary style with a level-colored icon or edge. Mark the current menu item with a ring, not a yellow fill.

#### G-5. "Profile" sits between the learning items
- Low · UX · DC-4
- Where: header nav "Lessons · Profile · Quizzes · Cheat sheet · Boards".
- Problem: Profile splits the learning tools, and a guest doesn't expect to have a profile.
- Why it matters: The nav reads oddly on the first visit.
- Fix: Order the nav "Lessons · Quizzes · Cheat sheet · Boards · Profile". Or rename Profile to "Progress", matching the page's own subtitle "Your progress through the lessons and quizzes".

#### G-6. The footer's only link goes to the sign-in page
- Low · UX · DC-5
- Where: footer on every page.
- Problem: The only link is "Your data", which goes to `/sign-in#your-data`. There are no lessons or quizzes links and no privacy entry.
- Why it matters: Someone looking for privacy information lands on a sign-in form.
- Fix: Add a short link row (Lessons, Quizzes, Cheat sheet, Boards). Point "Your data" at a page or anchor that isn't the sign-in form.

#### G-7. The 404 page is misaligned and has no skip link
- Low · Design / Accessibility · DC-6
- Where: `/nope`, `/lessons/nope/x`.
- Problem: Content starts at x=368 while the header starts at 176. It is the only page with no "Skip to content" link. The only action is "Go to the home page", even under `/lessons/…`.
- Why it matters: The page looks broken, and a lost learner gets no route back to the lessons.
- Fix: Use the standard container and keep the SkipLink. Add "Go to the lessons" when the path starts with `/lessons`.

#### G-8. Content width changes from page to page
- Low · Design · DC-7
- Where: at 1440px, lessons and quizzes run 176–1264, profile 208–1232, sign-in and 404 368–1072.
- Problem: The left edge jumps when you switch tabs in the nav.
- Why it matters: The jump makes the site feel less solid.
- Fix: Align every page header's left edge with the logo, even when the body column is narrower.

#### G-9. The Bricolage "Q" tail looks like an underline
- Low · Design · DC-8
- Where: nav "Quizzes", the answer "Quicksilver", the eyebrow "LESSONS AND QUIZZES".
- Problem: The long Q tail sits under "Qu". At nav size it looks like the active-item underline bar.
- Why it matters: It can look as if the Quizzes item is active.
- Fix: Accept it, or use the font's alternate Q in the nav and small labels.

#### G-10. The mobile menu stays open when focus leaves it
- Low · Accessibility / Responsive · DC (mobile menu note)
- Where: header menu at 375 and 768.
- Problem: Tabbing past the last item moves focus into the page behind the open menu. At 768, "Menu" floats in the middle while "Sign in" sits at the far right.
- Why it matters: Keyboard users end up behind an open overlay.
- Fix: Close the menu on focus-out, and align the Menu button with the other header items.

#### G-11. Nothing is stamped as checked for patch 18.6
- Low · Content accuracy (process) · TL-P2, TQB-18
- Where: every `content/lessons/**/*.json` and replay file, `content/quizzes/final/*.json` and `content/quizzes/level-or-roll.json` have `"patch": null, "scope": "unverified"`.
- Problem: `npm run review-content` lists 62 of 81 files as never checked. The visible patch labels are consistent across the site ("Set 18 · patch 18.6"). "18.1" appears only in the labeled "Not confirmed" notes.
- Why it matters: The permanent warnings hide content that really is stale.
- Fix: Stamp the files verified for 18.6 once the fixes in this report land.

### Homepage

#### H-1. The hero doesn't say who the site is for, or what TFT is
- Medium · UX / Content · DC-9
- Where: hero h1 "Learn TFT. Play smarter." and subhead.
- Problem: "Built for new players" and "Everyone loses while they learn" appear only near the bottom. "Teamfight Tactics" appears only in the meta description, on no page.
- Why it matters: PRODUCT.md names nervous complete beginners as the audience, and the first screen should reassure them.
- Fix: Use a subhead such as "New to Teamfight Tactics (TFT)? Short lessons take you from your first game to better decisions." Keep "Free, no account needed."

#### H-2. Step 3 and the example report card sell a feature most visitors can't use
- Medium · UX · DC-11
- Where: home page "3 Play and improve" and the "Test results" example.
- Problem: A full step and the largest graphic sell the coaching grade, then say "For invited testers… for now".
- Why it matters: A first-time visitor can't get the thing the page sells hardest.
- Fix: Lead step 3 with what everyone can do, for example "Plan your first game" with the lesson 9 checklist. Shrink the coaching example to a small "Coming for testers" aside. This touches product messaging, so it is also in "Needs the owner's call".

#### H-3. The hero quiz tests before it teaches
- Low · Teaching quality · DC-10
- Where: hero card "Try a question · Items quiz".
- Problem: "Your two components are Negatron Cloak and Tear of the Goddess. What can you make?" When the answer opens, the card grows from 440px to about 700px and recenters, so the heading jumps.
- Why it matters: The first thing a day-1 player does is guess.
- Fix: Use a question a newcomer can reason out (for example "8 players start. Who wins?"), or label it "Take a guess, no experience needed". Pin the card's top edge so it grows downward only.

#### H-4. "Open the practice round there" is a 19px-tall link
- Low · Accessibility · DC-12
- Where: under the home page practice round.
- Problem: The tap target is 19px tall.
- Why it matters: It is hard to hit on a phone.
- Fix: Use `min-h-12 inline-flex`, like the other links.

The home page "Boards to aim for" tiles use the same `CompCard` as `/boards`. Board tile contrast (B-4, B-5) and the small focusable faces (B-13) apply here too.

### Lessons

The arithmetic in the lessons is excellent: every XP cost, reroll count, interest step, streak payout, pool count and loss-damage sum tied to a situation checks out. The problems are rules that disagree, rules stated as absolutes, and a handful of wrong facts in situation text.

#### L-1. "Start again" wipes a level with one tap, and the done page shows to people who haven't finished
- High · UX · DC-14
- Where: `/lessons/<track>/done` (for example `/lessons/quick-start/done`); `components/lesson/FinishSummary.tsx` `StartAgainButton` (calls `forgetLessonsOnServer`, then `resetProgress`).
- Problem: With 0 lessons done, the page still says "Learn the basics complete: You are ready to play" and offers "Start again". With 2 lessons done, pressing "Start again" reset Fundamentals to "Not started · 9 lessons" at once. There is no confirm and no undo. When signed in, the account's copy is deleted too.
- Why it matters: One misplaced tap destroys a guest's only copy of their progress, or a signed-in user's saved copy. The celebration can also be reached by URL or the Back button without doing the work.
- Fix: When the track isn't finished, show the not-yet state that `/final` uses ("9 lessons to go" + Continue). Make "Start again" a quiet text button with a confirm step: "Clear your 9 finished lessons? This can't be undone."

#### L-2. Reroll boards follow two different rules
- High · Teaching quality · TL-B-H1
- Where: `lib/lessons/spend-or-save.ts:135` and `:113` (the Advanced lesson 1 picture); `content/lessons/decisions/05-streak-or-stabilise.json:201`; `content/lessons/replays/decisions/05-streak-or-stabilise.json:41`, `:59`; `replays/decisions/04-roll-down-or-save.json:59`, `:64`; `replays/decisions/01-spend-or-save.json:201`, `:341`.
- Problem: For a reroll board above low health, the lesson 1 picture ignores health, streak and stage. It always says slow roll above 50 gold and hold at 50 or below: "Your board stays at its level on purpose, but you hold 50 gold or less, so hold and let your interest build back up." The answer keys say otherwise for the same inputs:
  - Lesson 5 scenario 0 keys "Roll a few times for the pairs, then stop", where the picture gives Hold.
  - The lesson 5 replay keys "Roll down" and credits "with medium health and pairs, rolling is the move". Replay 1 says medium health keeps "the same slow roll".
  - The real deciding facts are the win streak and the stage (3-5 is the end of a 2-cost board's window), but the text credits health or pairs.
- Why it matters: The interactive picture and the practice keys give opposite moves for one moment, so the learner can't form a stable rule.
- Fix: In `spend-or-save.ts`, let a long win streak with pairs on a reroll board give "roll a little". In replay 5 why[1], give the timing reason: "Late in stage 3 with your carry still 1-star, this is the end of your plan's window, so roll down now." Replay 4 (`replays/decisions/04:59`, `:64`): change "plan the big roll for level 6" to "plan to roll at level 6", and `changes[0]` to "Roll there: slow roll the gold above 50 at high health, or roll down if your health is low." Replay 1 (`replays/decisions/01:201`): add "unless it's late in stage 3 and your carry is still 1-star: then roll for the pairs before stage 4."

#### L-3. The Augments replay teaches losing on purpose
- High · Teaching quality · TL-E1, TL-M5
- Where: `content/lessons/replays/next-steps/augments.json:15`, `:37`, `:48`, `:54`, `:62` (situation "The first augment on a saving plan"); glossary `content/glossary.json:838-844` ("sac a stage", `lessonId` "streaks").
- Problem: The setup says "You've decided to save gold and take a loss streak through stage 2, then spend at stage 3." The combat card's risk is "you may win rounds you meant to lose and break your streak." The Streaks lesson says "Play your strongest board and never lose on purpose" (`next-steps/03-streaks.json:65`), and its replay says "Losing on purpose is never the answer." The glossary defines "sac a stage" as "Accepting losses for a whole stage on purpose…", and its "Learn it" link opens that same Streaks lesson.
- Why it matters: A beginner gets opposite rules one lesson apart.
- Fix: Keep economy as the answer and saving as the reason; remove only the intent to lose:
  - Setup: "You've decided to save gold through stages 2 and 3 and accept some losses while you do, then spend around 4-1."
  - Risk: "It gives a weak opening only a small boost, so you'd still lose some stage 2 fights, and it adds nothing to the gold you're saving."
  - Matters: "Your plan is to save and accept some losses, so a card that adds gold builds on it."
  - Adjust `changes[1]` to match.
  - Glossary: drop the `lessonId`, or add "Guides use the word; this site teaches playing your strongest board and taking the streak gold if you lose anyway."
  - "Around 4-1" matches the Streaks lesson's deadline and the owner's stage 4 roll. TL's suggested "then spend at stage 3" would clash with both (see Q-8).

#### L-4. Two pictures say "keep spending" on a win streak; the lessons say spend a little
- Medium · Teaching quality · TL-M4, TL-B-M2
- Where: `components/lesson/visuals/StreakTrack.tsx:27` (Intermediate "Win streaks and loss streaks"); `lib/lessons/opening-check.ts:44`, `:68`, `:69` (Advanced 3).
- Problem: The pictures say "Keep spending to stay the strongest.", "…so keep spending to win them." and "You keep spending gold to stay ahead." The lesson cards say "spend a little only where it helps, like a roll or two for a pair, and keep saving for your levels". The Streaks check marks "Roll down so the streak can't end" wrong.
- Why it matters: The picture teaches the overspend that the quiz punishes.
- Fix:
  - StreakTrack: "Level on time and spend a little only where it keeps you winning."
  - opening-check `:68`: "…so play for wins: a roll or two for a pair when it keeps you ahead, and keep saving toward your levels."
  - `:69`: "Spend a little where it keeps you winning."
  - `:44`: "A little gold each round on upgrades that keep you ahead."

#### L-5. "Don't spend below 50" clashes with the same lesson's quiz answer
- Medium · Teaching quality · TL-M1
- Where: `content/lessons/quick-start/07-level-or-reroll.json:63` (card "A beginner rule") vs `:140` (Quick check 3).
- Problem: The card says "Once you've saved 50 gold, try not to spend below it before your big roll-down." Check 3 ("It's 3-5, you're level 6 with 56 gold…") marks "Experience, to reach level 7 on pace" correct. Level 7 takes 36 XP, so that answer means dropping well below 50.
- Why it matters: The quiz rewards breaking the rule the learner just read.
- Fix: Give the XP in the question ("level 6 with 32/36 experience"), or soften the card to "try not to spend below 50, except to level on pace", as first-game-plan already says.

#### L-6. Fast-8 board at 3-5, level 6, gold over 50: "keep saving" vs "buy XP toward 7"
- Medium · Teaching quality · TL-B-M8
- Where: `content/lessons/replays/decisions/05-streak-or-stabilise.json:69` (`changes[1]`); `replays/decisions/04-roll-down-or-save.json:387` (checks 2.1); vs `decisions/01-spend-or-save.json:185`, `:193` and `quick-start/07-level-or-reroll.json:140`.
- Problem: Replay 5 says "Keep saving until 4-1 and then level and roll". Lesson 1 and Fundamentals key "Put the gold above 50 into experience toward level 7" for the same stage, level and health band. Replay 4's correct answer skips level 7, which `data/levelling.json` puts at 3-5 or 4-1.
- Why it matters: Two Advanced lines and a Fundamentals key disagree on a common moment.
- Fix: Replay 5: "Put the gold above 50 toward level 7 on pace, then level to 8 and roll in stage 4." Replay 4: "No: level on pace and save, then roll at 8 in stage 4."

#### L-7. "1-cost copies are most common at level 5"
- Medium · Content accuracy · TL-B-H2 (the sub-auditor rated it High; the lead auditor rated it Medium: a wrong reason, not a wrong move)
- Where: `content/lessons/decisions/01-spend-or-save.json:212`; `replays/decisions/01-spend-or-save.json:330`.
- Problem: "This is a reroll board: its 1-cost copies are most common at level 5, so rolling there is its plan." In set 18 the 1-cost share is 75% at level 3, 55% at level 4 and 45% at level 5.
- Why it matters: It teaches a wrong odds fact as the reason for a plan, against the lesson's own shop-odds picture.
- Fix: "its 1-cost copies are still common at level 5, and level 5 gives enough board slots to win fights while you search." This matches `next-steps/08-shop-odds.json:137`.

#### L-8. A 5-cost carry "does its big roll" at level 8
- Medium · Content accuracy · TL-B-M1
- Where: `content/lessons/decisions/04-roll-down-or-save.json:52`; related `decisions/05-streak-or-stabilise.json:247`, `:278`.
- Problem: "Boards built on a 4-cost or 5-cost carry level first, usually to 8, and do their big roll there." 5-cost units are 3% of the shop at level 8 and 15% at level 9. The lesson's own replay (`replays/decisions/04:103`) says 5-cost boards save for 9.
- Why it matters: It points 5-cost boards at the wrong roll level and contradicts its own replay.
- Fix: "Boards built on a 4-cost carry level first, usually to 8, and do their big roll there (fast 8). Boards built on a 5-cost carry usually go on to 9 before their big roll."

#### L-9. "It's 3-5… Stage 4 starts next round"
- Medium · Content accuracy · TL-F-M6
- Where: `content/lessons/decisions/06-transitions-and-holders.json:143` (`checks[2]`).
- Problem: 3-6 and 3-7 (the monster round) come before 4-1 (`data/rules.json` monsterRound 7).
- Why it matters: An Advanced lesson teaches the wrong stage length.
- Fix: "It's 3-6… Stage 4 starts after the monster round." Or keep 3-5 and say "in two rounds".

#### L-10. A 2-cost reroll board that "stayed at level 7"
- Medium · Content accuracy · TL-B-M7
- Where: `content/lessons/replays/decisions/04-roll-down-or-save.json:153-154`, `:197`, `:207`.
- Problem: "Your 2-cost carry is 3-star… You've stayed at level 7", then "Roll at 7 for its 3-star first, because leveling makes 2-cost units rarer." 2-cost units are 40% at level 6 and 30% at level 7, and the same lesson says 2-cost boards stay at 6.
- Why it matters: The board breaks the plan the lesson just taught.
- Fix: Make the carry a 3-cost unit (40% at level 7), so every line holds. In `changes[1]`, add "with health to spare; at low health, take level 8 first."

#### L-11. Quick check: a wrong answer gets no explanation
- Medium · Teaching quality · DC-16
- Where: every lesson's Quick check.
- Problem: A wrong pick shows "Not quite. That one is marked as tried. Look back at the cards, then pick a different answer." It never says why, and the learner can guess through. The quizzes show "Why not your pick: …" for the same kind of mistake.
- Why it matters: The lesson is where a misconception should be corrected.
- Fix: Reuse the quiz's per-option "why not" line in lesson checks, then let the learner retry.

#### L-12. Health values the damage rules can't produce
- Medium · Content accuracy · TL-A0, TL-B-M6, TL-C-12, TL-E12, TL-F-M7 (sources rate single cases Low to Medium; the pattern is Medium)
- Where:
  - `content/lessons/practice.ts:829`: "you're down to 27 health" at 3-3.
  - `data/sets/18/augment-examples.json:234-239` (low-at-3-2): 34 at 3-2. Shows in Advanced 9 and the augment quiz.
  - `replays/decisions/03-your-opening.json:203`: "It's 2-5 and your health is medium".
  - `replays/next-steps/scouting-and-pivoting.json:20` (48 at 3-5); `shop-odds.json:175` (30 at 4-1); `streaks.json:163` (50 at 4-1).
  - Very unlikely, unsure for set 18: stage 2 tiles of 93, 86 and 92 (`replays/decisions/01:293`, `03:20`, `04:20`); 33 at 3-5, reachable only if unlisted fights were heavy losses (`replays/quick-start/level-or-reroll.json:196`).
- Problem: The site teaches exact loss damage (stage base + 1 per surviving unit), but these moments use health no player can be at by that round. For example, at most about 59 health is lost by 3-3, so 27 is impossible.
- Why it matters: The learners who did the damage math are the ones who will catch it.
- Fix:
  - Raise the values. Suggested: practice 27 → 41 or more, or move the moment later; 34 → about 58-62; the replays per TL-E12 (scouting 58, shop-odds 38-40, streaks 62).
  - Reword the 2-5 check to "you've lost every fight so far and your health is lower than most players'".
  - Add a minimum-reachable-health check by round to the validators (`lib/lessons/scenarios.ts`, `lib/lessons/augment-choice.ts:580`, the practice frames).

#### L-13. Contested 3-cost 3-star with one rival: three different answers
- Medium · Teaching quality · TL-F-M1, TL-F-M2
- Where: `content/lessons/decisions/08-contested-boards.json:36`, `:48`, `:303`; `replays/decisions/08-contested-boards.json:114`, `:353`, `:408-424`.
- Problem:
  - Line 36: one rival means "both of you usually lose".
  - Line 48: it's a problem only with "two or more" rivals.
  - Line 303: "If only one rival held 3 copies: Enough would be left to keep rolling at 7 for the 3-star." But 18 - 2 - 3 = 13 left, and you need 7 while the rival needs 6: all 13.
  - Replay check `:408` says "the copy count decides here" but gives no copy counts. It also marks wrong the 3-cost slow roll that `data/levelling.json` recommends.
- Why it matters: Three rules for the most common contest, and a check that can't be answered from its facts.
- Fix: State one rule that hangs on who is ahead. Line 36: "Two 3-stars of a 3-cost unit would need all 18 copies, so only one of you can get there, and the race drains both. It's still worth it if you hold clearly more copies and roll first." Line 48: "It's a problem when two or more players chase the same cheap 3-star, or when your one rival is ahead or rolling first." Line 303: "If only one rival held 3 copies and wasn't rolling: you'd be ahead in a race for 13, so keep rolling at 7 and scout as you go." In the replay check, give the counts ("10 left, you need 7" vs "6 left, you need 1").

#### L-14. "Beside the tank" and the jumper rule
- Medium · Teaching quality · TL-F-M3
- Where:
  - `content/lessons/decisions/08-contested-boards.json:66`
  - `replays/decisions/08-contested-boards.json:107`
  - `replays/decisions/07-item-calls.json:176`
  - `decisions/07-item-calls.json:119`
  - `decisions/10-late-game-cap-out.json:166`, `:280`, `:285`, `:314`
- Problem: "Move the carry beside the tank" and "Move the carry away from where they landed, beside the tank" (marked correct) read as moving a ranged carry into the front row. Line 08:66 states "keep the carry beside a sturdy unit rather than alone in a corner" with no exception. The replay says the neighbor means "the jumpers are slowed down"; a neighbor doesn't slow a jump. Lesson 10 has the right exception, and lesson 08 leaves it out. How set 18 jumpers pick targets: unsure.
- Why it matters: This answer is the correct option in 6 places, so the absolute version is drilled hard.
- Fix:
  - Write "in the back row, next to a sturdy unit".
  - Add lesson 10's exception to 08:66: "Watch what their jumpers target: if they go for the unit furthest back, put a sturdy unit there instead."
  - Replay `:107`: "…so your other units can turn on the jumpers before they finish it."

#### L-15. Game picture text gets tiny on phones
- Medium · Responsive / Accessibility · DC-22
- Where: Try it practice round at 375 (lesson 1, lesson 3).
- Problem: Shop card names shrink to 7.3px ("Scuttlecrab"), other shop names to 11px, and trait step numbers ("3 › 5 › 7 › 9 › 11") to about 10px.
- Why it matters: Phone is the main device for lessons, and the learner can't read the unit they're asked to buy.
- Fix: Let the shop scroll sideways at narrow widths, or show 3 cards plus "more". Set an 11-12px minimum for names.

#### L-16. Buying "During the fight" is marked wrong (unsure for set 18)
- Medium · Content accuracy · TL-C-1
- Where: `content/lessons/replays/quick-start/game-flow.json:77-84`; main lesson `quick-start/02-game-flow.json` sections[1].lines[0] and recap[1].
- Problem: "When do you buy units and move them around?" The key is "In the planning time…". "During the fight, while you watch it play out" is wrong. The auditor's understanding of the client: you can buy, sell, reroll and buy XP during combat, and only the board is locked. This is not in `data/rules.json`, so it is unsure for set 18.
- Why it matters: If the client rule holds, a half-true distractor teaches beginners to sit idle during fights.
- Fix: Confirm in the client first. If confirmed, ask only about the board: "When can you move units on your board?" Key: "Only in the planning time; once the fight starts your board is locked (you can still shop and use your bench)." Adjust the lesson line to match.

#### L-17. A 1-cost reroll board slow-rolls at 4-2, and its level changes between situation and check
- Medium · Teaching quality · TL-C-2
- Where: `content/lessons/replays/quick-start/level-or-reroll.json:14-43` (4-2, level 6) and `:81-88` (4-2, level 5).
- Problem: The key is "Roll only the gold above 50" at 4-2, backed by "Your health is high, so a loss costs you less right now than giving up interest would" (`:40`). A stage 4 loss is about 12-15 health against +1 interest. The 1-cost plan belongs around level 5 in stage 3.
- Why it matters: A beginner will apply the `:40` line as a general rule at stage 4.
- Fix: Move both items to stage 3 (situation 3-2, level 5; check 3-5), and soften `:40` to "you can take a stage 3 loss while your interest keeps paying".

#### L-18. "Roll once or twice" at 42 gold drops interest
- Medium · Teaching quality · TL-C-3
- Where: `content/lessons/replays/quick-start/level-or-reroll.json:237-244`.
- Problem: At 42 gold, two rolls leave 38, so interest falls from +4 to +3. Lesson 3 teaches "spend only the gold above your last full 10".
- Why it matters: The key breaks the site's own gold rule at a save stage.
- Fix: Change the gold to 44, or key "Roll once with the 2 gold above 40, then stop".

#### L-19. Gold practice: "Spend what's above each 10", and the task forces a useless buy
- Medium · Teaching quality · TL-C-4
- Where: `content/lessons/practice.ts:279` (praise), `:246-251` (shop excludes team units), `:276-280` (task and done()).
- Problem: The praise reads "Still on 10 gold. … Spend what's above each 10, and keep the rest." The shop holds only units the team doesn't own, and done() needs a buy.
- Why it matters: Read as a rule, it stops a player ever reaching 50 (against the owner's stage 2-3 model). The task also trains buying units that pair with nothing.
- Fix: Put a copy of a team unit in the shop, with the instruction "Buy the copy and still end on 10 gold or more". Praise: "If you spend, spend only what's above your last full 10, on something your team uses, and keep saving toward 50."

#### L-20. "From stage 5, spend it on upgrades" leaves out leveling
- Medium · Teaching quality · TL-C-5
- Where: `content/lessons/replays/quick-start/first-game-plan.json:77-84`; compare `:220`.
- Problem: At 5-1 with a solid board and 60 gold, the key is "Spend it on upgrades, carry and main tank first". Leveling to 9 isn't offered, though `:220` of the same file says "save toward level 9".
- Why it matters: It states the stage 5 rule as an absolute and drops the normal move.
- Fix: Key: "Spend it: level toward 9 or upgrade your carry and main tank, whichever makes the board stronger." Explanation: "With a solid board that often means level 9; on low health it means upgrades first."

#### L-21. Scouting vs combat orientation is never mentioned (unsure)
- Medium · Teaching quality · TL-C-6
- Where: `content/lessons/replays/quick-start/positioning.json:233`, `:236-238`; `practice.ts:1104-1106`.
- Problem: "…Where does your carry go?" The key is "In the back row, on the side away from their strongest units". The auditor's understanding: when you scout, the enemy board is shown from their side, and in combat it is turned around. This is unsure for set 18 and not in local files.
- Why it matters: If true, a beginner who scouts and moves "away" may move the carry straight into the attack.
- Fix: Confirm in the client. Either way, word it as "the side their strongest units will attack" (as the situation at `:183` already does). If confirmed, add "Watching which of your units get hit first shows you the side for sure."

#### L-22. No lesson says which component gives which stat
- Medium · Teaching quality · TL-M11 (see also C-4)
- Where: `content/lessons/quick-start/06-items.json`, `content/lessons/next-steps/06-who-gets-the-item.json`.
- Problem: The lessons say "Damage items go on your carry" and "a tank wants health, armor and magic resist", but never link components to stats. From set-details: B.F. Sword +10 attack damage, Needlessly Large Rod +10 ability power, Tear +1 mana regen, Recurve Bow +10% attack speed, Chain Vest +20 armor, Negatron Cloak +20 magic resist, Giant's Belt +150 health, Sparring Gloves +20% crit chance.
- Why it matters: "Match the item to the unit" can't be acted on at the carousel without this.
- Fix: Add one card or figure in "Build powerful items" listing each component and its stat, built from set data (no typed names).

#### L-23. A lesson page shows four progress counters at once
- Medium · Design (cognitive load) · DC-15
- Where: lesson header and body (for example `/lessons/quick-start/how-you-win`).
- Problem: A level strip ("Fundamentals · Lesson 1 of 9", 9 dashes), a step stepper (The idea / Try it / Quick check), card dots ("1 of 5") and question bars ("Question 1 of 3"). At 768 the strip crowds into "Lesson 3 of 9 none done yet".
- Why it matters: Beginners can't tell which counter means "where I am".
- Fix: Collapse the level strip to one line ("Lesson 3 of 9 · Fundamentals"), with the dashes only at desktop. Keep the stepper and card dots.

#### L-24. Advanced lessons read like documentation
- Medium · Teaching quality · DC-18
- Where: `/lessons/decisions/*`; for example spend-or-save cards 4-5.
- Problem: Fundamentals lessons run about 700-1,000 words, Advanced ones 1,250-2,360. Spend-or-save has 8 cards. Card 5 "Medium and low health" packs six conditional rules into one paragraph ("With medium health on a board that levels… Otherwise… Low health can't afford…").
- Why it matters: It is a decision tree written as prose, while the interactive health-path picture beside it does the job better.
- Fix: Split card 5 into one card per health band and let the picture carry the branches. Aim for 4-6 cards per lesson.

#### L-25. Advanced practice re-asks earlier answers and re-teaches Intermediate
- Medium · Teaching quality · TL-B-M4, TL-B-M5
- Where:
  - Moment A (reroll board, high health, roll only the gold above 50) appears 8 times: `quick-start/07:121`, `decisions/01:196`, `replays/decisions/01:285`, `decisions/04:261` and `:139`, `replays/decisions/04:263` and `:360`, `next-steps/08:133`.
  - Moment B (4-cost carry, level 7 at 4-1, level to 8 then roll) appears 6 times: `decisions/04:180`, `:120`; `replays/decisions/04:87`; `replays/decisions/03:312`; `next-steps/03:119`; `decisions/05:272`.
  - Advanced 3 and 5 re-teach the Intermediate Streaks and Scouting lessons nearly verbatim (`decisions/03:133`, `decisions/05:47-80`).
- Problem: The same moments and ideas come back two or three times.
- Why it matters: After the first time, the learner pattern-matches the wording instead of reasoning. Advanced 5's new material is buried under recap.
- Fix: Keep one instance of each moment. Replace the rest with moments no earlier track has: a gold floor before a roll-down, a 3-cost carry at 7 vs 8, a contested carry at the roll, when to stop a slow roll, "the roll worked: stop". Cut Advanced 5 section 1 to one line that links back to Intermediate.

#### L-26. Track URLs show the whole hub and say "Start here" on an Advanced lesson
- Medium · UX · DC-2
- Where: `/lessons/quick-start`, `/lessons/next-steps`, `/lessons/decisions` (home page step 1 links here).
- Problem: All three render the same page as `/lessons`, with h1 "Lessons", scrolled to the top. On `/lessons/decisions` the hero says "Start here: Let health decide your spending" (an Advanced lesson), just below the intro "start with Fundamentals".
- Why it matters: A curious beginner is told to start on the hardest lesson.
- Fix: On a track URL, label the hero "First lesson in Advanced" and add the "Best after Fundamentals…" `needs` line from tracks.json. Give the page its own h1 ("Advanced: Make the right call"), or scroll to the chosen level on phones.

#### L-27. "Early / mid game" mean different stages in different lessons
- Medium · Teaching quality · TL-M2
- Where: `content/lessons/quick-start/09-first-game-plan.json:24`, `:34` vs `next-steps/02-board-transitions.json:15`, `:23`, `:77`, `:81`.
- Problem: Fundamentals: "Early game: stage 1", "Middle: stages 2 and 3". Intermediate defines "early game: Stage 2" and "mid game: Stage 3" as New-words terms.
- Why it matters: The learner meets two definitions of the same glossary word.
- Fix: Rename the first-game-plan headings "Opening: stage 1", "Early game: stage 2", "Mid game: stage 3", and keep the Intermediate definitions.

#### L-28. Encounter: "every game" vs "some games have no encounter at all"
- Medium · Content accuracy (which is true: unsure) · TL-M3
- Where: `data/sets/18/set-notes.json:16` (cheat sheet "New in this set"); `content/glossary.json:45`; `content/lessons/quick-start/02-game-flow.json:86`.
- Problem: "Each game also has one encounter… and some games have no encounter at all." The glossary says "The random event that opens every game", and the lesson says "The game opens at 1-1 with an encounter".
- Why it matters: The set notes contradict themselves and the lesson.
- Fix: Check the set 18 encounter list. If "no encounter" is one possible result, write "Most games open with an encounter (one possible result is no encounter)" in all three places. Otherwise delete the clause.

#### L-29. The Advanced 2 checklist picture demands boxes many good boards never tick
- Medium · Teaching quality · TL-B-M3
- Where: `lib/lessons/team-strength.ts:203-213`, `:219-223`; `content/lessons/decisions/02-team-strength.json:44`, `:70`.
- Problem: "Baseline met" requires "Healing on the damage dealer", "Damage amplification", "Lower enemy resistances" and "Stop enemy damage". Only crit and anti-heal are optional. The lesson's own figure merges "Critical strike or damage amplification" into one box.
- Why it matters: A normal board shows as below baseline, which pushes item choices toward ticking boxes.
- Fix: Make healing optional ("skip it if your carry survives anyway"). Merge crit and amp into one box, or relabel the result "every box ticked".

#### L-30. Augment moment "early-shared-trait": combat wins at full health because of a wish
- Medium · Teaching quality · TL-F-M4
- Where: `data/sets/18/augment-examples.json:615`, `~632`, `:635`; `content/lessons/decisions/09-augments-in-context.json:265`.
- Problem: "It's 2-1, your opening is weak, and you want to win stage 2 fights rather than save." At 100 health the key is the combat card. The owner's rule is economy when healthy, combat only at low health or in close fights. The board also has Fae 2, Rapidfire 2 and Vanguard 2 on, so it doesn't look weak.
- Why it matters: The deciding fact is a wish the player can't read from the board, and it bends the owner's augment rule.
- Fix: Make it a state: for example health 74 after "your stage 1 and 2-1 fights were close". Swap a unit so fewer traits are on. Align `09:265`.

#### L-31. Augment moment "low-gold-tier" calls an unfinished reroll board "built"
- Medium · Teaching quality · TL-F-M5
- Where: `data/sets/18/augment-examples.json:400`, `:416`, `:420`.
- Problem: "your reroll board is built: its main units are already 2-star", at 4-2 on a 3-cost reroll board. That board still slow rolls for 3-stars at 4-2 (`data/levelling.json`). The rejected Heroic Grab Bag++ gives 2 Lesser Champion Duplicators. Whether those copy 3-cost units is unsure.
- Why it matters: If duplicators work on 3-cost units, the "best" card isn't clearly best.
- Fix: Make the board truly finished ("carry and main tank already 3-star"), or swap the rejected card for one with no upgrade value (for example DA_MaliciousMonetization, already listed for this moment).

#### L-32. Streaks replay: "take the streak gold" at 4-1, after the lesson's spend deadline
- Medium · Teaching quality · TL-E2
- Where: `content/lessons/replays/next-steps/streaks.json:210-211`.
- Problem: "If you'd lost the last four: Take the streak gold while you play your strongest board, and plan the round you'll spend it." It is already 4-1 at medium health. The lesson's check answers this case with "Spend now…" (`03-streaks.json:119`).
- Why it matters: It puts the spend off past the deadline the lesson sets.
- Fix: "Spend now anyway. It's 4-1 and your health is medium, so the loss streak has done its job. Roll for your pairs until the board can win."

#### L-33. Two "free units" checks in the Augments replay can both seem right
- Medium · Teaching quality · TL-E3
- Where: `content/lessons/replays/next-steps/augments.json:225` vs `:372`, `:384`.
- Problem: One check says augments that "hand you a set of units" help most "When you don't have a plan yet". The other marks "No, free units suit a board with no plan yet" wrong.
- Why it matters: The first check's lesson makes the second check's wrong option look right.
- Fix: Reword one side so the difference is explicit, for example "an economy augment that gives a few random units now" vs "a set of units for one trait, to build a new board around".

#### L-34. Contested 4-cost carry: "keep your gold" at 4-3, medium health, and no pivot offered
- Medium · Teaching quality · TL-E4
- Where: `content/lessons/replays/next-steps/shop-odds.json:324`, `:344`, `:365-366`.
- Problem: The key is "Keep your gold, and buy your carry's copies when the shop shows them", at 4-3, level 8, 50 health, 3 copies left. The pivot lesson teaches switching to a carry with the same job for exactly this case.
- Why it matters: It teaches waiting instead of adapting, against the stage 4 model.
- Fix: Best option: "Stop chasing this carry: build toward another 4-cost unit with the same job, and move the items once it's 2-star." Keep "hold" as a weaker option, with its health cost stated.

#### L-35. Absolute spending lines with no "it depends"
- Low · Teaching quality · TL-M6 (a refinement of the owner's spending model, not a change to it)
- Where: `content/lessons/quick-start/03-gold.json:57`, `:84`; `09-first-game-plan.json:56`.
- Problem: "one big round of rerolls in stage 4, then spending freely from stage 5"; "Spend down to 0 only when you're about to be knocked out" (which clashes with the 4-1 all-in after a loss streak that the Streaks lesson teaches); "From stage 5, spend freely".
- Why it matters: The model is stated without the conditions the rest of the site teaches.
- Fix: At `:57`, add "for most boards (reroll boards roll earlier, lesson 7)". At `:84`: "Spend down to almost nothing only when you must win now: you're about to be knocked out, or you're stabilizing after a long loss streak." At `:56`: "From stage 5, spend freely on upgrades and levels."

#### L-36. Lessons can be "done" without the idea or the Try it, and the stepper disagrees
- Low · UX · DC-17
- Where: lesson stepper.
- Problem: Opening Quick check directly and guessing through it marks the lesson done, but no step gets a tick, not even Quick check. Pressing Next past Try it marks it done without doing either task.
- Why it matters: The ticks stop meaning anything.
- Fix: Tick Quick check when it is finished. Call Try it "skipped" unless a task was done.

#### L-37. Lesson structure changes from lesson to lesson
- Low · UX · DC-20
- Where: stepper tabs.
- Problem: Fundamentals has Idea / Try it / Quick check. "Win streaks…" and Advanced 1 have Idea / Quick check (seen directly; Advanced 2-3 also have no `scenarios` in their files, so likely the same). Advanced 4-10 have Idea / Situations / Quick check.
- Why it matters: The rhythm is unpredictable.
- Fix: Name the second step "Try it" whether it holds a board task or situations.

#### L-38. Instructions assume a mouse, and one repeats itself
- Low · Content / Responsive · DC-21, TL-M10
- Where: lesson 1 player-list picture; Try it panels; `content/lessons/quick-start/04-shop-and-upgrades.json:37`; `06-items.json` inGame[0]; `next-steps/05-unit-classes.json` (S0L1, inGame[0]).
- Problem: "Press Win a fight or Lose a fight to play a round…" appears twice. On phones the copy says "Click the player list…" and "Point at a unit…". The lessons say "right-click each unit to read its card".
- Why it matters: Phone is the main device, and phone players can't point or right-click.
- Fix: Keep one instruction. Use "Tap or click", and write "right-click (or press and hold on a phone)".

#### L-39. Repetition inside and across lessons
- Low · Teaching quality · DC-19, TL-M12
- Where:
  - Gold card 5 and Traits card 4 are repeated almost word for word in "Watch out for this".
  - "Who gets the item?" cards 3 and 4 overlap.
  - Advanced "When to spend your savings": Quick check Q1 is Situation 1 again.
  - "Selling a unit puts its items back on your bench" appears in 5 Intermediate lessons.
  - Intermediate 08 (shop odds) mostly re-teaches Fundamentals 07 S1 and 04 S5.
- Problem: Spaced repetition is good, but these repeat whole lines.
- Why it matters: The repeated cards push out concepts that are missing.
- Fix: Make "Watch out for this" cover a different mistake. Merge item cards 3 and 4, and give the Quick check a new scenario. In Intermediate, refer back in one line and spend the freed cards on missing topics: when to roll at 7 vs 8, gold to keep after a roll, scouting for 3-star contests.

#### L-40. Interest slider labels stop at 50 while the track keeps going
- Low · Design · DC-23
- Where: lesson 3 "Make your gold grow", "Gold you are holding" slider.
- Problem: The labels stop at 50, about 60% along the track. The readout "12 gold holds 1 full 10s" is awkward.
- Why it matters: The control looks unfinished.
- Fix: Label the end "70+", or stop the track at 60. Copy: "12 gold = one full 10, so +1 interest."

#### L-41. The shop-odds picture doesn't say which bar to read
- Low · Design · DC-24
- Where: Advanced lesson 4 card 2, Situations walkthrough.
- Problem: The column "25% / 40% / 32%" is the 3-cost odds, but only screen-reader text says so.
- Why it matters: Sighted learners have to guess which number matters.
- Fix: Add a visible line: "3-cost units in the shop: 25% at level 6 → 40% at 7".

#### L-42. The hub repeats "Start here" and shows two different "3"s
- Low · Design · DC-25
- Where: `/lessons` hero and Fundamentals list.
- Problem: "Start here" appears three times, plus a "You are here" chip. After progress, "3 of 29 lessons done" sits next to "Fundamentals · lesson 3 of 9".
- Why it matters: Two numbers with different meanings sit side by side.
- Fix: Keep one badge. Write the second line "Next: Fundamentals lesson 3".

#### L-43. Weak side: "Many players aim units that jump into the back row at it"
- Low · Content accuracy / Teaching quality · TL-M8
- Where: `content/lessons/quick-start/08-positioning.json:46`.
- Problem: Players place jumpers; they don't aim them (how set 18 jumpers pick targets is unsure). The line is unexplained jargon for day 1.
- Why it matters: It confuses the card's real point.
- Fix: "Put your carry on the side where the enemy's strongest units are not."

#### L-44. "Climbs to 68 for level 9 and 68 for level 10"
- Low · Teaching quality (wording) · TL-M9
- Where: `content/lessons/quick-start/07-level-or-reroll.json:54`.
- Problem: The numbers are equal (correct), so "climbs" reads like a typo.
- Why it matters: It looks like a mistake in a numbers lesson.
- Fix: "From there it takes 68 for level 9, and another 68 for level 10, the highest."

#### L-45. "A cheaper carry" as the good first board
- Low · Teaching quality · TL-M13
- Where: `content/lessons/next-steps/01-starter-boards.json:48`.
- Problem: "A good first board has few traits to keep track of and a cheaper carry." Cheap carries mean reroll boards, which Fundamentals treats as the exception.
- Why it matters: It nudges beginners toward the harder plan type.
- Fix: "…a carry you can find reliably: either a 4-cost carry you roll for at level 8, or a cheap carry that few others play."

#### L-46. Streak check at 3-2 ignores leveling
- Low · Teaching quality · TL-M14
- Where: `content/lessons/next-steps/03-streaks.json:134`.
- Problem: "It's 3-2 and you've won three in a row…" The key is "Roll once or twice for the pair, then keep saving". No level is given, and level 6 at 3-2 is the usual spend.
- Why it matters: A strong student looks for "level to 6" and doesn't find it.
- Fix: Add "you're already level 6" to the setup.

#### L-47. Carousel "items before units" mistake line drops the hedge
- Low · Teaching quality · TL-M15
- Where: `content/lessons/quick-start/02-game-flow.json:48` and the mistake line.
- Problem: The card says "usually", but the mistake line doesn't.
- Why it matters: A unit that finishes an upgrade can be the better pick.
- Fix: "the item it holds usually matters more, unless the unit finishes an upgrade you need."

#### L-48. Absolute or mismatched lines in Advanced 1-5
- Low · Teaching quality · TL-B-L2, L3, L4, L6, L7, L8
- Where and fix:
  - `decisions/04-roll-down-or-save.json:112` "Get to the right level first, then roll.": add "unless your health is low and the level costs the gold your rolls need".
  - `decisions/02-team-strength.json:124` "A ranged carry… keeps hitting anyway": add "usually… unless enemies dive or jump to it".
  - `decisions/05-streak-or-stabilise.json:60`, `:67`: the text is stage 3 (10 health) but the figure is stage 4 (11). Set the figure to stage 3.
  - `lib/lessons/spend-or-save.ts:108`, `:153` "roll for upgrades now" with no pairs vs the replays' "Rolls with no pairs rarely finish anything": add the reason ("a few rerolls can find a strong unit or a pair").
  - `replays/decisions/04-roll-down-or-save.json:345` "medium health can't wait" on a 4-win streak: "medium health makes the streak worth more, but the board is already winning, so keep a floor."
  - `replays/decisions/01-spend-or-save.json:64` "Level too, even if it takes you below 50": the level costs exactly the 16 above 50. Write "With medium health: Level, and roll a few with what's above 50 if the strong unit still leaves the board short."
- Why it matters: Each one is small, but together they teach "always" where the site elsewhere teaches "it depends".

#### L-49. Typo: "until the exact item's arrive"
- Low · Content accuracy (text) · TL-B-L5
- Where: `content/lessons/replays/decisions/03-your-opening.json:205`.
- Problem: A word is missing.
- Why it matters: It reads as careless.
- Fix: "Hold until you can make the exact item."

#### L-50. Fundamentals practice tasks that judge the wrong thing
- Low · Teaching quality · TL-C-7, C-8, C-9, C-10
- Where and fix:
  - `practice.ts:1028-1046` (lesson 9 level moment): swapping the bench unit onto a full board gets "…on your bench would switch on {trait}… Level up". That is false: the unit is on the board. Add an `isOn(now)` branch before the fallback.
  - `practice.ts:419`, `:393-403`, `:791-804`: any finished item on any unit is praised. Keep accepting it, and add "Next time, put damage items on {carry} and tough items on your front unit" when it is mismatched.
  - `practice.ts:857` vs `:862-875`: the hint says spend only on levels and copies, but the judge praises 1-3 rerolls. Add a notQuite line for rerolls on high health in stage 3.
  - `practice.ts:440-481`: the lesson 7 "Level up or reroll?" task is set at 2-1, level 3, 8 gold, far from the level 7/8 decision. Reuse lesson 9's levelMoment setup (3-5, level 6, 58 gold).
- Why it matters: The practice should rehearse the decision the lesson teaches.

#### L-51. Small accuracy slips in replays
- Low · Content accuracy · TL-C-11, TL-E5, TL-E6, TL-E7, TL-B-L1, TL-M7, TL-F-L7
- Where, problem and fix:
  - `replays/quick-start/shop-and-upgrades.json:207` "buy copies… without touching your savings": buying spends gold. Write "Each copy costs only 1 gold, so you can buy them and still stay above 30."
  - `replays/next-steps/streaks.json:220` vs `:167`: the figure shows "WLWLWL", but the state ends "LLWLWL". Match them.
  - `streaks.json:53` "you'll have less than most players to spend": write "less health than most players".
  - `streaks.json:42` "it buys +3 gold": a win pays +1, so write "only about 2 gold more than a win would".
  - `decisions/04-roll-down-or-save.json:286`, `:326` "Level to 7 on time" at 3-3: level 7 is at 3-5 or 4-1. Write "Level to 7 now".
  - `next-steps/08-shop-odds.json:149` "at level 8 the shop hardly shows 1-cost units at all": they are 15% at level 8. Write "about one shop slot in seven".
  - `replays/decisions/07-item-calls.json:381` "It's 5-1… The carousel": carousels are at round 4 (5-4).
- Why it matters: Learners who check the numbers will find them.

#### L-52. Intermediate replay reasons that are muddled or incomplete
- Low · Teaching quality · TL-E8, TL-E9, TL-E10
- Where and fix:
  - `replays/next-steps/frontline-or-backline.json:54`: "Swapping it… costs no gold, because selling the old one pays you back." The swap is free because the unit is already owned. Add a change: "Once the front is fixed, roll some gold for the carry's 2-star too."
  - `scouting-and-pivoting.json:40`, `:63`: the pivot to a 2-cost carry at level 5 never says 2-cost units peak at level 6 (40% vs 33%). Add "level to 6 before you roll for its copies".
  - `board-transitions.json:54` "shares a trait… so that trait keeps its count": add "and keeps no other trait on, and the new unit can stand in front too".
- Why it matters: The shortcuts get copied as rules.

#### L-53. Augment-moment text that doesn't match its own board
- Low · Content accuracy · TL-F-L1 to L5
- Where (`data/sets/18/augment-examples.json`; shows in Advanced 9 and the augment quiz):
  - `:531`/`~547` "with two traits on": four are on (Sprykin 3, Elderwood 3, Spellweaver 2, Brawler 2).
  - `:658`, `:679-680` "Your board has no trait on": Kog'Maw's Caustic (breakpoint 1) is on.
  - `:395` "Only two of your units are Blossom, not enough to switch it on": the card's own Yunara makes 3.
  - `:391` "items made with a B.F. Sword give attack damage, and your carry deals magic damage": this board's magic carry holds Spear of Shojin and Hextech Gunblade, both B.F. Sword items.
  - `:32` Salvage Bin+ short text leaves out "Selling champions breaks completed items into components".
- Problem: Each line contradicts the board or card it describes.
- Why it matters: The learner can see the board, so the mismatch shows.
- Fix, in the same order: "with Sprykin and Elderwood on"; "no trait you can build around is on" (or swap Kog'Maw); "Its Yunara would switch Blossom on, but that means fitting in new units, and your carry's missing items come first."; "Two random items made with a B.F. Sword are mostly attack items. A few suit a caster, but most won't help your magic carry, while every Rod item gives ability power."; add "Selling a unit breaks its finished items back into components."

#### L-54. Advanced 6-10 lines that need a condition or a clearer reason
- Low · Teaching quality · TL-F-L6, L8 to L14
- Where and fix:
  - `decisions/08-contested-boards.json:24`, recap `:108` "What's left is the most you can ever find": add "right now; the count goes up if someone sells copies or is knocked out". This is a general TFT rule, not in local files.
  - `replays/decisions/10-late-game-cap-out.json:196` "lesson 01… would say hold": lesson 1 doesn't say hold. Write "In stages 2 and 3, holding 50 paid because many rounds were left. This late, few rounds are left for interest to pay you back, so safe upgrades beat saving."
  - `10…:173` bold option rolls for 5-cost units at level 7 (1%): make it "level to 8 and roll for a 4-cost upgrade".
  - `replays/decisions/09-augments-in-context.json:330`: the reason argues for the other answer. Write "Your carry and main tank are finished, so this board is at its peak now, and a combat card makes that peak hit harder in every fight left."
  - `decisions/10-late-game-cap-out.json:379`: the low-health change is hard to follow. Write "With low health, a weaker board could lose to the third player too. Gamble only if they're so low they'll almost surely go out first."
  - `decisions/06-transitions-and-holders.json:280` "keep the rest… to rebuild interest" at 4-2: write "With only 24 left, roll a little for the carry's second copy, then rebuild toward your next roll. With more gold, this is the moment to roll for the carry's 2-star."
  - `decisions/09-augments-in-context.json:46-47`: "level 9 plan = economy" has no health condition. Add "A level 9 plan at low health may not survive to level 9."
  - `decisions/07-item-calls.json:138` "for it" has no referent: "Build a flexible item for your 2-star 2-cost…".
- Why it matters: Each line is small, but together they weaken the "it depends" teaching.

#### L-55. Stage tips for practice games don't exist yet
- Low · Content (scope note) · TL-P1
- Where: `content/tips/` holds only `.gitkeep`; there is no tips route. The draft is in `docs/lesson-content.md` "Part 2: Stage tips".
- Problem: There is nothing live to audit. The draft's "4-1… level up… or reroll" doesn't match the stage 4 roll at 8, and "Above 70… Below 50" uses fixed health numbers that the Advanced lessons argue against.
- Why it matters: It matters only when the tips are built.
- Fix: Align the draft with first-game-plan and the cheat sheet timings when building it.

#### L-56. Assassins "start in a back corner"
- **Decided by owner, fix in progress** (2026-11-15) · Content accuracy · TL-A0b, TL-E11, TQB-12
- Owner decision: assassins have flexible positioning depending on the unit. The "back corner" rule is being removed now. Commit 9ba4ea5 ("assassins have no fixed spot; read the ability") landed while this report was being written, so check that it covers every place below.
- Places to check after that fix lands:
  - `content/lessons/next-steps/05-unit-classes.json` ("Assassins usually start in a back corner, ready to reach the enemy's back line")
  - its replay `content/lessons/replays/next-steps/unit-classes.json` (five places)
  - quiz `role-stands` (for example `role-stands:DA_18_Kennen`: "Kennen is a Magic Assassin, so it stands in a back corner…")
  - final quiz `ns-read-attack-assassin`
- Supporting facts:
  - The set 18 Assassin role rule has no combat-start leap ("Attacks grant 10 Mana. Take 15% less damage from all enemies except the current target.").
  - Kennen's ability rushes a nearby group.
  - The saved boards place Kennen, Murkwolf and Kha'Zix in the front or back rows, never in a corner.

### Quizzes

No marked answer is wrong: 166 of 166 matched in a blind solve, plus 17 generated questions. The problems are question design and repetition.

#### Q-1. Many questions can be answered without reading the question
- Medium · Teaching quality · TQB-14
- Where: final quizzes `content/quizzes/final/*.json`; generated `carry-item`, `who-holds-it`, `board-carry`.
- Problem:
  - With the question hidden, the auditor got 23 of 30 sampled final-bank questions right. Wrong options invent rules nobody believes, for example "A tank can't hold items until it reaches 2 stars" (`ns-magic-tank-ap-mistake`) and "4-cost units don't show up until the last carousel" (`qs-pricey-plan-rolled-low`).
  - `carry-item` is always 1 damage item vs 3 tank items.
  - In `who-holds-it`, "Keep it on the bench" was never the answer (0 of 12).
  - In `board-carry`, the answer is the only unit holding damage items.
- Why it matters: High scores don't show understanding. Learners practice spotting the silly option instead of weighing real moves.
- Fix: Use real moves that are wrong here: the right call at another health or stage, a good item of the other damage type, a 3-star that is out of reach. For `carry-item`, use wrong-type damage items as distractors. Copy the advanced scenarios' distractor style.

#### Q-2. Subject quizzes repeat one template, and two pairs of banks overlap
- Medium · Teaching quality · DC-26, TQB-15
- Where: `/quizzes` Gold quiz; banks `streak-gold` and `streak-steps` (`streak-gold:loss:7` = `streak-steps:loss:7`); `where-stands` and `role-stands`.
- Problem: In one 5-question Gold run, 3 questions were "You have lost/won N fights in a row. How much streak gold?" and the other 2 were the same "hold 35 / 31 gold, how many XP buys keep +3" template. The Gold and Streaks banks generate the same streak question. `where-stands` and `role-stands` both ask "Where should it stand?" for the same roles.
- Why it matters: Five near-identical questions test one fact, and the second-level subject adds nothing new.
- Fix: Cap each template at one question per run, and mix in base income, win gold and the interest cap. Give `streak-steps` only broken-streak cases. Limit `role-stands` to roles `where-stands` doesn't ask.

#### Q-3. Advanced scenario "three-left-go-bold" shows an impossible board
- Medium · Content accuracy · TQB-13
- Where: `data/sets/18/advanced-quiz.json:1030` (`game-late:three-left-go-bold`); `lib/quizzes/load.ts:131` (`scenarioTraitsOn`).
- Problem: Level 9 with 9 units, including Elder Dragon, which "takes 2 spaces": 10 slots needed. The traits row omits Riftbeast 3 (Cinderling + Elder Dragon's +1), because `scenarioTraitsOn` ignores unit bonuses. `validateAdvancedQuiz` catches neither.
- Why it matters: The picture shows a board the game won't allow, beside a trait row that disagrees with the boards page.
- Fix: Set level 10, or drop a unit that carries no shared trait (Ivern). Count unit bonuses and spaces in `scenarioTraitsOn` and in the validator.

#### Q-4. Two different answer models (lesson retry vs quiz one-shot)
- Low · UX · DC-27
- Where: lesson Quick check vs practice quiz.
- Problem: Lessons let you retry, and quizzes reveal the answer at once. Both use "Check" and the same option style.
- Why it matters: The learner can't tell which rule applies.
- Fix: One line above the options: "One try. The answer shows after Check" (quiz) or "Keep trying until you get it" (lesson).

#### Q-5. A quiz has no URL, so Back leaves the page
- Low · UX · DC-28
- Where: practice quiz (the URL stays `/quizzes`).
- Problem: Pressing Back during a quiz jumps to the previous page. Progress is kept, but it surprises people.
- Why it matters: It feels like the quiz was lost.
- Fix: Push a `#quiz=gold` hash (`locationHash.ts` exists) so Back closes the quiz instead.

#### Q-6. The quiz hub shows lesson progress as the level status
- Low · Content · DC-29
- Where: quiz hub level headers, for example "Not started · 9 lessons".
- Problem: On the quizzes page this reads as quiz progress. The subject order (Items first) also differs from the lesson order.
- Why it matters: The status line describes the wrong thing.
- Fix: Show "0 of 7 subjects graded". Order subjects as the lessons are ordered.

#### Q-7. Spend-or-save prompts read like a lookup table
- Low · Teaching quality · TQB-16
- Where: Quizzes, Game decisions, spend-or-save.
- Problem: Each prompt packs six conditions into one sentence ("You're on pace on a board that levels up toward its big roll at level 8, with no level due yet and no augment round next. Your health is high, you hold under 50 gold, …"). The prompt says "under 50 gold", but the explanation says "50 gold or less".
- Why it matters: The reader parses a sentence instead of reading a game moment.
- Fix: Show the facts as tiles, as the advanced scenarios do, with one sentence for the deciding condition. Make the 50-gold wording match.

#### Q-8. Small wording and number slips in explanations
- Low · Content accuracy · TQB-17
- Where and fix:
  - `game-tempo:wait-for-the-4-2-augment` "leveling then leaves about 36": change to "about 34" (26 XP needed = 7 buys = 28 gold; 62 − 28 = 34).
  - `dc-weak-opening-first-augment` "sets up a bigger spend at stage 3": change to "around 4-1", matching `ns-loss-streak-plan-spend` and the owner's stage 4 roll.
  - `qs-stage-2-first-special-round` "In most sets augments come at 2-1, 3-2 and 4-2": change to "Augments come at 2-1, 3-2 and 4-2" (`data/rules.json` states it for this set).
- Why it matters: Small inconsistencies undercut trust in the numbers.

Also see L-56: the `role-stands` and `ns-read-attack-assassin` assassin lines are covered by the owner's decision and the fix in progress. The augment-moment errors in L-12, L-30, L-31 and L-53 also show in the augment quiz.

### Cheat sheet (includes the TFT words glossary)

#### C-1. Too long to work as a quick reference, with the lookups low
- High · UX / Design · CS-2
- Where: whole page: 16,700px at 1440, 20,600px at 375. Section heights at 1440: The screen 1,194, New in this set 958, Item recipes 689, Radiant 610, Artifacts 538, Traits 3,532, Units 3,429, When to level 1,758, TFT words 2,660.
- Problem: To reach a recipe or a unit, a player first scrolls past a 1,200px interactive picture (1,600px on phones) and 960px of prose. Rare Radiant items and Artifacts sit above Traits and Units. Traits is 25 tall tiles of raw game text.
- Why it matters: A cheat sheet is for quick lookups between rounds, and the current order is tutorial, then news, then lookup.
- Fix: Order the page Item recipes, Units, Traits, When to level, TFT words. Move The screen, New in this set and Radiant/Artifacts lower, or fold them. Clamp trait text to 2 lines with the full text on expand. That roughly halves the Traits height.

#### C-2. Section links do nothing on a fresh page load
- Medium · UX · CS-1
- Where: `/cheat-sheet#screen`, `#items`, `#traits`, `#units`, `#levels`, `#words`, opened as a new page (refresh, new tab, shared link). Reproduced on learningtft.com.
- Problem: The page stays at the top. Entry anchors (`#unit-…`, `#item-…`) and in-app clicks do work. The likely cause: the browser's anchor scroll fires before the streamed content arrives (`loading.tsx`).
- Why it matters: A shared or refreshed link drops the player at the top of a 16,700px page.
- Fix: After mount, scroll once when the hash is a section id: `document.getElementById(location.hash.slice(1))?.scrollIntoView()`.

#### C-3. "New in this set" reads like documentation and shows unconfirmed facts
- Medium · Teaching quality / Design · CS-3
- Where: `#new`, the "Wisps and opening encounters" tile and the dashed box "Not confirmed on patch 18.6".
- Problem: Five paragraphs of prose, then four claims that "come from notes on patch 18.1 and aren't in the current game data, so they may have changed".
- Why it matters: A beginner can't act on "may have changed", and this block sits second on the page.
- Fix: Cut it to 3-4 one-line bullets (what a Wisp is, when Wisps appear, what Blossom changes, what an encounter is). Keep the unconfirmed claims in the data and docs until verified. Also fix the encounter contradiction (L-28).

#### C-4. Stat icons have no visible label
- Medium · UX / Accessibility · CS-5 (pairs with L-22)
- Where: `#radiant` and `#artifacts` rows ("+40 [shield] +6 [drop]"); item hover cards; `components/game/ItemStats.tsx:48` (`title` only).
- Problem: Each stat is an icon plus a number. The word lives only in a `title` attribute.
- Why it matters: Touch and keyboard users never see the stat name, and beginners don't know which icon is armor and which is magic resist.
- Fix: Show a short word after each number ("+40 MR", "+6 mana"), or the full word in the card.

#### C-5. Trait tiles show their units as faces only
- Medium · Accessibility / UX · CS-4
- Where: `#traits`, each tile's member row (`ul aria-label="Units with Fae"`; each `li title="Rakan"` holds an `img alt=""`).
- Problem: 32px faces with no visible name. Screen readers hear "Units with Fae, list, 5 items" with five empty items.
- Why it matters: "Who has this trait?" is the main question the section answers.
- Fix: Put the name in the accessible tree (`alt={unit.name}`). Also show the names visibly as a list ("Rakan · Xayah · Tristana") under the faces.

#### C-6. Recipe component labels break mid-word on phones
- Medium · Responsive · CS-7
- Where: `#items` at 375, the component toggles (10-11px labels).
- Problem: "Needlessly Large Rod" renders as "Needlessl / y Large / Rod".
- Why it matters: It looks broken and is hard to read.
- Fix: Use `break-words`/`hyphens-auto`, or a short label ("Large Rod") on phones with the full accessible name. Consider 4 columns at 375 so labels can be 12px.

#### C-7. "Best on" faces in item cards have no names
- Medium · UX · CS-6
- Where: item hover card (for example Bloodthirster), the "Best on" row of five 24px portraits.
- Problem: Five tiny faces with no names. On a phone, faces inside a tapped card can't be hovered.
- Why it matters: "Who should hold this item?" becomes a picture quiz.
- Fix: List the names under the faces, as the unit card already does for "Recommended items".

#### C-8. Reverse recipe lookup is a plain 56-item dropdown
- Medium · UX · CS-8
- Where: `#items`, the `select` "Or pick a finished item…".
- Problem: Finished items, emblems and tactician items are mixed in a native select with no pictures. After a pick, the select resets to the placeholder. On phones the "Pick a component" label sits above the select, not above the component grid.
- Why it matters: "What does this item need?" is the direction players use most mid-game.
- Fix: Use a picker with icons, or point to the main search, which already handles this ("tear" lists everything it builds). Keep the picked value showing, and move the label above the toggles.

#### C-9. Search doesn't know common shorthand
- Medium · UX · CS-10
- Where: section-bar search; `lib/search/match.ts`.
- Problem:
  - "bf": "Nothing matches "bf"".
  - "bf sword": 1 match, the augment "Sword Overflow".
  - "jg": nothing.
  - "ie": 16 matches, led by Thief's Gloves.
  - "gs": Kingslayer and Warmog's Armor, not Giant Slayer.
- Why it matters: The first search many players try fails or returns the wrong item.
- Fix: Strip punctuation from names and queries, so "bf sword" finds "B.F. Sword". Add a short hand-set alias list (bf, ie, jg, gs) and rank alias hits first.

#### C-10. Three separate search boxes on one page
- Low · UX · CS-9
- Where: section-bar search, Units "Find a unit by name, trait or ability", TFT words "Find a word".
- Problem: Each box searches a subset of what the global search covers, and results differ by box.
- Why it matters: There are more controls to learn.
- Fix: Keep the global search. Turn the other two into filters, or link them to the global search with the kind chip set.

#### C-11. About 60 pink "Learn it" links make the glossary noisy
- Low · Design · CS-11
- Where: `#words`; "Know your rounds" repeats four times in a row in "The basics".
- Problem: Pink is "the one action", and here it appears under nearly every term.
- Why it matters: It hurts scanning, and pink stops meaning "the action".
- Fix: Show the lesson link as a quiet cream underline, like the "See" links.

#### C-12. The unit hover card can cover the sticky section bar
- Low · Design · CS-12
- Where: Units, after jumping from a search result (for example "ahri").
- Problem: The card opens above the tile, over the search field and section links.
- Why it matters: The navigation is hidden while the card is open.
- Fix: Treat the bar's bottom edge (52px) as the top limit, so the card flips below the tile.

#### C-13. Focusing search adds 6 tab stops before the section links
- Low · Accessibility · CS-13
- Where: section bar (field, then chips All, Units, Items, Traits, Augments, Game terms, then the section links).
- Problem: Tabbing through opens the panel over the page and passes 6 chips.
- Why it matters: Keyboard users are slowed down.
- Fix: Open the panel only after typing or ArrowDown, or make the chips one tab stop with arrow keys.

#### C-14. Scope labels are noisy, and one is wrong
- Low · Design / Content accuracy · CS-14, TL-C2
- Where: above every section heading ("Interactive / Quick reference / Background"); the pill "Every set" or "Set 18 · patch 18.6"; "When to level up".
- Problem: "Every set" means nothing to a new player, and the kind label repeats on all 9 sections. "When to level up" is tagged "Every set" but shows set 18 XP costs ("A rough guide for set 18").
- Why it matters: Labels add noise, and the one that matters is wrong.
- Fix: Keep the patch pill only where content is set-specific, worded "Set 18" with the patch in small print. Tag "When to level up" with the set. Drop "Every set" and the kind labels.

#### C-15. Trait step text is fragmentary raw game text
- Low · Content accuracy / clarity · TL-C1
- Where: `#traits` (`data/sets/18/set-details.json` traits[].steps).
- Problem:
  - Rival shows two "1 units" steps, though its breakpoints are [1, 2].
  - Elderwood 7 reads "and the Deepwood Protector".
  - Defender steps read only "25", "60", "115".
  - Juggernaut: "4% Durability or 20% Durability".
  - "1 units".
- Why it matters: A beginner can't tell what the numbers belong to, and Rival looks duplicated.
- Fix: Merge Rival's two 1-unit steps. Label team vs trait-unit values. Add the stat to bare numbers ("25 Armor and Magic Resist"). Write "1 unit". Prefix "and…" steps with "Adds".

#### C-16. Lux shows under nine traits, but her unit row says only "Avatar"
- Low · Teaching quality · TL-C3
- Where: Traits member lists vs Units, 5-cost, Lux.
- Problem: Lux is listed under Blackthorn, Blossom, Coven, Elderwood, Fae, Inferno, Lunar, Primal and Solar with no explanation. Whether her hover card explains it was not checked.
- Why it matters: She looks like a data error.
- Fix: Under Lux, add "Avatar: takes the trait of …". Or mark her entries "Lux (Avatar form)".

#### C-17. Glossary entries that need a fix
- Low · Content accuracy / Teaching quality · TL-G1, G2, G3
- Where: `content/glossary.json`.
- Problem:
  - `:588` "main tank" lists "solo front line" as another name; it isn't one.
  - `:403-408` "hyper roll" doesn't mention Hyper Roll, the game mode (`tft-queues.json` queue 1130).
  - Words used on the site with no entry: Durability, Burn, Wound, Shield, Critical Strike, true damage, CC. Anti-heal isn't linked to Wound.
- Why it matters: Beginners meet these words on the cheat sheet itself.
- Fix: Remove the "solo front line" alias. Add "Not to be confused with Hyper Roll, a faster game mode." Add short entries for durability, burn/wound (as an alias of anti-heal), shield, crit, true damage and CC.

#### C-18. Camille's card shows both AD and AP tags (unsure)
- Low · Content accuracy (unsure) · DR (factual note)
- Where: Units, Camille hover card: "160/240/425 AD AP physical damage".
- Problem: Both tags show on a physical-damage line. Whether that is intended is unsure.
- Why it matters: It could confuse the damage-type lesson.
- Fix: Check against the ability data. Show only the scaling stats the ability uses.

### Boards

The pool math, emblem lines and augment ids on the boards are computed from data and correct. The problems are in derived labels and lines.

#### B-1. A tank holding tank items is labeled "Carry"
- High · Content accuracy / Teaching quality · TQB-3
- Where: Summoner Malphite and Elderwood Hecarim: the "Carry" chip under Items, and "How to play it".
- Problem:
  - Malphite is the "Carry" holding Gargoyle Stoneplate, Warmog's Armor and Crownguard. The damage items are on Zyra.
  - Stages 1-2 says "Karma holds items until you find Malphite". Karma holds Spear of Shojin + Void Staff, which are Zyra's items.
  - Hecarim (Magic Tank holding Gargoyle, Ionic Spark, Warmog's) is the "Carry" of a "Level 7 reroll (3-cost carry)".
  - The quiz teaches "Every board is built around one carry: the unit its damage items go to", and the quiz maker already skips these boards (`damageCarry`).
- Why it matters: The page contradicts the items lesson, and the Karma line is false.
- Fix: When the source carry is a tank with only defensive items, show the unit with the most damage items as Carry and the tank as Tank. At least change the line to "Karma holds Zyra's items until you find Zyra".

#### B-2. The Traits list hides switched-on traits on 9 boards
- High · Content accuracy · TQB-2
- Where: board panel "Traits"; `lib/boards/derive.ts:120` (`TRAIT_LIMIT = 8`), `:547`; `lib/sets/trait-rows.ts:58-59`.
- Problem: Rows are sorted gold-first and cut at 8, so 1-unit unique traits push out 2-unit synergies:
  - Vanguard Alune: Spellweaver 2, Flora Fatalis 1
  - Elderwood Draven: Juggernaut 2
  - Riftbeast Draven: Vanguard 2
  - Blossom and Brawler Ahri: Vanguard 2, Summoner 2, Flora Fatalis 1
  - Adaptor Sivir: Vanguard 2
  - Adaptor Aphelios: Vanguard 2
  - Riftbeast Sivir: Primal 2
  - Vanguard Morgana: Spellweaver 2
  - Solar Aphelios: Spellweaver 2, Rapidfire 2, Flora Fatalis 1
  
  `activeTraitCount` undercounts the same way.
- Why it matters: The trait list is where a beginner learns why a board works.
- Fix: Never cut an active trait. Cut only inactive rows, or order with `traitsForDetails` before slicing.

#### B-3. "Five or more rivals" lines that can never fire
- High · Teaching quality / Content accuracy · TQB-1
- Where: Elderwood Hecarim, and Fae and Defender Tristana (version "Rengar for Kobuko"): "Skip it when" and "Commit or pivot"; `lib/boards/when.ts` `contested`.
- Problem: "Five or more rivals contest Hecarim: six 2-stars would use all 18 copies." and "With five rivals on Hecarim, stop rolling for it…". Both are level 7 reroll boards, where the real limit is one rival chasing the 3-star. These boards have no star data, so the target defaults to 2 stars. Hecarim's plan also says "get key units to 3 stars", while its Stage 4 says "roll for 2-star Hecarim".
- Why it matters: The board never tells a beginner when to walk away.
- Fix: Target 3 stars on reroll boards with no star data, so the line becomes "Another player contests Hecarim: two 3-stars would use all 18 copies". Suppress any contest line that needs more than 2 rivals.

#### B-4. The requirement badge on the art is unreadable
- High · Accessibility / Design · B-1 (DR)
- Where: Elderwood Aphelios tile, pink badge "Elderwood Emblem" (11px bold #FF4D73 on primary/15 over the art). Also on the home page when this tile is picked (same `CompCard`).
- Problem: Contrast against the art is about 1.97:1 at the median and about 1.1:1 on bright parts. At 375 it is cut off ("Elderwood Embl…").
- Why it matters: It is the only hard requirement on any tile, and a beginner who misses it fails the plan.
- Fix: Put the badge on a solid ground (`bg-paper/90` or `bg-surface`) with cream text and a pink ring or icon. Let it use the full tile width, or shorten it to "Needs emblem" plus the icon.

#### B-5. Board names over bright art fail contrast
- High · Accessibility · B-2 (DR)
- Where: tile name line (13px phone / 18px desktop, bold cream with a 3px shadow) when it wraps to two lines. Also on the home page tiles.
- Problem: Measured against the brightest 10% of art behind the name:
  - At 1440: Solar and Inferno Kayle 2.48:1, Solar and Elderwood Kayle 2.47:1, Riftbeast Brambleback 3.57:1, Defender Cassiopeia 4.01:1, Juggernaut and Primal Zyra 4.41:1.
  - At 375: both Kayle tiles 1.60:1, Brambleback 2.48:1, Zyra 2.95:1, Cassiopeia 3.02:1, Mama Beak 3.45:1.
- Why it matters: The name is what people read first.
- Fix: Start the solid part of the fade higher on two-line tiles (for example `from-35% via-60% to-85%`), or add a 60% paper scrim behind the name block only.

#### B-6. "Commit or pivot" item lines don't match the items on the same card
- Medium · Content accuracy · TQB-4
- Where: "Commit or pivot" and "Play it when". These lines use the guide's 2 core items, not the displayed build.
- Problem:
  - Both Zyra boards say "You hold components for Void Staff and Spear of Shojin…", but the shown Zyra holds no Void Staff.
  - Adaptor Sivir names "Infinity Edge and Spear of Shojin" but shows IE / Deathblade / Blue Buff.
  - Vanguard and Solar Aphelios name "Guinsoo's Rageblade and Kraken's Fury".
  - "…which uses the same items" shares 0 items for Juggernaut Ashe → Adaptor Sivir and for Riftbeast Sivir → Executioner Ezreal.
- Why it matters: A player builds what the box says, then sees a different build on the same card.
- Fix: Derive the commit items and "same items" from the displayed carry's items, or name only the real overlap ("keeping Deathblade").

#### B-7. One missing component is treated as a reason to skip the whole board
- Medium · Teaching quality · TQB-6
- Where: "Skip it when" on about 15 boards. Examples:
  - Elderwood Draven: "No Recurve Bow by 4-2".
  - Solar and Elderwood Kayle: "No Needlessly Large Rod by 3-1".
  - Defender Cassiopeia: "No Needlessly Large Rod by 4-1".
- Problem: The 4-4 carousel, anvils and augments can fill the gap. The quizzes teach that a good-enough item beats waiting.
- Why it matters: Beginners will drop working boards over one component.
- Fix: Turn these into decide lines ("No Recurve Bow by 4-2: look for one at the 4-4 carousel and build {other core item} first"). Keep hard requirements only where the tile says "Requires…".

#### B-8. Kayle's stage 3 asks for six 3-stars at level 5
- Medium · Teaching quality · TQB-8
- Where: Solar and Elderwood Kayle, Stage 3.
- Problem: "Roll at level 5 at 3-1 for 2-star Kayle. Slow roll at level 5 for 3-star Leona, Ornn, Rakan, Xayah, Kayle and Sejuani. Level to 6 at 3-2." That is six 3-stars with one round before leveling. It is the only "Level 5 reroll (2-cost carry)" board; the other Kayle board rolls at 6.
- Why it matters: A beginner can't follow it.
- Fix: "Level 6 at 3-2, then slow roll for 3-star Kayle, Leona and Ornn." Check the style label against the guide.

#### B-9. "Can replace" swaps that switch off the board's main trait
- Medium · Teaching quality · TQB-9
- Where: Stage 5 lines:
  - Defender Cassiopeia "Rengar can replace Leona" (Defender 6 drops to 5, back to the 4 step).
  - Blossom and Brawler Ahri "Shen can replace Rakan" (Fae 2 and Vanguard 2 switch off).
  - Riftbeast Sivir "Taric can replace Rek'Sai" (Blackthorn 2 switches off).
- Problem: Following the suggestion weakens the defining trait without warning.
- Why it matters: It teaches swaps that make the board worse.
- Fix: Check that a late swap keeps every active step, or add the cost ("Defender drops to 4").

#### B-10. The positioning board has no names, no enemy side, and unusual layouts go unexplained
- Medium · UX / Teaching quality · B-6 (DR), TQB-11
- Where: board panel "Positioning" hex board (36px hexes on phones, about 70px on desktop). Unusual layouts: Riftbeast Brambleback (Krug alone in front, Taric and Sentinel in row 3, the melee carry in a back corner), Summoner Malphite, Riftbeast Sivir, Solar Akali.
- Problem: Eight faces with no names, and no label for the edge that faces the enemy. Names exist only in hover cards and the aria-label. Several layouts put one tank in front and others behind, while the quizzes teach "Tanks go in front and damage dealers behind". The auditor's inference: that lone tank holds Gargoyle Stoneplate ("Gain 10 Armor and 10 Magic Resist for each enemy targeting the holder"), so the layout may be deliberate. This is unsure.
- Why it matters: "Where each unit stands" is one of the page's three promises, and the pictures seem to break a rule the quizzes just taught.
- Fix: Add a small name tag under each hex (or numbers with a legend), plus "Front (enemy side)" and "Back" edge labels. Whether to add a per-board positioning note is in "Needs the owner's call".

#### B-11. Bad art crops: the face is missing or covered
- Medium · Design · B-3 (DR)
- Where: board tiles at every width; `art-focus.json`.
- Problem:
  - Solar Akali shows only flame and hair (there is no `splash` entry).
  - Elderwood Mama Beak shows wings, with the heads at the edge.
  - Riftbeast Brambleback's head sits behind the two-line name.
  - Elderwood Hecarim's face is tiny.
  - Juggernaut Caitlyn and Defender Cassiopeia are partly behind the name.
  - Aphelios has three tiles and Morgana two with the same crop.
- Why it matters: The art is how people recognize the carry.
- Fix: Add `splash` focus points for Akali (y about 0.45), Mama Beak (x about 0.6, y about 0.3) and Hecarim (zoom about 1.6). Move Brambleback's y up. Shift focus up by about 0.08 on two-line names.

#### B-12. The empty search result is hidden behind the suggestion box
- Medium · UX · B-4 (DR)
- Where: `/boards` after typing "jinx".
- Problem: "No unit or trait called "jinx" on these boards…" covers the page's own "No boards match. Clear a filter or the search." The count "0 of 30 boards" sits above the bar.
- Why it matters: The user sees an empty page and a floating note, with no clear way out.
- Fix: Show nothing in the drop-down when there are no suggestions. Make the page message a real empty state with a "Clear search" button. Put the count under the bar.

#### B-13. Each tile has 5 focusable faces: 187 tab stops on the page
- Medium · Accessibility / Responsive · B-9, B-10 (faces part) (DR), DC-13
- Where: tile faces row (`button aria-label="Taric"`, 20px on phones, 28px on desktop), on `/boards` and the home page "Boards to aim for".
- Problem: Each tile is 1 link plus 5 buttons that only reveal a name. Reaching the 10th board takes about 60 Tabs. On phones the faces are 20×20 (hit area about 26×32).
- Why it matters: Keyboard users are slowed down, and the touch targets are tiny.
- Fix: Set `tabIndex={-1}` on the faces and add the unit names to the tile link's description ("With Taric, Lillia, Morgana, Sentinel, Diana"). Keep tap and hover for the name, or drop the faces row on phones.

#### B-14. Filter counts ignore the search and other filters
- Medium · UX · B-5 (DR)
- Where: Filters dialog with unit Ahri picked.
- Problem: The chips show global counts ("Fast 9 5"). Picking "Fast 9" then gives "Show 0 results".
- Why it matters: The counts promise results that aren't there.
- Fix: Compute each chip's count with the current filters, as the `matching` prop already does for the footer. Gray out options with 0 results.

#### B-15. Version tabs don't show what changes
- Medium · UX · B-7 (DR)
- Where: detail panel, "3 versions: Main / Blossom team / Hunter team", "Pick a version to see what changes."
- Problem: Switching versions changes about 25 lines (4 units, 4 traits, an augment, most of the stage plan), and nothing marks which.
- Why it matters: Spotting the difference between two long panels is hard.
- Fix: Tag the units, items and traits that differ from Main, or add a one-line summary under the tabs ("Swaps Sett and Krug for Rakan and Yunara").

#### B-16. The step-by-step plan sits last in the panel
- Medium · Teaching quality / Design · B-8 (DR)
- Where: panel order: Positioning, Play it when / Skip it when / Commit or pivot, Items, Traits, Good augments, then How to play it. On phones the plan starts after about 1,900px.
- Problem: The most useful part for a beginner comes after the advanced "Commit or pivot" lines.
- Why it matters: Beginners may never reach the plan.
- Fix: Order: name and tags, How to play it, Positioning, Items, then When to play it / pivot. Or add an in-panel jump row: Plan · Board · Items · When.

#### B-17. The Boards page is 4.9MB of HTML (268KB compressed)
- Medium · UX (performance) · B-11 (DR)
- Where: GET `https://learningtft.com/boards`. The cheat sheet is 2.27MB raw, 212KB compressed.
- Problem: All 30 boards' full detail data appears to be inlined in a page that first shows only tiles.
- Why it matters: Mid-range phones parse all of it before the page is usable.
- Fix: Send only the tile data, and fetch a board's detail when its panel opens (or stream it after first paint).

#### B-18. Tile text is small on phones
- Low · Responsive / Design · B-10 (text part) (DR)
- Where: tiles at 375 (162px square, 2 per row).
- Problem: Name 13px, play style 12px, difficulty and versions 11px muted.
- Why it matters: The text is small for a beginner audience.
- Fix: At 375, try one column of larger square tiles, or raise the text to 14 and 13px.

#### B-19. Small board text errors
- Low · Content / Teaching quality · TQB-5, TQB-7, TQB-10, TQB-21
- Where and fix:
  - Juggernaut and Hunter Zyra: "You can build Archangel's Staff, Archangel's Staff and Hextech Gunblade". Write "two Archangel's Staffs and a Hextech Gunblade".
  - Riftbeast Brambleback: "A fast 9 board: level up first, roll later", then "Level to 8 at 4-2 and roll for 3-star Krug". Write "roll at 8 for Krug, then level to 9".
  - Riftbeast Draven: "Play Morgana if you miss Draven." Draven holds three attack items, and Morgana is a Magic Fighter. Say where the items go, or drop the line.
  - Solar Aphelios: Maokai's Vanguard Emblem reaches no new step (Vanguard 3; steps 2/4/6). "A Jeweled Gauntlet on the team" doesn't say who holds it. Check against the source, mark the emblem as spare or drop it, and name the holder.
- Why it matters: Each looks careless, and two teach the wrong move.

#### B-20. The only pink button on `/boards` is "Open the cheat sheet"
- Low · Design · B-12 (DR)
- Where: below the last tier.
- Problem: The one primary action is spent on a side trip.
- Why it matters: The page's real action is opening a board.
- Fix: Make it a secondary or quiet link.

#### B-21. The Filters button is icon-only on phones
- Low · UX · B-13 (DR)
- Where: `/boards` at 375 (42×48, accessible name "Filters").
- Problem: The word is dropped, and the funnel icon isn't obvious to everyone.
- Why it matters: Some players won't find the filters.
- Fix: Keep "Filters" visible, and shorten the search placeholder to make room.

#### B-22. The detail panel covers 93% of a 1440 screen
- Low · Design · B-14 (DR)
- Where: the panel is 1344px wide at 1440.
- Problem: It is called a side panel but acts like a full page. The 96px strip of grid at the left looks like a rendering gap.
- Why it matters: It looks like a layout bug.
- Fix: Cap the panel at about 64-72rem, or make it a full page view on purpose.

### Profile

#### P-1. Coaching-grade tips state rules the lessons contradict
- Medium · Teaching quality · TQB-20
- Where: `content/grading/index.ts` REPORT_TIPS (testers' report card).
- Problem:
  - Items: "Combine two item parts as soon as you hold them". The quizzes teach holding a key component while healthy and winning.
  - Upgrades: "Buy a unit whenever you already own a copy of it." That works against saving to 50.
  - Leveling: "Buy experience a little earlier each stage". That is wrong for reroll boards.
- Why it matters: The report card tells the player the opposite of what the quiz just marked right.
- Fix:
  - "Combine components as soon as they make an item your team can use; hold one only while you're healthy and winning."
  - "Buy copies of units you'll keep."
  - Make the leveling tip depend on board style, as `lib/rating/summary.ts:74` already does.

#### P-2. Coaching-grade text says "item parts" instead of "components"
- Medium · Content (owner wording) · TQB-19
- Where: `content/grading/index.ts:37` ("whether parts sat unbuilt"), `:79` ("Often ends with item parts unbuilt"), `:101` ("Combine two item parts…"); `lib/rating/describe.ts:92` ("parts combined early help you last").
- Problem: The text breaks the standing owner rule to say "components".
- Why it matters: The report card doesn't match the lessons' word.
- Fix: Replace with "components" (folds into P-1 at `:101`).

#### P-3. The report card is cramped at mid widths and repeats "private"
- Low · Design · DC-30
- Where: `/matches`.
- Problem: "PROFILE · PRIVATE TO YOU" sits on top of "LESSONS AND QUIZZES · PRIVATE TO YOU". "Practice quizzes · 1 of 7 graded" wraps, and the "from 5 recent practice answers" note is tiny. Guests get no note that their data lives only in this browser.
- Why it matters: Guests may lose progress without knowing it was at risk.
- Fix: Keep one "private to you" label, and stack the level columns below 1100px. Add "Saved in this browser only · Sign in to keep it" for guests.

#### P-4. Bad game IDs show the tester notice with status 200
- Low · UX · DC-31
- Where: `/matches/abc` (signed in, non-tester).
- Problem: An invalid ID shows the tester notice instead of "not found".
- Why it matters: It is acceptable for non-testers, but testers need a real 404.
- Fix: Make sure testers get the 404 page for a bad ID.

### Account

#### A-1. Sign-in and Settings lead with Riot data details most users don't need
- Low · UX / Content · DC-32
- Where: `/sign-in` "What we fetch from Riot" (5 bullets, shown open); `/settings`, the same block.
- Problem: A beginner who only wants to save lessons reads about ranked standings and match sampling.
- Why it matters: Long documentation on a sign-up page puts people off.
- Fix: Collapse it into `<details>` ("What we fetch from Riot (invited testers)"), open by default only for testers. Also give the 19px-tall "Settings" link on sign-in a 44px target (DC accessibility summary).

### Dropped or reframed

- TQB-12's option to "align the board layouts" with the assassin rule is dropped. The owner decided the question (see L-56).
- TL-A0b and TL-E11 (assassin, "unsure") are no longer open questions. They are part of L-56.
- No source finding asked to reverse an owner decision or add public stats, so nothing else was dropped. TL-M6 (absolute spending lines) is kept as a Low refinement of the owner's spending model.

---

## 4. Gameplay and factual errors

"Checked against" names the file the source auditor used. Rows marked **unsure** could not be confirmed from local game files and stay unsure until someone checks them in the game client.

| # | Claim (as shown) and where | Correct information | Checked against |
|---|---|---|---|
| 1 | "its 1-cost copies are most common at level 5": `decisions/01-spend-or-save.json:212`; `replays/decisions/01-spend-or-save.json:330` | 1-cost share is 75% at level 3, 55% at 4, 45% at 5. "Still common at level 5" | `data/sets/18/set-details.json` shopOdds |
| 2 | "Boards built on a 4-cost or 5-cost carry level first, usually to 8, and do their big roll there": `decisions/04-roll-down-or-save.json:52` | 5-cost units are 3% at level 8 and 15% at 9. 5-cost boards go to 9 (as the lesson's own replay says) | set-details.json shopOdds |
| 3 | "It's 3-5. … Stage 4 starts next round": `decisions/06-transitions-and-holders.json:143` | 3-6 and the 3-7 monster round come first | `data/rules.json` monsterRound 7 |
| 4 | "It's 5-1 … The carousel gives you an emblem": `replays/decisions/07-item-calls.json:381` | Carousels are at round 4 of a stage (5-4). Whether set 18 carousels offer emblems: **unsure** | rules.json carouselRound 4 |
| 5 | A 2-cost board that "stayed at level 7", rolling at 7 "because leveling makes 2-cost units rarer": `replays/decisions/04-roll-down-or-save.json:154`, `:207` | 2-cost share is already lower at 7 (30%) than at 6 (40%) | set-details.json shopOdds |
| 6 | "If only one rival held 3 copies: Enough would be left to keep rolling at 7 for the 3-star": `decisions/08-contested-boards.json:303` | 18 − 2 − 3 = 13 left; you need 7 and the rival needs 6, which is all 13 | rules.json pool 18 for 3-costs, 9 copies for a 3-star |
| 7 | "at level 8 the shop hardly shows 1-cost units at all": `next-steps/08-shop-odds.json:149` | 15% at level 8 (about 1 slot in 7) | set-details.json shopOdds |
| 8 | "Level to 7 on time" at 3-3: `decisions/04-roll-down-or-save.json:286`, `:326` | Level 7 is usual at 3-5 or 4-1 | `data/levelling.json` |
| 9 | "Roll once or twice" at 42 gold, marked correct: `replays/quick-start/level-or-reroll.json:239-244` | Two rolls leave 38, so interest drops from +4 to +3 | rules.json interest |
| 10 | "a loss costs you less right now than giving up interest would" at 4-2: `replays/quick-start/level-or-reroll.json:40` | A stage 4 loss is 7 + survivors (about 12-15 health) against +1 interest | rules.json damage |
| 11 | "you can buy copies … without touching your savings": `replays/quick-start/shop-and-upgrades.json:207` | Buying copies spends gold | arithmetic |
| 12 | "you're down to 27 health" at 3-3: `content/lessons/practice.ts:829` | At most about 59 lost by 3-3, so at least about 41 left | rules.json damage |
| 13 | 34 health at 3-2 after five losses: `data/sets/18/augment-examples.json:234-239` | At least about 53 left by 3-2 | rules.json damage |
| 14 | "It's 2-5 and your health is medium": `replays/decisions/03-your-opening.json:203` | Losing 41+ by 2-5 is impossible (at most 3 player fights at 2 + units) | rules.json damage |
| 15 | Health 48 at 3-5 (`replays/next-steps/scouting-and-pivoting.json:20`), 30 at 4-1 (`shop-odds.json:175`), 50 at 4-1 (`streaks.json:163`) | Each needs more surviving enemy units than the boards of those rounds hold | rules.json damage |
| 16 | Stage 2 tiles of 93, 86, 92 (`replays/decisions/01:293`, `03:20`, `04:20`); 33 at 3-5 (`replays/quick-start/level-or-reroll.json:196`) | Very unlikely (5-6 enemy units left in a stage 2 loss; 33 only if unlisted fights were heavy losses). **Unsure** for set 18 | rules.json damage |
| 17 | "One more loss … buys +3 gold": `replays/next-steps/streaks.json:42` | A win pays +1, so the extra loss nets about +2 over a win | rules.json pvpWinGold |
| 18 | Streak figure "WLWLWL": `replays/next-steps/streaks.json:220` | The state's last six are "LLWLWL" (`:167`) | the file itself |
| 19 | "with two traits on" (pairs-at-3-2): `augment-examples.json:531`/`~547` | Four on: Sprykin 3, Elderwood 3, Spellweaver 2, Brawler 2 | set-details.json traits |
| 20 | "Your board has no trait on": `augment-examples.json:658`, `:679-680` | Kog'Maw's Caustic (breakpoint 1) is on | set-details.json traits |
| 21 | "Only two of your units are Blossom, not enough to switch it on": `augment-examples.json:395` | The card's own Yunara makes 3, which switches Blossom on | set-details.json traits and augment text |
| 22 | "items made with a B.F. Sword give attack damage, and your carry deals magic damage": `augment-examples.json:391` | That magic carry holds Spear of Shojin and Hextech Gunblade, both B.F. Sword items | set-details.json recipes; meta-boards.json `da-18-zyra` |
| 23 | Salvage Bin+ short text: `augment-examples.json:32` | Leaves out "Selling champions breaks completed items into components" | set-details.json augments |
| 24 | "Rebuilding … loses fights … at 7 or more health each": `decisions/08-contested-boards.json` scenarios[1] | Minimum is 8 (base 7 + at least one unit). Trivial | rules.json |
| 25 | "What's left is the most you can ever find": `decisions/08-contested-boards.json:24` | Copies return when units are sold or a player is knocked out | general TFT rule, not in local files |
| 26 | Rival trait shows two "1 units" steps: cheat sheet Traits | The data has two 1-unit steps; breakpoints are [1, 2] | set-details.json traits |
| 27 | "climbs to 68 for level 9 and 68 for level 10": `quick-start/07-level-or-reroll.json:54` | The numbers are right; "climbs" is wrong because they are equal | rules.json |
| 28 | "Karma holds items until you find Malphite": Boards, Summoner Malphite | Karma holds Spear of Shojin + Void Staff, which end on Zyra. Malphite holds Gargoyle, Warmog's, Crownguard | meta-boards.json `da-18-malphite` |
| 29 | Malphite and Hecarim shown as "Carry": Boards | Both are tanks holding only defensive items | meta-boards.json; rendered page |
| 30 | "Five or more rivals contest Hecarim / Tristana: six 2-stars would use all 18 copies": Boards | On a level 7 reroll board the limit is one rival chasing the 3-star (2 × 9 = 18) | rules.json pool 18; `lib/boards/when.ts` |
| 31 | Traits lists on 9 boards (for example Riftbeast Draven missing Vanguard) | Vanguard 2 is active (Taric + Sentinel). Full list in B-2 | set-details.json breakpoints; recount from board units |
| 32 | "You hold components for Void Staff and Spear of Shojin: commit…": both Zyra boards | The displayed Zyra holds no Void Staff | meta-boards.json; rendered page |
| 33 | "pivot to Adaptor Sivir at level 8, which uses the same items": Juggernaut Ashe | Ashe shows Spear, Last Whisper, Red Buff; Sivir shows IE, Deathblade, Blue Buff: 0 shared | meta-boards.json; rendered page |
| 34 | "Rengar can replace Leona": Defender Cassiopeia | Defender 6 → 5, back to the 4 step | set-details.json Defender [2, 4, 6] |
| 35 | "Shen can replace Rakan" (Blossom and Brawler Ahri); "Taric can replace Rek'Sai" (Riftbeast Sivir) | Fae 2 and Vanguard 2 switch off; Blackthorn 2 switches off | set-details.json trait breakpoints |
| 36 | Adaptor Sivir "components for Infinity Edge and Spear of Shojin"; Vanguard and Solar Aphelios "components for Guinsoo's Rageblade and Kraken's Fury" | The shown builds are IE / Deathblade / Blue Buff (Sivir), Red Buff / Deathblade / Giant Slayer (Vanguard Aphelios), IE / Kraken's ×2 (Solar Aphelios) | meta-boards.json; rendered page |
| 37 | Solar Aphelios: Maokai's Vanguard Emblem | Gives Vanguard 3, which reaches no new step (steps 2 / 4 / 6; Taric and Diana already make 2) | set-details.json Vanguard breakpoints |
| 38 | Glossary "main tank" also called "solo front line": `content/glossary.json:588` | "Solo front line" is a board with one front-line unit, not another name for the main tank | TFT usage (not a data-file fact) |
| 39 | `three-left-go-bold`: level 9 with 9 units including Elder Dragon; trait row without Riftbeast | 10 spaces needed, and Riftbeast 3 is active | boards page "takes 2 spaces"; `lib/boards/derive.ts` unit bonus |
| 40 | "leveling then leaves about 36": `game-tempo:wait-for-the-4-2-augment` | 34 | rules.json XP cost and passive XP |
| 41 | Encounter: "some games have no encounter at all" (`set-notes.json:16`) vs "opens every game" (`glossary.json:45`, `quick-start/02-game-flow.json`) | Self-contradictory. Which is true: **unsure** (the encounter list isn't in `data/sets/18`) | the files themselves |
| 42 | Buying "During the fight" marked wrong: `replays/quick-start/game-flow.json:77-84`; lesson 02 | Auditor's understanding: you can shop, reroll, buy XP and use the bench in combat; only the board is locked. **Unsure** for set 18 (not in rules.json) | long-standing client behavior |
| 43 | Carry goes "on the side away from their strongest units" with no scouting note: `replays/quick-start/positioning.json:236-238` | Auditor's understanding: the enemy board is shown turned around while scouting. **Unsure** for set 18 | client behavior, not in local files |
| 44 | "You can usually swap a card you don't want for a new one" (augment reroll): `replays/quick-start/game-flow.json` replay [1] | **Unsure**: no augment-reroll fact in rules.json | — |
| 45 | Whether a Lesser Champion Duplicator copies 3-cost units: `augment-examples.json:420` | **Unsure** (item text not in set-details.json) | — |
| 46 | Whether set 18 carousels offer emblems or finished items: `decisions/07` checks[2]; `replays/decisions/07` | **Unsure** | — |
| 47 | How set 18 jumpers choose targets: `decisions/08:66`, `10:314`; `quick-start/08-positioning.json:46` | **Unsure** | — |
| 48 | Set notes' Wisp and encounter details ("seven kinds", "every 5-cost unit for 45 gold", "a list of 20"): `data/sets/18/set-notes.json` | **Unsure**: not in local game files | — |
| 49 | Lone front tank with Gargoyle on several board layouts is deliberate | **Unsure**: auditor's inference from the item text | set-details.json Gargoyle Stoneplate |
| 50 | Camille: "160/240/425 AD AP physical damage" | **Unsure** whether both tags are intended | cheat sheet card |
| 51 | Assassins "start in a back corner, ready to reach the enemy's back line"; "Kennen is a Magic Assassin, so it stands in a back corner": unit-classes lesson and replay, `role-stands`, `ns-read-attack-assassin` | **Decided by owner, fix in progress.** The set 18 Assassin role has no combat-start leap; Kennen rushes a nearby group | set-details.json roles and DA_18_Kennen |

**Checked and correct (samples from the sources):**
- Every XP cost, reroll count, interest step, streak payout, pool count and loss-damage sum tied to a situation.
- The shop odds table; the sell and loss tables.
- All 55 recipes in the cheat sheet picker.
- 51 augment short texts, with valid tiers and rounds.
- Role mana rules.
- The board pool math and emblem steps.
- Every suggested augment id on the boards.
- Tactician's Crown and Cape both give "+1 max team size". The Cape's text in set-details.json is borrowed from the Ring entry, but `data/sets/18/item-effects.json` gives DA_TacticiansCape (Frying Pan + Spatula) "+1 max team size" directly.

**Confirm in the game client** (facts the local files can't settle; the owner is the authority on how the game reads):
- Can you buy, reroll and buy XP during a fight, with only the board locked? (L-16)
- Is the enemy board shown turned around while scouting? (L-21)
- Can a game have no opening encounter? (L-28)
- Do Lesser Champion Duplicators copy 3-cost units? (L-31)
- Do set 18 carousels offer emblems or finished items? (L-51)

---

## 5. What is working well and should be kept

- **The look.** It is confident, legible and high contrast. Game pictures are clearly labeled "Picture of the game · made-up example". No AA contrast failures were found in the site's own text (lowest common pair 6.5:1), except text laid over board art (B-4, B-5).
- **The numbers.** Every number in a lesson situation is generated from its state and comes out right. Protect this with tests.
- **The "matters / why / changes / exception" format.** It names what flips each call (health, stage, plan, contest). It is the right answer to absolute rules; extend it to the pictures and short lines that lack it.
- **Interactive pictures.** They answer every press in plain language ("Bought 4 experience for 4 gold: 6 of 36 toward level 7"; "Not that one: that's the shop odds. Try again.").
- **The Fundamentals order and voice.** Survival, rounds, gold, shop, traits, items, level or roll, positioning, then a plan. Each card is short and gives the reason.
- **Quiz feedback.** The answer, why, "Why not your pick", a "Next game:" tip and a lesson link, with a kind 0/5 result ("None this time, and that is how learning starts").
- **The 41 advanced quiz scenarios.** Every wrong option loses for a reason the moment shows, and the copy math is done in the open. All 166 blind-solved answers matched the key.
- **Pool and contest teaching.** Copies left against copies needed, across all tracks and on the boards.
- **The cheat sheet search panel.** Kind chips with counts, two-icon recipes, arrow keys and Enter to jump. Hover cards work on touch.
- **Boards.** The tier sections with one-line meanings; deep links that open the panel with correct focus handling; the search combobox and URL chips.
- **Phone and keyboard basics.** No sideways scroll at 375. Sticky Next in lessons, a solid mobile menu, visible 3px yellow focus rings, a fully keyboard-playable practice board, and reduced motion respected everywhere.
- **The locked final quiz page.** The "Still to do" list plus Continue. The done page should copy it (L-1).
- **The account basics.** Delete needs typing "delete", sign-out explains what is kept, and `/settings` redirects signed-out users to sign-in.

---

## Needs the owner's call

1. **Board positioning layouts** (B-10). Several boards put one Gargoyle tank alone in front. Are the source layouts intentional? If yes, should each such board get a one-line positioning note in your words?
2. **Home page step 3** (H-2). Keep selling the coaching grade to every visitor, shrink it to a "Coming for testers" aside, or show it only to testers?
