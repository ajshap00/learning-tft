"use client";

import { createContext } from "react";

/**
 * Which pass through a lesson's Try it this is: 0 for the lesson itself, 1 and up for its replays
 * (components/lesson/LessonPlayer). Lesson 9's practice game starts a seeded moment on a different version, and
 * rolls its shops from a different seed, on each replay (components/lesson/TryIt).
 */
export const PracticeRoundContext = createContext(0);
