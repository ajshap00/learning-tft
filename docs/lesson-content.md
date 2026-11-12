# Lesson Content — First Draft

> Update 2026-11-12 (wording rewrite): the live lesson text is in `content/lessons/*/*.json` and follows "Lesson shape and wording rules" just below. The drafts further down are history; edit the JSON files.

## Lesson shape and wording rules (2026-11-12)

Shape (`lib/lessons/types.ts`, checked by the loader with `LESSON_LIMITS`):
- `title`: 2 to 6 words, at most 40 characters.
- `subtitle`: one line under the title, at most 13 words and 80 characters. It says exactly what the lesson covers; it is not a second hook.
- `goal`: finishes "After this lesson you can ..." (leave that lead-in out).
- `pictureTask`: one line telling the learner what to do with the picture ("Press Lose a fight and watch your health drop").
- `sections`: 2 to 4, each a plain 2 to 5 word `heading` and 1 to 3 short `lines`. Order: what it is, how it works, what you do.
- `terms` (optional, "New words"): every game word the lesson teaches first, meaning under 12 words. A word appears only in the lesson that first teaches it (a test checks).
- Unchanged: `id`, `track`, `order`, `visual`, `visualAlt`, `inGame` (Read more tips), `mistake`, `checks`, `{{placeholders}}`. Ids never change: saved progress is keyed by them.

Wording:
- Title: engaging and concrete, says what the learner gets or does ("Make your gold earn gold", "Bigger team or stronger units?"). No bare topic nouns, no hype, no exclamation marks, no puns that hide the topic: a beginner scanning the board must still see which lesson covers gold, items or traits.
- Body: about a 10-year-old reading level. Sentences under 15 words, one idea each. Say "you". Explain every game word the first time it appears. No idioms, no undefined jargon, no filler. British spelling, except game stat names as the game writes them ("armor").
- Coverage: keep every fact the lesson teaches; fill gaps only with core rules that are stable across sets. Numbers only through `{{placeholders}}` from `data/rules.json`; if a fact needs a number that is not there, say it without the number. Never name a unit, trait, item or augment (pictures pick them from set data). Never tell the player what to do in a live game; this is study material.
- Checks: each question is answerable from that lesson's own sections. A miss is "Not quite".
- Never call anything rank, MMR or ELO.

Earlier update (2026-11-11): each lesson added a one-line teaser (now `subtitle`), `inGame` points and an optional `mistake`; ideas from two beginner guides were folded in; a ninth lesson, "Your first game plan", was added.

All numbers below are core TFT rules that have been stable across sets, but each set can change them. Check every number against the live patch before shipping. Keep numbers in a data file (`data/rules.json`) so one edit updates every lesson.

Set-specific things (unit names, traits, the set mechanic) are left out on purpose. Examples that need a unit or trait should pull one from the current set data.

## Part 1: Quick-start tutorial (8 lessons, about 10 minutes)

Format per lesson: one screen, one visual, 3 or 4 short lines, one check question.

### Lesson 1: How you win
- Eight players. Everyone starts with 100 health.
- Your team fights another player's team automatically each round.
- Lose a fight and you lose health. At 0 you are out.
- Finishing in the top 4 counts as a good game. First place is the goal.

Visual: 8 player portraits with health bars.
Check: "You finish 3rd. Good result or bad result?" Answer: good, top 4.

### Lesson 2: The flow of a game
- A game is split into stages (1, 2, 3...) and each stage into rounds (2-1, 2-2...).
- Most rounds are fights against other players.
- Some rounds are against monsters. They drop items and gold.
- Carousel rounds let every player grab one unit with an item from a shared circle. Players with the lowest health pick first.

Visual: a stage timeline with icons for player fight, monster round, carousel.
Check: "Who picks first on the carousel?" Answer: players with the lowest health.

### Lesson 3: Gold
- You earn gold every round.
- Interest: +1 gold for every 10 gold you are holding, up to +5 at 50 gold.
- Win streaks and loss streaks pay bonus gold.
- Gold is spent on three things: units, rerolling the shop (2 gold), and buying experience (4 gold).

Visual: gold pile with interest markers at 10, 20, 30, 40, 50.
Check: "You have 34 gold at the end of the round. How much interest?" Answer: 3.

### Lesson 4: The shop and upgrading units
- The shop offers 5 units each round. Units cost 1 to 5 gold.
- Three copies of the same unit combine into a 2-star version. It is much stronger.
- Three 2-star copies combine into a 3-star.
- Units you are not using sit on your bench. You can sell them back.

Visual: three identical units merging.
Check: "How many copies of a unit make a 3-star?" Answer: 9.

### Lesson 5: Traits
- Every unit has traits (shown under its name).
- Put enough units with the same trait on the board and the trait turns on, giving a bonus.
- More units of that trait make the bonus stronger (bronze, silver, gold).
- A board of units that share traits beats a board of random strong units.

Visual: trait tracker lighting up as units are added.
Check: "A trait needs 2 units to activate. You have 1 on the board and 1 on the bench. Is it active?" Answer: no, bench units do not count.

### Lesson 6: Items
- Item components drop from monster rounds and the carousel.
- Two components combine into a completed item.
- A unit can hold 3 items.
- Items are strongest stacked on your main damage dealer (your "carry") and your main tank.

Visual: two components combining, then placed on a unit.
Check: "Better: 3 items on your best unit, or 1 item each on 3 units?" Answer: usually 3 on the best unit.

### Lesson 7: Level up or reroll
- Your level sets how many units you can field. Level 6 means 6 units.
- Higher levels also make expensive units appear more often in the shop.
- Buying experience makes your board bigger. Rerolling helps you find copies to upgrade.
- Beginner rule: do not spend below 50 gold in the early game unless you are losing a lot of health.

Visual: level bar with board slots unlocking.
Check: "You are level 5. How many units can you put on the board?" Answer: 5.

### Lesson 8: Positioning
- Tanks go in the front rows. Damage dealers go in the back.
- Units mostly attack the nearest enemy.
- Keep your carry away from the corner the enemy is attacking.
- You can move units freely between fights.

Visual: board with front row and back row highlighted.
Check: "Where does a fragile ranged damage dealer go?" Answer: back row.

### Finish screen
"That is enough to play. Go play 3 games. Do not worry about winning. Come back and we will look at them together."

### Check questions (rules, 2026-11-12)
Each lesson has 3 questions, asked one at a time (`checks` in the lesson JSON, 1 to 4 allowed). Each tests understanding of that lesson's own text (a short situation, "which of these", "what happens if"), never trivia, and never a fact the lesson did not teach. 3 options, one clearly best; the explanation restates the idea. A miss is "Not quite", never "wrong". The text lives in `content/lessons/*/*.json`.

## Part 1b: Next steps (7 lessons, "For after your first few games")

Files in `content/lessons/next-steps/`. Same shape as quick-start. No numbers except from `data/rules.json` or set data; no unit, trait, item or augment names (pictures pick them from the catalogue).

| # | Lesson | Idea | Visual | Try it |
|---|---|---|---|---|
| 1 | Scouting and pivoting | Look at other boards early in stage 2 and after losses; change plan when two or more players want your units | look-around | none |
| 2 | Unit classes | Attack or Magic plus a job; what each job wants | class-wants | none |
| 3 | Who gets the item | An item helps most on a unit that uses its stats; build parts now | item-combine | give a defensive part to the front unit, an offensive part to the back unit |
| 4 | Front line or back line | Watch how you lose; strengthen the side that gave way; balance | board-rows | none |
| 5 | Choosing augments | Economy, combat, plan; choose by health and board; only economy is risky | stage-timeline | none |
| 6 | Shop odds | Each level changes the odds; refresh where the cost you need is common | shop-odds (real table) | none |
| 7 | Easy boards to start with | Example boards from set data; easy to build, not the strongest | starter-boards | none |

Softened from the outline: the class wording says "many unit cards" (the set data gives a class to only 11 units); scouting looks at "where the strongest boards put their main damage dealer" rather than the next opponent's, since the next opponent is not always known before a fight.

## Part 2: Stage tips for practice games (static)

Shown on the companion page. The player taps to move to the next stage. Tips never change based on the live game. Each tip names a decision and gives options, not an order.

| Stage | Tip |
|---|---|
| 1 (opening) | Buy cheap units and pairs. Any 2-star helps early. Check which traits your first units share. |
| 2-1 | Decide: are you strong enough to win fights, or better off saving gold? Both are fine. |
| 2 (rest) | Try to end rounds on 10, 20, or 30 gold for interest. Combine components if it makes your board stronger now. |
| 2 carousel | Think about which component finishes an item you can use. |
| 3-1 | Look at your gold. Near 50 means your economy is healthy. |
| 3-2 | Common moment to level up. Ask: would one more unit turn on a trait? |
| 3 (rest) | Check your health. Above 70 you can keep saving. Below 50 consider spending to get stronger. |
| 4-1 | A big decision round. Options: level up for a bigger board, or reroll to upgrade what you have. |
| 4 (rest) | Are your 3 best items on one unit? Is that unit protected in the back? |
| 5 and later | Spend your gold. Unspent gold when you are eliminated is wasted. Move your carry between fights. |

Settings: tips on or off, chosen before each game and changeable any time.

## Part 3: Advanced lessons (outline only, unlock after first review)

Each maps to a rating skill area so the review can recommend it.

| Lesson | Skill area |
|---|---|
| Interest and when to break it | Economy |
| Win streaks and loss streaks | Economy |
| Levelling timings: standard, fast 8, slow roll | Levelling |
| Shop odds by level | Levelling |
| Slamming items versus holding components | Items |
| Choosing a carry and a tank for items | Items |
| Trait breakpoints and when to stop chasing a trait | Traits |
| Flex play: picking a composition from what you are offered | Traits |
| Unit quality: when 2-stars beat higher-cost 1-stars | Board strength |
| Capping your board in the late game | Board strength |
| Augment choices | Set-specific |
| The current set mechanic | Set-specific |
| Scouting and positioning against threats | Positioning (no rating data) |
| Reading the lobby and contested compositions | Consistency |

## Feedback wording rules

- Start with one thing that went well.
- One fix per skill area, tied to a real number from the game: "You finished 6th holding 38 gold. Spending it in stage 5 could have bought upgrades."
- Never say "bad" or "wrong". Say "next time, try".
- Always link the fix to a lesson.
