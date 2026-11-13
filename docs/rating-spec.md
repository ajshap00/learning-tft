# Rating Spec — Version 4

Version 4 (2026-11-13) keeps the six report-card subjects of version 3 and makes three of them know more about the game: Levelling expects the level that suits the board's style, Upgrades weighs each upgrade by the unit's cost, and Items looks at which units hold defensive items. It adds display-only team notes, a lobby line and per-game self-checks to the test results. Every rule below was checked against the stored games before it was kept (see "Validation"). Milestone 4b will judge boards against the comps being played, using our own stats from high-ranked games (see "Comp stats" in `technical-spec.md`).

## What it is

A private coaching grade for each game, built only from end-of-game match data. It shows the player where to improve. It is not a rank.

Policy guard (Riot bans alternatives to its ranking system, including MMR and ELO calculators):
- Call it "coaching grade" in the interface. Never "rating", "MMR", "ELO", or "rank" (not even "ranked about…" in sentences).
- Show letter grades first, numbers second.
- Only the linked player sees it. No leaderboards, no comparing players by name.
- It never predicts or replaces the official rank.

## Inputs

From tft-match-v1, for the player: `placement`, `level`, `last_round`, `gold_left`, `units` (star level, items), `traits` (units counted and tier reached).
For the lobby: placement, level and units of all eight players, used only for after-game comparison numbers. Names are never used.

From the set's game files (`data/sets/<set>`), resolved when the grade input is built so the grading stays pure:
- each unit's name, cost, traits and role (tank, fighter, caster, marksman, assassin or specialist; roles the files lack come from the set lookup named in CLAUDE.md, and count as set facts);
- each item's name, kind (part, finished, emblem, tactician's item, radiant, artifact, support) and saved stat kinds;
- each trait's name and breakpoints; an emblem's trait.

Not used for grading: recommended boards, recommended items or any board strength from TFT Academy, MetaTFT or tactics.tools (owner, 2026-11-11). `data/levelling.json` (the levelling guide) and `data/rules.json` (owner-confirmed rules) are used for expectations and wording.

A board with fewer units than level − 2 is not a real final board: subjects that need the board get "not enough data", and that board is left out of every lobby comparison.

## Board words

**Item kind for roles.** Stats are sorted into offensive (attack damage, ability power, attack speed, critical strike chance, damage amp, omnivamp) and defensive (health, armor, magic resist); mana regeneration counts for neither. A finished item, radiant item or artifact is *offensive* when it gives more offensive stat kinds than defensive ones, *defensive* when it gives more defensive kinds, otherwise *flexible*. Emblems, tactician's items and support items are *flexible*. An item whose text says it equips random items each round (Thief's Gloves and its radiant form) makes its holder's items *random*: they are not judged, because the player did not choose them. Lists in `ITEM_STATS` (`config/rating.ts`).

**Role side.** Tank = front line. Caster and marksman = back line. Fighter, assassin, specialist and unknown = either side (fighters and assassins often carry or dive, so they are never called out).

**Carry and tank.** The carry is the unit holding the most offensive items (at least 2), ties going to the more valuable unit. The tank is the unit holding the most defensive items (at least 2), same tie rule.

**Board style** (final board only, `BOARD_STYLE`):
- *Reroll*: a 3-star unit costing 1 to 3 that holds 2 or more finished items, or two or more 3-star units costing 1 to 3. Its reroll cost is the highest cost among those units (the itemized ones first).
- *High-cost*: not reroll, and at least half the units cost 4 or 5.
- *Standard*: anything else, and any sparse board.

## Subjects

Each subject scores 0 to 100. All numbers live in `config/rating.ts`.

Each subject's lesson is set by id in `AREA_INFO` (`content/grading`). A lesson may sit in any track: ids are unique across tracks, and `lessonLink` (`lib/lessons`) builds the URL with the right track. `tests/grading-lessons.test.ts` checks every link. Changing a link changes stored summaries, so it bumps `RATING_CONFIG_VERSION`.

### 1. Gold (weight 15) — lesson: Gold
Unchanged. Gold left when the game ended: 0–9 = 100, 10–19 = 80, 20–29 = 60, 30–49 = 35, 50+ = 10. The winner is never penalised (100). The line turns leftover gold into shop refreshes (`rerollCost`, 2 gold) and experience buys (`xpCost`, 4 gold) from `data/rules.json`.

### 2. Levelling (weight 15) — lesson: Level up or reroll
Expected level by stage reached and board style. Stage 1 has no expectation ("not enough data"). Later stages use the last column.

| Board | Stage 2 | 3 | 4 | 5 | 6+ |
|---|---|---|---|---|---|
| Standard | 4 | 5 | 7 | 8 | 8 |
| High-cost | 4 | 5 | 7 | 8 | 9 |
| Reroll, 1-cost | 4 | 4 | 6 | 7 | 8 |
| Reroll, 2-cost | 4 | 5 | 6 | 7 | 8 |
| Reroll, 3-cost | 4 | 5 | 7 | 7 | 7 |

Score by levels below expected: at or above = 100, one below = 65, two below = 30, three or more = 0.

Where the numbers come from: the standard row is version 3's. High-cost boards add level 9 from stage 6: the levelling guide reaches 9 at 5-2 to 5-5, and like the other rows this allows about one stage of slack. Reroll rows follow the guide's stay-at levels (1-cost stays at 4 until the 1-cost units are 3-star, 2-cost rolls at 6, 3-cost reaches 7 around 4-1 and slow rolls there); the guide gives no later timings for 1-cost boards and only "7 near 4-5, 8 near 5-2" for 2-cost, so the later reroll columns (one level a stage after the 3-stars, one stage of slack) are our choice, checked against the stored games.

### 3. Upgrades (weight 20) — lesson: The shop and upgrading units
Upgrade value = Σ over the final board of the unit's cost × 1 for a 2-star, × 3 for a 3-star (a 3-star is three 2-stars joined). A 2-star 4-cost counts 4, a 2-star 1-cost 1, a 3-star 1-cost 3, a 3-star 3-cost 9. `clamp(value / medianValueOfTop4 × 75)`. If the top-4 median is 0, any upgrade scores 100 and none scores 75. Not enough data for a sparse board. The line names the most valuable upgrade on the board.

### 4. Items (weight 20) — lesson: Items
Start at 100, then take off:
- 15 per item part still unbuilt on a unit, when 2 or more are (a single part had nothing to combine with; parts on the bench are not in Riot's record);
- 20 when no unit holds 3 finished items (emblems, tactician's items, radiant items and artifacts count) — only when the game reached stage 4;
- 10 when no unit holds 2 or more defensive items (a front line with no defensive items) — only when the game reached stage 4;
- 15 for each caster or marksman holding 2 or more defensive items and no offensive item (defensive items stacked on a back-line unit);

floor 0. Version 3's "finished items spread over more than 4 units" penalty is gone: in the stored games 36 of 44 winners spread items over 5 or more units. The line names the biggest problem with its unit names, or, when nothing was taken off, the carry and tank.

### 5. Positioning (weight 20) — lesson: Positioning
Unchanged.
- Unit value = cost × star multiplier (1-star 1, 2-star 3, 3-star 9). Board value = sum over fielded units.
- Expected place = where the player's board value ranks among the lobby's usable final boards (1 = strongest; ties share the average place).
- `score = 75 + (expected place − actual place) × 12.5`, clamped. A win scores 100.

### 6. Scouting (weight 10) — lesson: See what others build, then adapt (Next steps track)
Unchanged.
- Core = the player's 3 most valuable distinct units. Another player contests the core when their board holds at least 2 of them.
- Score by contesting players: 0 = 100, 1 = 75, 2 = 45, 3+ = 20.

Traits are not scored (2026-11-11, owner): strong comps can run few traits on purpose. Milestone 4b judges traits against the comp being played.

## Overall grade

`overall = Σ(areaScore × weight) / Σ(weights of graded areas)`, one decimal. Placement is shown beside the grade, not inside it.

| Overall | Grade |
|---|---|
| 90+ | S |
| 75 to 89 | A |
| 60 to 74 | B |
| 45 to 59 | C |
| below 45 | D |

Each subject gets its own letter from the same table. When 2 or more subjects have no data, the letter stops at A and the screen says "Marked on N of 6 subjects".

## Per-game summary

Templates, no AI:
1. Something that went well: a top-4 finish first; otherwise the best-scoring subject with its number.
2. One "next time, try" sentence for the weakest subject with its number. A near-empty final board overrides it: "try filling every slot your level allows", linked to the level lesson. No line when every subject scores 90 or more.
3. Link to that subject's lesson.

## Test results (one game)

Each subject shows its letter, its score and one line from this game's numbers (for example "Ended with 39 gold: 19 shop refreshes or 9 experience buys left unspent", "Level 7 in stage 5 on a high-cost board: aim for 8"), and its lesson link.

**Team notes** (display only; they never change a grade; at most `TEAM_NOTES.maxNotes`):
- *Idle unit*: a 1-star unit costing 1 to 3 with no items that adds to no active trait (its own traits and any emblem's). When the board has an active trait one unit short of its next breakpoint, the note says that a unit for that trait would earn the slot.
- *Low-cost carry not at 3 stars*: the carry costs 1 to 3 and is below 3 stars. The note names the level the guide rolls at for that cost.

**Lobby line** (display only): half the lobby's level ("Half the lobby reached level 9 or higher") and the player's final team against the top 4's median board value ("about 80% as strong as the top-4 teams"). Never another player's name.

**What this grade can't see**: short, game-specific self-checks in the coach voice, in a fold:
- did your carry (named) die before casting, and where should it stand;
- when you spent: the grade sees only the gold left at the end;
- item parts on the bench aren't in Riot's record;
- team strength and Positioning come from the end of the game, and players knocked out early leave earlier teams;
- judging how strong your team plan was this patch comes in a later update.

## Report card

The games list shows a report card for the last 20 graded games: each subject's average as a red-pen letter with its score, a teacher's comment (strong for S/A, steady for B, practice for C/D; text in `content/grading`), a "Revise" link to the lesson, attendance (games, average place, top-4 finishes, main units tried) and a teacher's note naming the strongest subject and the one to work on. Needs 3 graded games. It never compares the player with anyone else.

Unfolded, each subject shows a deeper look built in `lib/matches/subject-report.ts` (display only, it never changes a grade):
- sentences from the real numbers, for example average gold left and how many games ended with 9 or less; games on pace for level; upgrade value against the top 4; item parts left unbuilt and full carries in games that reached stage 4; places against team strength; games where nobody shared the strongest units;
- how many games earned each letter, the best and lowest game;
- a trend line once 8 games graded the subject: the average of the last 5 against the games before, "getting better" or "lower lately" when they differ by 5 points or more, otherwise "steady" (`REPORT` in `config/rating.ts`);
- one thing to practise (`REPORT_TIPS` in `content/grading`) and the lesson.

## Validation (2026-11-13)

Checked against the 45 stored normal and ranked games and all 357 usable final boards in their lobbies (`scratchpad` scripts, read-only):
- Wrong-role items: a single defensive item on a back-line unit is as common on top-4 boards as on bottom-4 ones, and tanks holding offensive items include carry tanks, so neither is penalised. Only a caster or marksman with 2+ defensive and no offensive items is; it did not occur in the sample.
- No unit with 2+ defensive items (graded from stage 4, the shipped rule over all 360 lobby boards): 10 of 45 eighth places, 0 to 3 of 45 at each other place (3 winners).
- Thief's Gloves and its radiant form are the items read as random in the stored games.
- High-cost level 9 from stage 6: 11 of 180 top-4 boards (1 winner) were high-cost at level 8 in stage 6 and score 65 for Levelling; we keep the rule because the levelling guide reaches 9 by 5-5.
- Loose parts: a single part is as common for winners as for eighth places; 2 or more occurred only at 6th to 8th.
- Upgrade value (cost-weighted, 3-star × 3) separates top-4 from bottom-4 boards better than star points (0.87 against 0.73, chance a top-4 board scores higher than a bottom-4 one).
- Low-cost carry below 3 stars: 3 of 177 top-4 boards, 25 of 180 bottom-4 boards.
- A trait one short of its next breakpoint is on about 40% of boards at every place, so it is only mentioned beside an idle unit.

## Known limits (shown to the player in plain words)

- The grade cannot see decisions during the game: when gold was spent, rerolls, where units stood, what was scouted. Positioning and Scouting are worked out from the end of the game, not watched.
- Placement is shown beside the grade; Positioning compares it with team strength instead.
- Players knocked out early leave earlier boards, so team comparisons, Upgrades and Positioning are rough.
- Board style is read from the final board, so a reroll that never reached 3 stars reads as a standard board.
- It does not yet know which comps are strong this patch (milestone 4b).
- Thresholds are first guesses. Plan a tuning pass once 50 or more real games are stored.

## Worked examples (tests in `tests/rating-grade.test.ts` and `tests/rating-areas.test.ts`)

1. **Strong win.** 1st on a high-cost board, level 9 in stage 6, more upgrade value than the top 4, a carry with 3 offensive items, a tank with 2 defensive items, nothing loose, nobody contesting. Every subject 100 → 100, S.
2. **Rough loss.** 8th, out in stage 4 at level 5 on a standard board with 45 gold, 3 loose parts, no full carry, no defensive items, no upgrades (top 4 have upgrade value 8 each), weakest board in the lobby, 2 players contesting. Gold 35, Levelling 30 (expected 7), Upgrades 0, Items 100 − 45 − 20 − 10 = 25, Positioning 75, Scouting 45 → 34.3, D. Weakest: Upgrades.
3. **Average game.** Every subject 75 → 75, A.
4. **Short game.** Ended in stage 3 with no unit holding 3 finished items and no defensive items → neither the full-carry nor the front-line penalty applies.
5. **Reroll levelling.** A 3-star 2-cost unit holding 3 finished items makes a 2-cost reroll board: level 7 in stage 5 meets the expected 7 → 100. The same level on a standard board → 65.
6. **High-cost levelling.** Six of eight units cost 4 or 5, no low-cost 3-star: level 8 in stage 6 → expected 9 → 65.
7. **Upgrade value.** Two 2-star 4-costs and a 3-star 1-cost = 4 + 4 + 3 = 11; top-4 median 22 → 37.5.
8. **Items.** One loose part alone → no penalty; two → 30 off. A caster holding two defensive items and nothing offensive → 15 off, and the line says "Defensive items on <caster>: give them to your front line".
