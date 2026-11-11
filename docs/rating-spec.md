# Rating Spec — Version 1

Version 2 (planned for milestone 4b) grades each game against the comp the player was playing, using our own comp and item stats from high-ranked games. See "Comp stats" in `technical-spec.md`.

## What it is

A private coaching grade for each game, built only from end-of-game match data. It shows the player where to improve. It is not a rank.

Policy guard (Riot bans alternatives to its ranking system, including MMR and ELO calculators):
- Call it "coaching grade" in the interface. Never "rating", "MMR", "ELO", or "rank".
- Show letter grades first, numbers second.
- Only the linked player sees it. No leaderboards, no comparing players.
- It never predicts or replaces the official rank.

## Inputs (per game, from tft-match-v1)

For the player: `placement`, `level`, `last_round`, `gold_left`, `traits`, `units` (cost, star level, items).
For the lobby: the same fields for the other seven players, used only for after-game comparison.
Static data: unit cost, which items are components versus completed.

## Skill areas

Each area scores 0 to 100. All thresholds live in `config/rating.ts` and will need tuning against real games.

### 1. Result (weight 40)
`score = (8 - placement) / 7 * 100`
1st = 100, 4th = 57, 8th = 0.

### 2. Board strength (weight 20)
- Unit value = cost × star multiplier (1-star 1, 2-star 3, 3-star 9).
- Board value = sum over fielded units.
- Compare with the lobby's top 4: `score = clamp(boardValue / medianBoardValueOfTop4 * 75, 0, 100)`.
- Matching the top-4 median scores 75.

### 3. Items (weight 15)
Start at 100, then:
- minus 15 for each component still sitting unbuilt on a unit
- minus 20 if no unit holds 3 completed items (only when the game reached stage 4)
- minus 10 if completed items are spread across more than 4 units
- floor at 0

### 4. Traits (weight 5)
Lowered from 10 on 2026-11-11 (owner decision): some strong comps run few traits on purpose, and until milestone 4b can tell which comp a board is, a low trait count should cost little. The 5 points moved to Board strength.
- Active trait points by Riot's `style` number, as seen in stored games (2026-11-11): 1 bronze = 1, 2 silver = 2, 3 a one-unit trait that is always on = 1, 4 gold = 3, 5 (presumably chromatic) = 4. Any other style counts 0.
- `score = clamp(points / expectedPoints(level) * 75, 0, 100)`
- Starting table for `expectedPoints`: below level 5 → 3, level 5 → 3, level 6 → 4, level 7 → 5, level 8 → 6, level 9 → 7, level 10 → 8.
- Minus 5 for each trait with units on the board that is not active, beyond the first two.

### 5. Economy (weight 10)
Only end-of-game gold is known, so this measures unspent gold.
- 1st place: no penalty, score 100.
- Otherwise: 0 to 9 gold left = 100, 10 to 19 = 80, 20 to 29 = 60, 30 to 49 = 35, 50 or more = 10.

### 6. Levelling (weight 10)
Compare final level with the level expected for how long the game lasted.
- Starting table by stage reached: stage 1 → no expectation ("not enough data"), stage 2 → 4, stage 3 → 5, stage 4 → 7, stage 5 → 8, stage 6 or later → 8.
- At or above expected = 100. One below = 65. Two below = 30. Three or more below = 0.

## Overall grade

`overall = sum(areaScore × weight) / sum(weights of graded areas)`

Areas with "not enough data" are left out and the rest are scaled up. A board with fewer units than level − 2 is not treated as a real final board: Board strength, Items and Traits get "not enough data" and that board is also left out of the lobby top-4 median. When 3 or more areas have no data, the letter stops at A, and the screen says "Based on N of 6 areas".

| Overall | Grade |
|---|---|
| 90+ | S |
| 75 to 89 | A |
| 60 to 74 | B |
| 45 to 59 | C |
| below 45 | D |

Each area also gets its own letter grade from the same table.

## Per-game summary

Generated from templates, no AI needed in version 1:
1. Best area: one sentence of praise with the number behind it.
2. Weakest area (ignoring Result): one "next time, try" sentence with the number behind it.
3. Link to the lesson for the weakest area.

## First review (after 3 or more practice games)

- Average each area across the games.
- Pick the 2 or 3 lowest areas, ignoring Result.
- For each: show the average grade, one example game, and the matching lesson.
- Unlock the advanced lessons.

## Progress timeline

- One point per game: overall score and each area score.
- Show a rolling 5-game average line so one bad game does not dominate.
- Also plot placement, top-4 rate over the last 10 games, and official rank if available.
- Consistency (shown on the timeline only, not per game): spread of placements over the last 10 games.

## Known limits (show these to the player in plain words)

- The grade cannot see decisions during the game: when gold was spent, rerolls, positioning, scouting.
- Board strength and Result move together. A weak board is often the effect of earlier decisions, not the cause.
- Early eliminations give less data, so grades for those games are rougher.
- Thresholds are first guesses. Plan a tuning pass once 50 or more real games are stored.

## Tests to write first

Worked examples using the formulas above:

1. **Strong win.** 1st place, board value above the top-4 median by a third or more, 3 completed items on the carry and no loose components, trait points above expected by a third or more, final level at expected.
   Areas: Result 100, Board 100, Items 100, Traits 100, Economy 100, Levelling 100. Overall 100 → S.
2. **Rough loss.** 8th place, eliminated in stage 4 at level 5, 45 gold left, 3 loose components, no unit with 3 completed items, board value half the top-4 median, trait points 2 at level 5.
   Areas: Result 0, Board 37.5, Items 35, Traits 50, Economy 35, Levelling 30.
   Overall = 0 + 7.5 + 5.25 + 2.5 + 3.5 + 3 = 21.75 → 21.8 → D. Weakest: Levelling, then Economy and Items tied.
3. **Average 4th.** 4th place, every other area at 75.
   Overall = 57.1 × 0.4 + 75 × 0.6 = 67.9 → B.
4. **Short game.** Game ended in stage 3 with no unit holding 3 completed items → the 20-point item penalty is not applied.
