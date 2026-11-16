import { LESSONS_HREF } from "@/lib/lessons/types";

/**
 * The site's sections, in nav order: the four learning tools first, then
 * Profile (your progress) at the end, so it doesn't split the learning tools.
 * A plain module (not "use client"), so the server-rendered footer can read it too.
 */
export const LEARNING_SECTIONS = [
  { href: LESSONS_HREF, match: "/lessons", label: "Lessons" },
  { href: "/quizzes", match: "/quizzes", label: "Quizzes" },
  { href: "/cheat-sheet", match: "/cheat-sheet", label: "Cheat sheet" },
  { href: "/boards", match: "/boards", label: "Boards" },
] as const;

export const SECTIONS = [...LEARNING_SECTIONS, { href: "/matches", match: "/matches", label: "Profile" }] as const;
