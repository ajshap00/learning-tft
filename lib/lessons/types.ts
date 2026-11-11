export type TrackId = "quick-start";

export const TRACK_IDS: readonly TrackId[] = ["quick-start"];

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
  visual: string;
  visualAlt: string;
  lines: string[];
  check: LessonCheck;
}

export interface Track {
  id: TrackId;
  title: string;
  description: string;
  finishTitle: string;
  finishMessage: string;
}
