/** The rocket (a piece of its own, reused by the launch) and the launch pad in its five stages. */
import { box, cyl, disc, type Piece } from "./worksParts.ts";
import { rocketPad } from "../forged/late/forgedSky.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";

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

export const SPACE_PIECES: Record<string, Piece> = { pas_de_tir: (rng, _hr, fill) => rocketPad(rng, fill), fusee: () => rocket(true) };
