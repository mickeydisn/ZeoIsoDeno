/** What the parts of the controller (hand, gather, tips...) share: the game now, the world, the screen and the mouse. */
import type { GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { GameSession } from "../games/session.ts";
import type { RouteHand, TownLaying } from "./tools/route.ts";
import type { Aim, GameScene } from "./world/scene.ts";
import type { PlayScreen } from "./screen/screen.ts";

export type { HudView } from "./screen/screen.ts";

export interface PlayContext {
  readonly scene: GameScene;
  readonly screen: PlayScreen;
  /** What the rules ask of the world. */
  readonly view: WorldView;
  readonly route: RouteHand;
  readonly laying: TownLaying;
  /** The rules of the world being played; null until they are read. */
  readonly rules: Rules | null;
  readonly session: GameSession | null;
  /** What is aimed at in this frame. */
  readonly aim: Aim;
  /** The mouse, from the corner of the picture of the world. */
  readonly pointer: Point;
}

/** The building whose tiles are under the mouse. */
export function hovered(c: PlayContext): Placed | null {
  const t = c.aim.tile, s: GameState | undefined = c.session?.state;
  return (t && s?.placed.find((p) => p.cells.some((q) => q.x === t.x && q.y === t.y))) || null;
}
