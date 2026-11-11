# Rating Spec — Version 2

Version 2 (2026-11-11) replaces the first six areas (Result, Board, Items, Traits, Economy, Levelling) with five, a middle ground between that simple model and tactics.tools' Compositions / Economy / Items / Execution / Flexibility. Milestone 4b will make Team strength, Items and Flexibility comp-aware using our own stats from high-ranked games (see "Comp stats" in `technical-spec.md`).

## What it is

A private coaching grade for each game, built only from end-of-game match data. It shows the player where to improve. It is not a rank.

Policy guard (Riot bans alternatives to its ranking system, including MMR and ELO calculators):
- Call it "coaching grade" in the interface. Never "rating", "MMR", "ELO", or "rank" (not even "ranked about…" in sentences).
- Show letter grades first, numbers second.
- Only the linked player sees it. No leaderboards, no comparing players.
- It never predicts or replaces the official rank.

## Inputs (per game, from tft-match-v1)

For the player: `placement`, `level`, `last_round`, `gold_left`, `units` (cost from set data, star level, items).
For the lobby: placement, level and units of all eight players, used only for after-game comparison numbers. Names are never used.
Static data: unit cost; item components (IDs matching `_Component_`).

A board with fewer units than level − 2 is not a real final board: areas that need the board get "not enough data", and that board is left out of every lobby comparison.

## Skill areas

Each area scores 0 to 100. All numbers live in `config/rating.ts`.

### 1. Team strength (weight 25)
- Unit value = cost × star multiplier (1-star 1, 2-star 3, 3-star 9). Board value = sum over fielded units.
- `score = clamp(boardValue / medianBoardValueOfTop4 × 75, 0, 100)`. Matching the top-4 median scores 75.
- Traits are no longer scored (2026-11-11, owner): strong comps can run few traits on purpose. Milestone 4b judges traits against the comp being played.

### 2. Economy (weight 20)
Three parts, averaged 40 / 30 / 30 over the parts that have data:
- Gold left (40): 0–9 = 100, 10–19 = 80, 20–29 = 60, 30–49 = 35, 50+ = 10. The winner is never penalised (100).
- Level (30): expected level by stage reached: stage 2 → 4, 3 → 5, 4 → 7, 5 and later → 8; stage 1 has no expectation. At or above = 100, one below = 65, two below = 30, three or more = 0.
- Upgrades (30): star points = Σ(stars − 1) on the board (2-star 1, 3-star 2). `clamp(starPoints / medianStarPointsOfTop4 × 75)`; if the top-4 median is 0, any upgrade scores 100 and none scores 75. Left out for a sparse board.

### 3. Items (weight 20)
Start at 100, then: minus 15 per component still unbuilt on a unit; minus 20 if no unit holds 3 finished items (only when the game reached stage 4); minus 10 if finished items are spread over more than 4 units; floor 0.

### 4. Execution (weight 25)
- Expected place = where the player's board value ranks among the lobby's usable final boards (1 = strongest; ties share the average place).
- `score = 75 + (expected place − actual place) × 12.5`, clamped. A win scores 100.
- Measures the little things the board can't show: positioning, scouting, saving health. Rough guide: players knocked out early leave boards from earlier in the game.

### 5. Flexibility (weight 10)
- Core = the player's 3 most valuable distinct units. Another player contests the core when their board holds at least 2 of them.
- Score by contesting players: 0 = 100, 1 = 75, 2 = 45, 3+ = 20.
- The profile also shows variety: how many different main units the player built around across recent games.

## Overall grade

`overall = Σ(areaScore × weight) / Σ(weights of graded areas)`, one decimal. Placement is shown beside the grade, not inside it.

| Overall | Grade |
|---|---|
| 90+ | S |
| 75 to 89 | A |
| 60 to 74 | B |
| 45 to 59 | C |
| below 45 | D |

Each area gets its own letter from the same table. When 2 or more areas have no data, the letter stops at A and the screen says "Based on N of 5 areas".

## Per-game summary

Templates, no AI:
1. Something that went well: a top-4 finish first; otherwise the best-scoring area with its number.
2. One "next time, try" sentence for the weakest area with its number (Economy names its weakest part). A near-empty final board overrides it: "try filling every slot your level allows", linked to the level lesson. No line when every area scores 90 or more.
3. Link to the lesson for that area: Team → shop and upgrades, Economy → gold, Items → items, Execution → positioning, Flexibility → your first game plan.

## Profile

The games list shows the average of each area over the last 20 graded games as a five-point chart with letters, plus games, average place, top-4 rate and main-unit variety. Needs 3 graded games.

## Known limits (shown to the player in plain words)

- The grade cannot see decisions during the game: when gold was spent, rerolls, positioning, scouting.
- Placement is shown beside the grade; Execution compares it with team strength instead.
- Players knocked out early leave earlier boards, so team comparisons and Execution are rough.
- It does not yet know which comps are strong this patch or which items suit each unit (milestone 4b).
- Thresholds are first guesses. Plan a tuning pass once 50 or more real games are stored.

## Worked examples (tests in `tests/rating-grade.test.ts`)

1. **Strong win.** 1st, level 8 in stage 5, board a third above the top-4 median, more upgrades than the top 4, a carry with 3 items and nothing loose, nobody contesting. Every area 100 → 100, S.
2. **Rough loss.** 8th, out in stage 4 at level 5 with 45 gold, 3 loose components, no full carry, board half the top-4 median and no upgrades (top 4 have 2 each), weakest board in the lobby, 2 players contesting. Team 37.5, Economy 23 (0.4×35 + 0.3×30 + 0.3×0), Items 35, Execution 75, Flexibility 45 → 44.2, D. Weakest: Economy (upgrades).
3. **Average game.** Every area 75 → 75, A.
4. **Short game.** Ended in stage 3 with no unit holding 3 finished items → the 20-point item penalty is not applied.
