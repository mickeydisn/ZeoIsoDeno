/**
 * Reeds and foam along the water: the banks round the view. Sparse, chosen by the place
 * alone (the same at every opening), and never beside what is built. Painted with the ground: no cost a frame. Pure.
 */
import { WATER_FOAM, WATER_REEDS } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneGround } from "../../../../../../iso-game/protocol/scene.ts";
import { SIDES } from "../network/geo.ts";

/** One water tile in so many. */
const REEDS = 7, FOAM = 9;
/** Tiles of a side of the areas looked at, and how many on each side of the middle one. */
const AREA = 16, AREAS = 3;

/** A number of a place, the same everywhere and always. */
export function placeHash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** What may grow on the water tile (x, y): reeds against its land side, else a little foam. Null: nothing. */
function growth(x: number, y: number, wet: (x: number, y: number) => boolean): SceneGround | null {
  const h = placeHash(x, y), reed = h % REEDS === 0, foam = !reed && (h >>> 8) % FOAM === 0;
  if (!reed && !foam) return null;
  const land = SIDES.filter((s) => !wet(x + s.dx, y + s.dy));
  // the middle of a lake stays bare
  if (!land.length) return null;
  const label = reed ? WATER_REEDS : WATER_FOAM, dir = land[(h >>> 4) % land.length].dir;
  return { kind: "ground", id: `bank:${x},${y}`, x, y, look: "cover", joins: 0, label, dir };
}

export class Banks {
  private areas = new Map<string, SceneGround[]>();

  /** `wet`: water of the land itself. */
  constructor(private wet: (x: number, y: number) => boolean) {}

  /**
   * The pieces round `middle`. `built`: a tile with a path, a bridge, a building or a town on it
   * or beside it keeps its bank bare.
   */
  things(middle: { x: number; y: number }, built: (x: number, y: number) => boolean): SceneGround[] {
    const cx = Math.floor(middle.x / AREA), cy = Math.floor(middle.y / AREA), out: SceneGround[] = [];
    const clear = (x: number, y: number) => ![-1, 0, 1].some((i) => [-1, 0, 1].some((j) => built(x + i, y + j)));
    for (let ax = cx - AREAS; ax <= cx + AREAS; ax++) {
      for (let ay = cy - AREAS; ay <= cy + AREAS; ay++) {
        for (const g of this.area(ax, ay)) if (clear(g.x, g.y)) out.push(g);
      }
    }
    return out;
  }

  private area(ax: number, ay: number): SceneGround[] {
    let found = this.areas.get(`${ax},${ay}`);
    if (!found) {
      found = [];
      for (let x = ax * AREA; x < (ax + 1) * AREA; x++) {
        for (let y = ay * AREA; y < (ay + 1) * AREA; y++) {
          const g = this.wet(x, y) ? growth(x, y, this.wet) : null;
          if (g) found.push(g);
        }
      }
      this.areas.set(`${ax},${ay}`, found);
    }
    return found;
  }
}
