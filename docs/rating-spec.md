# Rating Spec — Version 4.2

Version 4.2 (2026-11-14, config version 14) is an honesty pass: the grade now only claims what finished match data shows (`docs/milestone-4b-plan.md`, section 2: no positions, no timing, no shops, no scouting). Two subjects are renamed on screen to say what they measure: Positioning becomes **Result for your team** (renamed **Making the most of your team** on 2026-11-15, linked to the lesson on reading lost fights) and Scouting becomes **Contested units**. Their keys in code and in stored grades stay `positioning` and `scouting`, so saved grades keep working. Contested units now leaves sparse boards out, as every lobby comparison already did, and a missing gold number is "not enough data" instead of scoring as 0 gold. Weights and thresholds are unchanged, and no score of the 360 stored boards moved (see "Validation").

Version 4.1 (2026-11-13) is a calibration pass over every board of every stored lobby (360 boards, not only the owner's 45). Version 4 had lost discrimination: Items scored 100 in 93% of games, and 8th places mostly earned A or B. Version 4.1 rebuilds Items from checks that vary between games, reweights the subjects by how well each separates top-4 from bottom-4 boards, and narrows the letter bands to 10 points, so letters follow a gradient by place (see "Calibration targets" and "Validation").

Version 4 (2026-11-13) kept the six report-card subjects of version 3 and makes three of them know more about the game: Leveling expects the level that suits the board's style, Upgrades weighs each upgrade by the unit's cost, and Items looks at which units hold defensive items. It adds display-only team notes, a lobby line and per-game self-checks to the test results. Every rule below was checked against the stored games before it was kept (see "Validation"). Milestone 4b will judge boards against the comps being played, using our own stats from high-ranked games (see "Comp stats" in `technical-spec.md`).

## What it is

A private coaching grade for each game, built only from end-of-game match data. It shows the player where to improve. It is not a rank.

Policy guard (Riot bans alternatives to its ranking system, including MMR and ELO calculators):
- Call it "coaching grade" in the interface. Never "rating", "MMR", "ELO", or "rank" (not even "ranked about…" in sentences).
- Show letter grades first, numbers second.
- Only the linked player sees it. No leaderboards, no comparing players by name.
- It never predicts or replaces the official rank.

## Inputs

From tft-match-v1, for the player: `placement`, `level`, `last_round`, `gold_left`, `units` (star level, items), `traits` (units counted and tier reached). When `gold_left` is missing it stays unknown: Gold gets "not enough data" (reason `not-recorded`) rather than counting as 0 gold.
For the lobby: placement, level and units of all eight players, used only for after-game comparison numbers. Names are never used.

From the set's game files (`data/sets/<set>`), resolved when the grade input is built so the grading stays pure:
- each unit's name, cost, traits and role (tank, fighter, caster, marksman, assassin or specialist; roles the files lack come from the set lookup named in CLAUDE.md, and count as set facts);
- each item's name, kind (part, finished, emblem, tactician's item, radiant, artifact, support) and saved stat kinds;
- each trait's name and breakpoints; an emblem's trait.

Not used for grading: recommended boards, recommended items or any board strength from TFT Academy, MetaTFT or tactics.tools (owner, 2026-11-11). `data/levelling.json` (the levelling guide) and `data/rules.json` (owner-confirmed rules) are used for expectations and wording.

A board with fewer units than level − 2 is not a real final board: subjects that need the board get "not enough data", and that board is left out of every lobby comparison.

## Board words

**Item kind for roles.** Stats are sorted into offensive (attack damage, ability power, attack speed, critical strike chance, damage amp, omnivamp) and defensive (health, armor, magic resist); mana regeneration counts for neither. A finished item, radiant item or artifact is *offensive* when it gives more offensive stat kinds than defensive ones, *defensive* when it gives more defensive kinds, otherwise *flexible*. Emblems, tactician's items and support items are *flexible*. An item whose text says it equips random items each round (Thief's Gloves and its radiant form) makes its holder's items *random*: they are not judged, because the player did not choose them. Lists in `ITEM_STATS` (`config/rating.ts`).

**Item damage type.** An offensive item feeds *attack* when it gives attack damage and no ability power, *magic* when it gives ability power and neither attack damage nor attack speed, and both otherwise. Attack speed and crit alone suit every carry (attack speed also fills mana, so casters use it), so they never make an item attack-only. This is narrower than the unit-classes lesson's rule of thumb on purpose: in the stored lobbies, attack-speed and crit items on magic carries were as common in the top 4 as in the bottom 4. Lists in `ITEM_STATS`.

**Role side.** Tank = front line. Caster and marksman = back line. Fighter, assassin, specialist and unknown = either side (fighters and assassins often carry or dive, so they are never called out).

**Main carry** (Items): the unit, not a tank, holding the most finished items that are not defensive, then the most finished items, ties going to the more valuable unit (cost × star multiplier). When only tanks hold items, the tank holding the most. A holder of random items counts its items like any other.

**Carry and tank** (lines and team notes): the carry is the unit holding the most offensive items (at least 2), ties going to the more valuable unit. The tank is the unit holding the most defensive items (at least 2), same tie rule.

**Board style** (final board only, `BOARD_STYLE`):
- *Reroll*: a 3-star unit costing 1 to 3 that holds 2 or more finished items, or two or more 3-star units costing 1 to 3. Its reroll cost is the highest cost among those units (the itemized ones first).
- *High-cost*: not reroll, and at least half the units cost 4 or 5.
- *Standard*: anything else, and any sparse board.

## Subjects

Each subject scores 0 to 100. All numbers live in `config/rating.ts`. Each subject's on-screen name and description (`AREA_INFO` in `content/grading`) say what it reads from the end of the game and what it can't see; the key in brackets is the id in code and in stored grades.

Each subject's lesson is set by id in `AREA_INFO` (`content/grading`). A lesson may sit in any track: ids are unique across tracks, and `lessonLink` (`lib/lessons`) builds the URL with the right track. `tests/grading-lessons.test.ts` checks every link. Changing a link changes stored summaries, so it bumps `RATING_CONFIG_VERSION`.

### 1. Gold (weight 5) — lesson: Make your gold grow (`gold`)
Unchanged rules; weight 15 → 5 in version 4.1 (it barely relates to placement, see "Validation"). Gold left when the game ended, the only gold number Riot's record has (not when it was spent): 0–9 = 100, 10–19 = 80, 20–29 = 60, 30–49 = 35, 50+ = 10. The winner is never penalised (100). No gold number in the record (version 4.2) → "not enough data", left out of the overall like any other missing subject; before 4.2 it was read as 0 gold and scored 100. The line turns leftover gold into shop refreshes (`rerollCost`, 2 gold) and experience buys (`xpCost`, 4 gold) from `data/rules.json`.

### 2. Leveling (weight 10) — lesson: Level up or reroll? (`level-or-reroll`)
Unchanged rules; weight 15 → 10 in version 4.1. It compares the final level with the stage reached; the record has no timing, so the wording says "a level that matches how long you lasted", never "on time" or "on pace".

Expected level by stage reached and board style. Stage 1 has no expectation ("not enough data"). Later stages use the last column.

| Board | Stage 2 | 3 | 4 | 5 | 6+ |
|---|---|---|---|---|---|
| Standard | 4 | 5 | 7 | 8 | 8 |
| High-cost | 4 | 5 | 7 | 8 | 9 |
| Reroll, 1-cost | 4 | 5 | 6 | 7 | 8 |
| Reroll, 2-cost | 4 | 5 | 6 | 7 | 8 |
| Reroll, 3-cost | 4 | 5 | 7 | 7 | 7 |

Score by levels below expected: at or above = 100, one below = 65, two below = 30, three or more = 0.

Where the numbers come from: the standard row is version 3's. High-cost boards add level 9 from stage 6: the levelling guide reaches 9 at 5-2 to 5-5, and like the other rows this allows about one stage of slack. Reroll rows follow the guide's stay-at levels (1-cost reaches 5 around 3-1 and stays there until the 1-cost units are 3-star, 2-cost rolls at 6, 3-cost reaches 7 around 4-1 and slow rolls there); the guide gives no later timings for 1-cost boards and only "7 near 4-5, 8 near 5-2" for 2-cost, so the later reroll columns (one level a stage after the 3-stars, one stage of slack) are our choice, checked against the stored games.

### 3. Upgrades (weight 35) — lesson: Upgrade your units (`shop-and-upgrades`)
Unchanged rules; weight 20 → 35 in version 4.1 (the subject that separates best).

Upgrade value = Σ over the final board of the unit's cost × 1 for a 2-star, × 3 for a 3-star (a 3-star is three 2-stars joined). A 2-star 4-cost counts 4, a 2-star 1-cost 1, a 3-star 1-cost 3, a 3-star 3-cost 9. `clamp(value / medianValueOfTop4 × 75)`. If the top-4 median is 0, any upgrade scores 100 and none scores 75. Not enough data for a sparse board. The line names the most valuable upgrade on the board.

### 4. Items (weight 25) — lesson: Build powerful items (`items`)
Version 4.1. Start at 100, then take off (`ITEMS` in `config/rating.ts`):
- **Item slots used**: finished items on the board (emblems, radiant items, artifacts and random items count) against the median of the lobby's usable top-4 boards: (1 − yours ÷ top-4 median) × 60, up to 30. Nothing when the top 4 held none. 6 off for every 10% below the top 4.
- **Full main carry** (from stage 4): 10 for each finished item the main carry is short of 3 (no unit holding a finished item: 30).
- **Damage type**: 10 when the main carry holds 2 or more damage items of the other damage type and none of its own (attack items on a magic carry, magic items on an attack carry). Hybrid carries and units without a role are not judged; attack items never count against a marksman, which deals its damage by attacking.
- **Front line** (from stage 4): 5 for each defensive item short of 3 on the front line: units that are not back line (tanks, fighters, assassins, specialists), other than the main carry.
- **Items on low-value units** (from stage 4): 5 for each damage or defensive item on a 1-star unit costing 1 to 3 that is not the main carry, up to 15 (those units rarely stay on the final team). Emblems, tactician's items and other flexible items are not counted: they do their job on any unit.
- **Loose parts**: 15 per item part still unbuilt on a unit, when 2 or more are (a single part had nothing to combine with; parts on the bench are not in Riot's record).
- **Defensive items on a back-line unit**: 15 for each caster or marksman holding 2 or more defensive items and no offensive item.

Floor 0. The line names the rule that took off the most, with its units and numbers (ties in this order: back-line defensive items, damage type, loose parts, full carry, front line, low-value units). The item count against the top 4 speaks only when no other rule took anything off, and states the numbers with "teams that last longer collect more": in the stored lobbies it fired on most boards and partly reflects survival, so it should not crowd out a check the player can act on. When nothing was taken off, the line names the carry and tank.

The record shows the items held at the end, not when they were built, so the wording speaks of items finished by the end, never "built quickly".

Players knocked out early had less time to build items, so item slots used partly reflects how long a player lasted (within the same stage reached it barely separates places); it is still the plainest item habit the record shows: finished items help in every fight, parts on the bench do not.

### 5. Making the most of your team (key `positioning`, weight 20) — lesson: Front line or back line? (`frontline-or-backline`)
Unchanged rules (weight 20); named Positioning before version 4.2. Riot's record has no board positions, so this does not measure positioning: it compares where the player finished with where the final team's board value put them. The wording says only that ("finished 2 places higher than its strength suggested"), never that fights, unit placement or saved health won places.
- Unit value = cost × star multiplier (1-star 1, 2-star 3, 3-star 9). Board value = sum over fielded units.
- Expected place = where the player's board value ranks among the lobby's usable final boards (1 = strongest; ties share the average place).
- `score = 75 + (expected place − actual place) × 12.5`, clamped. A win scores 100.

### 6. Contested units (key `scouting`, weight 5) — lesson: Scout others, then adapt (`scouting-and-pivoting`, Intermediate track)
Weight 10 → 5 in version 4.1; named Scouting before version 4.2. It measures overlap between final boards, not whether the player scouted: the record has no scouting or shop history.
- Core = the player's 3 most valuable distinct units. Another player contests the core when their final board holds at least 2 of them. Sparse boards (fewer units than level − 2) are left out, as in every lobby comparison (version 4.2).
- Score by contesting players: 0 = 100, 1 = 75, 2 = 45, 3+ = 20.

Traits are not scored (2026-11-11, owner): strong comps can run few traits on purpose. Milestone 4b judges traits against the comp being played.

## Overall grade

`overall = Σ(areaScore × weight) / Σ(weights of graded areas)`, one decimal. Placement is shown beside the grade, not inside it.

| Overall | Grade |
|---|---|
| 90+ | S |
| 80 to 89 | A |
| 70 to 79 | B |
| 60 to 69 | C |
| below 60 | D |

Version 4.1 narrowed the bands from 15 to 10 points: with 15-point bands no choice of weights gave 7th and 8th places mostly C or D, because the stored boards' overall scores run from about 94 (median winner) to about 64 (median 8th). A score of 75, meeting the top-4 median in Upgrades or finishing where your team's strength put you, now reads as B ("steady").

### Calibration targets (version 4.1)

Checked over every board of every stored lobby, never only the owner's games:
- Each subject separates: its top-4 median is clearly above its bottom-4 median (both reported, with the correlation with placement), with a real spread (no subject at 100 for most boards). **Not met** for Gold, Leveling and Contested units (at 100 for 70%, 93% and 57% of boards, equal medians): they were down-weighted, not fixed (see "Validation").
- Overall letters follow a gradient: 1st–2nd mostly S/A, 3rd–4th mostly A/B, 5th–6th mostly B/C, 7th–8th mostly C/D, while an 8th place with genuinely good numbers can still earn a B.
- Placement stays out of the formula directly: Making the most of your team already compares place with team strength.

Each subject gets its own letter from the same table. When 2 or more subjects have no data, the letter stops at A and the screen says "Marked on N of 6 subjects".

## Per-game summary

Templates, no AI:
1. Something that went well: a top-4 finish first; otherwise the best-scoring subject with its number.
2. One "next time, try" sentence for the weakest subject with its number, chosen only among subjects scoring under 90 whose own facts show a real shortfall (version 4.1, config version 13): Gold left gold that cost points; Leveling below the expected level; Upgrades below the top-4 median; Items with any rule taking points off (the item count is itself a comparison with the top 4); Making the most of your team finished below the place the team's strength predicted; Contested units with at least one other final board sharing the core. A subject that matched or beat the top 4 is never the nudge, even when it is the lowest score (a winner whose upgrades beat the top 4 is not told to upgrade more). No subject with a shortfall → no line (a top-4 finish is already the praise). A near-empty final board overrides all of this: "try filling every slot your level allows", linked to the level lesson.
3. Link to that subject's lesson.

## Test results (one game)

Each subject shows its letter, its score and one line from this game's numbers (for example "Ended with 39 gold: 19 shop refreshes or 9 experience buys left unspent", "Level 7 in stage 5 on a high-cost board: aim for 8"), and its lesson link.

**Team notes** (display only; they never change a grade; at most `TEAM_NOTES.maxNotes`):
- *Idle unit*: a 1-star unit costing 1 to 3 with no items that adds to no active trait (its own traits and any emblem's). When the board has an active trait one unit short of its next breakpoint, the note says that a unit for that trait would earn the slot.
- *Low-cost carry not at 3 stars*: the carry costs 1 to 3 and is below 3 stars. The note names the level the guide rolls at for that cost.

**Lobby line** (display only): half the lobby's level ("Half the lobby reached level 9 or higher") and the player's final team against the top 4's median board value ("about 80% as strong as the top-4 teams"). Never another player's name.

**What this grade can't see**: short, game-specific self-checks in the coach voice, in a fold:
- the record of a finished game has no unit positions, no timing, no scouting and no shop history, so every subject is read from how the game ended: a guide, not a verdict;
- did your carry (named) die before casting, and where should it stand;
- when you spent: the grade sees only the gold left at the end;
- components on the bench aren't in Riot's record;
- team strength and Making the most of your team come from the end of the game, and players knocked out early leave earlier teams;
- Contested units compares final teams only: it can't see whose boards you looked at, what your shops offered or who changed plans;
- judging how strong your team plan was this patch comes in a later update.

**Why this grade** (how the screen explains it): each subject shows its letter, score and one line from this game's numbers (the match details that counted); unfolded, it says what it measures and what it can't see. The teacher's note gives one thing that went well and at most one thing to try next game, with its lesson. How sure the read is: the "Marked on N of 6 subjects" notice when subjects had no data, the subject descriptions, and the fold above.

## Report card

The games list shows a report card for the last 20 graded games: each subject's average as a red-pen letter with its score, a teacher's comment (strong for S/A, steady for B, practice for C/D; text in `content/grading`), a "Revise" link to the lesson, attendance (games, average place, top-4 finishes, main units tried) and a teacher's note naming the strongest subject and the one to work on. Needs 3 graded games. It never compares the player with anyone else.

Unfolded, each subject shows a deeper look built in `lib/matches/subject-report.ts` (display only, it never changes a grade):
- sentences from the real numbers, for example average gold left and how many games ended with 9 or less; games that reached the level matching how long they lasted; upgrade value against the top 4; components left unbuilt and full carries in games that reached stage 4; places against team strength; games where no other final team held 2 or more of the strongest units;
- how many games earned each letter, the best and lowest game;
- a trend line once 8 games graded the subject: the average of the last 5 against the games before, "getting better" or "lower lately" when they differ by 5 points or more, otherwise "steady" (`REPORT` in `config/rating.ts`);
- one thing to practise (`REPORT_TIPS` in `content/grading`) and the lesson.

## Validation (version 4.1, 2026-11-13)

Over all 360 boards of the 45 stored normal and ranked lobbies (every player of every game, `scratchpad` scripts, read-only). "Correlation" is with finishing higher (Pearson, −placement).

| Subject | v4 top-4 / bottom-4 median | v4.1 top-4 / bottom-4 median | Correlation v4 → v4.1 | At 100, v4 → v4.1 |
|---|---|---|---|---|
| Gold | 100 / 100 | 100 / 100 | 0.21 | 70% |
| Leveling | 100 / 100 | 100 / 100 | 0.12 | 93% |
| Upgrades | 75 / 47.6 | 75 / 47.6 | 0.72 | 6% |
| Items | 100 / 100 | 100 / 85.8 | 0.25 → 0.54 | 93% → 35% |
| Making the most of your team (was Positioning) | 87.5 / 75 | 87.5 / 75 | 0.46 | 23% |
| Contested units (was Scouting) | 100 / 100 | 100 / 100 | 0.11 | 57% |
| Overall | 88.9 / 78.9 | 85.5 / 70.4 | 0.77 → 0.88 | |

Gold, Leveling and Contested units do not separate places in the stored lobbies: bottom-4 players mostly spend their gold before they go out, reach the level expected for the stage they went out in, and are contested as often as winners (a round-by-round levelling table from the levelling guide was tried and separated no better). They stay as coaching habits with small weights (5, 10, 5). Upgrades (35), Items (25) and Making the most of your team (20) carry the grade.

Version 4.2 check (2026-11-14, same 45 lobbies, 360 boards, graded before and after with the version 4.2 code): no board's overall score or letter changed, so the tables above still hold. None of the 360 boards lacks a gold number, and the 3 lobbies with a sparse board had none holding 2 of another player's core units.

Letters by place (S/A/B/C/D, 45 boards each):

| Place | v4 | v4.1 |
|---|---|---|
| 1st | 43/2/0/0/0 | 36/9/0/0/0 |
| 2nd | 23/21/1/0/0 | 9/36/0/0/0 |
| 3rd | 9/34/2/0/0 | 1/37/6/1/0 |
| 4th | 1/40/4/0/0 | 0/14/29/2/0 |
| 5th | 0/42/3/0/0 | 0/11/31/3/0 |
| 6th | 0/35/10/0/0 | 0/1/27/17/0 |
| 7th | 0/32/13/0/0 | 0/0/18/22/5 |
| 8th | 0/21/19/5/0 | 0/0/5/24/16 |

Items rules over the 360 boards (boards where each took points off; average points off, top 4 against bottom 4): item slots used 215 (3.2 against 12.8); full main carry 11 (none in the top 4); front line 53 (0.5 against 1.7); low-value units 14 (0.3 against 0.3: kept as a habit check, it does not separate); loose parts 9 (all bottom 4); damage type 1; back-line defensive items 0. Items correlates 0.42 with Upgrades. Its separation comes mostly from the item count, which partly tracks how long a player lasted (within the same stage reached it barely separates places).

Earlier checks (version 4, same boards):
- Wrong-role items: a single defensive item on a back-line unit is as common on top-4 boards as on bottom-4 ones, and tanks holding offensive items include carry tanks, so neither is penalised. Only a caster or marksman with 2+ defensive and no offensive items is; it did not occur in the sample.
- Damage type: a single item of the other damage type on a unit is common at every place (often a tank's utility item, or attack-speed and crit items on casters under a wider rule), so only 2+ such items on the main carry with none of its own count. Magic marksmen holding attack items placed well, hence the marksman exception.
- Thief's Gloves and its radiant form are the items read as random in the stored games.
- High-cost level 9 from stage 6: 11 of 180 top-4 boards (1 winner) were high-cost at level 8 in stage 6 and score 65 for Leveling; we keep the rule because the levelling guide reaches 9 by 5-5.
- Loose parts: a single part is as common for winners as for eighth places; 2 or more occurred only at 6th to 8th.
- Upgrade value (cost-weighted, 3-star × 3) separates top-4 from bottom-4 boards better than star points (0.87 against 0.73, chance a top-4 board scores higher than a bottom-4 one).
- Low-cost carry below 3 stars: 3 of 177 top-4 boards, 25 of 180 bottom-4 boards.
- A trait one short of its next breakpoint is on about 40% of boards at every place, so it is only mentioned beside an idle unit.

## Known limits (shown to the player in plain words)

- The grade cannot see decisions during the game: when gold was spent, when levels were bought, rerolls, where units stood, what was scouted. Making the most of your team and Contested units are worked out from the final boards, not watched, and are named for what they measure.
- Placement is shown beside the grade; Making the most of your team compares it with team strength instead.
- Players knocked out early leave earlier boards, so team comparisons, Upgrades and Making the most of your team are rough.
- Board style is read from the final board, so a reroll that never reached 3 stars reads as a standard board.
- It does not yet know which comps are strong this patch (milestone 4b).
- Thresholds were tuned on 45 lobbies (360 boards). Tune again as more games are stored.

## Worked examples (tests in `tests/rating-grade.test.ts` and `tests/rating-areas.test.ts`)

1. **Strong win.** 1st on a high-cost board, level 9 in stage 6, more upgrade value than the top 4, a main carry with 3 offensive items, a tank with 3 defensive items, nothing loose, nobody contesting. Every subject 100 → 100, S.
2. **Rough loss.** 8th, out in stage 4 at level 5 on a standard board with 45 gold, 3 loose parts, no finished items, no defensive items, no upgrades (top 4 have upgrade value 8 each and no items), weakest board in the lobby, 2 players contesting. Gold 35, Leveling 30 (expected 7), Upgrades 0, Items 100 − 45 − 30 − 15 = 10, Making the most of your team 75, Contested units 45 → 35 × .05 + 30 × .10 + 0 × .35 + 10 × .25 + 75 × .20 + 45 × .05 = 24.5, D. Weakest: Upgrades.
3. **Average game.** Every subject 75 → 75, B.
4. **Short game.** Ended in stage 3 with no unit holding 3 finished items and no defensive items → neither the full-carry nor the front-line penalty applies.
5. **Reroll levelling.** A 3-star 2-cost unit holding 3 finished items makes a 2-cost reroll board: level 7 in stage 5 meets the expected 7 → 100. The same level on a standard board → 65.
6. **High-cost levelling.** Six of eight units cost 4 or 5, no low-cost 3-star: level 8 in stage 6 → expected 9 → 65.
7. **Upgrade value.** Two 2-star 4-costs and a 3-star 1-cost = 4 + 4 + 3 = 11; top-4 median 22 → 37.5.
8. **Items.** One loose part alone → no penalty; two → 30 off. A caster holding two defensive items and nothing offensive → 15 off, and the line says "Defensive items on <caster>: give them to your front line". 6 finished items against a top-4 median of 8 → (1 − 6/8) × 60 = 15 off. A magic caster as main carry holding 3 attack-damage items → 10 off; the same items on a magic marksman → nothing.
9. **Good numbers, 8th place.** Gold 100, Leveling 100, Upgrades 45, Items 90, Making the most of your team 75 (the weakest team, finishing where its strength put it), Contested units 100 → 5 + 10 + 15.75 + 22.5 + 15 + 5 = 73.3, B.
10. **Missing gold.** A game whose record has no `gold_left` → Gold "not enough data", graded on the other 5 subjects (`tests/rating-areas.test.ts`, `tests/matches-grading.test.ts`).
11. **Sparse contester.** A level-9 board with 3 units holding 2 of your core units is not counted; a level-8 board with 6 units is (`tests/rating-areas.test.ts`).
