---
version: 1
slug: "app-app-player-quizzes-page-tsx"
primary_target: "app/(app)/(player)/quizzes/page.tsx"
related_targets: ["components/quiz/QuizHome.tsx","components/quiz/QuizHub.tsx"]
---

# Quizzes hub (/quizzes)

Scope: the quizzes overview only (the home view of `quiz/QuizHome`), not a run or its results screen. Mode: Operate. Code-led.

Audience: beginners after a lesson (first quiz), returning players (keep a subject moving, find the weakest). Job: see every quiz subject, what each has scored, what to practise next, start any quiz in one tap. Constraints: two sections and eleven subjects from `QUIZ_SUBJECTS`, progress only from the existing gradebook (plus device history for the mixes), one yellow advance button, Studio Board world unchanged, no new deps or tokens.

Ask round: inferred from the owner's brief (subagent run, no question tool). Structure pinned by the owner: a sibling of the lessons hub, so no concept tournament.

## Direction contract
seed: none (pinned by the owner's brief: sibling of the lessons hub)

THESIS: The quizzes are the same route as the lessons, read as practice: two lanes of subjects in teaching order with the gradebook beside them. Refuses the grid of radio tiles plus a Start button.

OWN-WORLD: Studio Board tokens and the lessons hub's shared parts (components/hub): Fundamentals in yellow on the dot grid, Advanced decisions in sky on diagonal links, Bungee numerals, Bricolage text. The teacher's marker and hand appear only in the gradebook sheet.

STORY: The visitor sees the subject to practise next and starts it, or scans a lane, taps any subject (or a mix) and is in a quiz; afterwards the gradebook shows the letter it earned.

FIRST VIEWPORT: "Quizzes" marquee and one line, then the next-up panel (the subject's lesson icon large on its lane texture, name, blurb, the yellow Start button, "Fundamentals · Subject 3 of 8") beside the meter (graded count, one pip per subject, a row per lane and one for the gradebook). A paused quiz takes over the panel with Carry on and Start over.

FORM: lanes with rows on a rail; the short Advanced lane shares its column with the gradebook sheet on wide screens. Pinned form (lessons hub sibling), list position n/a.

SIGNATURE INTERACTION: Once the gradebook loads, pips light in subject order, rails fill between graded subjects and the sheet's marker circles draw once; instant under reduced motion; content never hidden.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
