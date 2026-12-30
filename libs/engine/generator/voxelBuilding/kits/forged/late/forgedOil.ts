/**
 * The worked places of oil (age 9, 3 x 3): the pumpjack over its well and the
 * refinery with its columns, its furnace and its flare. Dull iron, rust, faded paint.
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { bay, beam, block, boiler, foot, fumes, gauge, glowWindow, ladder, lampPost, pipe, rivets, stack, stain, streaks, tagged, wheel } from "../forgedParts.ts";
import { BEAM, CRANK, GLOW, PUMP, ROCK, TURN } from "../forgedMoving.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";

/** An iron barrel with its two hoops. */
const drum = (x: number, y: number, role: string): Primitive[] => [cyl(role, 0.13, 0.3, x, y, 0.13, 8), ...[0.19, 0.34].map((z) => cyl("wIronHi", 0.138, 0.03, x, y, z, 8)), cyl("wPit", 0.04, 0.012, x, y, 0.43, 6)];

/** The drums filled, waiting on the bay. */
const drums = (fill: number): Primitive[] => Array.from({ length: Math.max(2, Math.ceil(fill * 5)) }, (_, i) => drum(-0.62 + i * 0.31, 1.02, i % 2 ? "wRed" : "wIron")).flat();

/** The oil well: the pumpjack nods over the well head, its crank turns, a pipe fills the tank, drums leave. */
export function oilWell(_rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 101, 0.08), ...stain("wOil", 0.38, 0.9, -0.1, 0.1, 4), ...stain("wOil", 0.35, -0.3, 0.55, 0.101, 6)];
  const [bx, by, bz] = BEAM, [cx, cy, cz] = CRANK;
  // the bed, the post of four legs, its ladder
  out.push(...block("wIron", 2.3, 0.56, 0.14, -0.15, by, 0.08, "wIronHi", 0.03), ...rivets([-1.2, by + 0.29, 0.17], [0.9, by + 0.29, 0.17], 8));
  for (const s of [-1, 1]) for (const t of [-1, 1]) out.push(...beam([bx + s * 0.42, by + t * 0.3, 0.2], [bx + s * 0.06, by + t * 0.1, bz - 0.08], 0.075, "wRustB"));
  out.push(rod([bx - 0.25, by + 0.21, 0.75], [bx + 0.25, by + 0.21, 0.75], 0.035, 0.035, "wRust", 4), ...ladder([bx + 0.16, by + 0.56, 0.1], [bx + 0.02, by + 0.2, bz - 0.15]));
  // the walking beam and its horse head, faded ochre
  out.push(...tagged(ROCK, [
    box("wOchre", 1.85, 0.2, 0.2, bx + 0.02, by, bz),
    ...[0, 1, 2, 3, 4].map((i) => {
      const z = bz - 0.3 + i * 0.15;
      return box(i === 2 ? "wRed" : "wOchre", 0.32 - Math.abs(i - 2) * 0.05, 0.3, 0.17, bx + 1.02 - Math.abs(i - 2) * 0.06, by, z - 0.04);
    }),
    ...rivets([bx - 0.7, by + 0.11, bz + 0.1], [bx + 0.7, by + 0.11, bz + 0.1], 7),
    rod([bx - 0.82, by + 0.14, bz + 0.08], [cx + 0.05, by + 0.16, cz + 0.36], 0.035, 0.035, "wIronHi", 5),
  ]), rod([bx, by - 0.18, bz - 0.05], [bx, by + 0.18, bz - 0.05], 0.09, 0.09, "wIron", 8));
  // the crank and its counterweight, the engine that drives it
  out.push(...tagged(TURN, [...wheel(cx, cy, cz, 0.3, "wIron", "wIron", { thick: 0.06, spokes: 4 }), ...block("wRed", 0.24, 0.16, 0.3, cx, cy + 0.06, cz - 0.38, "wOchre", 0.04)]));
  out.push(...block("wSage", 0.46, 0.4, 0.34, -0.92, -0.72, 0.1, "wPlateHi"), ...glowWindow(-0.92, -0.51, 0.18, 0.22, 0.16, 1), ...stack(-1.14, -0.84, 0.1, 0.8, 0.09, "wIron", 23, "wSoot", 2));
  // the well head with its valves, the pipe to the tank
  out.push(rod([bx + 1.04, by, bz - 0.3], [bx + 1.04, by, 0.2], 0.014, 0.014, "wPlateHi", 4), cyl("wIron", 0.15, 0.14, bx + 1.04, by, 0.1, 10), cyl("wRust", 0.08, 0.2, bx + 1.04, by, 0.24, 10),
    ...tagged(0, wheel(bx + 1.04, by + 0.16, 0.34, 0.1, "wRed", "wRed", { thick: 0.025, spokes: 4 })));
  out.push(...pipe([[bx + 1.04, by - 0.12, 0.24], [bx + 1.04, -1.0, 0.24], [0.55, -1.0, 0.24]], 0.06, "wCopper"), ...boiler(0.05, -1.0, 0.5, 1.0, 0.33, "wPlate"));
  out.push(...gauge(0.05, -0.64, 0.56), ...pipe([[-0.4, -0.66, 0.3], [-0.4, 0.45, 0.3], [-0.1, 0.45, 0.3]], 0.05, "wCopper"), ...pipe([[-0.1, 0.45, 0.3], [-0.1, 0.78, 0.3]], 0.05, "wCopper"));
  out.push(...bay(0.0, 1.22, 1.7), ...drums(fill), ...lampPost(-1.24, 0.95, 1.15), ...lampPost(1.24, 0.75, 1.0));
  return out;
}

/** A distillation column: a riveted shaft bound by rings, two iron galleries, a domed head. */
function column(x: number, y: number, r: number, h: number, body: string): Primitive[] {
  const out: Primitive[] = [...block("wStoneB", r * 2.5, r * 2.5, 0.14, x, y, 0.08, "wStoneHi"), cyl(body, r, h, x, y, 0.2, 10), { shape: "lathe", sides: 8, role: "wIron", pos: [x, y, 0.2 + h], profile: [[r, 0], [r * 0.5, r * 0.55], [r * 0.14, r * 0.7], [r * 0.14, r * 1.3], [0, r * 1.3]] }];
  for (const k of [0.2, 0.48, 0.8]) out.push(cyl("wIron", r * 1.08, 0.07, x, y, 0.2 + h * k, 10));
  for (const k of h > 2 ? [0.55, 0.9] : [0.9]) {
    const z = 0.2 + h * k;
    out.push(cyl("wRustB", r * 1.45, 0.04, x, y, z, 8));
    for (let i = 0; i < 8; i++) out.push(rod([x + Math.cos(i * 0.785) * r * 1.43, y + Math.sin(i * 0.785) * r * 1.43, z + 0.2], [x + Math.cos((i + 1) * 0.785) * r * 1.43, y + Math.sin((i + 1) * 0.785) * r * 1.43, z + 0.2], 0.014, 0.014, "wOchre", 4));
    for (const a of [0.5, 1.57, 2.64]) out.push(rod([x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, z], [x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, z + 0.2], 0.012, 0.012, "wIron", 4));
  }
  out.push(...streaks(x - r * 0.6, x + r * 0.6, y + r, 0.2 + h * 0.48, 3, 0.3, Math.round(h * 9)));
  return out;
}

/** The refinery: three columns of different heights, the pipes between them, the fired furnace, the pump, the flare. */
export function refinery(rng: Rng, fill: number): Primitive[] {
  const out: Primitive[] = [...foot(2.9, 2.9, 103, 0.08), ...stain("wOil", 0.5, 0.2, 0.3, 0.1, 8)];
  out.push(...column(-0.88, -0.78, 0.25, 2.2, "wPlate"), ...column(-0.18, -0.98, 0.18, 1.6, "wSage"), ...column(0.42, -0.72, 0.21, 1.85, "wPlateB"));
  out.push(...ladder([-0.88, -0.42, 0.1], [-0.88, -0.5, 1.56]));
  // the pipes: thick, copper for what is hot
  out.push(...pipe([[-0.63, -0.72, 1.75], [-0.18, -0.72, 1.75], [-0.18, -0.8, 1.45]], 0.055, "wCopper"), ...pipe([[0.02, -0.92, 1.1], [0.24, -0.72, 1.1]], 0.055, "wCopper"),
    ...pipe([[-0.6, -0.65, 0.55], [0.3, -0.45, 0.55], [0.3, 0.05, 0.55]], 0.07, "wIron"));
  // the furnace: brick, its glowing door, its sooted stack
  out.push(...block("wBrick", 0.66, 0.6, 0.6, -0.88, 0.1, 0.08, "wBrickHi"), ...block("wIron", 0.74, 0.68, 0.09, -0.88, 0.1, 0.68, "wIronHi", 0.03), ...glowWindow(-0.88, 0.42, 0.2, 0.32, 0.28, 2), ...stack(-0.94, 0.0, 0.77, 0.75, 0.12, "wBrickB", 29, "wSoot"));
  // the pump and its flywheel, turning
  const [px, py, pz] = PUMP;
  out.push(...block("wSage", 0.62, 0.36, 0.3, px - 0.05, py - 0.22, 0.08, "wPlateHi"), ...gauge(px - 0.2, py - 0.02, 0.3, 0.07), ...beam([px, py - 0.1, 0.08], [px, py - 0.04, pz], 0.06, "wIron", false));
  out.push(...tagged(TURN, wheel(px, py, pz, 0.3, "wRed", "wSawn", { thick: 0.06, spokes: 6 })));
  out.push(...pipe([[0.3, 0.05, 0.55], [px - 0.3, py - 0.3, 0.4]], 0.06, "wIron"), ...boiler(0.92, -0.12, 0.52, 0.78, 0.33, "wPlate"));
  // the flare: a lattice mast and its flame
  const fx = 1.14, fy = -1.1;
  out.push(rod([fx, fy, 0.08], [fx, fy, 2.3], 0.055, 0.05, "wIron", 8), ...[-1, 1].map((s) => rod([fx + s * 0.24, fy + 0.2, 0.08], [fx, fy, 1.5], 0.025, 0.02, "wRustB", 4)), cyl("wSoot", 0.09, 0.14, fx, fy, 2.26, 8));
  out.push(...tagged(GLOW, [cyl("wGlow", 0.11, 0.34, fx, fy, 2.4, 7, 0.01), cyl("wGlowHi", 0.06, 0.24, fx, fy, 2.42, 6, 0.01)]), ...fumes(fx, fy, 2.86, 2, 0.12, "wSoot", rng));
  out.push(...bay(0.0, 1.22, 1.7), ...drums(fill), ...lampPost(-1.24, 0.95, 1.15), ...lampPost(1.24, 0.75, 1.0));
  return out;
}
