import type { TrackSlots } from "@/components/lesson/LessonIndexBoard";
import { TRACK_IDS, getLessons } from "@/lib/lessons";
import { FinalQuizTile } from "./FinalQuizTile";

/** Each track's final quiz tile for the end of its lane on the lessons hub (server side: lesson ids from the registry). */
export function finalQuizSlots(): TrackSlots {
  return Object.fromEntries(TRACK_IDS.map((id) => [id, <FinalQuizTile key={id} trackId={id} lessonIds={getLessons(id).map((l) => l.id)} compact />]));
}
