/** The great places of the roads (4 x 4): the station, the harbour, the caravanserai. */
import { count } from "../industry/worksParts.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rod } from "../camp/camp.ts";
import { bay, beam, block, courses, foot, lampPost, pipe, stain, tagged, wheel } from "./forgedParts.ts";
import { bag, chest, dial, house, keg } from "./forgedCraftParts.ts";
import { HARBOR_WHEEL, ROCK, TURN, WATER_ARM, WELL } from "./forgedMoving.ts";
import { ring } from "./forgedRound.ts";
import { box, cyl, type Rng } from "../drawing/hameauOutils.ts";

const corners = (): Primitive[] => [-1.8, 1.8].flatMap((x) => [-0.2, 1.55].flatMap((y) => lampPost(x, y, 1.25)));

/** The harbour: a stone quay over a basin, a treadwheel crane, a moored barge and the cargo. */
export function harbourDock(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = HARBOR_WHEEL;
  const out: Primitive[] = [...foot(3.92, 3.92, 323, 0.08), ...house(-0.95, -1.3, 1.7, 0.8, 323, "wStone")];
  // the basin, its stone rim and mooring posts
  out.push(box("wWater", 3.5, 1.15, 0.02, 0, 0.62, 0.1), ...block("wStone", 3.62, 0.18, 0.14, 0, -0.02, 0.09, "wStoneHi"), ...block("wStone", 3.62, 0.14, 0.14, 0, 1.25, 0.09, "wStoneHi"));
  for (const px of [-1.6, -0.8, 0, 0.8, 1.6]) out.push(cyl("wIron", 0.08, 0.14, px, -0.02, 0.23, 8, 0.1));
  // the barge with its mast
  out.push({ shape: "hull", role: "wTimberB", pos: [-0.55, 0.65, 0.12], planes: [[0, 0, 1, 0.24], [0, 0, -1, 0], [-1, 0, 0, 0.85], [0.6, 0.8, 0, 0.7], [0.6, -0.8, 0, 0.7], [0, 1, 0, 0.36], [0, -1, 0, 0.36]] });
  out.push(box("wSawn", 1.4, 0.5, 0.02, -0.65, 0.65, 0.36), rod([-0.9, 0.65, 0.36], [-0.9, 0.65, 1.5], 0.045, 0.03, "wTimberHi", 6), rod([-1.3, 0.65, 1.25], [-0.5, 0.65, 1.25], 0.03, 0.03, "wTimberHi", 5), box("wIns", 0.72, 0.05, 0.55, -0.9, 0.69, 0.68));
  out.push(...chest(-0.35, 0.65, 0.38, 0.3), ...keg("wTimber", 0.05, 0.65, 0.38, 0.14, 0.28));
  // the crane: two legs, the wheel turning, the long arm over the water
  for (const d of [-0.4, 0.4]) out.push(...beam([x + d, y - 0.5, 0.08], [x, y, z + 0.6], 0.09), ...beam([x + d, y + 0.3, 0.2], [x, y, z + 0.6], 0.09));
  out.push(...beam([x, y - 0.3, z + 0.55], [x - 0.35, y + 1.1, z + 0.9], 0.085, "wOchre", false), rod([x - 0.35, y + 1.1, z + 0.9], [x - 0.35, y + 1.1, 0.75], 0.025, 0.025, "wRope", 5), ...chest(x - 0.35, y + 1.1, 0.4, 0.38));
  out.push(...tagged(TURN, wheel(x, y + 0.2, z, 0.56, "wTimberHi", "wTimber", { thick: 0.085, spokes: 8 })));
  out.push(...bay(0, 1.64, 2.6), ...corners(), ...bag("wHide", 1.6, -0.9, 0.08, 0.17, 3), ...bag("wRope", 1.3, -1.25, 0.08, 0.16, 6), ...keg("wTimber", 1.65, -1.45, 0.08, 0.17, 0.38));
  for (let i = 0; i < count(fill, 10); i++) out.push(...keg(i % 3 ? "wTimber" : "wRustB", -1.0 + (i % 5) * 0.45, 1.6, 0.12 + Math.floor(i / 5) * 0.3, 0.13, 0.28));
  return out;
}

/** The caravanserai: a walled court with tiled galleries, a great well wheel, carts and bales. */
export function caravanCourt(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = WELL;
  const out: Primitive[] = [...foot(3.92, 3.92, 325, 0.08)];
  out.push(...block("wStone", 3.6, 0.24, 0.85, 0, -1.7, 0.08, "wStoneHi"), ...[-1.72, 1.72].flatMap((sx) => block("wStone", 0.24, 2.5, 0.65, sx, -0.45, 0.08, "wStoneHi")));
  out.push(...courses(0, 3.2, -1.62, 1.15, -0.95, 0.8, 3, ["wRed", "wRustB", "wRust"], 325, 8), ...[-1.45, -0.72, 0, 0.72, 1.45].flatMap((px) => beam([px, -1.0, 0.08], [px, -1.0, 0.8], 0.055)));
  for (const sx of [-1.72, 1.72]) out.push(...block("wStoneB", 0.45, 0.45, 1.25, sx, 0.9, 0.08, "wStoneHi"), cyl("wRed", 0.26, 0.28, sx, 0.9, 1.33, 4, 0.02));
  // the well and its wind wheel
  out.push(cyl("wStoneB", 0.52, 0.3, x, y, 0.08, 16), ...ring("wStoneHi", x, y, 0.4, 0.47, 0.08, 9), cyl("wWater", 0.4, 0.015, x, y, 0.38, 16), ...[-0.52, 0.52].flatMap((d) => beam([x + d, y, 0.08], [x + d * 0.7, y, z], 0.065)), ...beam([x - 0.42, y, z], [x + 0.42, y, z], 0.07));
  out.push(...tagged(TURN, [...wheel(x, y + 0.12, z, 0.42, "wOchre", "wTimberHi"), ...[0, 1, 2, 3].map((i) => rod([x, y + 0.16, z], [x + Math.cos(i * Math.PI / 2 + 0.6) * 0.58, y + 0.16, z + Math.sin(i * Math.PI / 2 + 0.6) * 0.58], 0.02, 0.11, "wIns", 4))]));
  // two loaded carts and the trough
  for (const [cx, cy] of [[-1.0, 0.15], [1.05, -0.15]]) {
    out.push(...block("wTimber", 0.55, 0.85, 0.14, cx, cy, 0.32, "wTimberHi"), rod([cx - 0.36, cy, 0.3], [cx + 0.36, cy, 0.3], 0.03, 0.03, "wIron", 5), ...[-0.32, 0.32].flatMap((d) => [rod([cx + d - 0.035, cy, 0.32], [cx + d + 0.035, cy, 0.32], 0.24, 0.24, "wTar", 10), rod([cx + d - 0.05, cy, 0.32], [cx + d + 0.05, cy, 0.32], 0.07, 0.07, "wTimberHi", 6)]), rod([cx, cy + 0.4, 0.4], [cx, cy + 0.9, 0.12], 0.035, 0.03, "wTimberHi", 5));
    out.push(...bag("wHide", cx - 0.1, cy - 0.2, 0.44, 0.18, 2), ...bag("wRed", cx + 0.1, cy + 0.15, 0.44, 0.17, 4), ...bag("wIns", cx - 0.08, cy + 0.02, 0.6, 0.14, 9));
  }
  out.push(...block("wStoneB", 1.0, 0.34, 0.22, -0.1, -0.75, 0.08, "wStoneHi"), box("wWater", 0.86, 0.22, 0.012, -0.1, -0.75, 0.3));
  out.push(...pipe([[x, y - 0.4, 0.3], [x - 0.1, -0.65, 0.3]], 0.05, "wCopper"), ...bay(0, 1.62, 2.4), ...corners());
  for (let i = 0; i < count(fill, 12); i++) out.push(...bag(i % 3 ? "wHide" : "wOchre", -1.0 + (i % 6) * 0.4, 1.55, 0.12 + Math.floor(i / 6) * 0.22, 0.14, i));
  return out;
}
