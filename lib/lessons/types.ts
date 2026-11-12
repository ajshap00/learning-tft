export type TrackId = "quick-start" | "next-steps";

/** Tracks in the order the lessons board shows them. */
export const TRACK_IDS: readonly TrackId[] = ["quick-start", "next-steps"];

/** How many check questions a lesson may have. */
export const MIN_CHECKS = 1;
export const MAX_CHECKS = 4;

export interface CheckOption {
  id: string;
  text: string;
}

export interface LessonCheck {
  question: string;
  options: CheckOption[];
  correctOptionId: string;
  explanation: string;
}

export interface Lesson {
  id: string;
  track: TrackId;
  order: number;
  title: string;
  /** One short hook shown on lesson tiles. */
  teaser: string;
  visual: string;
  visualAlt: string;
  /** The idea itself, one sentence per line. */
  lines: string[];
  /** "In a real game": when and how this shows up, with stage timings. */
  inGame: string[];
  /** One common beginner mistake and what to do instead. Optional. */
  mistake?: string;
  /** The quick check: 1 to 4 questions, asked one at a time. */
  checks: LessonCheck[];
}

export interface Track {
  id: TrackId;
  title: string;
  description: string;
  finishTitle: string;
  finishMessage: string;
}
