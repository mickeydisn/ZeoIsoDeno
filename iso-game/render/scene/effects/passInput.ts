/** What the card is given to make one picture. */
import type { SceneLand } from "../ground/land.ts";
import type { Tops } from "../light/lightFaces.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { Detail } from "./governor.ts";
import type { Look } from "./look.ts";
import type { Trail } from "./trail.ts";

/** What one picture is made from. */
export interface PassInput {
  scene: OffscreenCanvas;
  /** What stands on the ground, alone, THINGS times smaller. */
  things: OffscreenCanvas;
  /** The marks of the hand on the ground, KEEP times smaller; null: none. */
  keep: OffscreenCanvas | null;
  /** The small picture of the night (mood.ts), the px of the scene for one of it, and the colour of its dark. */
  lamps: OffscreenCanvas;
  low: number;
  /** Px of the scene before the first one of `lamps`. */
  lampLead: [number, number];
  ambient: [number, number, number];
  /** What stands, for the shadows of the sun; null: none. */
  tops: Tops | null;
  /** Where the grass was walked on; null: the grass is left as drawn. */
  trail: Trail | null;
  /** The fires, four numbers each: x, y, how wide (px of the scene), how hot (0 to 1). */
  heats: readonly number[];
  /** Where the player stands: x, y, half as wide, half as high (px of the scene); null: nobody. */
  body: readonly [number, number, number, number] | null;
  /** How wet the ground is, and how hard it rains, 0 to 1. */
  wetness: number;
  rain: number;
  /** The grass and the trees stand still (the player wants fewer moves). */
  calm: boolean;
  /** Drawn px by px. */
  pixel: boolean;
  screen: SceneScreen;
  land: SceneLand;
  look: Look;
  detail: Detail;
  /** The effects are made half as large, and what they change is laid on the scene, whose own px stay. */
  half: boolean;
  /** Milliseconds. */
  now: number;
  /** False: only the effects moved since the last picture. */
  whole: boolean;
}

