/**
 * Reeds and foam along the water: the natural banks round the view and the canals dug. Sparse, chosen by the place
 * alone (the same at every opening), and never beside what is built. Painted with the ground: no cost a frame. Pure.
 */
import { CANAL_REEDS as REEDS_LABEL, WATER_FOAM } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneGround } from "../../../../../../iso-game/protocol/scene.ts";
import { SIDES, xy } from "../network/geo.ts";

/** One water tile in so many, on a natural bank and on a canal. */
const REEDS = 7, CANAL_REEDS = 5, FOAM = 9;
/** Tiles of a side of the areas looked at, and how many on each side of the middle one. */
const AREA = 16, AREAS = 3;

/** A number of a place, the same everywhere and always. */
export function placeHash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** What may grow on the water tile (x, y): reeds against its land side, else a little foam. Null: nothing. */
function growth(x: number, y: number, wet: (x: number, y: number) => boolean, reeds: number): SceneGround | null {
  const h = placeHash(x, y), reed = h % reeds === 0, foam = !reed && (h >>> 8) % FOAM === 0;
  if (!reed && !foam) return null;
  const land = SIDES.filter((s) => !wet(x + s.dx, y + s.dy));
  // the middle of a lake stays bare
  if (!land.length) return null;
  const label = reed ? REEDS_LABEL : WATER_FOAM, dir = land[(h >>> 4) % land.length].dir;
  return { kind: "ground", id: `bank:${x},${y}`, x, y, look: "cover", joins: 0, label, dir };
}

export class Banks {
  private areas = new Map<string, SceneGround[]>();

  /** `wet`: water of the land itself. */
  constructor(private wet: (x: number, y: number) => boolean) {}

  /**
   * The pieces round `middle` and on the canals. `built`: a tile with a path, a bridge, a building or a town on it
   * or beside it keeps its bank bare.
   */
  things(middle: { x: number; y: number }, canals: Record<string, unknown>, built: (x: number, y: number) => boolean): SceneGround[] {
    const cx = Math.floor(middle.x / AREA), cy = Math.floor(middle.y / AREA), out: SceneGround[] = [];
    const clear = (x: number, y: number) => ![-1, 0, 1].some((i) => [-1, 0, 1].some((j) => built(x + i, y + j)));
    for (let ax = cx - AREAS; ax <= cx + AREAS; ax++) {
      for (let ay = cy - AREAS; ay <= cy + AREAS; ay++) {
        for (const g of this.area(ax, ay)) if (!(`${g.x},${g.y}` in canals) && clear(g.x, g.y)) out.push(g);
      }
    }
    const water = (x: number, y: number) => `${x},${y}` in canals || this.wet(x, y);
    for (const k of Object.keys(canals)) {
      const [x, y] = xy(k), g = growth(x, y, water, CANAL_REEDS);
      if (g && clear(x, y)) out.push(g);
    }
    return out;
  }

  private area(ax: number, ay: number): SceneGround[] {
    let found = this.areas.get(`${ax},${ay}`);
    if (!found) {
      found = [];
      for (let x = ax * AREA; x < (ax + 1) * AREA; x++) {
        for (let y = ay * AREA; y < (ay + 1) * AREA; y++) {
          const g = this.wet(x, y) ? growth(x, y, this.wet, REEDS) : null;
          if (g) found.push(g);
        }
      }
      this.areas.set(`${ax},${ay}`, found);
    }
    return found;
  }
}
