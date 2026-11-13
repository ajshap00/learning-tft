import { GameScreen } from "@/components/game/GameScreen";
import type { DemoScreen } from "@/lib/sets/demo-screen";
import { Stage } from "./Stage";

/** The look-around picture: the whole game screen, starting on the player list. */
export function LookAround({ alt, screen }: { alt: string; screen: DemoScreen }) {
  return (
    <Stage alt={alt}>
      <GameScreen screen={screen} highlight="players" />
    </Stage>
  );
}
