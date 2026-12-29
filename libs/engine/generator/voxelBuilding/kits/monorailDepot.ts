/**
 * The depot of the trains, 3 by 2 tiles on the ground, in the timber of the stations: the shed with its tall door to
 * +x, the low workshop beside it, the gantry over the open track and the yard. The track itself is laid by the kit
 * (monorailKit.ts). Drawn about the middle of the footprint; `y`: the line. Pure.
 */
import { arch, ball, loft } from "./monorail.ts";
import { bar, box3, clock, keg, lamp, noise, post, tiles } from "./monorailStation.ts";
import { box, cyl, type Primitive, rod, sheet, type Vec3 } from "./researchTools.ts";

/** The shed along x, its half width, the height of its walls, of its ridge. */
const X0 = -1.45, X1 = 0.5, HALF = 0.5, WALL = 1.6, RIDGE = 2.18;
/** Half the width of the door, the height where its arch starts and its rise. */
const DOOR = 0.43, SPRING = 1.38, RISE = 0.25;

/** A wall along x on y, looking to -y (or +y: `out` 1): planks, posts, braces, a sill and small windows. */
function wall(x0: number, x1: number, y: number, h: number, out: 1 | -1, windows: number[], sill = 0.5): Primitive[] {
  const len = x1 - x0, cx = (x0 + x1) / 2, n = Math.round(len / 0.11), w = len / n, face = y + out * 0.012;
  const bays = Math.max(1, Math.round(len / 0.48)), bw = len / bays;
  return [
    box("stStoneB", len, 0.09, 0.13, cx, y, 0),
    ...Array.from({ length: n }, (_, i) => box(noise(i * 3 + len) < 0.5 ? "stPlank" : "stPlankB", w - 0.007, 0.055, h - 0.13, x0 + w * (i + 0.5), y, 0.13)),
    ...Array.from({ length: bays + 1 }, (_, i) => post(x0 + bw * i, face, 0, h, false)).flat(),
    box("stWoodB", len, 0.085, 0.05, cx, face, sill - 0.05), box("stWoodB", len + 0.04, 0.1, 0.07, cx, face, h - 0.07),
    ...Array.from({ length: bays }, (_, i) => bar([x0 + bw * i + 0.04, face + out * 0.02, 0.15], [x0 + bw * (i + 1) - 0.04, face + out * 0.02, sill - 0.07], 0.022, "stWood")),
    ...windows.flatMap((x) => [box("stOrange", 0.25, 0.03, 0.34, x, face + out * 0.02, sill + 0.1), box("lit", 0.18, 0.036, 0.27, x, face + out * 0.022, sill + 0.135),
      box("stWoodD", 0.015, 0.044, 0.27, x, face + out * 0.022, sill + 0.135), box("stWoodD", 0.18, 0.044, 0.015, x, face + out * 0.022, sill + 0.27), box("stPlank", 0.29, 0.07, 0.025, x, face + out * 0.035, sill + 0.075)]),
  ];
}

/** The gable of the shed at x (looking to `out` x), about y: courses of boards under the two slopes. */
function gable(x: number, y: number): Primitive[] {
  const rows = 6, h = (RIDGE - WALL) / rows, out: Primitive[] = [];
  for (let i = 0; i < rows; i++) out.push(box(i % 2 ? "stPlank" : "stPlankB", 0.05, 2 * HALF * (1 - (i + 0.5) / rows), h + 0.002, x, y, WALL + i * h));
  return out;
}

/** The front of the shed, to +x: the dark way in under its arch, the leaves of the door swung back, the round light. */
function front(y: number): Primitive[] {
  const x = X1, side = HALF - DOOR, out: Primitive[] = [];
  const at = (k: number, lift = 0): Vec3 => [x + 0.035, y + Math.cos((k / 10) * Math.PI) * (DOOR + lift), SPRING + Math.sin((k / 10) * Math.PI) * (RISE + lift)];
  // the dark inside, set back so that the track runs into it
  out.push(box("stDark", 0.02, 2 * DOOR, SPRING, x - 0.3, y, 0), loft("stDark", x - 0.31, x - 0.29, arch(DOOR, SPRING, RISE, y)));
  for (const s of [-1, 1]) {
    out.push(box("stDark", 0.28, 0.02, SPRING, x - 0.16, y + s * (DOOR - 0.004), 0));
    // the stone foot and the post of each jamb
    out.push(box("stStone", 0.13, side + 0.05, 0.16, x, y + s * (DOOR + side / 2), 0), box("stWood", 0.085, side, WALL - 0.16, x, y + s * (DOOR + side / 2), 0.16),
      box("iron", 0.095, side + 0.01, 0.025, x, y + s * (DOOR + side / 2), 0.55), box("iron", 0.095, side + 0.01, 0.025, x, y + s * (DOOR + side / 2), 1.2));
  }
  // above the arch: the boards that fill the corners, then the orange voussoirs
  for (let k = 0; k < 10; k++) {
    const a = at(k), b = at(k + 1), lo = Math.min(a[2], b[2]);
    if (WALL - lo > 0.01) out.push(box("stPlank", 0.05, Math.abs(a[1] - b[1]) + 0.004, WALL - (a[2] + b[2]) / 2, x, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2));
    out.push(rod(a, b, 0.042, 0.042, k % 2 ? "stOrange" : "stOrangeD", 4));
  }
  out.push(box("stOchre", 0.06, 0.09, 0.11, x + 0.05, y, SPRING + RISE - 0.04));
  out.push(box("stWoodB", 0.11, 2 * HALF + 0.06, 0.07, x + 0.005, y, WALL), ...gable(x, y));
  // the round light of the gable
  const z = WALL + 0.25;
  out.push(rod([x + 0.02, y, z], [x + 0.045, y, z], 0.14, 0.14, "stOrange", 14), rod([x + 0.04, y, z], [x + 0.055, y, z], 0.1, 0.1, "lit", 14),
    box("stWoodD", 0.02, 0.014, 0.21, x + 0.055, y, z - 0.105), box("stWoodD", 0.02, 0.21, 0.014, x + 0.055, y, z - 0.007));
  // the two leaves, swung out flat along the front
  for (const s of [-1, 1]) {
    const cy = y + s * (DOOR + 0.035);
    out.push(box("stWoodB", 0.27, 0.035, 1.3, x + 0.18, cy + s * 0.02, 0.05), box("stWoodD", 0.012, 0.04, 1.3, x + 0.18, cy + s * 0.02, 0.05),
      ...[0.12, 0.68, 1.22].map((h) => box("iron", 0.28, 0.046, 0.035, x + 0.18, cy + s * 0.02, h)),
      rod([x + 0.06, cy - s * 0.003, 0.17], [x + 0.3, cy - s * 0.003, 0.67], 0.015, 0.015, "stOrange", 4), rod([x + 0.06, cy - s * 0.003, 0.73], [x + 0.3, cy - s * 0.003, 1.2], 0.015, 0.015, "stOrange", 4));
  }
  out.push(...[-1, 1].flatMap((s) => [box("iron", 0.09, 0.025, 0.025, x + 0.07, y + s * (HALF - 0.04), 1.45), ...lamp(x + 0.11, y + s * (HALF - 0.04), 1.3)]));
  return out;
}

/** The roof of the shed: two slopes of tiles, the barge boards, the lantern that lets the smoke out. */
function roof(y: number): Primitive[] {
  const a = X0 - 0.04, b = X1 + 0.08, e0 = y - HALF - 0.08, e1 = y + HALF + 0.08, eave = WALL - 0.05, out: Primitive[] = [
    ...tiles(a, b, e0, eave, y, RIDGE, 11), ...tiles(a, b, e1, eave, y, RIDGE, 53),
    box("stOrange", b - a + 0.03, 0.1, 0.07, (a + b) / 2, y, RIDGE - 0.02),
    ...[e0, e1].map((e) => box("stOrange", b - a, 0.05, 0.06, (a + b) / 2, e, eave - 0.06)),
  ];
  for (const x of [a + 0.02, b - 0.02]) for (const e of [e0, e1]) out.push(bar([x, e, eave], [x, y, RIDGE + 0.04], 0.038, "stOrange"));
  out.push(ball("stOchre", b - 0.02, y, RIDGE + 0.11, 0.035, 0.05));
  // the lantern on the ridge: louvres under its own little roof
  const l0 = -1.05, l1 = -0.15, lz = RIDGE - 0.1, top = lz + 0.3;
  out.push(box("stWoodD", l1 - l0, 0.3, 0.3, (l0 + l1) / 2, y, lz));
  for (const s of [-1, 1]) {
    for (let x = l0 + 0.11; x < l1 - 0.05; x += 0.17) out.push(box("stDark", 0.11, 0.012, 0.11, x, y + s * 0.152, lz + 0.17), box("stPlank", 0.11, 0.02, 0.016, x, y + s * 0.157, lz + 0.215));
    out.push(...[l0, (l0 + l1) / 2, l1].map((x) => box("stWood", 0.045, 0.045, 0.31, x, y + s * 0.14, lz)));
  }
  out.push(...tiles(l0 - 0.06, l1 + 0.06, y - 0.23, top, y, top + 0.19, 29), ...tiles(l0 - 0.06, l1 + 0.06, y + 0.23, top, y, top + 0.19, 41), box("stOrange", l1 - l0 + 0.16, 0.07, 0.05, (l0 + l1) / 2, y, top + 0.18));
  for (const x of [l0 - 0.04, l1 + 0.04]) out.push(...[-1, 1].map((s) => bar([x, y + s * 0.23, top], [x, y, top + 0.21], 0.025, "stOrange")));
  return out;
}

/** The workshop against the shed, on the +y side: a low wall, a lean-to roof of tiles, its stone chimney. */
function workshop(y: number): Primitive[] {
  const y1 = y + HALF, back = 0.9, a = X0, b = X1 - 0.08, h = 0.86;
  return [
    ...wall(a, b, back, h, 1, [-1.16, -0.68, -0.2], 0.34),
    // its two ends: a window to -x, the door of the workshop to +x
    ...[a, b].flatMap((x) => [box("stPlankB", 0.05, back - y1, h, x, (y1 + back) / 2, 0), box("stStoneB", 0.08, back - y1, 0.13, x, (y1 + back) / 2, 0), box("stWoodB", 0.085, back - y1, 0.06, x, (y1 + back) / 2, h - 0.06),
      ...Array.from({ length: 3 }, (_, i) => box("stPlank", 0.052, (back - y1) * (0.8 - i * 0.27), 0.11, x, y1 + ((back - y1) * (0.8 - i * 0.27)) / 2, h + i * 0.11))]),
    box("stWoodB", 0.03, 0.28, 0.68, b + 0.03, 0.55, 0.02), box("stWoodD", 0.036, 0.012, 0.68, b + 0.03, 0.55, 0.02), box("iron", 0.04, 0.29, 0.03, b + 0.03, 0.55, 0.52), ball("stOchre", b + 0.055, 0.6, 0.35, 0.018),
    box("lit", 0.02, 0.22, 0.22, a - 0.03, 0.45, 0.44), box("stWoodD", 0.03, 0.016, 0.22, a - 0.03, 0.45, 0.44), box("stOrange", 0.035, 0.27, 0.03, a - 0.03, 0.45, 0.41),
    ...tiles(a - 0.05, b + 0.08, back + 0.09, h - 0.01, y1 + 0.02, 1.34, 89),
    box("stOrange", b - a + 0.14, 0.05, 0.055, (a + b) / 2, back + 0.09, h - 0.06),
    ...[a - 0.03, b + 0.06].map((x) => bar([x, back + 0.09, h], [x, y1 + 0.02, 1.37], 0.032, "stOrange")),
    // the chimney of the forge
    box("stStone", 0.2, 0.2, 1.72, -1.2, 0.4, 0), ...[0.5, 0.9, 1.28, 1.52].map((z) => box("stStoneB", 0.215, 0.215, 0.05, -1.2, 0.4, z)), box("stWoodD", 0.27, 0.27, 0.06, -1.2, 0.4, 1.72), cyl("iron", 0.065, 0.15, -1.2, 0.4, 1.78, 8), cyl("iron", 0.1, 0.03, -1.2, 0.4, 1.95, 8),
  ];
}

/** The gantry over the open track, at x: two posts, the beam high over the roof of an engine, its hoist and lamp. */
function gantry(x: number, y: number): Primitive[] {
  const h = 1.72, out: Primitive[] = [];
  for (const s of [-1, 1]) {
    const py = y + s * 0.46;
    out.push(...post(x, py, 0, h), bar([x, py, h - 0.3], [x, py - s * 0.2, h], 0.024, "stWoodB"), bar([x - 0.22, py, 0.05], [x, py, 0.6], 0.022, "stWoodB"));
  }
  out.push(box("stWoodB", 0.1, 1.04, 0.1, x, y, h), box("stOrange", 0.12, 1.08, 0.03, x, y, h + 0.1), box("iron", 0.11, 0.1, 0.06, x, y + 0.27, h - 0.05),
    bar([x, y + 0.27, h - 0.05], [x, y + 0.27, h - 0.24], 0.007, "stRope"), rod([x - 0.02, y + 0.27, h - 0.27], [x + 0.02, y + 0.27, h - 0.27], 0.035, 0.035, "iron", 8), ...lamp(x, y - 0.22, h - 0.18));
  return out;
}

/** A pair of wheels on their axle along x, standing on z. */
const wheels = (x: number, y: number, z: number, r = 0.1): Primitive[] => [
  ...[-0.11, 0.11].flatMap((d) => [rod([x + d - 0.02, y, z + r], [x + d + 0.02, y, z + r], r, r, "iron", 12), rod([x + d - 0.028, y, z + r], [x + d + 0.028, y, z + r], r * 0.45, r * 0.45, "stOrange", 8)]),
  rod([x - 0.13, y, z + r], [x + 0.13, y, z + r], 0.022, 0.022, "stStoneB", 6),
];

/** The yard of the workshop: the bench, a spare bogie on its two rails, wheels, crates and a keg. */
function yard(): Primitive[] {
  return [
    // the bench against the end of the workshop, its vice and tools
    box("stPlank", 0.2, 0.46, 0.04, 0.62, 0.3, 0.31), ...[0.11, 0.49].flatMap((y) => [-0.06, 0.06].map((d) => box("stWoodD", 0.04, 0.04, 0.31, 0.62 + d, y, 0))), box("stWoodB", 0.17, 0.42, 0.025, 0.62, 0.3, 0.12),
    box("iron", 0.08, 0.06, 0.07, 0.65, 0.14, 0.35), bar([0.6, 0.26, 0.362], [0.68, 0.36, 0.362], 0.012, "stStoneB"), box("stOchre", 0.05, 0.09, 0.035, 0.6, 0.44, 0.35),
    // the spare bogie
    ...[0.93, 1.15].map((x) => box("iron", 0.03, 0.62, 0.025, x, 0.36, 0)), ...[0.14, 0.36, 0.58].map((y) => box("stWoodB", 0.36, 0.07, 0.015, 1.04, y, 0)),
    ...wheels(1.04, 0.24, 0.02), ...wheels(1.04, 0.5, 0.02),
    ...[0.93, 1.15].map((x) => box("stWoodD", 0.045, 0.42, 0.065, x, 0.37, 0.15)), box("stOrange", 0.3, 0.13, 0.05, 1.04, 0.37, 0.215), cyl("iron", 0.04, 0.03, 1.04, 0.37, 0.265, 8),
    ...wheels(1.28, 0.8, 0, 0.12),
    ...box3(0.74, 0.77, 0, 0.19), ...box3(0.74, 0.77, 0.153, 0.14), ...box3(0.96, 0.82, 0, 0.14), ...keg(1.36, 0.14, 0),
  ];
}

export function depot(y: number): Primitive[] {
  return [
    // the floor of the yard
    box("gravelB", 1.0, 0.96, 0.01, 1.0, 0.49, 0),
    ...wall(X0, X1, y - HALF + 0.03, WALL, -1, [-1.21, -0.73, -0.25, 0.23], 0.55),
    // above the workshop roof, a band of high windows
    ...wall(X0, X1, y + HALF - 0.03, WALL, 1, [], 0.55),
    ...[-1.21, -0.73, -0.25, 0.23].flatMap((x) => [box("stOrange", 0.25, 0.03, 0.18, x, y + HALF, 1.36), box("lit", 0.19, 0.036, 0.12, x, y + HALF, 1.39), box("stWoodD", 0.015, 0.044, 0.12, x, y + HALF, 1.39)]),
    // the closed end, to -x: its boards, gable and clock
    ...wall(-HALF + 0.03, HALF - 0.03, 0, WALL, 1, [-0.22, 0.22], 0.6).map((p): Primitive => {
      const [px, py, pz] = p.pos ?? [0, 0, 0], [r, t, g] = p.rot ?? [0, 0, 0];
      return { ...p, pos: [X0 - py, y + px, pz], rot: [r, t, g + Math.PI / 2] };
    }),
    ...gable(X0, y), ...clock(0, 0, 0, 0.13).map((p): Primitive => {
      const [px, py, pz] = p.pos ?? [0, 0, 0], [r, t, g] = p.rot ?? [0, 0, 0];
      return { ...p, pos: [X0 - 0.04 + py, y - px, WALL + 0.23 + pz], rot: [r, t, g - Math.PI / 2] };
    }),
    ...front(y), ...roof(y), ...workshop(y), ...gantry(1.24, y), ...yard(),
  ];
}
