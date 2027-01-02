/**
 * Far away the plants are in the pictures of the land: the lamps and the sun must see them all the same, or a tree is lit
 * as the grass behind it and throws no shadow.
 */
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import type { GroundPictures } from "../ground/groundPictures.ts";
import { LAND_SIDE, type LandSquare, type LandThing, type SceneLand } from "../ground/land.ts";
import type { LightFaces, Stand } from "./lightFaces.ts";
import { plantReach } from "../ground/mend.ts";
import { LAMP_WIDE } from "./mood.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { SceneSheets } from "../sheets/sheets.ts";

type Lights = SceneMood["lights"];

const sameLights = (a: Lights, b: Lights): boolean => a === b || (a.length === b.length && a.every((l, i) => l.x === b[i].x && l.y === b[i].y && l.r === b[i].r));

/** What these lamps reach in a square; `front`: tiles before a lamp a thing may still hide it from. */
function litIn(things: LandThing[], cx: number, cy: number, lights: Lights, front: number): LandThing[] {
  const x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE, near: { x: number; y: number; far: number }[] = [];
  for (const { x, y, r } of lights) {
    const far = r * LAMP_WIDE + 1;
    if (x + far >= x0 && y + far >= y0 && x - far - front <= x0 + LAND_SIDE && y - far - front <= y0 + LAND_SIDE) near.push({ x, y, far });
  }
  return near.length ? things.filter((t) => near.some(({ x, y, far }) => {
    const a = x - t.x, b = y - t.y, s = Math.min(front, Math.max(0, (a + b) / 2));
    return (a - s) ** 2 + (b - s) ** 2 <= far * far;
  })) : [];
}

export class HeldLight {
  /** The lamps of the last picture, how far before one a thing may hide it, and what they reach of each square. */
  private lamps: Lights = [];
  private front = 0;
  private reached = new WeakMap<LandSquare, LandThing[]>();

  constructor(private land: SceneLand, private ground: GroundPictures, private sheets: SceneSheets) {}

  /** Those a lamp or a beam reaches only, the far ones first, under all that is drawn after. */
  lamplight(screen: SceneScreen, lit: LightFaces, lights: Lights, beams: Lights): void {
    // what stands before the light may cover it, the higher the further
    const front = Math.max(this.front, plantReach(this.ground.highest)), found = new Set<LandThing>();
    // the lamps stand still, and so does the land: what they reach is looked for once a square
    if (front !== this.front || !sameLights(lights, this.lamps)) this.front = front, this.reached = new WeakMap();
    this.lamps = lights;
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE)) {
      const square = this.ground.holds(cx, cy) ? this.land.square(cx, cy) : null;
      if (!square) continue;
      let all = this.reached.get(square);
      if (!all) this.reached.set(square, all = litIn(square.things, cx, cy, lights, front));
      for (const t of all) found.add(t);
      if (beams.length) for (const t of litIn(square.things, cx, cy, beams, front)) found.add(t);
    }
    for (const t of [...found].sort((a, b) => b.x + b.y - a.x - a.y)) {
      const stand = this.stand(screen, lit, t);
      if (stand) lit.lay(stand, screen.zoom, 0, 0, screen.w, screen.h);
    }
  }

  /** All those on the screen throw their shadows. */
  sunlight(screen: SceneScreen, lit: LightFaces): void {
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE)) {
      if (!this.ground.holds(cx, cy) || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
      for (const t of this.land.square(cx, cy)?.things ?? []) if (!lit.laid(t)) this.stand(screen, lit, t);
    }
  }

  private stand(screen: SceneScreen, lit: LightFaces, t: LandThing): Stand | null {
    const cell = this.sheets.named(t.key), z = t.z + t.up / LEVEL_PX;
    return cell ? lit.stand(screen, cell, screen.x(t.x, t.y), screen.y(t.x, t.y, z), 1, 1, z, undefined, undefined, t) : null;
  }
}
