---
version: 1
slug: "app-app-player-quizzes-page-tsx"
primary_target: "app/(app)/(player)/quizzes/page.tsx"
related_targets: ["components/quiz/QuizHome.tsx","components/quiz/QuizHub.tsx","components/quiz/final/FinalQuizzes.tsx"]
---

# Quizzes hub (/quizzes)

Scope: the quizzes overview only (the home view of `quiz/QuizHome`), not a run or its results screen. Mode: Operate. Code-led.

Audience: beginners after a lesson (first quiz), returning players (keep a track moving, find the weakest subject, see which final quiz is open). Job: practice each lesson track with one obvious start, pick a single subject when wanted, see final quiz milestones, read the gradebook. Constraints: three lesson tracks from `TRACK_IDS`, subjects placed by `SUBJECT_TRACK` (lib/quizzes/types.ts: the track whose lessons a subject's questions link to most, ties to the earlier track), one mixed quiz per track (`TRACK_MIX`: "mixed", "mixed-intermediate", "mixed-advanced"), progress only from the existing gradebook, device history and final quiz results, Studio Board world unchanged, no new deps or tokens.

Ask round: inferred from the owner's brief, 2026-11-14 reorganization (subagent run, no question tool). Replaces the earlier two-lane sibling of the lessons hub.

## Direction contract
seed: none (pinned by the owner's brief: practice organized by the three lesson tracks)

THESIS: Practice follows the course. Each lesson track is one band with one big button, its mixed quiz, and its subjects as quieter row buttons; final quizzes sit apart as milestones; the gradebook comes last. Refuses the competing next-up panel, the meter and duplicate ways to start the same quiz near each other; the one deliberate second door is a gradebook row's Practice button, which takes a player from a weak subject straight to its quiz.

OWN-WORLD: Studio Board tokens and the lessons hub's shared parts (`hub/LaneTitle`, `hub/LaneGround`, `hub/looks`): Fundamentals yellow on the dot grid, Intermediate sky on diagonal links, Advanced orange on contour rings, Bungee numerals, Bricolage text. Track start buttons are filled in the track colour with a darker key edge. The teacher's marker and hand appear only in the gradebook sheet.

STORY: The visitor carries on a paused quiz from the banner, or presses a track's "Start a mixed quiz", or picks one subject under it; when a level's lessons are done its final quiz opens below; afterwards the gradebook shows the letter each subject earned.

FIRST VIEWPORT: "Quizzes" marquee and one line, the waiting-quiz banner when a quiz is paused (level tag, "Your <quiz> quiz is waiting", pink Carry on, secondary Start over), then the current track open (Fundamentals for a new visitor: header row with "Start here" and the yellow "Start a mixed quiz", then its subjects in three columns from `lg`) and the other tracks as single header rows.

FORM: stacked track sections split by hairlines, each folded to one header row (number, level, status, "Start a mixed quiz", chevron; the whole header toggles except the start button); only the current track (from lesson progress) starts open, and presses are kept on this device. Open: title, "Covers ...", the mix's details, and subject rows in two columns from `sm`, three from `lg`. Then a sunken ruled band with one compact row per final quiz (badge, name, one status line, action), then the ruled gradebook sheet folded to its header and a one-line summary, opening to a column per track from `lg` with "How quiz grades work" folded inside.

SIGNATURE INTERACTION: Pressing any start button begins that quiz at once (or shows "Loading the questions…" in place while deferred banks load, prefetched on pointer over or focus); once the gradebook loads, the sheet's marker circles draw once; instant under reduced motion; content never hidden.

FINISH: unreviewed and undocumented is unfinished; this build ends with the critique, fixes, and docs/design-system.md updated
