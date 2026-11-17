import { HubLinks } from "@/components/hub/HubLinks";
import { lookOf } from "@/components/hub/looks";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { countWord, listWords } from "@/lib/format";
import { TRACK_IDS, getLessons, getTrack, type TrackId } from "@/lib/lessons";
import { SheetIcon } from "./icons";
import { LessonIcon } from "./LessonIcon";
import { LessonIndexBoard, type TrackBoard, type TrackSlots } from "./LessonIndexBoard";

/** Every level in course order with its lessons, for the board (server side, from the lesson registry). */
export function trackBoards(): TrackBoard[] {
  return TRACK_IDS.map((id) => {
    const { title, description, level, needs } = getTrack(id);
    const lessons = getLessons(id).map(({ id: lessonId, title, subtitle, icon }) => ({ id: lessonId, title, subtitle, icon }));
    return { id, title, description, level, ...(needs ? { needs } : {}), lessons };
  });
}

/** The levels in one line, counted and named from the registry: "Three levels, in order: Fundamentals, Intermediate and Advanced." */
export function levelsLine(tracks: Pick<TrackBoard, "level">[]): string {
  return `${countWord(tracks.length, true)} levels, in order: ${listWords(tracks.map((t) => t.level))}.`;
}

/**
 * The lessons page: the whole course at a glance. The hub (LessonIndexBoard)
 * shows the next lesson, the course meter and every level's lessons as a
 * lane in course order. `/lessons`
 * (the canonical page every "all lessons" link uses) and each track URL
 * render the same page; the track in the URL is the current one until it is
 * finished, and `/lessons` starts at the first. A track URL (`trackPage`)
 * heads the page with its level and title ("Advanced: Make the right call")
 * and, for a level that builds on others, what to finish first. `finalQuiz`
 * puts a tile at the end of a track's lane, after its last lesson.
 */
export function LessonsPage({ trackId = TRACK_IDS[0], trackPage = false, finalQuiz }: { trackId?: TrackId; trackPage?: boolean; finalQuiz?: TrackSlots }) {
  const tracks = trackBoards();
  const track = trackPage ? tracks.find((t) => t.id === trackId) : undefined;
  return (
    <Container className="pt-8 pb-14 sm:pt-12 sm:pb-20">
      {track ? (
        <PageHeader
          title={
            <>
              {/* The level's small dot (its colour is a dot or chip only, never the heading). */}
              <span aria-hidden="true" className={`mr-3 inline-block size-3.5 -translate-y-1 rounded-full align-middle ${lookOf(TRACK_IDS.indexOf(track.id)).bg}`} />
              {track.level}: {track.title}
            </>
          }
          intro={track.needs ?? `${levelsLine(tracks)} Each level builds on the one before, and this is where it starts.`}
        />
      ) : (
        <PageHeader title="Lessons" intro={`${levelsLine(tracks)} Each level builds on the one before, so start with ${tracks[0].level}.`} />
      )}
      <LessonIndexBoard tracks={tracks} trackId={trackId} finalQuiz={finalQuiz} />

      {/* Two ways to keep going besides the lessons. */}
      <HubLinks
        links={[
          { href: "/quizzes", title: "Take a quiz", line: "Test yourself and fill in your gradebook.", icon: <LessonIcon name="checklist" size={20} /> },
          { href: "/cheat-sheet", title: "Open the cheat sheet", line: "Look something up: the game screen, item recipes, traits and units.", icon: <SheetIcon size={20} /> },
        ]}
      />
    </Container>
  );
}
