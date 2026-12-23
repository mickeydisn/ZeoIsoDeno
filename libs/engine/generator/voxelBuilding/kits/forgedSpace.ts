/**
 * The worked works of age 9 (3 x 3): alloy furnace, hull dock, solar station and fuel plant.
 * Each has its own outline: a tilting crucible, a hull on rollers under a gantry, a great
 * tracking panel, two ball tanks beside a fan column.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { bay, beam, block, foot, gauge, glowWindow, lampPost, pipe, rivets, stain, streaks, tagged, wheel } from "./forgedParts.ts";
import { CRUCIBLE, FUEL_FAN, GLOW, HULL, ROCK, TRACKER, TROLLEY, TURN } from "./forgedMoving.ts";
import { blades, ring, sphereTank } from "./forgedRound.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";

const lamps = (): Primitive[] => [...lampPost(-1.3, 1.02, 1.1), ...lampPost(1.3, 1.02, 1.1)];
/** How many goods lie on the bay: none when empty, `n` when full. */
/** How many of `n` pieces are stored, `fill` from 0 to 1. */
const count = (fill: number, n: number) => Math.round(fill * n);

/** The alloy furnace: a fat crucible that tips on its two trunnions, under three great electrodes. */
export function alloyFurnace(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = CRUCIBLE;
  const out: Primitive[] = [...foot(2.9, 2.9, 201, 0.08), ...stain("wSoot", 0.8, x, y + 0.3, 0.1, 4)];
  // two concrete cheeks carry the trunnions
  for (const s of [-1, 1]) out.push(...block("wConc", 0.3, 0.9, 0.78, x + s * 0.92, y, 0.06, "wConcHi"), cyl("wIronHi", 0.14, 0.1, x + s * 0.92, y, 0.84, 10), ...streaks(x + s * 0.92 - 0.12, x + s * 0.92 + 0.12, y + 0.45, 0.75, 3, 0.4, 5 + s));
  // the crucible: tips gently, its bright mouth seen from above
  out.push(...tagged(ROCK, [
    cyl("wPlateB", 0.46, 0.34, x, y, z - 0.52, 14, 0.7), cyl("wPlate", 0.7, 0.58, x, y, z - 0.18, 14, 0.66), ...ring("wOchre", x, y, z + 0.4, 0.64, 0.075),
    ...ring("wIron", x, y, z - 0.1, 0.71, 0.05), rod([x - 0.98, y, z], [x + 0.98, y, z], 0.085, 0.085, "wIron", 8),
    cyl("wRust", 0.57, 0.03, x, y, z + 0.38, 14), cyl("wGlow", 0.5, 0.03, x, y, z + 0.41, 14), cyl("wGlowHi", 0.27, 0.03, x, y, z + 0.43, 10),
    box("wOchre", 0.3, 0.3, 0.14, x, y + 0.72, z + 0.26),
  ]));
  // the electrode mast behind: three black rods held over the mouth by copper arms
  out.push(...block("wIron", 0.5, 0.36, 0.3, x, -1.2, 0.06, "wIronHi"), rod([x, -1.22, 0.3], [x, -1.22, 2.2], 0.12, 0.11, "wPlateHi", 8));
  for (const dx of [-0.3, 0, 0.3]) out.push(rod([x, -1.2, 2.05], [x + dx, y - 0.16, 2.0], 0.05, 0.05, "wCopper", 6), rod([x + dx, y - 0.16, 1.45], [x + dx, y - 0.16, 2.2], 0.075, 0.075, "wSoot", 8), cyl("wBrassHi", 0.09, 0.07, x + dx, y - 0.16, 1.98, 8));
  // the transformer and its insulators, the control cab
  out.push(...block("wSage", 0.62, 0.62, 0.55, 1.0, -1.0, 0.06, "wPlateHi"), ...[-0.18, 0.02, 0.22].map((d) => cyl("wIns", 0.06, 0.2, 1.0 + d, -1.0, 0.6, 8, 0.03)));
  out.push(...pipe([[1.0, -0.75, 0.4], [0.5, -0.75, 0.4], [0.3, -1.2, 0.4]], 0.06, "wCopper"), ...glowWindow(1.0, -0.66, 0.16, 0.3, 0.22, 2));
  // ore in, bright ingots out
  for (let i = 0; i < 6; i++) out.push(cyl(i % 2 ? "wRockHi" : "wRustHi", 0.14, 0.14 + (i % 3) * 0.05, -1.14 + (i % 2) * 0.26, -1.18 + Math.floor(i / 2) * 0.27, 0.07, 6, 0.04));
  out.push(...bay(0, 1.18, 1.7));
  for (let i = 0; i < count(fill, 6); i++) out.push(...block("wPlateHi", 0.2, 0.26, 0.11, -0.65 + i * 0.26, 1.18, 0.14, "wIns", 0.04));
  return [...out, ...lamps()];
}

/** The hull dock: a great ship's hull turning on rollers, a yellow gantry over it. */
export function hullDock(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = HULL, r = 0.56;
  const out: Primitive[] = [...foot(2.9, 2.9, 202, 0.08), ...stain("wOil", 0.7, x, y, 0.1, 6)];
  for (const dx of [-0.75, 0.45]) for (const dy of [-0.42, 0.42]) out.push(...block("wIron", 0.3, 0.2, 0.2, x + dx, y + dy, 0.06, "wIronHi"), ...wheel(x + dx, y + dy + 0.02, 0.3, 0.11, "wIronHi", "wIron"));
  // the hull lies along x and rolls while it is welded: pale plates, orange stripes, a pointed nose
  const skin: Primitive[] = [rod([x - 0.95, y, z], [x + 0.55, y, z], r, r, "wPlateHi", 14), rod([x + 0.55, y, z], [x + 1.08, y, z], r, r * 0.3, "wIns", 14), rod([x - 1.12, y, z], [x - 0.95, y, z], r * 0.55, r * 0.8, "wSoot", 12)];
  for (const t of [-0.7, -0.15, 0.4]) skin.push(rod([x + t, y, z], [x + t + 0.09, y, z], r * 1.05, r * 1.05, "wIron", 14));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
    skin.push(rod([x - 0.9, y + c, z + s], [x + 0.5, y + c, z + s], 0.09, 0.09, "wPaint", 6));
  }
  out.push(...tagged(TURN, skin));
  // the gantry: four yellow legs, two rails, a trolley that swings its welder over the seam
  for (const gx of [-1.3, 1.3]) out.push(...beam([gx, -0.95, 0.06], [gx, -0.95, 1.7], 0.08, "wOchre"), ...beam([gx, 0.5, 0.06], [gx, 0.5, 1.7], 0.08, "wOchre"), ...beam([gx, -0.95, 1.7], [gx, 0.5, 1.7], 0.07, "wOchre", false));
  out.push(...beam([-1.36, TROLLEY[1], 1.78], [1.36, TROLLEY[1], 1.78], 0.1, "wOchre", false), ...rivets([-1.1, TROLLEY[1] + 0.1, 1.82], [1.1, TROLLEY[1] + 0.1, 1.82], 8));
  const [tx, ty, tz] = TROLLEY;
  out.push(...tagged(ROCK, [box("wRed", 0.34, 0.4, 0.2, tx, ty, tz - 0.06), rod([tx, ty, tz], [tx, ty, tz - 0.5], 0.04, 0.04, "wIronHi", 6), box("wPlate", 0.16, 0.16, 0.12, tx, ty, tz - 0.6), ...tagged(GLOW, [box("wGlowHi", 0.11, 0.11, 0.06, tx, ty, tz - 0.66)])]));
  // the workshop locker and curved plates waiting at the back
  out.push(...block("wTeal", 0.7, 0.34, 0.5, -0.8, -1.22, 0.06, "wPlateHi"), ...glowWindow(-0.8, -1.03, 0.18, 0.3, 0.22, 2));
  for (let i = 0; i < 3; i++) out.push(rod([0.1 + i * 0.36, -1.28, 0.08], [0.22 + i * 0.36, -1.1, 0.55], 0.14, 0.14, i % 2 ? "wPlate" : "wPlateHi", 4));
  out.push(...bay(0, 1.18, 1.8));
  for (let i = 0; i < count(fill, 4); i++) out.push(rod([-0.65 + i * 0.43, 1.06, 0.27], [-0.65 + i * 0.43, 1.32, 0.27], 0.17, 0.17, "wPlateHi", 10), rod([-0.65 + i * 0.43, 1.32, 0.27], [-0.65 + i * 0.43, 1.34, 0.27], 0.09, 0.09, "wPaint", 8));
  return [...out, ...lamps()];
}

/** The solar station: a great panel on a turning mast, mirrors tilted round it, the batteries in front. */
export function solarStation(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = TRACKER;
  const out: Primitive[] = [...foot(2.9, 2.9, 203, 0.06, "wConc"), cyl("wConcB", 0.42, 0.2, x, y, 0.06, 12), ...ring("wOchre", x, y, 0.27, 0.36, 0.035)];
  out.push(rod([x, y, 0.2], [x, y, z], 0.13, 0.1, "wPlateHi", 10));
  // the tracker: six blue cells in a pale frame, tilted to the south
  const tilt = -0.42, at = (dx: number, dy: number, up = 0): Vec3 => [x + dx, y + dy * Math.cos(tilt), z + 0.08 + dy * Math.sin(tilt) + up];
  const panel: Primitive[] = [box("wPlateHi", 1.72, 1.18, 0.07, ...at(0, 0), 0, tilt), cyl("wIron", 0.16, 0.14, x, y, z - 0.06, 8)];
  for (const dx of [-0.55, 0, 0.55]) for (const dy of [-0.28, 0.28]) panel.push(box("wBlue", 0.49, 0.5, 0.025, ...at(dx, dy, 0.065), 0, tilt), box("wPane", 0.45, 0.05, 0.012, ...at(dx, dy + 0.14, 0.085), 0, tilt));
  out.push(...tagged(TURN, panel));
  // small mirrors at the corners, turned towards the mast
  for (const [dx, dy] of [[-1.05, -1.05], [1.05, -1.05], [-1.1, 0.35], [1.1, 0.35]]) out.push(rod([dx, dy, 0.06], [dx, dy, 0.34], 0.045, 0.045, "wIron", 6), box("wIronHi", 0.54, 0.42, 0.045, dx, dy, 0.34, 0, -0.42), box("wPane", 0.46, 0.34, 0.012, dx, dy, 0.39, 0, -0.42));
  out.push(...pipe([[x, y + 0.3, 0.14], [x, 0.8, 0.14], [-0.5, 0.95, 0.14]], 0.045, "wSoot", "wCopper"));
  // the battery cabinets, their lit levels rise with the store
  for (let i = 0; i < 4; i++) {
    const bx = -0.66 + i * 0.44;
    out.push(...block("wPlate", 0.34, 0.34, 0.36, bx, 1.12, 0.06, "wIns"), cyl("wCopper", 0.04, 0.07, bx, 1.12, 0.42, 6));
    if (i < count(fill, 4)) out.push(...tagged(GLOW, [box("wLamp", 0.2, 0.012, 0.09, bx, 1.3, 0.22)]));
  }
  return [...out, ...lamps()];
}

/** The fuel plant: two white ball tanks, a squat column under a great cooling fan, red drums. */
export function fuelPlant(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = FUEL_FAN;
  const out: Primitive[] = [...foot(2.9, 2.9, 204, 0.08), ...stain("wOil", 0.5, 0.2, 0.55, 0.1, 9)];
  out.push(...sphereTank("wIns", -0.78, -0.75, 0.56, 0.3), ...sphereTank("wIns", -0.82, 0.45, 0.46, 0.22));
  // the cooling tower: ribbed shell, the fan seen from above
  out.push(cyl("wConcB", 0.6, 0.2, x, y, 0.06, 14), cyl("wPlate", 0.5, z - 0.3, x, y, 0.2, 14, 0.56), ...ring("wRed", x, y, 0.55, 0.54, 0.05), cyl("wPit", 0.55, 0.03, x, y, z - 0.12, 14), ...ring("wOchre", x, y, z, 0.6, 0.075));
  out.push(...tagged(TURN, blades("wPlateHi", x, y, z - 0.03, 0.54)), ...glowWindow(x, y + 0.57, 0.2, 0.3, 0.24, 2));
  out.push(...pipe([[-0.78, -0.75, 1.5], [-0.1, -0.75, 1.5], [x - 0.3, y - 0.2, 0.9]], 0.07, "wCopper"), ...pipe([[-0.82, 0.45, 1.22], [-0.2, 0.45, 1.22], [x - 0.45, y + 0.15, 0.8]], 0.06, "wCopper"), ...gauge(-0.82, 0.93, 0.68));
  // the flare: a thin mast and its flame
  out.push(rod([1.25, -1.25, 0.06], [1.25, -1.25, 1.9], 0.05, 0.04, "wIron", 6), ...tagged(GLOW, [cyl("wGlow", 0.09, 0.26, 1.25, -1.25, 1.9, 6, 0.01), cyl("wGlowHi", 0.05, 0.16, 1.25, -1.25, 1.9, 6, 0.01)]));
  out.push(...bay(0.45, 1.18, 1.3));
  for (let i = 0; i < count(fill, 5); i++) out.push(cyl("wRed", 0.11, 0.24, -0.05 + i * 0.25, 1.18, 0.13, 9), cyl("wOchre", 0.114, 0.04, -0.05 + i * 0.25, 1.18, 0.23, 9));
  return [...out, ...lamps()];
}
