/**
 * The worked machines of the steam and electric ages: the steam engine (3 x 3, age 6)
 * and the power plant (4 x 4, age 8). One great machine each, seen whole from above.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { block, boiler, foot, gauge, glowWindow, pipe, rivets, stack, stain, streaks, tagged, wheel } from "./forgedParts.ts";
import { CROSS, FLY, GLOW, ROCK, TURBINE, TURN } from "./forgedMoving.ts";
import { box, cyl, type Rng } from "./hameauOutils.ts";

/** The steam engine: a great riveted boiler on its brick firebox, a piston and a flywheel taller than a man. */
export function steamEngine(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.92, 2.92, 31), ...stain("wOil", 0.45, 0.6, 0.95, 0.122, 3), ...stain("wSoot", 0.45, -0.95, 0.3, 0.124, 6)];
  // the boiler and the firebox at its west end
  out.push(...boiler(0.12, -0.42, 0.84, 1.66, 0.54, "wSage"));
  out.push(...block("wBrick", 0.66, 1.3, 1.16, -1.04, -0.42, 0.1, "wBrickHi"), ...block("wIron", 0.74, 1.38, 0.12, -1.04, -0.42, 1.26, "wIronHi"), ...glowWindow(-1.04, 0.245, 0.28, 0.36, 0.34, 3),
    ...rivets([-1.34, 0.3, 1.32], [-0.74, 0.3, 1.32], 4, 0.045), ...streaks(-1.33, -0.75, 0.232, 1.24, 3, 0.4, 12, "wSoot"));
  // the steam dome, the safety valve and the fat pipe down to the cylinder
  out.push(cyl("wIron", 0.25, 0.14, -0.2, -0.42, 1.32, 10), cyl("wBrass", 0.21, 0.2, -0.2, -0.42, 1.44, 10), cyl("wBrassHi", 0.21, 0.11, -0.2, -0.42, 1.64, 10, 0.07), cyl("wIron", 0.06, 0.14, -0.2, -0.42, 1.74, 6),
    ...pipe([[0.34, -0.42, 1.3], [0.34, -0.42, 1.68], [-0.92, -0.2, 1.68], [-0.92, 0.55, 1.68], [-0.92, 1.0, 0.62]], 0.085, "wCopper"));
  out.push(...gauge(0.12, 0.17, 1.08, 0.14), ...pipe([[0.12, 0.13, 0.85], [0.12, 0.13, 0.98]], 0.03, "wBrass"));
  out.push(...stack(1.02, -1.02, 0.1, 2.35, 0.28, "wPlateB", 8, "smoke"));
  // the cylinder on its bed, the slide and the rod to the crank
  const cz = CROSS[2];
  out.push(...block("wIron", 1.5, 0.46, 0.24, -0.6, 1.08, 0.1, "wIronHi"), rod([-1.2, 1.08, cz], [-0.58, 1.08, cz], 0.23, 0.23, "wPlate", 12),
    ...[-1.2, -0.62].map((x) => rod([x, 1.08, cz], [x + 0.08, 1.08, cz], 0.27, 0.27, "wIronHi", 12)), rod([-0.56, 1.08, cz], [CROSS[0], 1.08, cz], 0.05, 0.05, "wBrassHi", 8),
    ...block("wIron", 0.2, 0.2, 0.2, CROSS[0], 1.08, cz - 0.1, "wIronHi", 0.03));
  out.push(...tagged(ROCK, [rod([CROSS[0], 1.1, cz], [FLY[0], 1.1, cz + 0.02], 0.055, 0.055, "wIronHi", 6)]));
  // the flywheel between its two bearing blocks
  const [fx, fy, fz] = FLY;
  for (const y of [fy - 0.28, fy + 0.26]) out.push(...block("wStoneB", 0.3, 0.16, fz - 0.14, fx, y, 0.1, "wStoneHi", 0.03), ...block("wBrass", 0.22, 0.18, 0.16, fx, y, fz - 0.1));
  out.push(box("wPit", 1.55, 0.26, 0.014, fx, fy, 0.122));
  out.push(...tagged(TURN, [...wheel(fx, fy, fz, 0.7, "wIron", "wRed", { thick: 0.1, spokes: 6 }), ...wheel(fx, fy + 0.05, fz, 0.76, "wIronHi", "wRed", { thick: 0.035, spokes: 0 }), rod([fx + 0.2, fy + 0.2, fz], [fx + 0.2, fy + 0.27, fz], 0.07, 0.07, "wBrassHi", 6)]));
  // coal by the fire door: the stock
  for (let i = 0; i < Math.max(3, Math.ceil(fill * 8)); i++) out.push(...block("wSoot", 0.16, 0.15, 0.11, -1.2 + (i % 3) * 0.17, 0.52 + (i % 2) * 0.09, 0.11 + Math.floor(i / 3) * 0.08, "", 0.06));
  return out;
}

/** A roof of heavy plates over a hall: two slopes, raised ribs, a ridge. */
function plateRoof(x: number, y: number, z: number, sx: number, sy: number, rise: number, ribs: number): Primitive[] {
  const hw = sy / 2 + 0.08, a = Math.atan2(rise, hw), L = Math.hypot(rise, hw), out: Primitive[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < ribs; i++) out.push(box(i % 2 ? "wPlateB" : "wPlate", sx / ribs, L, 0.05, x - sx / 2 + (sx / ribs) * (i + 0.5), y + (s * hw) / 2, z + rise / 2 - 0.025, 0, -s * a));
    for (let i = 0; i <= ribs; i++) out.push(box("wIron", 0.075, L + 0.05, 0.075, x - sx / 2 + (sx / ribs) * i, y + (s * hw) / 2, z + rise / 2 - 0.01, 0, -s * a));
    out.push(box("wIronHi", sx + 0.14, 0.07, 0.07, x, y + s * hw, z - 0.03));
  }
  for (const s of [-1, 1]) out.push({ shape: "hull", role: "wBrickB", pos: [x + s * (sx / 2 - 0.04), y, z], planes: [[1, 0, 0, 0.04], [-1, 0, 0, 0.04], [0, 0, -1, 0], [0, rise / hw, 1, rise - 0.04], [0, -rise / hw, 1, rise - 0.04]] });
  out.push(rod([x - sx / 2 - 0.06, y, z + rise], [x + sx / 2 + 0.06, y, z + rise], 0.09, 0.09, "wIron", 8));
  return out;
}

/** The power plant: a long engine hall, two thick stacks, a great turbine wheel and the transformer. */
export function powerPlant(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(3.92, 3.92, 41, 0.12), ...stain("wOil", 0.6, -0.2, 1.3, 0.122, 3), ...stain("wSoot", 0.5, 1.2, 0.2, 0.124, 9)];
  // the hall: dark brick between heavy iron piers, tall windows that glow
  const hx = -0.55, hy = -0.85, w = 2.5, d = 1.6, h = 1.05, front = hy + d / 2;
  out.push(...block("wStoneB", w + 0.14, d + 0.14, 0.2, hx, hy, 0.1, "wStoneHi"), box("wBrick", w, d, h, hx, hy, 0.25));
  for (let i = 0; i < 4; i++) out.push(...block("wIron", 0.17, 0.14, h + 0.1, hx - w / 2 + 0.07 + ((w - 0.14) * i) / 3, front + 0.04, 0.25, "wIronHi", 0.03));
  for (let i = 0; i < 3; i++) out.push(...glowWindow(hx + (i - 1) * ((w - 0.14) / 3), front + 0.005, 0.48, 0.44, 0.52, 2));
  out.push(box("wOchre", w + 0.04, d + 0.04, 0.13, hx, hy, 1.14), ...rivets([hx - 1.15, front + 0.12, 1.21], [hx + 1.15, front + 0.12, 1.21], 9, 0.045));
  out.push(...plateRoof(hx, hy, h + 0.33, w + 0.1, d, 0.46, 6));
  for (const x of [hx - 0.62, hx + 0.62]) out.push(cyl("wIron", 0.24, 0.3, x, hy, h + 0.66, 10), cyl("wPlate", 0.3, 0.09, x, hy, h + 0.94, 10, 0.2), cyl("wIronHi", 0.31, 0.03, x, hy, h + 0.93, 10));
  // the two stacks
  out.push(...stack(1.34, -1.36, 0.1, 2.5, 0.36, "wPlateB", 5, "smoke"), ...stack(1.36, -0.38, 0.1, 2.05, 0.31, "wRustB", 6, "smokeB"));
  out.push(...pipe([[0.55, -0.9, 0.62], [1.1, -0.9, 0.62], [1.1, -0.38, 0.62]], 0.14), ...pipe([[1.1, -0.9, 0.62], [1.1, -1.36, 0.62]], 0.14));
  // the turbine: its casing and the great vaned wheel that turns
  const [tx, ty, tz] = TURBINE;
  out.push(...block("wIron", 1.5, 0.95, 0.28, tx, ty - 0.2, 0.1, "wIronHi"), rod([tx, ty - 0.55, tz], [tx, ty - 0.08, tz], 0.72, 0.72, "wPlate", 16), rod([tx, ty - 0.5, tz], [tx, ty - 0.4, tz], 0.77, 0.77, "wIronHi", 16),
    rod([tx, ty - 0.1, tz], [tx, ty - 0.06, tz], 0.6, 0.6, "wPit", 16));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    out.push(rod([tx + Math.cos(a) * 0.67, ty - 0.1, tz + Math.sin(a) * 0.67], [tx + Math.cos(a) * 0.67, ty - 0.02, tz + Math.sin(a) * 0.67], 0.045, 0.045, "wIronHi", 5));
  }
  out.push(...tagged(TURN, [...wheel(tx, ty, tz, 0.52, "wIronHi", "wPlate", { thick: 0.05, spokes: 0 }),
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      return rod([tx + Math.cos(a) * 0.1, ty, tz + Math.sin(a) * 0.1], [tx + Math.cos(a + 0.5) * 0.5, ty, tz + Math.sin(a + 0.5) * 0.5], 0.05, 0.11, i ? "wBrass" : "wRed", 4);
    })]));
  // the generator drum that the turbine drives, wound with copper
  const gx = -0.72, gy = 0.85, gz = 0.66;
  out.push(...block("wIron", 1.35, 0.8, 0.22, gx, gy, 0.1, "wIronHi"), rod([gx - 0.55, gy, gz], [gx + 0.55, gy, gz], 0.46, 0.46, "wSage", 14));
  for (let i = 0; i < 5; i++) out.push(rod([gx - 0.36 + i * 0.18, gy, gz], [gx - 0.27 + i * 0.18, gy, gz], 0.5, 0.5, "wCopper", 14));
  for (const x of [gx - 0.55, gx + 0.47]) out.push(rod([x, gy, gz], [x + 0.08, gy, gz], 0.53, 0.53, "wIron", 14));
  out.push(rod([gx + 0.55, gy, gz], [tx - 0.6, gy, gz], 0.1, 0.1, "wIronHi", 8), ...pipe([[gx, gy, 1.1], [gx, gy, 1.45], [gx, front + 0.02, 1.45]], 0.1));
  // the transformer: finned tank, three insulators, the copper line
  const ex = -1.25, ey = 1.6;
  out.push(...block("wPlateB", 0.8, 0.42, 0.44, ex, ey, 0.1, "wPlateHi"), ...Array.from({ length: 6 }, (_, i) => box("wIron", 0.05, 0.54, 0.36, ex - 0.32 + i * 0.128, ey, 0.13)));
  for (let i = 0; i < 3; i++) out.push(cyl("wEnd", 0.075, 0.26, ex - 0.25 + i * 0.25, ey, 0.52, 7, 0.045), cyl("wRed", 0.09, 0.03, ex - 0.25 + i * 0.25, ey, 0.6, 7), cyl("wRed", 0.085, 0.03, ex - 0.25 + i * 0.25, ey, 0.68, 7), cyl("wCopper", 0.04, 0.07, ex - 0.25 + i * 0.25, ey, 0.77, 6));
  out.push(...pipe([[ex + 0.4, ey, 0.3], [0.2, ey, 0.3], [0.2, ty + 0.05, 0.3]], 0.06, "wCopper"));
  // spare coils by the door: the stock
  for (let i = 0; i < Math.ceil(fill * 3); i++) out.push(cyl("wCopper", 0.17, 0.16, 1.25 + (i % 2) * 0.32, 0.55 + i * 0.42, 0.11, 10), cyl("wPit", 0.07, 0.012, 1.25 + (i % 2) * 0.32, 0.55 + i * 0.42, 0.27, 8));
  out.push(box("wIron", 0.06, 0.06, 0.9, 1.7, 1.75, 0.1), box("wIron", 0.2, 0.2, 0.04, 1.7, 1.75, 1.16), box("wPit", 0.12, 0.12, 0.16, 1.7, 1.75, 1.0), ...tagged(GLOW, [box("wLamp", 0.15, 0.15, 0.15, 1.7, 1.75, 1.005)]));
  return out;
}
