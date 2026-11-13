# Rating Spec — Version 3

Version 3 (2026-11-11) grades six "subjects", each matching one of our lessons, so the grade reads like a school report card and every grade points at the lesson that teaches it. It replaces version 2, whose five areas and radar chart followed tactics.tools too closely (owner feedback). Milestone 4b will make Upgrades, Items and Scouting comp-aware using our own stats from high-ranked games (see "Comp stats" in `technical-spec.md`).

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

## Subjects

Each subject scores 0 to 100. All numbers live in `config/rating.ts`.

Each subject's lesson is set by id in `AREA_INFO` (`content/grading`). A lesson may sit in any track: ids are unique across tracks, and `lessonLink` (`lib/lessons`) builds the URL with the right track. `tests/grading-lessons.test.ts` checks every link. Changing a link changes stored summaries, so it bumps `RATING_CONFIG_VERSION` (2026-11-13: Scouting moved from the first-game-plan lesson, which never mentions scouting, to the scouting lesson; version 8).

### 1. Gold (weight 15) — lesson: Gold
Gold left when the game ended: 0–9 = 100, 10–19 = 80, 20–29 = 60, 30–49 = 35, 50+ = 10. The winner is never penalised (100).

### 2. Levelling (weight 15) — lesson: Level up or reroll
Expected level by stage reached: stage 2 → 4, 3 → 5, 4 → 7, 5 and later → 8; stage 1 has no expectation ("not enough data"). At or above = 100, one below = 65, two below = 30, three or more = 0.

### 3. Upgrades (weight 20) — lesson: The shop and upgrading units
Star points = Σ(stars − 1) on the final board (2-star 1, 3-star 2). `clamp(starPoints / medianStarPointsOfTop4 × 75)`. If the top-4 median is 0, any upgrade scores 100 and none scores 75. Not enough data for a sparse board.

### 4. Items (weight 20) — lesson: Items
Start at 100, then: minus 15 per component still unbuilt on a unit; minus 20 if no unit holds 3 finished items (only when the game reached stage 4); minus 10 if finished items are spread over more than 4 units; floor 0.

### 5. Positioning (weight 20) — lesson: Positioning
- Unit value = cost × star multiplier (1-star 1, 2-star 3, 3-star 9). Board value = sum over fielded units.
- Expected place = where the player's board value ranks among the lobby's usable final boards (1 = strongest; ties share the average place).
- `score = 75 + (expected place − actual place) × 12.5`, clamped. A win scores 100.
- Finishing above your team's strength means the fights went well: where units stood, saving health, reading opponents. Rough guide: players knocked out early leave boards from earlier in the game.

### 6. Scouting (weight 10) — lesson: See what others build, then adapt (Next steps track)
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

Each subject gets its own letter from the same table. When 2 or more subjects have no data, the letter stops at A and the screen says "Based on N of 6 subjects".

## Per-game summary

Templates, no AI:
1. Something that went well: a top-4 finish first; otherwise the best-scoring subject with its number.
2. One "next time, try" sentence for the weakest subject with its number. A near-empty final board overrides it: "try filling every slot your level allows", linked to the level lesson. No line when every subject scores 90 or more.
3. Link to that subject's lesson.

## Report card

The games list shows a report card for the last 20 graded games: each subject's average as a red-pen letter with its score, a teacher's comment (strong for S/A, steady for B, practice for C/D; text in `content/grading`), a "Revise" link to the lesson, attendance (games, average place, top-4 finishes, main units tried) and a teacher's note naming the strongest subject and the one to work on. Needs 3 graded games. It never compares the player with anyone else.

Unfolded, each subject shows a deeper look built in `lib/matches/subject-report.ts` (display only, it never changes a grade):
- sentences from the real numbers, for example average gold left and how many games ended with 9 or less; games on pace for level; star upgrades against the top 4; item parts left unbuilt and full carries in games that reached stage 4; places against team strength; games where nobody shared the strongest units;
- how many games earned each letter, the best and lowest game;
- a trend line once 8 games graded the subject: the average of the last 5 against the games before, "getting better" or "lower lately" when they differ by 5 points or more, otherwise "steady" (`REPORT` in `config/rating.ts`);
- one thing to practise (`REPORT_TIPS` in `content/grading`) and the lesson.

## Known limits (shown to the player in plain words)

- The grade cannot see decisions during the game: when gold was spent, rerolls, where units stood, what was scouted. Positioning and Scouting are worked out from the end of the game, not watched.
- Placement is shown beside the grade; Positioning compares it with team strength instead.
- Players knocked out early leave earlier boards, so team comparisons and Positioning are rough.
- It does not yet know which comps are strong this patch or which items suit each unit (milestone 4b).
- Thresholds are first guesses. Plan a tuning pass once 50 or more real games are stored.

## Worked examples (tests in `tests/rating-grade.test.ts`)

1. **Strong win.** 1st, level 8 in stage 5, more upgrades than the top 4, a carry with 3 items and nothing loose, nobody contesting. Every subject 100 → 100, S.
2. **Rough loss.** 8th, out in stage 4 at level 5 with 45 gold, 3 loose components, no full carry, no upgrades (top 4 have 2 each), weakest board in the lobby, 2 players contesting. Gold 35, Levelling 30, Upgrades 0, Items 35, Positioning 75, Scouting 45 → 36.3, D. Weakest: Upgrades.
3. **Average game.** Every subject 75 → 75, A.
4. **Short game.** Ended in stage 3 with no unit holding 3 finished items → the 20-point item penalty is not applied.
