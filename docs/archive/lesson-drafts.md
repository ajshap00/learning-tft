# Lesson drafts (archive)

The first drafts of the Fundamentals lessons, moved verbatim from `docs/lesson-content.md` on 2026-11-17. History only: the live lesson text is in `content/lessons/*/*.json`.

The drafts below are the first version (one screen, one visual, 3 or 4 short lines, one check); the headings carry each lesson's current title and id. The live text is in `content/lessons/quick-start/`.

### Lesson 1: Win the survival game (`how-you-win`)
- Eight players. Everyone starts with 100 health.
- Your team fights another player's team automatically each round.
- Lose a fight and you lose health. At 0 you are out.
- Finishing in the top 4 counts as a good game. First place is the goal.
- "Stage" is taught here (a lesson 1 term), because losses grow each stage; lesson 2 teaches reading "3-2". The picture's key also says what the level badge means (2026-11-14).

Visual: 8 player portraits with health bars.
Check: "You finish 3rd. Good result or bad result?" Answer: good, top 4.

### Lesson 2: Know your rounds (`game-flow`)
- A game is split into stages (1, 2, 3...) and each stage into rounds (2-1, 2-2...).
- Most rounds are fights against other players.
- Some rounds are against monsters. They drop components and gold (lesson 2 glosses "components" on first use as the small pieces that combine into items; lesson 6 teaches the word, owner 2026-11-15).
- "Set" is explained where it first appears, at augments (a season with its own units and items), and is in the glossary (2026-11-14).
- Carousel rounds let every player grab one unit with an item from a shared circle. Players with the lowest health pick first.

Visual: a stage timeline with icons for player fight, monster round, carousel.
Check: "Who picks first on the carousel?" Answer: players with the lowest health.

### Lesson 3: Make your gold grow (`gold`)
- You earn gold every round.
- Interest: +1 gold for every 10 gold you are holding, up to +5 at 50 gold.
- Win streaks and loss streaks pay bonus gold.
- Gold is spent on three things: units, rerolling the shop (2 gold), and buying experience (4 gold).
- Joining rule with lesson 4 (2026-11-14): until the big spending (stage 4's big roll, then stage 5 on), spend only the gold above your last full 10; lessons 7 and 9 show when the big spending comes.

Visual: gold pile with interest markers at 10, 20, 30, 40, 50.
Check: "You have 34 gold at the end of the round. How much interest?" Answer: 3.

### Lesson 4: Upgrade your units (`shop-and-upgrades`)
- The shop offers 5 units each round. Units cost 1 to 5 gold.
- Three copies of the same unit combine into a 2-star version. It is much stronger.
- Three 2-star copies combine into a 3-star.
- Units you are not using sit on your bench. You can sell them back.
- Read more repeats lesson 3's rule: buy early pairs with only the gold above your last full 10, and points to lesson 7 for the big spending (2026-11-14).

Visual: three identical units merging.
Check: "How many copies of a unit make a 3-star?" Answer: 9.

### Lesson 5: Build trait bonuses (`traits`)
- Every unit has traits (shown under its name).
- Put enough units with the same trait on the board and the trait turns on, giving a bonus.
- More units of that trait make the bonus stronger (bronze, silver, gold).
- A board of units that share traits beats a board of random strong units.

Visual: trait tracker lighting up as units are added.
Check: "A trait needs 2 units to activate. You have 1 on the board and 1 on the bench. Is it active?" Answer: no, bench units do not count.

### Lesson 6: Build powerful items (`items`)
- Components (the small pieces that combine into finished items) drop from monster rounds and the carousel.
- Two components combine into a completed item.
- A unit can hold 3 items.
- Items are strongest stacked on your main damage dealer (your "carry") and your main tank.

Visual: two components combining, then placed on a unit.
Check: "Better: 3 items on your best unit, or 1 item each on 3 units?" Answer: usually 3 on the best unit.

### Lesson 7: Level up or reroll? (`level-or-reroll`)
- Your level sets how many units you can field. Level 6 means 6 units.
- Higher levels also make expensive units appear more often in the shop.
- Buying experience makes your board bigger. Rerolling helps you find copies to upgrade.
- Beginner rule: once you have 50 gold, do not spend below it before your big roll-down unless you are losing a lot of health.
- The big roll-down comes at level 8 in stage 4 for most plans; plans built on cheap units roll down earlier, at a low level (2026-11-14).

Visual: level bar with board slots unlocking.
Check: "You are level 5. How many units can you put on the board?" Answer: 5.

### Lesson 8: Position for success (`positioning`)
- Tanks go in the front rows. Damage dealers go in the back.
- Units mostly attack the nearest enemy.
- Keep your carry away from the corner the enemy is attacking, and away from the enemy's strongest units (the default).
- "Put a carry that hits the back row on the same side as the enemy carry" is not taught in Fundamentals (removed 2026-11-14; it needs unit roles, so it belongs in Intermediate).
- You can move units freely between fights.

Visual: board with front row and back row highlighted.
Check: "Where does a fragile ranged damage dealer go?" Answer: back row.

### Lesson 9: Your first-game gameplan (`first-game-plan`)
Added after the first draft: the earlier lessons joined into one plan for a first game, with the `game-plan` picture.

One spending timeline (owner, 2026-11-14), used in the cards, the picture (`components/lesson/visuals/GamePlan.tsx`), Read more, lesson 3's "big spending" line and lesson 7:
- Early game, stage 1: pairs of cheap units, combined items, strongest board.
- Middle, stages 2 and 3: save toward 50 gold, spending only on level ups that keep you on pace and on cheap copies from the gold above your last full 10.
- Stage 4: the big roll at level 8, carry and main tank first.
- Stage 5 on: spend freely, because gold held when you are knocked out is wasted.
- Exceptions stay conditional: losing a lot of health means spending earlier; plans built on cheap units roll earlier at a low level.
- Riot-powered coaching is for invited testers: the "After each game" card and recap work for everyone (the checklist), and only testers are told about the coaching grade.

