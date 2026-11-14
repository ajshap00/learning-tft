---
version: 1
slug: "app-app-lessons-page-tsx"
primary_target: "app/(app)/lessons/page.tsx"
related_targets: ["components/lesson/LessonsPage.tsx","components/lesson/LessonIndexBoard.tsx"]
---

# Lessons hub (/lessons)

Scope: the lessons overview page only (`/lessons` and each `/lessons/<track>`), not lesson pages. Mode: Operate. Code-led.

Audience: nervous beginners (start), returning learners (continue). Job: see the whole curriculum, where you are, what's next, open any lesson in one tap. Constraints: 3 tracks, 29 lessons in registry order, existing progress store (useProgress), one yellow advance button, Studio Board world unchanged, no new deps or tokens.

Ask round: inferred from the owner's brief (subagent run, no question tool).

Structures ranked (7): 1 spine route with sticky summary; 2 episode guide; 3 quiz-show category board; 4 destination tabs; 5 scoreboard-strip nav; 6 horizontal station carousels; 7 three parallel destination lanes with vertical node paths. Dealt 7, 3, 1; built 7 fused with 1's rail on narrow screens. Declined 3: ten rows of small flip tiles hide subtitles and need tabs on phones.

## Direction contract
seed: deb26ae02f6d15edd0553355749c7acd (surface, operate; dealt 7,3,1; lead 7)

THESIS: The curriculum is one route through three destinations, read left to right on desktop and top to bottom on phones. Refuses the stack of identical card grids and the three-cards-with-lists dashboard.

OWN-WORLD: Studio Board tokens only. Each track owns one accent (yellow, sky, orange) and one ground texture drawn in CSS: dot grid (foundations), diagonal links (connections), contour rings (situations). Bungee for numerals and level names, Bricolage for everything else. Lit tiles only for the Continue panel and the current lesson row.

FIRST VIEWPORT: "Lessons" marquee, then the Continue panel (next lesson's icon large on its track texture, title, subtitle, "Fundamentals · Lesson 4 of 9", one yellow button) beside the course meter (big done count, 29 pips in three runs, three track rows that jump to their lane).

VISITOR PATH: Continue in one tap, or scan lanes: each lesson is a row on its track's rail (icon node, number, title, subtitle), done rows check-marked, the next row lit.

SIGNATURE INTERACTION: Once progress loads, meter pips light in course order and each lane's rail fills down to where you are. Played once; instant under reduced motion; content never hidden.

HONEST RISK: Three lanes at desktop can read as three cards; the lanes have no box, only a texture header and a rail, and the current lane is lit while others stay quiet.
