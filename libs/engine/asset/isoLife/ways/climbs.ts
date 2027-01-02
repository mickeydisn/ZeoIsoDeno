/**
 * A path going up one level: the lower tile drawn as a real way up, joined to both neighbours without a break.
 * Trodden earth, gravel and asphalt make a ramp, planks a ramp with cross slats, stone and flagstone wide shallow
 * steps. `full`: the whole tile (a straight run or a path end); `half`: the arm that climbs, over a bend or a
 * junction that stays flat; `fill`: a wide street, edge to edge. The columns are the side the path climbs to
 * (NE NW SW SE), the cell that of the rail ramps. Pure.
 */
import { Raster } from "../../../raster/raster.ts";
import { rgb, type Rgb } from "../land/ground.ts";
import { type Image, LOOKS, RIM, ROAD_HALF, ROADS, type Road } from "./track.ts";
import { edgeColour, edgeWidth } from "./pathBorders.ts";
import { CLIMB_STEPS, climbAt, type ClimbShape } from "./climbShape.ts";

/** As relief.ts: sheet px of one level, the cell of a ramp. */
const LEVEL = 26, CELL = { w: 144, h: 112 }, FRONT = 104;

const shade = (c: Rgb, k: number): Rgb => [Math.min(255, c[0] * k) | 0, Math.min(255, c[1] * k) | 0, Math.min(255, c[2] * k) | 0];

/** The closed side under the way up, by kind: the earth, the timber or the stone it is made of. */
const SIDE: Record<Road, Rgb> = {
  earth: rgb(0xa5764a), planks: rgb(0x8a5a33), gravel: rgb(0x9c9078), stone: rgb(0x848893), flagstone: rgb(0xb09c74), asphalt: rgb(0x5a5e67),
};
const STEPPED = new Set<Road>(["stone", "flagstone"]);

/** `rim`: only the border line along the low (0) or high (1) side of the tile, nothing else: laid over a fill. */
export function climbCell(kind: Road, shape: ClimbShape, up: number, rim?: 0 | 1): Raster {
  const look = LOOKS[kind], half = shape === "fill" ? 0.5 : ROAD_HALF, stepped = STEPPED.has(kind);
  const along = up % 2, back = up >= 2, start = shape === "half" ? 0.5 : 0;
  const height = (t: number) => climbAt(t, shape, stepped) * LEVEL;
  const top = (t: number, off: number): Rgb => {
    // 0 where the climb leaves the flat, 1 a little further: no hard step of colour there
    const into = Math.min(1, (t - start) / 0.14);
    // climbing towards the eye, a level shows as a few px only: broader edges, darker slope, a lit crest
    if (shape !== "fill" && off > half - RIM * (back ? 1 + into * (1 - t) : 1)) return back ? shade(look.rim, 0.85) : look.rim;
    // the place on the flat path: u NE, v NW
    const q = back ? 1 - t : t, c = 0.5 + off;
    const base = look.paint(along ? c : q, along ? q : c, { d: shape === "fill" ? 0.3 : off, s: t, off: 0, past: false, length: 1 });
    const k = t * CLIMB_STEPS, slat = !stepped && kind !== "asphalt" && t > start + 0.1 && t < 0.86 && (k + 0.5) % 1 < (back ? 0.34 : 0.18);
    // the edge of each step, or the cleats across a ramp
    const own = stepped ? (Math.abs(k - Math.floor(k) - 0.5) < (back ? 0.17 : 0.09) ? 1.24 : 1) : slat ? 0.72 : 1;
    if (!back) return shade(base, 0.96 * own);
    if (t > 0.88) return shade(base, 1.24);
    return shade(base, (1 - 0.22 * into) * own);
  };
  const out = new Raster(CELL.w, CELL.h);
  for (let py = 0; py < CELL.h; py++) {
    for (let px = 0; px < CELL.w; px++) {
      const a = (px + 0.5 - 72) / 64, b = FRONT - (py + 0.5);
      // from the eye to the far side: u = (s + a) / 2, v = (s - a) / 2
      let inside = false;
      for (let s = 0; s <= 2; s += 1 / 160) {
        const u = (s + a) / 2, v = (s - a) / 2, q = along ? v : u, c = along ? u : v, t = back ? 1 - q : q;
        if (u < 0 || u > 1 || v < 0 || v > 1 || Math.abs(c - 0.5) > half || t < start) {
          inside = false;
          continue;
        }
        const h = height(t), z = b - 32 * s;
        if (z <= h) {
          let colour: Rgb | undefined;
          if (rim !== undefined) {
            const d = 0.5 - (c - 0.5) * (rim ? 1 : -1);
            colour = inside && d < edgeWidth(kind) ? edgeColour(kind, d, u, v) : undefined;
          } else if (inside) colour = top(t, Math.abs(c - 0.5));
          // met from outside: a side or the face of a step
          else if (z >= 0 && h > 0.5) {
            const side = shade(SIDE[kind], Math.abs(v) < 0.02 ? 1 : 0.84);
            colour = h - z < 2 ? shade(look.rim, 1) : z < 1.6 ? shade(side, 0.62) : side;
          }
          if (colour) out.data.set([...colour, 255], (py * CELL.w + px) * 4);
          break;
        }
        inside = true;
      }
    }
  }
  return out;
}

/** `path_<kind>_climb`, `_climb_half` and `_climb_fill`. */
export const climbImages = (): Image[] =>
  ROADS.flatMap((kind) =>
    (["full", "half", "fill"] as const).map((shape) => ({ label: `path_${kind}_climb${shape === "full" ? "" : `_${shape}`}`, cells: [0, 1, 2, 3].map((up) => climbCell(kind, shape, up)) }))
  );

/** `path_<kind>_climb_rim0` and `_rim1`: the border of a wide way up (pathBorders.ts). */
export const climbRimImages = (): Image[] =>
  ROADS.flatMap((kind) => ([0, 1] as const).map((rim) => ({ label: `path_${kind}_climb_rim${rim}`, cells: [0, 1, 2, 3].map((up) => climbCell(kind, "fill", up, rim)) })));
