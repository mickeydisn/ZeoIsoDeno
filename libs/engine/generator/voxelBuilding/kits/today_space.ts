/** The rocket (a piece of its own, reused by the launch) and the launch pad in its five stages. */
import { box, cyl, disc, lattice, lumps, moved, type Piece, pipe, rod, smoke, tank, yard } from "./works_parts.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** The rocket, standing on z = 0, within one cell. `ready`: its nose and porthole are mounted. */
export function rocket(ready = true): Primitive[] {
  const out: Primitive[] = [
    cyl("iron", 0.22, 0.24, 0, 0, 0, 12, 0.15), cyl("wall", 0.27, 1.7, 0, 0, 0.24, 16, 0.3), cyl("wall", 0.3, 0.75, 0, 0, 1.94, 16),
    cyl("band", 0.308, 0.14, 0, 0, 0.55, 16), cyl("ironB", 0.31, 0.05, 0, 0, 1.92, 16), cyl("band", 0.308, 0.1, 0, 0, 2.45, 16),
  ];
  // four fins: a tall plate and its foot
  for (const [x, y, sx, sy] of [[0.36, 0, 0.2, 0.05], [-0.36, 0, 0.2, 0.05], [0, 0.36, 0.05, 0.2], [0, -0.36, 0.05, 0.2]]) {
    out.push(box("band", sx, sy, 0.62, x, y, 0.2), box("red", sx * (sx > sy ? 0.55 : 1), sy * (sy > sx ? 0.55 : 1), 0.22, x * 1.12, y * 1.12, 0.04));
  }
  if (!ready) return [...out, cyl("dark", 0.25, 0.012, 0, 0, 2.69, 16), cyl("steel", 0.2, 0.1, 0, 0, 2.6, 12)];
  out.push(
    { shape: "lathe", sides: 16, role: "red", pos: [0, 0, 2.69], profile: [[0.3, 0], [0.27, 0.28], [0.19, 0.55], [0.08, 0.77], [0, 0.85]] },
    cyl("steel", 0.012, 0.25, 0, 0, 3.52, 5), disc("brass", 0, 0.29, 2.15, 0.13, 0.05, 14), disc("glass", 0, 0.318, 2.15, 0.09, 0.02, 14),
  );
  return out;
}

/** The five stages: slab, service tower, fuel tanks, rocket body, rocket ready. */
const launchpad: Piece = (rng, _hr, fill) => {
  const stage = Math.round(fill * 4);
  const out: Primitive[] = [yard(5, "concrete", 0.08), box("concreteB", 2.4, 2.4, 0.14, 0, 0, 0.08), box("dark", 0.75, 1.6, 0.012, 0, 0.8, 0.22)];
  // the slab: hazard stripes around it, the flame trench, lamps in the corners
  for (let i = 0; i < 8; i++) {
    const t = -1.05 + i * 0.3;
    for (const s of [-1, 1]) out.push(box(i % 2 ? "yellow" : "dark", 0.3, 0.1, 0.012, t, s * 1.15, 0.22), box(i % 2 ? "dark" : "yellow", 0.1, 0.3, 0.012, s * 1.15, t, 0.22));
  }
  for (const [x, y] of [[-2.25, -2.25], [2.25, -2.25], [-2.25, 2.25], [2.25, 2.25]]) out.push(cyl("iron", 0.04, 0.5, x, y, 0.08, 6), box("lamp", 0.16, 0.16, 0.1, x, y, 0.58));
  if (stage === 0) out.push(...lumps(["stone", "gravel"], -1.7, 1.5, 0.45, 0.45, 9, 0.14, rng), box("iron", 1.2, 0.1, 0.1, 1.55, 1.55, 0.08), box("iron", 1.2, 0.1, 0.1, 1.55, 1.75, 0.08), box("yellow", 0.5, 0.35, 0.3, -1.6, -1.6, 0.08));
  // the service tower on the west of the pad
  if (stage >= 1) {
    out.push(...lattice(-0.85, -0.25, 0.22, 3.6, 0.3, 0.24, "red", 6, 0.035), box("iron", 0.62, 0.62, 0.07, -0.85, -0.25, 3.8), cyl("blink", 0.06, 0.1, -0.85, -0.25, 3.87, 6));
    for (const z of [1.3, 2.4]) out.push(box("steel", 0.3, 0.16, 0.06, -0.45, -0.1, z));
  }
  // the fuel tanks and their pipes
  if (stage >= 2) {
    out.push(...moved(tank(0, 0, 0.45, 0.9, "wall", "band", 14), 1.65, -1.55), ...moved(tank(0, 0, 0.36, 0.7, "wall", "band", 14), 1.75, -0.45), ...moved(tank(0, 0, 0.36, 0.7, "wall", "glass", 14), 0.65, -1.7));
    out.push(...pipe([1.65, -1.55, 0.25], [0.35, -0.6, 0.25], 0.06, "steel"), ...pipe([1.75, -0.45, 0.25], [0.45, -0.2, 0.25], 0.06, "steel"));
  }
  if (stage >= 3) out.push(...moved(rocket(stage >= 4), 0, 0, 0.3));
  if (stage === 4) {
    out.push(...[-0.55, 0.55].flatMap((x, i) => smoke(x, 0.45, 0.3, 2, rng, 0.12 + i * 0.02)));
    // the flags of the day
    for (const [x, role] of [[-1.9, "red"], [-1.55, "band"], [1.9, "glass"]] as const) out.push(cyl("frame", 0.02, 1.0, x, 1.9, 0.08, 5), box(role, 0.3, 0.02, 0.2, x + 0.16, 1.9, 0.86));
  } else {
    // the yard crane of the building site
    out.push(cyl("yellow", 0.07, 2.0, 1.7, 1.2, 0.08, 6), rod([1.7, 1.2, 2.05], [0.4, 0.5, 2.05], 0.04, 0.04, "yellow", 4), rod([0.4, 0.5, 2.05], [0.4, 0.5, 1.6], 0.008, 0.008, "dark", 3), box("iron", 0.22, 0.22, 0.14, 0.4, 0.5, 1.46));
  }
  return out;
};

export const SPACE_PIECES: Record<string, Piece> = { pas_de_tir: launchpad, fusee: () => rocket(true) };
