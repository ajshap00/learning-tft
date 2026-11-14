"use client";

import { GameScreen } from "@/components/game/GameScreen";
import { SCREEN_AREAS, type ScreenAreaId } from "@/components/guide/screen-areas";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { useFocusedRegion } from "../PictureGuide";
import { Stage } from "./Stage";

/**
 * The look-around picture: the whole game screen, starting on the player list. When the open reading card points
 * at a part of the screen (PictureGuide), the picture starts on that part instead, with its explanation in the
 * deck above it; it is drawn afresh for each such card, which only resets the picked part.
 */
export function LookAround({ alt, screen }: { alt: string; screen: DemoScreen }) {
  const focused = useFocusedRegion();
  const start: ScreenAreaId = focused && focused in SCREEN_AREAS ? (focused as ScreenAreaId) : "players";
  return (
    <Stage alt={alt}>
      <GameScreen key={start} screen={screen} highlight={start} />
    </Stage>
  );
}
