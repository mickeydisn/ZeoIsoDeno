/**
 * Storage, ages 5 and 6: the goods trades as the end of a wing. The sorting market under the striped canvas of the
 * warehouse, the iron yard in its bare steel frame, the covered quay at the foot of the high-bay rack. Pure.
 */
import { gableY, head, hallRows } from "./headTools.ts";
import { DOCK5 } from "./store5Halls.ts";
import { roller, STORE5 } from "./store5.ts";
import { crate, flywheel } from "./crafts5Tools.ts";
import { beam, box, cyl, type Model, moved, type Primitive, Q, rock, rod, round, type Rng, sheet, slab, spun, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
const thin = (role: string, pts: Vec3[]): Primitive[] => { const s = sheet(role, pts, 0.02); return s ? [s] : []; };
/** The height of the warehouse's roof at x. */
const roof = (x: number): number => 2.5 - (Math.abs(x) * 0.7) / 1.2;
/** The brick end wall of the warehouse from y to y + 0.14, its stone foot, band and coping, and the monitor's glazed end. */
export function brickEnd(y: number): Primitive[] {
  const out: Primitive[] = [gableY("red5", 1.2, y, y + 0.14, 1.815, 2.515), box("base5", 2.46, 0.17, 0.12, 0, y + 0.065, 0)];
  for (const s of [-1, 1]) out.push(beam("cem", [s * 1.27, y + 0.02, 1.8], [0, y + 0.02, 2.545], 0.08), box("red5B", 0.16, 0.19, 1.8, s * 1.13, y + 0.06, 0.012), box("cem", 0.22, 0.23, 0.07, s * 1.13, y + 0.06, 1.8));
  out.push(box("sky5", 0.46, 0.04, 0.428, 0, y + 0.03, 2.385), ...[-0.23, 0, 0.23].map((x) => box("steel5", 0.035, 0.06, 0.43, x, y + 0.028, 2.383)), box("zinc5D", 0.56, 0.16, 0.06, 0, y + 0.07, 2.812));
  return out;
}

// ---------- sort5: the warehouse goes on as a striped market bay ----------
/** A basket or a crate of one kind of goods, its foot at z. */
function goods(kind: number, x: number, y: number, z: number, rng: Rng): Primitive[] {
  const tray = kind % 2 ? [box("crate5", 0.3, 0.32, 0.09, x, y, z), box("crate5D", 0.32, 0.34, 0.022, x, y, z + 0.05)] : [cyl("crate5B", 0.13, 0.09, x, y, z, 10, 0.165), cyl("crate5D", 0.17, 0.022, x, y, z + 0.075, 10)];
  const spots: [number, number][] = [[-0.07, -0.07], [0.07, -0.07], [0, 0], [-0.07, 0.07], [0.07, 0.07]];
  const top = z + 0.09;
  return [...tray, ...spots.flatMap(([a, b], i): Primitive[] => {
    const u = x + a, v = y + b, up = i === 2 ? 0.05 : 0;
    if (kind === 0) return [ball(["sig5", "yel5"][i % 2], u, v, top + 0.03 + up, 0.048)];
    if (kind === 1) return [cyl(["lit4", "sig5", "cem"][i % 3], 0.042, 0.07 + up, u, v, top, 7), ball("brass5", u, v, top + 0.085 + up, 0.022)];
    if (kind === 2) return [cyl(["gre6", "sky5", "brass5"][i % 3], 0.033, 0.12 + up, u, v, top, 7), cyl("crate5D", 0.014, 0.05, u, v, top + 0.12 + up, 5)];
    if (kind === 3) return spun([[0.04, top], [0.05, top + 0.08 + up], [0, top + 0.16 + up]], 5, () => i % 2 ? "sky5" : "cem", u, v, rng());
    return [ball(["ora5", "gre5"][i % 2], u, v, top + 0.03 + up, 0.05)];
  })];
}
/** Hanging scales under the beam at z: their rod, their arm of brass, two pans. */
const scales = (x: number, y: number, z: number): Primitive[] => [rod([x, y, z], [x, y, z - 0.3], 0.008, 0.008, "steel5D", 4), ball("brass5", x, y, z - 0.3, 0.035), beam("brass5", [x - 0.17, y, z - 0.3], [x + 0.17, y, z - 0.3], 0.028),
  ...[-1, 1].flatMap((s) => [rod([x + s * 0.16, y, z - 0.3], [x + s * 0.16, y, z - 0.5], 0.006, 0.006, "steel5D", 4), cyl("brass5B", 0.09, 0.03, x + s * 0.16, y, z - 0.53, 10, 0.11)])];
function sort(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(DOCK5, [1, 0], 0.5, "Line", rng), ...brickEnd(0.5), ...roller(0, 0.49, 0.9, 1.25, 0.012)];
  // the floor of the market: flags and the aisle's runner
  out.push(box("base5", 2.44, 2.8, 0.016, 0, -0.9, 0), ...Array.from({ length: 9 }, (_, i) => box(i % 2 ? "cem" : "cemB", 0.48, 0.28, 0.012, 0, -2.14 + i * 0.3, 0.012)));
  // the canvas: stripes of red and white from the ridge to the eaves, the scallops of its edges
  const n = 11, w = 2.8 / n;
  for (let i = 0; i < n; i++) {
    const a = -2.3 + i * w, b = a + w, role = i % 2 ? "paper" : "sig5";
    for (const s of [-1, 1]) {
      out.push(...thin(role, [[0, a, 2.5], [s * 1.3, a, roof(1.3)], [s * 1.3, b, roof(1.3)], [0, b, 2.5]]));
      out.push(box(role, 0.025, w * 0.94, 0.08, s * 1.3, a + w / 2, roof(1.3) - 0.09), box(role, 0.024, w * 0.55, 0.05, s * 1.3, a + w / 2, roof(1.3) - 0.135));
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = -1.3 + i * 0.26, c = a + 0.13, role = i % 2 ? "paper" : "sig5", za = roof(a) - 0.015, zb = roof(a + 0.26) - 0.015;
    out.push(...thin(role, [[a, -2.31, za - 0.13], [a + 0.26, -2.31, zb - 0.13], [a + 0.26, -2.31, zb], [a, -2.31, za]]), box(role, 0.15, 0.02, 0.07, c, -2.31, roof(c) - 0.21));
  }
  out.push(beam("crate5D", [0, -2.32, 2.53], [0, 0.5, 2.53], 0.06), ...[-2.3, -1.6].map((y) => ball("brass5", 0, y, 2.6, 0.05)));
  // the dark timber: posts, wall plates, tie beams, braces
  const ys = [-2.22, -1.32, -0.42, 0.44];
  for (const s of [-1, 1]) {
    out.push(beam("crate5D", [s * 1.15, -2.28, 1.76], [s * 1.15, 0.5, 1.76], 0.08));
    for (const y of ys) out.push(box("base5", 0.15, 0.15, 0.1, s * 1.15, y, 0), box("crate5D", 0.085, 0.085, 1.76, s * 1.15, y, 0.012), beam("crate5D", [s * 1.15, y, 1.4], [s * 0.82, y, 1.76], 0.045));
  }
  for (const y of ys.slice(0, 3)) out.push(beam("crate5D", [-1.15, y, 1.75], [1.15, y, 1.75], 0.065), beam("crate5D", [0, y, 1.75], [0, y, 2.47], 0.05));
  // the two long tiers of stalls, the higher one behind as seen from the west
  const tier = (x: number, h: number, shift: number) => {
    out.push(box("crate5D", 0.34, 2.36, h - 0.06, x, -0.93, 0.012), box("crate5", 0.4, 2.42, 0.05, x, -0.93, h - 0.048));
    for (let i = 0; i < 6; i++) out.push(...goods((i + shift) % 5, x, -1.93 + i * 0.4, h, rng), box("crate5B", 0.352, 0.035, h - 0.08, x, -2.02 + i * 0.4, 0.014));
  };
  tier(-0.89, 0.34, 0), tier(-0.47, 0.6, 2), tier(0.47, 0.34, 3), tier(0.89, 0.6, 1);
  for (const y of [-1.32, -0.42]) for (const x of [-0.66, 0.66]) out.push(...scales(x, y, 1.73));
  out.push(...scales(-0.66, -2.22, 1.73), ...scales(0.66, -2.22, 1.73));
  // the clock of brass on the front gable
  const Y = -2.33, Z = 2.06;
  out.push(rod([0, Y + 0.06, Z], [0, Y - 0.04, Z], 0.3, 0.3, "brass5", 18), rod([0, Y - 0.03, Z], [0, Y - 0.06, Z], 0.23, 0.23, "paper", 18), beam("steel5D", [0, Y - 0.075, Z], [0, Y - 0.075, Z + 0.18], 0.025), beam("steel5D", [0, Y - 0.075, Z], [0.13, Y - 0.075, Z - 0.05], 0.03), ball("sig5", 0, Y - 0.08, Z, 0.03),
    ...Array.from({ length: 12 }, (_, i) => box("crate5D", 0.022, 0.014, 0.035, Math.cos((i / 12) * 4 * Q) * 0.19, Y - 0.064, Z + Math.sin((i / 12) * 4 * Q) * 0.19 - 0.018)));
  // the great balance on its mast over the ridge: the sign seen from afar
  out.push(rod([0, -0.9, 2.45], [0, -0.9, 3.28], 0.035, 0.025, "crate5D", 6), beam("brass5", [-0.46, -0.9, 3.2], [0.46, -0.9, 3.2], 0.05), ball("brass5B", 0, -0.9, 3.34, 0.07),
    ...[-1, 1].flatMap((s) => [...[-0.12, 0.12].map((d) => rod([s * 0.44, -0.9, 3.2], [s * 0.44 + d, -0.9, 2.9], 0.008, 0.008, "steel5D", 4)), cyl("brass5", 0.11, 0.05, s * 0.44, -0.9, 2.86, 12, 0.17)]));
  // the wooden sorting wheel by the front west post, its chute and its basket
  out.push(...flywheel([-1.08, -2.37, 0.46], 0.3, 0.08, "y", "crate5D", "crate5B", 8), box("crate5D", 0.1, 0.08, 0.46, -1.08, -2.29, 0), box("brass5", 0.09, 0.03, 0.09, -1.08, -2.43, 0.415),
    beam("crate5", [-0.86, -2.3, 0.62], [-0.55, -2.3, 0.24], 0.1), ...goods(4, -0.52, -2.28, 0.012, rng), ...crate(1.0, -2.3, 0.012, 0.26), ...crate(0.68, -2.32, 0.012, 0.2));
  return out;
}

// ---------- iron5: the hall goes on as a bare frame of steel, the iron yard ----------
function iron(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(DOCK5, [0], 1, "Line", rng), ...brickEnd(1.0)];
  // the wide dark door, its frame and lintel
  out.push(box("cem", 1.34, 0.05, 1.38, 0, 0.995, 0), box("steel5D", 1.2, 0.05, 1.3, 0, 0.977, 0.012), box("och6", 1.4, 0.09, 0.08, 0, 0.975, 1.38), ...[-0.3, 0, 0.3].map((x) => box("steel5", 0.025, 0.02, 1.28, x, 0.947, 0.014)));
  // the sign over the end: a red wheel on its post
  out.push(box("steel5", 0.07, 0.07, 0.2, 0, 1.07, 2.86), ...flywheel([0, 1.07, 3.3], 0.3, 0.08, "y", "sig5", "och6", 6));
  // the ground: slag and two rails
  out.push(box("gro5D", 2.4, 2.94, 0.012, 0, -0.475, 0), ...[-0.22, 0.22].map((x) => box("steel5C", 0.035, 2.9, 0.022, x, -0.475, 0.012)));
  // the frame: columns, wall plates, four lattice trusses, purlins
  const ys = [-1.9, -0.95, 0, 0.95];
  for (const s of [-1, 1]) {
    out.push(beam("steel5", [s * 1.15, -1.95, 1.77], [s * 1.15, 1.0, 1.77], 0.085));
    for (const y of ys) out.push(box("base5", 0.19, 0.19, 0.1, s * 1.15, y, 0), box("steel5", 0.09, 0.09, 1.8, s * 1.15, y, 0), box("steel5C", 0.14, 0.14, 0.04, s * 1.15, y, 0.1), beam("steel5", [s * 1.15, y, 1.45], [s * 0.85, y, 1.77], 0.04));
    for (const x of [0.04, 0.6, 1.14]) out.push(beam("steel5C", [s * x, -1.95, roof(x) - 0.012], [s * x, 1.0, roof(x) - 0.012], 0.04));
  }
  for (const y of ys) {
    out.push(beam("steel5", [-1.2, y, 1.79], [1.2, y, 1.79], 0.055), beam("steel5", [0, y, 1.79], [0, y, 2.45], 0.045));
    for (const s of [-1, 1]) out.push(beam("steel5", [s * 1.2, y, 1.77], [0, y, 2.45], 0.06), beam("steel5C", [s * 0.8, y, 1.79], [s * 0.8, y, roof(0.8) - 0.04], 0.03), beam("steel5C", [s * 0.4, y, 1.79], [s * 0.4, y, roof(0.4) - 0.04], 0.03),
      beam("steel5C", [s * 0.8, y, 1.79], [s * 0.4, y, roof(0.4) - 0.05], 0.03), beam("steel5C", [s * 0.4, y, 1.79], [0, y, 2.4], 0.03));
  }
  // zinc on the east slope of the two rear fields only
  for (let i = 0; i < 8; i++) {
    const a = -0.95 + i * 0.244, b = a + 0.238;
    out.push(...thin(i % 2 ? "zinc5C" : "zinc5", [[0, a, 2.525], [1.27, a, roof(1.27) + 0.025], [1.27, b, roof(1.27) + 0.025], [0, b, 2.525]]));
  }
  // the rack of pipes and bars on the east side, their ends to the front
  for (const y of [-1.2, -0.2, 0.75]) out.push(box("och6", 0.06, 0.07, 1.35, 0.46, y, 0), box("och6", 0.06, 0.07, 1.35, 1.02, y, 0), ...[0.14, 0.52, 0.9, 1.27].map((z) => box("och6B", 0.62, 0.07, 0.05, 0.74, y, z)));
  [0.19, 0.57, 0.95].forEach((z, k) => {
    for (let i = 0; i < 4; i++) {
      const x = 0.56 + i * 0.12, role = ["teal5", "gro5C", "red5", "sig5"][(i + k) % 4], y0 = -1.45 + ((i * 7 + k * 3) % 4) * 0.05;
      out.push(rod([x, y0, z + 0.05], [x, 0.92, z + 0.05], 0.052, 0.052, role, 8), rod([x, y0 - 0.02, z + 0.05], [x, y0 + 0.01, z + 0.05], 0.03, 0.03, k === 1 ? "steel5D" : "sig5", 8));
    }
  });
  // the travelling crab on its beam under the ridge, its bundle of red bars
  const CY = -0.85;
  out.push(box("yel5B", 0.11, 2.9, 0.11, 0, -0.475, 1.65), box("yel5", 0.15, 2.9, 0.03, 0, -0.475, 1.635), ...ys.map((y) => box("steel5", 0.06, 0.06, 0.08, 0, y, 1.74)));
  out.push(box("sig5", 0.36, 0.36, 0.17, 0, CY, 1.47), box("och6", 0.38, 0.38, 0.045, 0, CY, 1.515), cyl("steel5D", 0.07, 0.06, 0, CY, 1.42, 8), ...flywheel([-0.21, CY, 1.55], 0.11, 0.04, "x", "och6", "steel5", 4));
  for (const s of [-1, 1]) out.push(rod([0, CY, 1.44], [0, CY + s * 0.34, 1.21], 0.011, 0.011, "steel5D", 4), box("och6", 0.3, 0.05, 0.2, 0, CY + s * 0.34, 1.02));
  for (const [x, z] of [[-0.09, 1.07], [0, 1.07], [0.09, 1.07], [-0.045, 1.15], [0.045, 1.15]]) out.push(rod([x, CY - 0.6, z], [x, CY + 0.6, z], 0.042, 0.042, "sig5", 7), rod([x, CY - 0.615, z], [x, CY - 0.59, z], 0.024, 0.024, "steel5D", 6));
  // low on the west: the roller table and its hot bar, the stacks of beams
  for (let i = 0; i < 7; i++) out.push(rod([-0.98, -1.68 + i * 0.25, 0.24], [-0.5, -1.68 + i * 0.25, 0.24], 0.065, 0.065, "steel5D", 9));
  for (const x of [-0.96, -0.52]) out.push(box("steel5", 0.05, 1.72, 0.14, x, -0.93, 0.08), ...[-1.7, -0.93, -0.16].map((y) => box("steel5", 0.08, 0.08, 0.09, x, y, 0)));
  out.push(box("fire", 0.11, 1.3, 0.08, -0.74, -0.95, 0.305), box("hot", 0.07, 0.34, 0.02, -0.74, -1.3, 0.386), box("fireB", 0.115, 0.18, 0.085, -0.74, -1.69, 0.303));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - (k === 2 ? 1 : 0); i++) {
    const x = -0.95 + i * 0.2 + (k === 2 ? 0.1 : 0), z = k * 0.09;
    out.push(box("steel5B", 0.15, 0.8, 0.022, x, 0.48, z), box("steel5", 0.04, 0.8, 0.05, x, 0.48, z + 0.02), box("steel5C", 0.15, 0.8, 0.022, x, 0.48, z + 0.068));
  }
  // the great red shear wheel of hand by the front east column
  out.push(box("steel5", 0.4, 0.24, 0.32, 0.82, -1.68, 0), box("steel5D", 0.3, 0.1, 0.12, 0.56, -1.68, 0.32), beam("steel5C", [0.45, -1.7, 0.48], [0.9, -1.7, 0.6], 0.07),
    ...flywheel([0.9, -1.85, 0.52], 0.34, 0.08, "y", "sig5", "sig5B", 6), rod([0.9, -1.92, 0.52], [0.9, -1.78, 0.52], 0.06, 0.06, "brass5", 8), ball("brass5", 1.1, -1.9, 0.72, 0.05), ...crate(-0.92, -1.86, 0, 0.18));
  return out;
}

// ---------- freight6: the covered quay at the foot of the high-bay rack ----------
const wheel = (x: number, y: number, z: number, r: number): Primitive[] => [-1, 1].flatMap((s) => [rod([x, y + s * 0.23, z], [x, y + s * 0.31, z], r, r, "nav6", 12), rod([x, y + s * 0.31, z], [x, y + s * 0.33, z], r * 0.45, r * 0.45, "chr6", 8)]);
/** A container along x, its ribs and doors. */
const cargo = (x: number, l: number, role: string): Primitive[] => [box(role, l, 0.44, 0.38, x, 0, 0.43), box("nav6", l + 0.02, 0.46, 0.03, x, 0, 0.43), box("shell6C", l + 0.02, 0.46, 0.035, x, 0, 0.79), ...Array.from({ length: Math.round(l / 0.13) - 1 }, (_, i) => box("chr6", 0.022, 0.465, 0.29, x - l / 2 + 0.13 * (i + 1), 0, 0.48))];
/** A flat wagon and its containers, along x. */
const flat = (l: number, roles: string[]): Primitive[] => [box("nav6", l, 0.48, 0.1, 0, 0, 0.27), box("och6", l + 0.03, 0.5, 0.05, 0, 0, 0.37), ...[-l / 2 + 0.17, l / 2 - 0.17].flatMap((x) => wheel(x, 0, 0.21, 0.13)), ...roles.flatMap((r, i) => cargo((i - (roles.length - 1) / 2) * (l / roles.length), l / roles.length - 0.05, r))];
/** The shunter, its round nose to +x, centred. */
function engine(): Primitive[] {
  const P = (x0: number, x1: number, hw: number, r: number) => round([x0, x1, -hw, hw], [r, r, 0.08, 0.08]);
  const out: Primitive[] = [...wheel(0.55, 0, 0.21, 0.13), ...wheel(1.55, 0, 0.21, 0.13)];
  out.push(slab("nav6", P(0.2, 1.98, 0.26, 0.24), 0.24, 0.36), slab("och6", P(0.18, 2.1, 0.32, 0.31), 0.36, 0.64), slab("shell6C", P(0.17, 2.12, 0.33, 0.32), 0.64, 0.72), slab("gre6", P(0.18, 2.0, 0.31, 0.29), 0.72, 0.8));
  out.push(slab("glass6B", round([0.24, 1.14, -0.28, 0.28], 0.18), 0.8, 1.14), slab("shell6C", round([0.2, 1.18, -0.32, 0.32], 0.2), 1.14, 1.22), slab("gre6", round([0.3, 1.08, -0.25, 0.25], 0.16), 1.22, 1.28), ...[0.42, 0.7, 0.98].flatMap((x) => [-1, 1].map((s) => box("chr6", 0.035, 0.03, 0.34, x, s * 0.285, 0.8))));
  out.push(rod([2.08, 0, 0.52], [2.16, 0, 0.52], 0.11, 0.1, "chr6", 12), rod([2.14, 0, 0.52], [2.19, 0, 0.52], 0.07, 0.06, "lit6", 10), ball("amb6", 0.7, 0, 1.32, 0.055), box("gre6", 0.55, 0.02, 0.16, 1.55, -0.33, 0.43), box("shell6C", 0.2, 0.015, 0.05, 1.55, -0.347, 0.485));
  out.push(...[1.4, 1.55, 1.7].map((x) => box("nav6", 0.05, 0.4, 0.035, x, 0, 0.8)));
  return moved(out, -1.18, 0);
}
function freight(rng: Rng): Primitive[] {
  const out: Primitive[] = [...hallRows(STORE5.rack6, [0], 0.5, "End", rng), ...hallRows(STORE5.rack6, [0, 1], 1.5, "Line", rng)];
  // the track on the west, into the dark mouth of the tower's foot
  const X = -0.75;
  out.push(box("slab6D", 0.72, 3.94, 0.012, X, -1.47, 0), ...Array.from({ length: 16 }, (_, i) => box("wood6B", 0.66, 0.09, 0.025, X, -3.35 + i * 0.25, 0.012)), ...[-0.27, 0.27].map((d) => box("chr6B", 0.045, 3.94, 0.045, X + d, -1.47, 0.037)));
  out.push(box("nav6", 0.95, 0.04, 1.3, X, 0.5, 0.085), ...[-1, 1].map((s) => box("och6", 0.11, 0.24, 1.42, X + s * 0.52, 0.44, 0)), box("och6", 1.15, 0.26, 0.14, X, 0.43, 1.38), box("glow6", 0.7, 0.02, 0.04, X, 0.29, 1.43), box("shell6C", 1.2, 0.3, 0.04, X, 0.43, 1.52), ball("amb6", X, 0.29, 1.62, 0.055));
  // the engine in front, then the two flat wagons
  out.push(...moved(turned(engine(), 3 * Q), X, -2.42));
  out.push(...moved(turned(flat(0.86, ["gre6", "azu6"]), Q), X, -0.9), ...moved(turned(flat(0.7, ["red6"]), Q), X, 0.02), ...[-1.37, -0.38].map((y) => box("chr6", 0.06, 0.14, 0.05, X, y, 0.3)));
  // the platform: the rack's ochre and ivory plinth runs on
  out.push(box("shell6", 1.45, 3.95, 0.2, 0.475, -1.47, 0), box("och6", 1.49, 3.97, 0.04, 0.475, -1.47, 0.2), box("slab6C", 1.34, 3.86, 0.014, 0.475, -1.47, 0.238), box("glow6", 0.02, 3.7, 0.025, -0.27, -1.5, 0.09));
  // the barrel canopy on its two rows of ivory columns with green capitals
  for (const x of [0.04, 1.24]) {
    out.push(box("chr6B", 0.08, 3.6, 0.08, x, -1.12, 1.82));
    for (const y of [-2.8, -1.9, -1.0, -0.1]) out.push(cyl("gre6", 0.1, 0.1, x, y, 0.245, 10, 0.075), cyl("shell6C", 0.055, 1.42, x, y, 0.33, 10), cyl("gre6", 0.06, 0.12, x, y, 1.72, 10, 0.12));
  }
  out.push(...vault({ half: 0.68, z: 1.9, rise: 0.46, b0: -2.95, b1: 0.7, axis: "y", c: 0.65, role: "shell6", rib: "och6", stripe: "glass6", ribs: 5 }));
  // crates and parcels, the small lift truck
  out.push(...crate(0.95, -2.6, 0.25, 0.36), ...crate(0.95, -2.18, 0.25, 0.32), ...crate(0.95, -2.6, 0.54, 0.24, 0.2, 0.2), ...crate(0.45, -2.75, 0.25, 0.24), ...crate(0.95, -0.35, 0.25, 0.34), ...crate(0.95, 0.05, 0.25, 0.3), ...crate(0.95, -0.15, 0.52, 0.26));
  for (const [x, y, s, role] of [[0.3, -2.3, 0.2, "cor6"], [0.3, -0.2, 0.22, "min6"], [0.52, 0.1, 0.18, "azu6"], [0.6, -3.15, 0.2, "min6"], [0.34, -3.05, 0.16, "cor6"]] as [number, number, number, string][]) out.push(box(role, s, s * 1.2, s * 0.8, x, y, 0.25), box("shell6C", s + 0.012, 0.035, s * 0.8 + 0.012, x, y, 0.25));
  const tx = 0.75, ty = -1.25;
  out.push(slab("och6", round([tx - 0.21, tx + 0.21, ty - 0.12, ty + 0.36], 0.14), 0.33, 0.56), cyl("shell6C", 0.15, 0.18, tx, ty + 0.14, 0.56, 12, 0.08), box("gre6", 0.2, 0.04, 0.09, tx, ty - 0.03, 0.6), ball("amb6", tx, ty + 0.14, 0.79, 0.05), box("nav6", 0.32, 0.06, 0.74, tx, ty - 0.15, 0.27),
    ...[-0.11, 0.11].map((d) => box("chr6", 0.05, 0.36, 0.03, tx + d, ty - 0.36, 0.34)), box("crate5", 0.3, 0.28, 0.26, tx, ty - 0.37, 0.37), box("och6B", 0.06, 0.29, 0.27, tx, ty - 0.37, 0.37), ...[-0.2, 0.2].flatMap((a) => [-0.04, 0.28].map((b) => rod([tx + a - 0.04, ty + b, 0.34], [tx + a + 0.04, ty + b, 0.34], 0.09, 0.09, "nav6", 10))));
  // the ochre clock column at the front east corner
  const cx = 1.1, cy = -3.25, face = (y: number, r: number, t: number, role: string) => rod([cx, y - t / 2, 2.34], [cx, y + t / 2, 2.34], r, r, role, 20);
  out.push(cyl("och6B", 0.19, 0.2, cx, cy, 0.25, 14), cyl("shell6", 0.11, 1.6, cx, cy, 0.45, 14), cyl("glow6", 0.13, 0.04, cx, cy, 1.7, 14), face(cy, 0.3, 0.24, "och6"), face(cy - 0.13, 0.24, 0.03, "shell6C"), face(cy + 0.13, 0.24, 0.03, "shell6C"),
    beam("nav6", [cx, cy - 0.155, 2.34], [cx, cy - 0.155, 2.53], 0.035), beam("nav6", [cx, cy - 0.155, 2.34], [cx + 0.13, cy - 0.155, 2.3], 0.035), cyl("gre6", 0.14, 0.12, cx, cy, 2.62, 12, 0.04), ball("amb6", cx, cy, 2.79, 0.05));
  // the signal arm on top of the tower
  const sx = 0.9, sy = 1.0;
  out.push(box("nav6", 0.24, 0.24, 0.1, sx, sy, 3.73), box("shell6C", 0.075, 0.075, 1.15, sx, sy, 3.8), beam("red6", [sx, sy - 0.05, 4.68], [sx - 0.72, sy - 0.05, 4.92], 0.12), box("shell6C", 0.09, 0.14, 0.13, sx - 0.5, sy - 0.05, 4.775), box("och6", 0.16, 0.14, 0.16, sx + 0.08, sy - 0.02, 4.55), ball("glow6", sx + 0.08, sy - 0.1, 4.63, 0.05), ball("amb6", sx, sy, 4.99, 0.06));
  return out;
}

export const STORE5_HEADS: Record<string, Model> = { sort5: head(5, sort), iron5: head(4, iron), freight6: head(7, freight) };
