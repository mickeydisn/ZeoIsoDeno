/**
 * The crashed capsule of the start (camp kit, piece "capsule", 2 x 2): a squat dented metal cone lying on its heat
 * shield, sunk behind a bulge of earth, one big porthole, the square hatch open and its door flat beside it, a scorched
 * furrow with two raised lips behind it and a few torn plates.
 * Frame: x east, y south (the camera side), z up; origin at the centre of the 2 x 2 footprint, nothing goes beyond it.
 */
import { alignZ } from "../../../asset/voxelEnv/primitives.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree } from "../types.ts";
import { rock, rod } from "./camp.ts";
import { earthHull } from "./dessin_outils.ts";

/** Where the thin smoke rises from, in the frame above (the page draws it). */
export const CAPSULE_SMOKE: Vec3 = [0.1, -0.1, 0.95];

type Plane = [number, number, number, number];

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// the body: from the heat shield (base) up to the nose, pointing back to the north east
const BASE: Vec3 = [-0.34, 0.2, 0.39];
const AXIS = unit([0.82, -0.38, 0.41]);
const R0 = 0.6, R1 = 0.36, LEN = 0.95;
/** Across the body: the side the camera sees, and the side up and to the left. */
const CAMERA: Vec3 = [0, 0.707, 0.707];
const FRONT = unit(add(CAMERA, AXIS, -dot(CAMERA, AXIS)));
const SIDE = cross(AXIS, FRONT);
// the frame of a primitive turned by alignZ(AXIS): a hull's planes are written in it
const TURN = alignZ(AXIS);
const EX: Vec3 = [Math.cos(TURN[1]) * Math.cos(TURN[2]), Math.cos(TURN[1]) * Math.sin(TURN[2]), -Math.sin(TURN[1])];
const EY: Vec3 = [-Math.sin(TURN[2]), Math.cos(TURN[2]), 0];
const local = (v: Vec3): Vec3 => [dot(v, EX), dot(v, EY), dot(v, AXIS)];

const radius = (t: number) => R0 + (R1 - R0) * t;

/** A point of the hull (t along the body, a around it from the camera side) and its outward normal. */
function onHull(t: number, a: number, out = 0): { p: Vec3; n: Vec3 } {
  const radial = add([FRONT[0] * Math.cos(a), FRONT[1] * Math.cos(a), FRONT[2] * Math.cos(a)], SIDE, Math.sin(a));
  const n = unit(add([radial[0] * LEN, radial[1] * LEN, radial[2] * LEN], AXIS, R0 - R1));
  return { p: add(add(add(BASE, AXIS, t * LEN), radial, radius(t)), n, out), n };
}

// the crushed flank: a flat cut into the upper side, near the nose
const HIT = onHull(0.72, 1.15);
const HIT_N = unit(add(HIT.n, AXIS, 0.35));
const HIT_AT = add(HIT.p, HIT_N, -0.14);

/** The cone between t0 and t1, `extra` thicker than the body, with the crushed flank cut away. */
function cone(t0: number, t1: number, extra: number, role: string): Primitive {
  const planes: Plane[] = [];
  const slope = Math.hypot(LEN, R0 - R1);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    planes.push([(c * LEN) / slope, (s * LEN) / slope, (R0 - R1) / slope, ((R0 + extra) * LEN) / slope]);
  }
  planes.push([0, 0, 1, t1 * LEN], [0, 0, -1, -t0 * LEN]);
  const n = local(HIT_N);
  planes.push([n[0], n[1], n[2], dot(n, local(add(HIT_AT, BASE, -1))) + extra]);
  return { shape: "hull", planes, role, pos: BASE, rot: TURN };
}

/** A square part lying on the hull: `tall` downhill, `wide` level, standing `top` above the metal. */
function panel(t: number, a: number, tall: number, wide: number, top: number, role: string): Primitive {
  const { p, n } = onHull(t, a, -0.05);
  return { shape: "box", size: [tall, wide, 0.05 + top], role, pos: p, rot: alignZ(n) };
}

/** A round part lying on the hull. */
function plate(t: number, a: number, r: number, top: number, role: string): Primitive {
  const { p, n } = onHull(t, a, -0.04);
  return { shape: "frustum", r0: r, r1: r, h: 0.04 + top, sides: 16, role, pos: p, rot: alignZ(n) };
}

export function capsule(_p: ParamTree, rng: () => number): Primitive[] {
  const out: Primitive[] = [];

  // burnt ground under it, then the furrow it dug coming from the north east: a dark trench between two earth lips
  out.push({ ...earthHull("scorch", 0.72, 0.64, 0.012, 0, 3), pos: [-0.24, 0.18, 0] });
  out.push({ shape: "box", size: [1.1, 0.44, 0.022], role: "scorch", pos: [0.4, -0.4, 0], rot: [0, 0, -Math.PI / 4] });
  out.push({ shape: "box", size: [1.0, 0.22, 0.03], role: "scorchDark", pos: [0.42, -0.42, 0], rot: [0, 0, -Math.PI / 4] });
  for (let i = 0; i < 6; i++) {
    const d = 0.14 + i * 0.11, size = 1 - i * 0.07;
    for (const s of [-1, 1]) {
      const x = d + s * 0.18, y = -d + s * 0.18;
      out.push({ shape: "blob", detail: 0, role: "dirt", jitter: 0.18, seed: i * 2 + s + 7, pos: [x, y, 0.02], rot: [0, 0, -Math.PI / 4], scale: [0.13 * size, 0.075 * size, 0.1 * size] });
    }
  }

  // the heat shield, the metal body, its seams and one faded stripe
  out.push({ shape: "lathe", profile: [[0.2, -0.1], [0.47, -0.06], [R0 + 0.03, 0], [R0 + 0.01, 0.06]], sides: 18, role: "shield", pos: BASE, rot: TURN });
  out.push(cone(0, 1, 0, "hull"), cone(0.06, 0.15, 0.006, "soot"), cone(0.15, 0.18, 0.009, "seam"), cone(0.83, 0.92, 0.008, "stripe"));
  // the crumpled metal on the cut
  out.push({ shape: "blob", detail: 0, role: "dent", jitter: 0.45, seed: 41, pos: HIT_AT, rot: alignZ(HIT_N), scale: [0.22, 0.17, 0.035] });
  // the flat nose and a bent aerial
  const nose = add(BASE, AXIS, LEN);
  out.push({ shape: "frustum", r0: 0.24, r1: 0.17, h: 0.07, sides: 12, role: "seam", pos: nose, rot: TURN });
  const knee = add(add(nose, AXIS, 0.16), SIDE, 0.1);
  out.push(rod(add(nose, SIDE, 0.12), knee, 0.018, 0.014, "seam", 5), rod(knee, add(knee, [0.16, 0.12, -0.04]), 0.014, 0.01, "seam", 5));

  // the one big porthole: a thick rim, dark glass, one gleam
  out.push(plate(0.66, -0.36, 0.19, 0.045, "seam"), plate(0.66, -0.36, 0.13, 0.062, "glass"), plate(0.71, -0.29, 0.038, 0.07, "glassHi"));
  // the open hatch: a square frame on a black hole, and its door lying flat on the ground beside it
  out.push(panel(0.34, 0.24, 0.42, 0.37, 0.025, "seam"), panel(0.34, 0.24, 0.33, 0.28, 0.035, "inside"));
  out.push({ shape: "box", size: [0.34, 0.29, 0.06], role: "hull", pos: [0.2, 0.72, 0.01], rot: [0.1, -0.08, 0.3] });
  out.push({ shape: "box", size: [0.22, 0.18, 0.02], role: "dent", pos: [0.2, 0.72, 0.075], rot: [0.1, -0.08, 0.3] });

  // the bulge of earth pushed up by the side that went in first: it swallows the foot of the body
  for (const [x, y, s] of [[-0.76, 0.1, 1], [-0.68, 0.42, 1.15], [-0.45, 0.64, 1.1], [-0.18, 0.66, 0.85], [-0.66, -0.18, 0.8]]) {
    out.push(rock("dirt", x, y, 0.06, 0.17 * s, 0.15 * s, 0.15 * s, rng, 0.16, 1));
  }

  // a few big torn plates and a strut
  for (const [x, y, role] of [[0.77, 0.26, "hull"], [-0.77, -0.64, "soot"], [-0.14, -0.77, "hull"]] as const) {
    out.push({ shape: "box", size: [0.25, 0.17, 0.03], role, pos: [x, y, 0.05], rot: [(rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5, rng() * 3.1] });
  }
  out.push(rod([0.48, 0.76, 0.04], [0.84, 0.54, 0.08], 0.025, 0.02, "seam", 5));
  return out;
}
