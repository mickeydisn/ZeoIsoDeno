/** The great fields of the last age (5 x 5): the airport and the rocket pad with its five stages. */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { beam, block, foot, glowWindow, lampPost, pipe, rivets, stain, tagged } from "../forgedParts.ts";
import { chest, house, keg } from "../forgedCraftParts.ts";
import { RADAR, TURN } from "../forgedMoving.ts";
import { ring, sphereTank } from "../forgedRound.ts";
import { box, cyl, smoke, type Rng } from "../../drawing/hameauOutils.ts";
import { SMOKE_PART } from "../../industry/worksMoving.ts";
import { moved } from "../../industry/worksParts.ts";
import { rocket } from "../../industry/todaySpace.ts";

/** A half round vault lying along y, flat on the ground. */
function vault(role: string, x: number, y: number, r: number, len: number): Primitive {
  const arch = Array.from({ length: 9 }, (_, i): [number, number, number, number] => [Math.cos((i / 8) * Math.PI), 0, Math.sin((i / 8) * Math.PI), r]);
  return { shape: "hull", role, pos: [x, y, 0.08], planes: [...arch, [0, 0, -1, 0], [0, 1, 0, len / 2], [0, -1, 0, len / 2]] };
}

/** The airport: a runway across, a vaulted hangar, a plane waiting and the radar turning on its tower. */
export function airfield(_rng: Rng, fill: number): Primitive[] {
  const [x, y, z] = RADAR;
  const out: Primitive[] = [...foot(4.92, 4.92, 351, 0.08), box("wSoot", 4.6, 1.25, 0.03, 0, 1.4, 0.09), ...[-1.9, -1.14, -0.38, 0.38, 1.14, 1.9].map((d) => box("wIns", 0.42, 0.09, 0.012, d, 1.4, 0.12))];
  for (const d of [-2.2, -1.1, 0, 1.1, 2.2]) out.push(...tagged(91, [box("wGlowHi", 0.09, 0.09, 0.05, d, 0.7, 0.09), box("wGlowHi", 0.09, 0.09, 0.05, d, 2.1, 0.09)]));
  // the hangar: a vault of sheet ribs, its mouth to the south
  out.push(vault("wPlate", -1.25, -1.52, 0.95, 1.35), ...[-2.15, -1.7, -1.25, -0.9].map((d) => vault("wRed", -1.25, d, 0.99, 0.08)), box("wPit", 1.35, 0.03, 0.66, -1.25, -0.83, 0.09), ...glowWindow(-1.25, -0.8, 0.16, 0.9, 0.4, 3));
  // the control tower and its radar
  out.push(...block("wConc", 0.62, 0.62, z - 0.45, x, y, 0.08, "wConcHi"), cyl("wPane", 0.52, 0.3, x, y, z - 0.37, 8, 0.62), cyl("wRed", 0.66, 0.09, x, y, z - 0.07, 8));
  out.push(...tagged(TURN, [cyl("wIron", 0.07, 0.2, x, y, z, 8), rod([x, y - 0.05, z + 0.25], [x, y + 0.14, z + 0.34], 0.5, 0.42, "wPlateHi", 14), rod([x, y + 0.14, z + 0.34], [x, y + 0.36, z + 0.42], 0.03, 0.03, "wRed", 5)]));
  // the plane: long body, wide wings, tail
  const px = 0.15, py = 0.15;
  out.push(rod([px - 0.85, py, 0.48], [px + 0.8, py, 0.48], 0.2, 0.2, "wPlateHi", 12), rod([px + 0.8, py, 0.48], [px + 1.15, py, 0.48], 0.2, 0.03, "wRed", 12), rod([px - 1.2, py, 0.55], [px - 0.85, py, 0.48], 0.07, 0.2, "wPlateHi", 12));
  out.push(box("wOchre", 0.46, 2.0, 0.07, px + 0.1, py, 0.46), box("wRed", 0.3, 0.86, 0.06, px - 1.0, py, 0.55), box("wRed", 0.34, 0.07, 0.46, px - 1.05, py, 0.6), box("wPane", 0.24, 0.22, 0.08, px + 0.6, py, 0.64));
  for (const s of [-1, 1]) out.push(rod([px + 0.1, py + s * 0.55, 0.38], [px + 0.45, py + s * 0.55, 0.38], 0.11, 0.11, "wIron", 10), box("wPit", 0.03, 0.5, 0.05, px + 0.48, py + s * 0.55, 0.36), rod([px + 0.1, py + s * 0.25, 0.1], [px + 0.1, py + s * 0.25, 0.42], 0.035, 0.035, "wIron", 5));
  out.push(...sphereTank("wIns", 2.0, -0.55, 0.3, 0.3), ...pipe([[2.0, -0.55, 0.2], [1.3, -0.2, 0.15]], 0.06), ...house(0.35, -1.85, 1.1, 0.7, 352, "wConc", ["wTeal", "wBlue", "wPlateHi"]), ...stain("wOil", 0.6, -0.6, 0.5, 0.1, 4));
  for (let i = 0; i < Math.ceil(fill * 9); i++) out.push(...chest(1.35 + (i % 3) * 0.32, 0.15 + (Math.floor(i / 3) % 2) * 0.3, 0.09 + Math.floor(i / 6) * 0.22, 0.27, i % 2 ? "wSawn" : "wTeal"));
  out.push(...[[-2.3, -0.3], [2.3, -2.3], [2.3, 0.45], [-2.3, -2.3]].flatMap(([lx, ly]) => lampPost(lx, ly, 1.4)));
  return out;
}

/** A square open tower of iron from z = 0 to h, braced in `n` levels. */
function mast(x: number, y: number, a: number, h: number, n: number, role: string): Primitive[] {
  const at = (s: number, t: number, k: number): [number, number, number] => [x + s * a * (1 - 0.35 * k / h), y + t * a * (1 - 0.35 * k / h), k];
  const out: Primitive[] = [];
  for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(rod(at(s, t, 0.1), at(s, t, h), 0.05, 0.04, role, 5));
  for (let i = 1; i <= n; i++) {
    const z = (h * i) / n, low = (h * (i - 1)) / n + 0.1;
    for (const [s, t, u, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) out.push(rod(at(s, t, z), at(u, v, z), 0.028, 0.028, role, 4), rod(at(s, t, low), at(u, v, z), 0.018, 0.018, "wIron", 4));
  }
  return out;
}

/** The rocket pad in its five stages: slab, service tower, fuel tanks, rocket body, rocket ready. */
export function rocketPad(rng: Rng, fill: number): Primitive[] {
  const stage = Math.round(fill * 4);
  const out: Primitive[] = [...foot(4.92, 4.92, 353, 0.08), ...block("wConc", 2.5, 2.5, 0.15, 0, 0, 0.06, "wConcHi"), box("wPit", 0.75, 1.6, 0.014, 0, 0.8, 0.21)];
  for (let i = 0; i < 8; i++) {
    const t = -1.05 + i * 0.3;
    for (const s of [-1, 1]) out.push(box(i % 2 ? "wOchre" : "wSoot", 0.3, 0.11, 0.015, t, s * 1.15, 0.21), box(i % 2 ? "wSoot" : "wOchre", 0.11, 0.3, 0.015, s * 1.15, t, 0.21));
  }
  out.push(...ring("wIronHi", 0, 0, 0.25, 0.62, 0.05, 18), ...[[-2.25, -2.25], [2.25, -2.25], [-2.25, 2.25], [2.25, 2.25]].flatMap(([x, y]) => lampPost(x, y, 1.3)), ...rivets([-1.2, 1.32, 0.12], [1.2, 1.32, 0.12], 9));
  out.push(...house(-1.75, 1.45, 0.95, 0.62, 354, "wConc", ["wPlate", "wPlateB", "wPlateHi"]), ...stain("wOil", 0.7, 1.4, 1.2, 0.09, 7));
  if (stage === 0) for (let i = 0; i < 6; i++) out.push(box("wIron", 1.2, 0.1, 0.09, 1.55, 1.3 + i * 0.17, 0.09), ...(i < 3 ? chest(-1.9 + i * 0.4, -1.6, 0.09, 0.34) : []));
  if (stage >= 1) {
    out.push(...mast(-0.9, -0.25, 0.26, 3.6, 6, "wRed"), ...block("wIron", 0.6, 0.6, 0.08, -0.9, -0.25, 3.6, "wIronHi"), ...tagged(91, [cyl("wGlow", 0.07, 0.12, -0.9, -0.25, 3.68, 8)]));
    for (const z of [1.3, 2.4]) out.push(box("wPlateHi", 0.36, 0.18, 0.06, -0.48, -0.12, z));
  }
  if (stage >= 2) {
    out.push(...sphereTank("wIns", 1.65, -1.55, 0.55, 0.3), ...sphereTank("wPlateHi", 1.8, -0.35, 0.4, 0.25), ...sphereTank("wIns", 0.55, -1.75, 0.38, 0.25));
    out.push(...pipe([[1.65, -1.55, 0.3], [0.35, -0.6, 0.3]], 0.07, "wCopper"), ...pipe([[1.8, -0.35, 0.3], [0.5, -0.15, 0.3]], 0.07, "wCopper"));
  }
  if (stage >= 3) out.push(...moved(rocket(stage >= 4), 0, 0, 0.3));
  if (stage === 4) {
    out.push(...[-0.55, 0.55].flatMap((x, i) => smoke(x, 0.45, 0.3, 2, rng, 0.12 + i * 0.02).map((p) => ({ ...p, part: SMOKE_PART }))));
    for (const [x, role] of [[1.2, "wRed"], [1.55, "wOchre"], [1.9, "wTeal"]] as const) out.push(...keg(role, x, 1.75, 0.09, 0.14, 0.32));
  } else out.push(cyl("wOchre", 0.09, 2.0, 1.7, 1.0, 0.09, 8), ...beam([1.7, 1.0, 2.05], [0.4, 0.5, 2.05], 0.06, "wOchre", false), rod([0.4, 0.5, 2.05], [0.4, 0.5, 1.6], 0.012, 0.012, "wRope", 4), ...block("wIron", 0.24, 0.24, 0.16, 0.4, 0.5, 1.45));
  return out;
}
