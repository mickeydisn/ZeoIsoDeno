/**
 * The depot of the trains: one engine hall 3 tiles long and 2 wide, in the timber of the stations. Its big arched
 * door to +x is open on the line, a second bay beside it is shut. It is drawn in parts so that a train goes in
 * between them (monorailKit.ts). Drawn about the middle of the footprint; the line runs on y = -0.5. Pure.
 */
import { arch, ball, beam, type Ends, loft, place } from "./monorail.ts";
import { bed } from "./monorailGround.ts";
import { bar, clock, lamp, noise, post, tiles } from "./monorailStation.ts";
import { box, cyl, type Primitive, rod, type Vec3 } from "../research/researchTools.ts";

/** The end walls (-x, +x), the side walls (-y, +y), their height, the ridge of the roof. */
const BACK = -1.44, FRONT = 1.45, SIDE = 0.945, WALL = 1.68, RIDGE = 2.5;
/** The line, the half width of a door, the height where its arch starts and its rise. */
const LINE = -0.5, DOOR = 0.42, SPRING = 1.32, RISE = 0.24;
const Q = Math.PI / 2;

/** A wall along x on y, looking to -y (or +y: `out` 1): planks, posts, braces, a sill; dark on its inner face. */
function wall(x0: number, x1: number, y: number, out: 1 | -1, sill = 0.6): Primitive[] {
  const len = x1 - x0, cx = (x0 + x1) / 2, n = Math.round(len / 0.11), w = len / n, face = y + out * 0.012;
  const bays = Math.max(1, Math.round(len / 0.48)), bw = len / bays;
  return [
    box("stDark", len - 0.04, 0.012, WALL - 0.02, cx, y - out * 0.033, 0),
    box("stStoneB", len, 0.09, 0.15, cx, y, 0),
    ...Array.from({ length: n }, (_, i) => box(noise(i * 3 + len) < 0.5 ? "stPlank" : "stPlankB", w - 0.007, 0.055, WALL - 0.15, x0 + w * (i + 0.5), y, 0.15)),
    ...Array.from({ length: bays + 1 }, (_, i) => post(x0 + bw * i, face, 0, WALL, false)).flat(),
    box("stWoodB", len, 0.085, 0.05, cx, face, sill - 0.05), box("stWoodB", len + 0.04, 0.1, 0.08, cx, face, WALL - 0.08),
    ...Array.from({ length: bays }, (_, i) => {
      const a = x0 + bw * i + 0.04, b = x0 + bw * (i + 1) - 0.04, f = face + out * 0.02;
      return i % 2 ? bar([a, f, sill - 0.07], [b, f, 0.17], 0.022, "stWood") : bar([a, f, 0.17], [b, f, sill - 0.07], 0.022, "stWood");
    }),
  ];
}

/** A tall lit window under a round head, on a wall along x at y looking to `out` y, its sill at z. */
function window_(x: number, y: number, z: number, out: 1 | -1): Primitive[] {
  const f = y + out * 0.035, h = 0.54;
  const head = (role: string, half: number, rise: number, d: number) => place([loft(role, -d, d, arch(half, z + h, rise))], [x, f, 0], Q);
  return [
    box("stOrange", 0.29, 0.03, h, x, f, z), ...head("stOrange", 0.145, 0.14, 0.015),
    box("lit", 0.21, 0.042, h, x, f, z), ...head("lit", 0.105, 0.1, 0.021),
    box("stWoodD", 0.018, 0.05, h + 0.1, x, f, z),
    ...[0.19, 0.38, h].map((d) => box("stWoodD", 0.21, 0.05, 0.016, x, f, z + d)),
    box("stStone", 0.33, 0.07, 0.04, x, f + out * 0.012, z - 0.04),
  ];
}

/** A long side of the hall: the wall and a window in each of its bays. */
function side(y: number, out: 1 | -1): Primitive[] {
  const x0 = BACK, x1 = 1.41, bw = (x1 - x0) / 6;
  return [...wall(x0, x1, y, out), ...Array.from({ length: 6 }, (_, i) => window_(x0 + bw * (i + 0.5), y, 0.72, out)).flat()];
}

/** The gable at x, looking to `out` x: upright boards under the two slopes, the tie beam. */
function gable(x: number, out: 1 | -1): Primitive[] {
  const half = SIDE + 0.02, peak = RIDGE - 0.05, top = (y: number) => WALL + (peak - WALL) * (1 - Math.abs(y) / half);
  return [
    loft("stPlank", x - 0.025, x + 0.025, [[-half, WALL], [half, WALL], [0, peak]]),
    ...Array.from({ length: 13 }, (_, i) => -0.78 + i * 0.13).map((y) => box("stPlankB", 0.012, 0.025, top(Math.abs(y) + 0.014) - WALL, x + out * 0.028, y, WALL)),
    box("stWoodB", 0.11, 2 * SIDE + 0.08, 0.08, x, 0, WALL - 0.02),
  ];
}

/** The closed end, to -x: its wall with two windows, the gable and the clock. */
function end(): Primitive[] {
  const half = SIDE - 0.05;
  const face = [...wall(-half, half, 0, 1), ...[-0.6, -0.2, 0.2, 0.6].flatMap((x) => window_(x, 0, 0.72, 1))];
  return [
    ...place(face, [BACK, 0, 0], Q), ...gable(BACK, -1),
    ...place(clock(0, 0, 0, 0.17), [BACK - 0.035, 0, WALL + 0.3], -Q),
  ];
}

/** The stone foot, the post and its iron bands between two doors. */
function pier(y: number, w: number): Primitive[] {
  return [
    box("stStone", 0.14, w + 0.012, 0.18, FRONT, y, 0), box("stWood", 0.09, w, WALL - 0.18, FRONT, y, 0.18),
    ...[0.55, 1.22].map((z) => box("iron", 0.1, w + 0.006, 0.03, FRONT, y, z)),
  ];
}

/** Over a door at y: the boards that fill the corners of the arch, then its orange voussoirs. */
function archHead(y: number): Primitive[] {
  const out: Primitive[] = [], at = (k: number): [number, number] => [y - Math.cos((k / 10) * Math.PI) * DOOR, SPRING + Math.sin((k / 10) * Math.PI) * RISE];
  for (let k = 0; k < 10; k++) {
    const a = at(k), b = at(k + 1);
    out.push(loft("stPlank", FRONT - 0.025, FRONT + 0.025, [a, b, [b[0], WALL], [a[0], WALL]]));
    out.push(rod([FRONT + 0.035, a[0], a[1]], [FRONT + 0.035, b[0], b[1]], 0.038, 0.038, k % 2 ? "stOrange" : "stOrangeD", 4));
  }
  out.push(box("stOchre", 0.06, 0.09, 0.12, FRONT + 0.05, y, SPRING + RISE - 0.05));
  return out;
}

/** A leaf of the open door, folded in two and swung out against its jamb; `s`: the side of the jamb. */
function folded(s: 1 | -1): Primitive[] {
  const y = LINE + s * (DOOR + 0.028);
  return [0, 1].flatMap((i) => {
    const py = y + s * i * 0.036, x = FRONT + 0.11;
    return [box(i ? "stWoodB" : "stPlankB", 0.14, 0.026, 1.27, x, py, 0.04), ...[0.14, 0.68, 1.2].map((z) => box("iron", 0.15, 0.032, 0.035, x, py, z)), box("stWoodD", 0.022, 0.032, 1.27, x + 0.07, py, 0.04)];
  });
}

/** The second bay: two shut leaves under their arch. */
function shut(y: number): Primitive[] {
  const x = FRONT - 0.01, out: Primitive[] = [box("stWoodB", 0.035, 2 * DOOR, SPRING, x, y, 0), loft("stWoodB", x - 0.017, x + 0.017, arch(DOOR, SPRING, RISE, y))];
  const f = x + 0.024;
  for (let i = 0; i < 8; i++) out.push(box(i % 2 ? "stPlankB" : "stWood", 0.012, 0.096, SPRING - 0.04, f - 0.004, y - DOOR + (i + 0.5) * (DOOR / 4), 0.04));
  out.push(box("stWoodD", 0.022, 0.022, SPRING + RISE - 0.03, f, y, 0), box("stWoodD", 0.026, 2 * DOOR, 0.05, f, y, SPRING - 0.03));
  for (const s of [-1, 1]) {
    out.push(...[0.16, 0.72].map((z) => box("iron", 0.02, DOOR - 0.06, 0.035, f + 0.006, y + s * (DOOR / 2), z)),
      bar([f + 0.008, y + s * (DOOR - 0.05), 0.2], [f + 0.008, y + s * 0.05, 0.72], 0.018, "stOrange"),
      bar([f + 0.008, y + s * (DOOR - 0.05), 0.76], [f + 0.008, y + s * 0.05, 1.24], 0.018, "stOrange"),
      box("lit", 0.016, 0.13, 0.08, f + 0.002, y + s * 0.17, 1.37), ball("stOchre", f + 0.015, y + s * 0.07, 0.66, 0.022));
  }
  return out;
}

/** The front, to +x: the open door on the line (nothing behind it), the shut bay, the gable and its round light. */
function front(): Primitive[] {
  const z = WALL + 0.34, x = FRONT;
  const mid = -LINE - DOOR, edge = SIDE + 0.03 - (-LINE + DOOR);
  return [
    ...pier(0, 2 * mid), ...[-1, 1].flatMap((s) => pier(s * (-LINE + DOOR + edge / 2), edge)),
    ...archHead(LINE), ...archHead(-LINE), ...shut(-LINE), ...folded(-1), ...folded(1),
    ...gable(x, 1),
    rod([x + 0.02, 0, z], [x + 0.05, 0, z], 0.19, 0.19, "stOrange", 16), rod([x + 0.045, 0, z], [x + 0.064, 0, z], 0.14, 0.14, "lit", 16),
    box("stWoodD", 0.02, 0.018, 0.28, x + 0.064, 0, z - 0.14), box("stWoodD", 0.02, 0.28, 0.018, x + 0.064, 0, z - 0.009),
    ...[-SIDE - 0.01, 0, SIDE + 0.01].flatMap((y) => [box("iron", 0.11, 0.025, 0.025, x + 0.08, y, 1.36), ...lamp(x + 0.12, y, 1.2)]),
  ];
}

/** The roof: two slopes of tiles, the barge boards, the long lantern that lets the smoke out, the chimney. */
function roof(): Primitive[] {
  const a = BACK - 0.09, b = FRONT + 0.11, e = SIDE + 0.115, eave = RIDGE - (RIDGE - WALL + 0.05) * (e / SIDE), out: Primitive[] = [
    ...tiles(a, b, -e, eave, 0, RIDGE, 11), ...tiles(a, b, e, eave, 0, RIDGE, 53),
    box("stOrange", b - a + 0.03, 0.11, 0.07, (a + b) / 2, 0, RIDGE - 0.025),
    ...[-e, e].map((y) => box("stOrange", b - a, 0.05, 0.065, (a + b) / 2, y, eave - 0.055)),
  ];
  for (const x of [a + 0.02, b - 0.02]) {
    for (const y of [-e, e]) out.push(bar([x, y, eave], [x, 0, RIDGE + 0.04], 0.042, "stOrange"));
    out.push(ball("stOchre", x, 0, RIDGE + 0.11, 0.04, 0.06));
  }
  // the lantern on the ridge: lit louvres under its own little roof
  const l0 = -0.55, l1 = 0.75, lz = RIDGE - 0.2, top = RIDGE + 0.13, peak = top + 0.17, w = 0.2;
  out.push(box("stWoodD", l1 - l0, 2 * w, top - lz, (l0 + l1) / 2, 0, lz));
  for (const s of [-1, 1]) {
    for (let x = l0 + 0.13; x < l1 - 0.08; x += 0.26) out.push(box("lit", 0.17, 0.012, 0.1, x, s * (w + 0.002), top - 0.12), box("stWoodB", 0.17, 0.018, 0.018, x, s * (w + 0.006), top - 0.08));
    out.push(...[0, 1, 2, 3, 4, 5].map((i) => box("stWood", 0.04, 0.045, top - lz, l0 + (i * (l1 - l0)) / 5, s * w, lz)));
  }
  out.push(...tiles(l0 - 0.07, l1 + 0.07, -w - 0.09, top - 0.02, 0, peak, 29), ...tiles(l0 - 0.07, l1 + 0.07, w + 0.09, top - 0.02, 0, peak, 41), box("stOrange", l1 - l0 + 0.18, 0.07, 0.05, (l0 + l1) / 2, 0, peak - 0.015));
  for (const x of [l0 - 0.05, l1 + 0.05]) out.push(loft("stPlankB", x - 0.015, x + 0.015, [[-w, top - 0.03], [w, top - 0.03], [0, peak - 0.03]]), ...[-1, 1].map((s) => bar([x, s * (w + 0.09), top - 0.02], [x, 0, peak + 0.02], 0.025, "stOrange")));
  // the chimney of the forge, through the +y slope
  const cx = -1.02, cy = 0.52;
  out.push(box("stStone", 0.21, 0.21, 0.69, cx, cy, 1.95), ...[2.2, 2.42].map((z) => box("stStoneB", 0.225, 0.225, 0.05, cx, cy, z)),
    box("stWoodD", 0.28, 0.28, 0.06, cx, cy, 2.64), cyl("iron", 0.065, 0.13, cx, cy, 2.7, 8), cyl("iron", 0.1, 0.03, cx, cy, 2.85, 8));
  return out;
}

/** The floor of the hall and the line on the ground, from the end of the hall out of the door. */
function floor(): Primitive[] {
  const x0 = BACK, x1 = FRONT, n = 24, w = (x1 - x0) / n;
  const pts: Vec3[] = Array.from({ length: 11 }, (_, i) => [-1.35 + i * 0.285, LINE, 0]), ends: Ends = [[1, 0], [1, 0]];
  return [
    ...Array.from({ length: n }, (_, i) => box(noise(i + 5) < 0.5 ? "stWoodB" : "stWoodD", w - 0.006, 2 * SIDE, 0.008, x0 + w * (i + 0.5), 0, 0)),
    ...bed(pts, ends), ...beam(pts, ends),
  ];
}

type Cell = [i: number, j: number];
const ALL: Cell[] = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
/** The depot in parts, each with the tiles it stands on: the game draws those on the side of the eye over the train, the others under it. */
export const DEPOT_PARTS: { name: string; cells: Cell[]; draw: () => Primitive[] }[] = [
  { name: "sol", cells: ALL, draw: floor },
  { name: "bout", cells: [[0, 0], [0, 1]], draw: end },
  { name: "avant", cells: [[2, 0], [2, 1]], draw: front },
  { name: "droite", cells: [[0, 0], [1, 0], [2, 0]], draw: () => side(-SIDE, -1) },
  { name: "gauche", cells: [[0, 1], [1, 1], [2, 1]], draw: () => side(SIDE, 1) },
  { name: "toit", cells: ALL, draw: roof },
];
