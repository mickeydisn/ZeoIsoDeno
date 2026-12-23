/**
 * The track and the station: broken stone, tarred sleepers no two alike, iron rails, the stop
 * at a dead end, the crossing, and the platform with its shed, water crane and goods.
 * The track runs along y; the station's platform is towards +x.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { rod } from "./camp.ts";
import { beam, block, courses, lampPost, pipe, rivets, streaks } from "./forgedParts.ts";
import { barrel, box, cyl, moved } from "./hameauOutils.ts";
import { turnPrim } from "../parts.ts";

/** Where the two rails lie from the middle of the track, and the heights of their parts. */
export const RAIL = 0.28, SLEEPER_TOP = -0.04;

/** A bed of broken stone, 1 long (the page stretches it along the piece of track). */
export function ballast(v: number): Primitive[] {
  const rnd = subRng(v, "ballast"), out: Primitive[] = [{ shape: "hull", role: "wSlabB", pos: [0, 0, -0.12], planes: [[0.55, 0, 0.83, 0.25], [-0.55, 0, 0.83, 0.25], [1, 0, 0, 0.46], [-1, 0, 0, 0.46], [0, 1, 0, 0.53], [0, -1, 0, 0.53], [0, 0, 1, 0.055], [0, 0, -1, 0]] }];
  for (let i = 0; i < 34; i++) {
    const x = (rnd() - 0.5) * 0.9, k = 0.028 + rnd() * 0.035;
    out.push({ shape: "blob", detail: 0, role: ["wStone", "wStoneB", "wStoneHi", "ballast", "wStoneB"][i % 5], jitter: 0.3, seed: i + v * 50,
      pos: [x, -0.48 + ((i * 7) % 34) / 34, -0.062 - Math.max(0, Math.abs(x) - 0.3) * 0.2], rot: [0, 0, rnd() * 6], scale: [k * 1.2, k, k * 0.65] });
  }
  return out;
}

/** A sleeper with its two chairs and their spikes. */
export function sleeper(v: number): Primitive[] {
  const rnd = subRng(v, "sleeper"), role = ["wTar", "wTimberB", "wTar"][v % 3], long = 0.8 + rnd() * 0.08, shift = (rnd() - 0.5) * 0.05;
  const out: Primitive[] = [...block(role, long, 0.13, 0.04, shift, 0, SLEEPER_TOP - 0.04, "", 0.018), box("wSoot", 0.09, 0.012, 0.004, shift + long / 2 - 0.1, 0.02, SLEEPER_TOP)];
  for (const s of [-1, 1]) out.push(box("wRustB", 0.12, 0.1, 0.015, s * RAIL, 0, SLEEPER_TOP), box("wIron", 0.02, 0.025, 0.02, s * RAIL - 0.052, 0.025, SLEEPER_TOP + 0.01), box("wIron", 0.02, 0.025, 0.02, s * RAIL + 0.052, -0.025, SLEEPER_TOP + 0.01));
  return out;
}

/** The two rails under their bright running tops, 1 long: foot and web, rusty. */
export const railWeb = (): Primitive[] => [-1, 1].flatMap((s) => [box("wRustB", 0.075, 1, 0.012, s * RAIL, 0, -0.04), box("wRust", 0.028, 1, 0.022, s * RAIL, 0, -0.03), box("wIron", 0.046, 1, 0.01, s * RAIL, 0, -0.012)]);

/** The stop at the dead end of a line: a red beam on leaning rails, its two buffers and a lamp. The end is towards +y. */
export function bufferStop(): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    out.push(rod([s * RAIL, 0.02, -0.06], [s * RAIL, 0.3, 0.27], 0.035, 0.03, "wRust", 5), rod([s * RAIL, 0.34, -0.06], [s * RAIL, 0.3, 0.27], 0.035, 0.03, "wRust", 5), rod([s * RAIL, 0.24, 0.23], [s * RAIL, 0.19, 0.23], 0.06, 0.06, "wIronHi", 8));
  }
  out.push(box("wRed", 0.8, 0.09, 0.14, 0, 0.29, 0.16), ...rivets([-0.36, 0.24, 0.23], [0.36, 0.24, 0.23], 6, 0.022), box("wOchre", 0.2, 0.095, 0.145, 0, 0.29, 0.157),
    box("wIron", 0.08, 0.08, 0.02, 0, 0.3, 0.3), box("wLamp", 0.055, 0.055, 0.07, 0, 0.3, 0.32), box("wIron", 0.09, 0.09, 0.02, 0, 0.3, 0.39));
  // the earth and stone piled behind it
  for (let i = 0; i < 9; i++) out.push({ shape: "blob", detail: 0, role: i % 2 ? "wDust" : "wStoneB", jitter: 0.25, seed: i, pos: [-0.28 + (i % 5) * 0.14, 0.45 + (i % 2) * 0.05, -0.08], scale: [0.11, 0.09, 0.08] });
  return out;
}

/** The boards of a level crossing and its two posts with their crossed arms. The road runs along x. */
export function crossing(): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, w] of [[-0.42, 0.16], [-0.13, 0.19], [0.13, 0.19], [0.42, 0.16]]) out.push(box(x < 0 ? "wTimberB" : "wTimber", w - 0.012, 1, 0.052, x, 0, -0.055), ...rivets([x, -0.44, 0.0], [x, 0.44, 0.0], 2, 0.014, "wIron"));
  for (const s of [-1, 1]) {
    const x = s * 0.66, y = s * 0.46;
    out.push(...block("wStoneB", 0.16, 0.16, 0.06, x, y, -0.11), box("wPlateHi", 0.055, 0.055, 0.95, x, y, -0.06), box("wRed", 0.065, 0.065, 0.12, x, y, 0.16), box("wRed", 0.065, 0.065, 0.12, x, y, 0.43));
    for (const t of [0.65, -0.65]) out.push(box("wPlateHi", 0.035, 0.46, 0.085, x, y, 0.82, 0, t), box("wRed", 0.045, 0.1, 0.09, x, y + Math.cos(t) * 0.18, 0.818 + Math.sin(t) * 0.18, 0, t));
    out.push(cyl("wIron", 0.06, 0.07, x, y, 0.68, 8), box("wRed", 0.07, 0.07, 0.04, x, y, 0.69));
  }
  return out;
}

/** A primitive of a roof drawn along x, turned a quarter and set at (x, y): its back towards +x. */
const turnedRoof = (p: Primitive, x: number, y: number): Primitive => moved([turnPrim(p, 3)], x, y)[0];

/** The station: stone platform, a timber shed with its shingle roof, a water crane, a lamp, the goods. */
export function station(): Primitive[] {
  const rnd = subRng(3, "station"), out: Primitive[] = [];
  // the platform: stone courses, then flagstones of uneven size, a worn yellow edge
  for (let i = 0; i < 10; i++) out.push(...block(i % 3 ? "wStone" : "wStoneB", 0.74, 0.29, 0.17, 0.9, -1.305 + i * 0.29, -0.11, "wStoneHi", 0.03));
  for (let i = 0; i < 12; i++) out.push(box(rnd() < 0.3 ? "wSlabB" : "wSlab", 0.66, 0.215, 0.022, 0.93, -1.32 + i * 0.24, 0.06));
  out.push(box("wOchre", 0.055, 2.9, 0.024, 0.55, 0, 0.062), ...rivets([0.53, -1.3, 0.0], [0.53, 1.3, 0.0], 14, 0.02, "wIron"));
  // the shed: boarded back, braced posts, a counter with a lit window, the shingle roof
  for (let i = 0; i < 9; i++) out.push(box(i % 4 === 1 ? "wTimberB" : "wTimber", 0.05, 0.118, 0.66 - (i % 3) * 0.015, 1.24, -0.95 + i * 0.125, 0.08));
  for (const y of [-1.0, 0.1]) for (const x of [0.76, 1.24]) out.push(...beam([x, y, 0.08], [x, y, 0.84], 0.055));
  out.push(box("wTar", 0.3, 1.1, 0.3, 1.09, -0.45, 0.08), box("wTimberHi", 0.36, 1.14, 0.035, 1.07, -0.45, 0.38), box("wPit", 0.02, 0.3, 0.24, 1.21, -0.6, 0.46), box("wLamp", 0.012, 0.24, 0.18, 1.198, -0.6, 0.49), box("wIron", 0.014, 0.014, 0.2, 1.19, -0.6, 0.48),
    box("wPlateB", 0.02, 0.34, 0.2, 1.2, -0.14, 0.48), box("wEnd", 0.014, 0.26, 0.13, 1.19, -0.14, 0.515));
  // (courses runs along x: it is drawn there, then turned a quarter round the shed's middle)
  const roof = courses(0, 1.34, -0.46, 1.12, 0.46, 0.83, 4, ["wShingle", "wShingleB", "wShingleHi"], 4, 7);
  out.push(...roof.map((p) => turnedRoof(p, 0.96, -0.45)));
  out.push(...streaks(1.02, 1.22, -0.99, 0.7, 2, 0.3, 9, "wSoot"));
  // the water crane at the far end: a riveted tank on legs, its swinging spout over the track
  for (const [x, y] of [[0.84, 0.82], [1.18, 0.82], [0.84, 1.2], [1.18, 1.2]]) out.push(...beam([x, y, 0.06], [x + (1.01 - x) * 0.25, y + (1.01 - y) * 0.25, 0.8], 0.035, "wTar", false));
  out.push(cyl("wSage", 0.27, 0.4, 1.01, 1.01, 0.8, 12), cyl("wIron", 0.285, 0.05, 1.01, 1.01, 0.85, 12), cyl("wIron", 0.285, 0.05, 1.01, 1.01, 1.1, 12), cyl("wPlate", 0.3, 0.12, 1.01, 1.01, 1.2, 12, 0.06), cyl("wBrassHi", 0.035, 0.07, 1.01, 1.01, 1.31, 6),
    ...pipe([[0.8, 0.98, 0.9], [0.52, 0.98, 1.0], [0.34, 0.98, 0.96], [0.34, 0.98, 0.82]], 0.035, "wCopper"), ...streaks(0.86, 1.16, 1.28, 1.12, 3, 0.28, 11));
  // the lamp, the bench, and the goods waiting
  out.push(...lampPost(0.66, 0.42, 1.05));
  out.push(box("wTimberHi", 0.14, 0.42, 0.025, 0.95, 0.4, 0.22), box("wTimber", 0.03, 0.42, 0.11, 1.02, 0.4, 0.27), ...[0.23, 0.57].map((y) => box("wIron", 0.12, 0.03, 0.14, 0.96, y, 0.08)));
  for (const [x, y, s, z] of [[1.12, 0.45, 0.24, 0.08], [1.1, 0.6, 0.17, 0.08], [1.12, 0.47, 0.15, 0.32]]) out.push(...block("wTimber", s, s, s, x, y, z, "wTimberHi", 0.025), box("wIron", s + 0.012, 0.028, s + 0.008, x, y, z));
  out.push(...barrel(0.82, -1.28, 0.3, 0.11, "wTimberB", "wIron").map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.08] as Vec3 })), ...barrel(1.06, -1.22, 0.3, 0.11, "wTimber", "wIron").map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.08] as Vec3 })));
  return out;
}
