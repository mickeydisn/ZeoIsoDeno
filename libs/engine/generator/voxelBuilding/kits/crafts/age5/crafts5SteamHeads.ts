/**
 * Works, age 5: the trades of steam and fire that end a wing of the halls (`Body.head`), three tiles wide: the engine
 * house, the rolling train, the cupola. The front looks to N; the last row is the hall's own, so that it joins. Pure.
 */
import { beam, box, cyl, drum, dressed, embers, flags, flywheel, girder, type Model, moved, onSide, pipes, type Primitive, Q, rails, rock, rod, type Rng, sawtooth, spun, stack, steam, turned, vent, wagon } from "./crafts5Tools.ts";
import { archFace, head, hallRows } from "../../drawing/headTools.ts";
import { CRAFTS5 } from "./crafts5.ts";

const H = 1.2, TOP = 1.62;

/** A brick pier with the hall's foot, band and cap, `h` high. */
const pier = (x: number, y: number, h: number, a = 0.28): Primitive[] => [
  box("base5", a + 0.04, a + 0.04, 0.22, x, y, 0), box("red5B", a, a, h - 0.03, x, y, 0.01), box("cem", a + 0.035, a + 0.035, 0.06, x, y, h * 0.66),
  box("red5D", a + 0.02, a + 0.02, 0.05, x, y, h - 0.16), box("cem", a + 0.06, a + 0.06, 0.08, x, y, h - 0.04),
];
const ball = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("cemB", r * 0.5, 0.07, x, y, z, 8), rock("cem", x, y, z + 0.06 + r * 0.8, r, r, r, () => 0.5, 0, 1)];
/** A low wall along y at x with its stone coping. */
const lowWall = (x: number, y0: number, y1: number, h: number): Primitive[] => [
  box("base5", 0.17, y1 - y0, 0.14, x, (y0 + y1) / 2, 0), box("red5", 0.13, y1 - y0 - 0.012, h - 0.05, x, (y0 + y1) / 2, 0.012), box("cem", 0.19, y1 - y0 - 0.02, 0.06, x, (y0 + y1) / 2, h - 0.04),
  ...Array.from({ length: Math.floor((y1 - y0) / 0.24) }, (_, i) => box("red5D", 0.142, 0.014, h * 0.3, x, y0 + 0.2 + i * 0.24, h * 0.45)),
];

// ---------- the engine house: the great red wheel in its slot, the boiler and the piston behind it, the black chimney ----------
function engine(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(CRAFTS5.hall5, [0, 0], 0)];
  out.push(box("gro5D", 2.3, 1.9, 0.014, 0, -0.95, 0), ...flags(-1.05, 1.05, -1.3, -0.1, 7, rng), ...flags(-1.05, 1.05, -1.94, -1.76, 8, rng));
  // the open bay: piers on the wall line, low walls between, the eaves beam over them
  for (const s of [-1, 1]) {
    const x = s * H;
    out.push(...pier(x, -1.8, 2.22), ...ball(x, -1.8, 2.26, 0.14), ...pier(x, -0.02, TOP));
    out.push(...lowWall(x, -1.66, -0.16, 0.35));
    out.push(box("red5", 0.15, 1.68, 0.13, x, -0.88, TOP - 0.16), box("cem", 0.22, 1.7, 0.06, x, -0.89, TOP - 0.035), box("steel5", 0.06, 1.66, 0.05, x, -0.88, TOP - 0.2));
    out.push(beam("steel5", [x, -1.62, TOP - 0.5], [x, -1.32, TOP - 0.16], 0.05), beam("steel5", [x, -0.18, TOP - 0.5], [x, -0.48, TOP - 0.16], 0.05));
  }
  // the stepped gable against the hall, its copings and its round window
  for (const [half, z0, z1] of [[1.2, 0, 2.02], [0.84, 2.02, 2.47], [0.46, 2.47, 2.92]]) {
    out.push(box("red5", half * 2, 0.11, z1 - z0, 0, -0.005, z0), box("cem", half * 2 + 0.1, 0.18, 0.07, 0, -0.005, z1));
    for (const s of [-1, 1]) out.push(box("red5B", 0.13, 0.15, 0.3, s * (half - 0.07), -0.005, z1 - 0.3), box("cem", 0.17, 0.2, 0.05, s * (half - 0.07), -0.005, z1 + 0.07));
  }
  out.push(...ball(0, -0.005, 2.99, 0.09), rod([0, -0.06, 2.6], [0, -0.085, 2.6], 0.2, 0.2, "cem", 14), rod([0, -0.08, 2.6], [0, -0.1, 2.6], 0.15, 0.15, "lit4", 14), box("steel5D", 0.3, 0.02, 0.025, 0, -0.11, 2.588), box("steel5D", 0.025, 0.02, 0.3, 0, -0.11, 2.45));
  for (const x of [-0.7, 0.05]) out.push(box("cem", 0.42, 0.04, 0.62, x, -0.07, 0.68), box("lit4", 0.34, 0.03, 0.54, x, -0.09, 0.72), box("steel5D", 0.025, 0.02, 0.54, x, -0.11, 0.72), box("steel5D", 0.34, 0.02, 0.025, x, -0.11, 0.98));
  out.push(box("cem", 2.38, 0.14, 0.07, 0, -0.03, TOP - 0.08), box("base5", 2.38, 0.14, 0.18, 0, -0.03, 0));
  // the great flywheel in its slot, its rivets, its bearing
  const fy = -1.54, fz = 1.3, R = 1.15;
  out.push(box("steel5D", 1.5, 0.22, 0.03, 0, fy, 0.012));
  for (const d of [-0.16, 0.16]) out.push(box("base5", 1.6, 0.08, 0.24, 0, fy + d, 0), box("cem", 1.66, 0.1, 0.045, 0, fy + d, 0.23));
  out.push(...flywheel([0, fy, fz], R, 0.16, "y", "steel5D", "sig5", 8), rod([0, fy - 0.14, fz], [0, fy + 0.12, fz], 0.25, 0.25, "sig5B", 14), rod([0, fy - 0.17, fz], [0, fy - 0.13, fz], 0.11, 0.11, "brass5", 10));
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2; out.push(box("steel5C", 0.04, 0.025, 0.04, Math.cos(a) * R * 0.9, fy - 0.095, fz + Math.sin(a) * R * 0.9 - 0.02)); }
  for (const d of [-0.15, 0.15]) out.push(...[-1, 1].map((s) => beam("steel5B", [s * 0.46, fy + d, 0.22], [s * 0.05, fy + d, fz - 0.04], 0.1)), box("brass5B", 0.2, 0.07, 0.17, 0, fy + d, fz - 0.09), box("steel5B", 0.56, 0.06, 0.06, 0, fy + d, 0.6));
  // the cream boiler with black hoops, on brick feet, its brass dome, gauge and pipes
  const bx = 0.55, by = -0.62, bz = 0.84, r = 0.45;
  for (const y of [-0.96, -0.3]) out.push(box("red5B", 0.74, 0.2, 0.36, bx, y, 0), box("cem", 0.78, 0.23, 0.05, bx, y, 0.36), box("steel5", 0.56, 0.17, 0.1, bx, y, 0.39));
  out.push(...drum([bx, by, bz], 1.0, r, "y", "cemB", "steel5", "cem", 4), rod([bx, -1.17, bz], [bx, -1.23, bz], 0.17, 0.17, "steel5B", 12), rod([bx, -1.22, bz], [bx, -1.26, bz], 0.06, 0.06, "brass5", 8), ...embers(0.4, 0.3, rng).map((p) => moved([p], bx, -1.0, 0)[0]));
  out.push(...spun([[0.19, bz + r - 0.05], [0.19, bz + r + 0.14], [0.13, bz + r + 0.25], [0.01, bz + r + 0.3]], 12, (i) => i % 3 ? "brass5" : "brass5B", bx, by), cyl("brass5B", 0.22, 0.05, bx, by, bz + r + 0.1, 12), cyl("steel5", 0.04, 0.2, bx, -0.95, bz + r - 0.02, 6), cyl("sig5", 0.08, 0.05, bx, -0.95, bz + r + 0.18, 8));
  out.push(...pipes([[bx, -0.3, bz + r], [bx, -0.3, 1.82], [bx, -0.03, 1.82]], 0.075, "steel5C", "brass5"));
  // the cylinder on its block, the brass rod, the crank, the governor
  const cx = -0.6;
  out.push(box("base5", 0.46, 0.7, 0.3, cx, -0.55, 0), box("cem", 0.5, 0.74, 0.05, cx, -0.55, 0.3), box("steel5", 0.3, 0.56, 0.1, cx, -0.55, 0.34), ...drum([cx, -0.55, 0.6], 0.55, 0.2, "y", "brass5", "brass5B", "brass5B", 3));
  out.push(rod([cx, -0.84, 0.6], [cx, -1.12, 0.6], 0.04, 0.04, "steel5C", 8), box("steel5", 0.14, 0.12, 0.14, cx, -1.13, 0.53), box("steel5D", 0.1, 0.34, 0.5, cx, -1.02, 0), beam("brass5", [cx, -1.13, 0.6], [-0.4, -1.37, 1.04], 0.09));
  out.push(rod([0, fy, fz], [0, -1.36, fz], 0.07, 0.07, "steel5C", 10), beam("sig5B", [0, -1.4, fz], [-0.42, -1.4, 1.04], 0.1), rod([-0.4, -1.44, 1.04], [-0.4, -1.32, 1.04], 0.07, 0.07, "brass5", 10));
  out.push(cyl("steel5C", 0.03, 0.62, cx, -0.4, 0.76, 6), ...[-1, 1].flatMap((s) => [beam("steel5", [cx, -0.4, 1.34], [cx + s * 0.15, -0.4, 1.14], 0.025), rock("brass5", cx + s * 0.15, -0.4, 1.13, 0.065, 0.065, 0.065, () => 0.5, 0, 1)]), rock("brass5B", cx, -0.4, 1.39, 0.05, 0.05, 0.05, () => 0.5, 0, 1));
  // the thick black chimney through the roof
  const x = 0.8, y = 0.5;
  out.push(box("red5B", 0.68, 0.68, 0.72, x, y, TOP - 0.06), box("cem", 0.76, 0.76, 0.08, x, y, TOP + 0.66));
  out.push(...spun([[0.32, 2.34], [0.28, 3.1], [0.23, 3.96]], 10, (i, k) => (i + k) % 3 ? "tar5" : "steel5", x, y), ...[[0.325, 2.42], [0.295, 3.0], [0.265, 3.55]].flatMap(([q, v]) => spun([[q, v], [q, v + 0.09]], 10, () => "base5B", x, y)), ...spun([[0.23, 3.92], [0.33, 4.02], [0.33, 4.18], [0.21, 4.18]], 10, (_i, k) => ["base5", "base5B", "base5"][k], x, y), cyl("coal", 0.22, 0.02, x, y, 4.15, 10), ...steam(x, y, 4.3, 0.7, rng));
  return out;
}

// ---------- the rolling train: the violet roof on steel, two stands in line, the white-hot bar out of the furnace ----------
function rail(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(CRAFTS5.hall5, [0], 1.5)];
  out.push(box("gro5D", 2.44, 3.9, 0.012, 0, -0.5, 0), ...flags(-1.15, 1.15, -2.42, -0.6, 5, rng));
  // the saw-tooth roof on its steel columns
  out.push(...sawtooth(-H, H, -0.5, 1.5, TOP, 0.66, 2, "vio5"));
  for (const s of [-1, 1]) {
    const x = s * 1.15;
    for (const y of [-0.46, 0.5, 1.4]) out.push(box("base5", 0.17, 0.17, 0.16, x, y, 0), box("steel5", 0.1, 0.1, TOP - 0.01, x, y, 0.01), box("steel5B", 0.17, 0.17, 0.05, x, y, TOP - 0.19), beam("steel5", [x, y, TOP - 0.45], [x - s * 0.32, y, TOP - 0.04], 0.05), ...[-1, 1].map((d) => beam("steel5", [x, y, TOP - 0.45], [x, y + (y < -0.4 && d < 0 ? 0 : d * 0.3), TOP - 0.1], 0.045)));
    out.push(...girder("steel5B", [x, -0.5, TOP - 0.15], [x, 1.46, TOP - 0.15], 0.13));
  }
  out.push(box("steel5", 2.34, 0.08, 0.09, 0, -0.46, TOP - 0.09), box("vio5B", 2.46, 0.1, 0.07, 0, -0.55, TOP - 0.02));
  // the furnace wall and its glowing mouth
  const mx = -0.25;
  out.push(box("red5", 2 * H, 0.11, TOP, 0, 1.515, 0), box("base5", 2.42, 0.14, 0.18, 0, 1.51, 0), ...archFace("cem", 0.5, 0.7, 1.442, 0, mx), ...archFace("steel5D", 0.42, 0.7, 1.428, 0, mx), ...archFace("fire", 0.33, 0.68, 1.414, 0.2, mx), ...archFace("hot", 0.18, 0.64, 1.4, 0.4, mx));
  // the two stands: violet cheeks, the rolls, the red screws
  for (const y of [-1.3, 0.4]) {
    out.push(box("steel5D", 1.06, 0.64, 0.1, mx, y, 0));
    for (const e of [-0.37, 0.37]) out.push(box("vio5B", 0.22, 0.48, 1.36, mx + e, y, 0.08), box("vio5", 0.26, 0.54, 0.1, mx + e, y, 0.085), ...[-0.15, 0.15].map((a) => rod([mx + e - 0.125, y + a, 1.24], [mx + e + 0.125, y + a, 1.24], 0.035, 0.035, "steel5C", 6)), cyl("steel5C", 0.05, 0.16, mx + e, y, 1.6, 8), cyl("sig5", 0.13, 0.17, mx + e, y, 1.72, 10), cyl("sig5B", 0.16, 0.05, mx + e, y, 1.87, 10), box("sig5", 0.36, 0.05, 0.035, mx + e, y, 1.915));
    for (const z of [0.36, 0.8]) out.push(rod([mx - 0.3, y, z], [mx + 0.3, y, z], 0.17, 0.17, "vio5", 12), rod([mx - 0.52, y, z], [mx + 0.52, y, z], 0.06, 0.06, "steel5C", 8));
    out.push(box("vio5", 0.96, 0.56, 0.18, mx, y, 1.4), box("yel5", 0.98, 0.58, 0.05, mx, y, 1.43), box("vio5B", 1.0, 0.6, 0.045, mx, y, 1.575));
  }
  // the roller table and the bar, white-hot at the mouth, red at the end
  for (let i = 0; i < 17; i++) { const y = -2.36 + i * 0.23; if (Math.abs(y + 1.3) > 0.36 && Math.abs(y - 0.4) > 0.36) out.push(rod([mx - 0.23, y, 0.47], [mx + 0.23, y, 0.47], 0.055, 0.055, "steel5D", 8), ...[-0.24, 0.24].map((e) => box("steel5", 0.05, 0.07, 0.48, mx + e, y, 0))); }
  for (const [role, y0, y1] of [["fire", -2.4, -1.3], ["fireB", -1.3, 0.4], ["hot", 0.4, 1.44]] as [string, number, number][]) out.push(box(role, 0.2, y1 - y0, 0.11, mx, (y0 + y1) / 2, 0.52), box("hot", 0.08, y1 - y0 - 0.02, 0.02, mx, (y0 + y1) / 2, 0.63));
  // the wagon of finished rails on its way
  out.push(...rails(-2.45, 0.5, 0.85, "y"), ...turned(wagon(-1.4, -0.85, "vio5", 1.2), Q));
  for (let i = 0; i < 3; i++) out.push(box("zinc5C", 0.08, 1.32, 0.07, 0.73 + i * 0.12, -1.4, 0.412), ...(i < 2 ? [box("steel5C", 0.08, 1.32, 0.07, 0.79 + i * 0.12, -1.4, 0.48)] : []));
  // the low stacks of rails
  for (const y of [-2.12, -1.45, -0.8]) out.push(box("crate5D", 0.5, 0.1, 0.07, -1.1, y, 0));
  for (let i = 0; i < 4; i++) out.push(box("steel5B", 0.07, 1.62, 0.07, -1.29 + i * 0.125, -1.45, 0.07), box("zinc5C", 0.085, 1.6, 0.025, -1.29 + i * 0.125, -1.45, 0.138), ...(i < 3 ? [box("steel5C", 0.075, 1.5, 0.08, -1.228 + i * 0.125, -1.45, 0.162)] : []));
  // the two chimneys on the hall
  for (const [x, y, h, r] of [[0.8, 1.9, 2.25, 0.16], [0.3, 2.1, 1.7, 0.14]]) out.push(...stack(x, y, TOP - 0.05, h, r, true), ...steam(x, y, TOP + h, 0.5, rng));
  return out;
}

// ---------- the cupola: black and copper over the casting court, fed by its bridge from the hall roof ----------
function foundry(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(CRAFTS5.hall5, [0, 0], 0.5)];
  out.push(box("gro5D", 2.3, 2.9, 0.012, 0, -1.0, 0), ...flags(-1.1, 1.1, -1.15, 0.4, 5, rng));
  // the hall's front, its wide square mouth and the melt inside
  out.push(box("red5", 2 * H, 0.11, TOP, 0, 0.515, 0), box("base5", 2.42, 0.14, 0.18, 0, 0.51, 0), box("cem", 2.44, 0.16, 0.08, 0, 0.51, TOP - 0.06));
  const ox = -0.55;
  out.push(box("cem", 1.16, 0.04, 1.2, ox, 0.45, 0), box("steel5D", 1.0, 0.03, 1.1, ox, 0.425, 0.012), box("fire", 0.86, 0.02, 0.9, ox, 0.408, 0.03), box("fireB", 0.6, 0.02, 0.55, ox, 0.394, 0.04), box("hot", 0.34, 0.02, 0.28, ox, 0.38, 0.05), box("steel5", 1.24, 0.1, 0.1, ox, 0.44, 1.17));
  for (let i = 0; i < 5; i++) out.push(box("steel5D", 0.04, 0.02, 0.24, ox - 0.34 + i * 0.17, 0.385, 0.86));
  // the casting court: low walls with their coping, the piers
  for (const s of [-1, 1]) {
    const x = s * H;
    out.push(...lowWall(x, -2.18, -1.08, 0.55), ...lowWall(x, -0.8, 0.46, 0.55), ...pier(x, -2.31, 0.9, 0.26), ...pier(x, -0.94, 0.9, 0.26), ...ball(x, -2.31, 0.94, 0.09), ...ball(x, -0.94, 0.94, 0.09));
  }
  // the cupola on its square foot with the fire mouths
  const x = 0.3, y = -0.35;
  out.push(box("base5", 1.28, 1.28, 0.12, x, y, 0), box("red5", 1.16, 1.16, 0.6, x, y, 0.1), box("cem", 1.24, 1.24, 0.08, x, y, 0.68));
  for (const s of [0, 1, 3]) out.push(...onSide(s, x + [0, 0.58, 0, -0.58][s], y + [-0.58, 0, 0.58, 0][s], [box("cem", 0.56, 0.04, 0.46, 0, -0.005, 0.12), box("red5D", 0.46, 0.04, 0.4, 0, -0.018, 0.12), ...moved(embers(0.38, 0.36, rng), 0, -0.02, 0.13)]));
  out.push(...spun([[0.57, 0.74], [0.55, 2.94]], 14, (i, k) => (i + k) % 4 ? "steel5D" : "steel5", x, y), ...[0.82, 1.36, 1.9, 2.44].flatMap((z) => spun([[0.6, z], [0.6, z + 0.11]], 14, () => "ora5B", x, y)));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; for (const z of [1.12, 1.66, 2.2]) out.push(box("steel5C", 0.035, 0.035, 0.035, x + Math.cos(a) * 0.57, y + Math.sin(a) * 0.57, z, a)); }
  // the blast main round it
  out.push(...spun([[0.66, 1.02], [0.66, 1.16]], 14, () => "steel5B", x, y), ...spun([[0.66, 1.16], [0.54, 1.16]], 14, () => "steel5C", x, y), ...[2.6, 3.7, 5.8].flatMap((a) => [beam("steel5B", [x + Math.cos(a) * 0.64, y + Math.sin(a) * 0.64, 1.06], [x + Math.cos(a) * 0.57, y + Math.sin(a) * 0.57, 0.86], 0.08)]));
  // the wide crown, glowing
  out.push(...spun([[0.55, 2.92], [0.82, 3.14], [0.82, 3.38], [0.56, 3.38], [0.48, 3.24]], 14, (_i, k) => ["ora5B", "ora5", "ora5B", "fireB"][k], x, y), ...spun([[0.84, 3.16], [0.84, 3.23]], 14, () => "brass5B", x, y), cyl("fireB", 0.54, 0.02, x, y, 3.28, 14));
  out.push(rock("fire", x, y, 3.42, 0.38, 0.38, 0.2, rng, 0.25, 1), rock("hot", x - 0.08, y - 0.08, 3.56, 0.21, 0.21, 0.22, rng, 0.25, 1), rock("fireB", x + 0.14, y + 0.08, 3.62, 0.14, 0.14, 0.25, rng, 0.25, 1), ...steam(x + 0.1, y, 3.85, 0.45, rng));
  // the penthouse on the hall roof and the yellow charging bridge
  out.push(box("red5", 0.62, 0.56, 1.52, x, 1.02, TOP - 0.02), box("cem", 0.7, 0.64, 0.07, x, 1.02, 3.1), ...spun([[0.48, 3.17], [0.01, 3.48]], 4, (i) => i % 2 ? "steel5" : "steel5B", x, 1.02, Q / 2), box("steel5D", 0.34, 0.03, 0.4, x, 0.73, 2.72), box("cem", 0.42, 0.02, 0.05, x, 0.72, 3.12 - 0.07));
  for (const s of [1, 3]) out.push(...onSide(s, x + (s === 1 ? 0.31 : -0.31), 1.02, [box("cem", 0.28, 0.03, 0.34, 0, -0.005, 2.56), box("lit4", 0.2, 0.03, 0.26, 0, -0.018, 2.6)]));
  out.push(box("yel5B", 0.37, 0.62, 0.07, x, 0.45, 2.68), ...[-0.17, 0.17].flatMap((d) => [...girder("yel5", [x + d, 0.14, 2.77], [x + d, 0.76, 2.77], 0.24, 0.04), beam("yel5B", [x + d, 0.76, 2.3], [x + d, 0.3, 2.7], 0.05)]));
  out.push(box("steel5B", 0.22, 0.24, 0.16, x, 0.5, 2.79), rock("coal", x, 0.5, 2.98, 0.11, 0.12, 0.06, rng, 0.2, 0), ...vent(-0.72, 1.9, TOP + 0.4), ...vent(0.85, 2.18, TOP + 0.2));
  // the sand floor, the channel from the foot of the cupola, the moulds
  out.push(box("sandYB", 1.94, 1.22, 0.05, 0, -1.8, 0.004), box("steel5D", 0.2, 0.9, 0.08, x, -1.42, 0.02), box("fire", 0.1, 0.92, 0.03, x, -1.41, 0.085), box("hot", 0.035, 0.9, 0.012, x, -1.41, 0.112), box("steel5", 0.26, 0.1, 0.14, x, -0.99, 0.08), box("hot", 0.12, 0.08, 0.04, x, -1.01, 0.2));
  for (const [j, v] of [-2.18, -1.76, -1.36].entries()) for (const u of [-0.55, -0.1, 0.7]) {
    const hot = j === 2 ? "hot" : j ? "fire" : "rust";
    out.push(box("steel5D", 0.36, 0.3, 0.07, u, v, 0.04), box(hot, 0.26, 0.2, 0.02, u, v, 0.105));
  }
  for (const v of [-1.36, -1.76]) out.push(box("fireB", 0.6, 0.06, 0.03, x - 0.37, v, 0.058), box("fireB", 0.24, 0.06, 0.03, x + 0.2, v, 0.058));
  // the ladle on its trolley, the ingots
  const lx = -0.72, ly = -0.8;
  out.push(...rails(-1.08, -0.36, ly), box("steel5", 0.42, 0.36, 0.07, lx, ly, 0.14), ...[-0.14, 0.14].flatMap((a) => [-0.16, 0.16].map((b) => rod([lx + a, ly + b - 0.025, 0.12], [lx + a, ly + b + 0.025, 0.12], 0.07, 0.07, "steel5D", 10))));
  out.push(...spun([[0.15, 0.21], [0.22, 0.52], [0.24, 0.55]], 12, (i) => i % 3 ? "steel5" : "steel5B", lx, ly), cyl("fire", 0.2, 0.02, lx, ly, 0.52, 12), cyl("hot", 0.1, 0.02, lx, ly, 0.533, 9), rod([lx - 0.29, ly, 0.45], [lx + 0.29, ly, 0.45], 0.03, 0.03, "sig5", 6));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - k; i++) out.push(box((i + k) % 2 ? "steel5C" : "steel5B", 0.19, 0.42, 0.09, -0.98 + i * 0.22 + k * 0.11, -0.16, 0.012 + k * 0.095));
  return out;
}

export const CRAFTS5_STEAM_HEADS: Record<string, Model> = Object.fromEntries(Object.entries({ engine5: head(4, engine), rail5: head(5, rail), foundry5: head(5, foundry) }).map(([k, m]) => [k, dressed(m)]));
