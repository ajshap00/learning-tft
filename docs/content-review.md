# Content review

How lesson, replay and quiz content is checked, what has been checked so far, and what still needs a person.

## Method

**Mechanical checks run automatically** (`npm test`). They catch shape, number and wording mistakes, but they cannot judge strategy.

| Test | Checks |
|---|---|
| `tests/lessons.test.ts` | Lesson shape, sentence and word limits, placeholders, "New words" taught once |
| `tests/lessons-replays.test.ts` | Replay shape; no repeated check question; reachable health, levels and results; one health band per moment; each board picture shows what the words claim (`CLAIMS`); economy moments follow the spend-or-save table; no names in text; voice rules |
| `tests/lessons-decisions.test.ts` | Decisions track shape, the spend-or-save table, team strength and the opening check |
| `tests/lessons-advanced.test.ts` | Worked situations: numbers from `data/rules.json`, loader checks, words that match their pictures |
| `tests/lessons-figures.test.ts` | Every card figure resolves on the current set |
| `tests/lessons-augment-figures.test.ts` | An augment picture beside a board shows a trait card only for a trait on that board, or one the moment frames as a change of plan |
| `tests/quizzes-advanced.test.ts`, `tests/item-fit.test.ts` | Advanced quiz facts (round, health, streak, items, parts), and item fit judged from role and stats |
| `tests/augment-choice.test.ts` | Augment moments: the best card is the one the lesson rule rates best |
| `tests/cost-wording.test.ts`, `tests/max-level.test.ts`, `tests/glossary.test.ts` (glossary and levelling loaders), `tests/lesson-option-order.test.ts` | "N-cost unit" wording, no level above 10, glossary terms, right answers spread over positions |

**Strategic checks are manual: the blind solve.**
1. A reviewer (a person or an agent that did not write the item) sees only what the learner sees: the facts, the board, the question and the options. The answer and explanation stay hidden.
2. The reviewer picks an answer and writes the deciding facts.
3. If the reviewer differs from the key, or can defend a second option, fix the moment: state the missing fact or change a fact so one answer stands. Never flip a strategic answer without reviewing the whole game state.
4. Every reason must come from the data (`data/rules.json`, set data, the lessons). Owner-set answers stay fixed: Rageblade goes to Yunara in `late-off-plan-item`, and `wait-for-the-4-2-augment` waits for the augment.
5. Augment rule: healthy and early or ahead means the economy card; low health or close fights means the combat card.

## Review log

Dates and results are taken from the commit messages.

| Date | Pass | Result |
|---|---|---|
| 2026-11-12 | Fact check of lessons, quiz and rules (`b43bcaf`) | Fixed 11 wrong or misleading statements; every `rules.json` value got a source |
| 2026-11-12 | Board tips audit (`0de38fe`) | Fixed 10 errors in units, trait counts, levels and wording |
| 2026-11-13 | Lesson audit (`e734a81`) | Facts corrected and one-answer situations made single-answer (shop odds, spend-or-save, contested boards, augments) |
| 2026-11-13 | Quiz audit (`575ab70`, `50add9e`, `41f34c2`, `98f3c76`) | Copy arithmetic, reachable health, single answers; item fit by stats; Rageblade to Yunara set by the owner |
| 2026-11-13 | Replay audit (`e61b822`, `ae35db6`, `d012bda`) | Reachable levels, deciding facts stated, sentence limits |
| 2026-11-14 | Twin-moment ("delta") audit (`75bedbb`, `c07fadb`; no commit names it, so this mapping is inferred) | Equal moments in lessons, replays and quiz now agree with waiting for the 4-2 augment |
| 2026-11-14 | Item-fit review (`a5032ab`, `c44588a`, `ed81caa`) | A unit's usual items always fit; flexible-item and who-holds-it questions have one answer |
| 2026-11-14 | Targeted audit (this pass) | See below |

**Targeted audit, 2026-11-14:**
- **Copy counts:** contested-boards text now separates impossible, possible but unlikely, possible but costly, and a reasonable chase, and counts copies left as "at most" (unseen benches and shops hold some). "Can't happen" stays only where the numbers prove it (`four-cost-two-star`: 5 left, 7 needed).
- **Pool sizes:** set 18's 30/25/18/10/9 confirmed from the game files (CommunityDragon, TFTSet18 shop data) and MetaTFT's set lookup (see `rules.json` `_sources`).
- **Augment pictures:** augment card pictures that contradicted the board beside them were swapped for figures that fit the text.
- **Wrong options:** ten advanced-quiz items now say what change in the game would make the tempting wrong option right.
- **Repeated checks:** repeated replay checks were replaced, and `weak-first-augment` became a 3-2 close-fights moment (`mid-game-trait-card`).

## Still needs human judgement

- Each new or changed situation needs a blind solve before release. The tests cannot tell whether a second answer is defensible.
- "Unlikely" and "costly" for copy chases are judgement calls. No test models roll odds.
- Rerun the blind solve on every patch: pool sizes, shop odds, item stats and recommended boards can change it.
- Owner-only calls: the augment rule's edge cases (for example healthy but losing close fights), and anything about how the game looks or reads.
