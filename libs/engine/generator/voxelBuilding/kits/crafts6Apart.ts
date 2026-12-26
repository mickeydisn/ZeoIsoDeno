/**
 * Works of age 6 that stand apart: mill, cannery, sleeper yard, crystal house, ink works. Each is its single building of
 * before, its object grown large, set in the electric city. Pure.
 */
import { apron, beam, box, cable, coil, cyl, disc, dome, drum, lamp, type Model, moved, one, portal, type Primitive, rock, rod, roundHouse, type Rng, sheet, shellHouse, slab, spun, TAU, type Vec3 } from "./electricTools.ts";

/** A flat shape seen from both sides. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);

// ---------- mill ----------
/** A silo of coral enamel, its bands of ivory, its round dome, a slit of windows to the front. */
function silo(x: number, y: number, r: number, h: number): Primitive[] {
  const out: Primitive[] = [cyl("slab6D", r + 0.07, 0.1, x, y, 0, 18), cyl("shell6B", r + 0.03, 0.22, x, y, 0.1, 18), cyl("cor6", r, h - 0.32, x, y, 0.32, 18)];
  for (let z = 0.75; z < h - 0.2; z += 0.55) out.push(cyl("shell6C", r + 0.025, 0.09, x, y, z, 18));
  for (const a of [3.93, 0.79]) for (let z = 0.45; z < h - 0.3; z += 0.55) out.push(box("chr6", 0.04, 0.13, 0.24, x + Math.cos(a) * r, y + Math.sin(a) * r, z - 0.02, a), box("lit6", 0.04, 0.09, 0.2, x + Math.cos(a) * (r + 0.012), y + Math.sin(a) * (r + 0.012), z, a));
  return [...out, cyl("glow6", r + 0.035, 0.04, x, y, h - 0.04, 18), ...dome(x, y, h + 0.03, r, r * 0.8, ["cor6", "cor6B"], "shell6C", 8)];
}
function mill(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.92, 1.92], 0.7)];
  // the silos, to 7.5 at the back; the lift of glass between them, its car at 3.1
  out.push(...silo(-1.2, 0.55, 0.48, 4.6), ...silo(-0.35, 1.32, 0.48, 7.5), ...silo(0.8, 1.15, 0.48, 6.0), ...silo(1.32, 0.12, 0.44, 3.8));
  const [lx, ly] = [0.18, 0.38];
  out.push(cyl("shell6B", 0.36, 0.3, lx, ly, 0, 14), cyl("glass6", 0.25, 5.9, lx, ly, 0.3, 12), cyl("lit6", 0.262, 0.34, lx, ly, 3.1, 12), ...[1.2, 2.6, 4.0, 5.2].map((z) => cyl("cop6", 0.275, 0.05, lx, ly, z, 12)));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; out.push(rod([lx + Math.cos(a) * 0.27, ly + Math.sin(a) * 0.27, 0.3], [lx + Math.cos(a) * 0.27, ly + Math.sin(a) * 0.27, 6.2], 0.022, 0.022, "chr6", 5)); }
  out.push(cyl("shell6C", 0.34, 0.12, lx, ly, 6.2, 14), ...dome(lx, ly, 6.35, 0.28, 0.22, ["glass6C", "glass6"], "cop6", 12), ...portal(lx, ly - 0.34, 0.26, 0.42));
  // the sky pipe from the lift to each silo
  for (const [x, y, z] of [[-1.2, 0.55, 4.2], [-0.35, 1.32, 7.0], [0.8, 1.15, 5.5], [1.32, 0.12, 3.4]] as const) out.push(rod([lx, ly, 5.0], [x, y, z], 0.07, 0.07, "chr6", 9), rod([(lx + x) / 2, (ly + y) / 2, (5 + z) / 2], [lx + (x - lx) * 0.6, ly + (y - ly) * 0.6, 5 + (z - 5) * 0.6], 0.095, 0.095, "cop6", 9));
  // the great millstone on its bed, a second one rolling on it
  const [mx, my] = [-0.82, -0.9];
  out.push(cyl("shell6B", 0.84, 0.18, mx, my, 0, 18), cyl("glow6", 0.79, 0.03, mx, my, 0.18, 18), cyl("steel5C", 0.74, 0.2, mx, my, 0.21, 16), cyl("cem", 0.66, 0.03, mx, my, 0.41, 16), rod([mx, my, 0.4], [mx, my, 1.08], 0.06, 0.05, "cop6", 8), rod([mx, my, 0.85], [mx + 0.52, my - 0.2, 0.85], 0.04, 0.04, "chr6", 7));
  const s: Vec3 = [mx + 0.3, my - 0.115, 0.85], e: Vec3 = [mx + 0.48, my - 0.185, 0.85];
  out.push(rod(s, e, 0.43, 0.43, "steel5B", 16), rod([s[0] - 0.02, s[1] + 0.008, 0.85], s, 0.38, 0.38, "steel5C", 16), rod(e, [e[0] + 0.03, e[1] - 0.012, 0.85], 0.11, 0.11, "cop6", 10), cyl("cop6B", 0.09, 0.09, mx, my, 1.08, 10));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(beam("steel5", [mx + Math.cos(a) * 0.14, my + Math.sin(a) * 0.14, 0.45], [mx + Math.cos(a) * 0.63, my + Math.sin(a) * 0.63, 0.45], 0.025)); }
  // the sacks of flour
  for (const [x, y, z] of [[0.05, -1.55, 0], [0.33, -1.5, 0], [0.18, -1.3, 0], [0.19, -1.45, 0.27], [-1.72, -0.55, 0], [-1.68, -0.35, 0]] as const) out.push(rock("ivory", x, y, z + 0.16, 0.15, 0.13, 0.18, rng, 0.14, 1), box("cor6", 0.09, 0.09, 0.04, x, y, z + 0.31, 0.5));
  // the little round house of the miller
  out.push(...moved([...roundHouse(0, 0, 0.5, 1, "cor6"), ...portal(0, -0.53, 0.3, 0.46)], 1.15, -1.15), ...lamp(-1.72, -0.15, 1.0), ...lamp(1.75, -0.5, 1.0, -0.22));
  return out;
}

/** A tower of copper cylinders on a foot, rings of chrome, a cap of enamel and a lamp; `h` high. */
const autoTower = (x: number, y: number, h: number): Primitive[] => [cyl("nav6", 0.24, 0.14, x, y, 0, 12), cyl("cop6", 0.17, h - 0.1, x, y, 0.14, 12), ...[0.9, 1.7, 2.5, 3.3].map((z) => cyl("chr6B", 0.2, 0.06, x, y, z, 12)), cyl("cor6", 0.2, 0.25, x, y, h - 0.1, 12), rock("amb6", x, y, h + 0.2, 0.07, 0.07, 0.07, () => 0.5, 0, 1)];

// ---------- cannery ----------
/** A tin: chrome with its red label and rims. */
const tin = (x: number, y: number, z: number, r: number): Primitive[] => [cyl("chr6", r, r * 1.9, x, y, z, 9), cyl("red6", r * 1.07, r, x, y, z + r * 0.45, 9), cyl("shell6C", r * 0.75, 0.01, x, y, z + r * 1.9, 9)];
/** The giant open can: ribbed chrome, a red label, food in it and its lid tipped back. */
function bigCan(x: number, y: number, z: number, r: number, h: number): Primitive[] {
  const out: Primitive[] = [cyl("chr6", r, h, x, y, z, 20), cyl("red6", r + 0.018, h * 0.56, x, y, z + h * 0.22, 20), cyl("shell6C", r + 0.026, h * 0.2, x, y, z + h * 0.4, 20), cyl("gre6", r + 0.034, h * 0.07, x, y, z + h * 0.465, 20)];
  for (const t of [0, 0.1, 0.87, 0.97]) out.push(cyl("chr6B", r + 0.04, 0.035, x, y, z + h * t, 20));
  out.push(cyl("cor6B", r - 0.05, 0.015, x, y, z + h, 20));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * 0.68 * Math.sqrt((i + 0.5) / 9); out.push(rock(["gre6", "och6", "cor6"][i % 3], x + Math.cos(a) * d, y + Math.sin(a) * d, z + h + 0.03, 0.09, 0.09, 0.07, () => 0.5, 0, 0)); }
  const lid = (k: number, dy: number): Vec3[] => Array.from({ length: 14 }, (_, i): Vec3 => { const a = (i / 14) * TAU, u = (1 + Math.sin(a)) * r * k; return [x + Math.cos(a) * r * k, y + r + u * 0.45 + dy, z + h + u * 0.89]; });
  return [...out, ...leaf("chr6", lid(1, 0), 0.035), ...leaf("chr6B", lid(0.68, -0.045), 0.012)];
}
function cannery(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.6)];
  out.push(...shellHouse({ x: -0.65, y: 0.65, w: 2.2, d: 1.25, stripe: "gre6", rise: 0.8, doors: [0, 2] }));
  // the sign: a gigantic open can on a canopy over the door
  out.push(slab("gre6", disc(0.55, -0.65, -0.1), 0.78, 0.86), slab("shell6C", disc(0.5, -0.65, -0.1), 0.86, 0.9), ...[-1.1, -0.2].map((x) => rod([x, -0.3, 0], [x, -0.3, 0.8], 0.035, 0.035, "chr6", 7)), ...bigCan(-0.65, -0.1, 0.9, 0.43, 0.9));
  // the autoclave: a drum on its saddles, a round door with its wheel
  const [ax, az] = [1.28, 0.6];
  for (const y of [-0.05, 0.85]) out.push(box("shell6B", 0.8, 0.18, 0.34, ax, y, 0));
  out.push(...drum([ax, 0.4, az], 1.45, 0.45, "y", "chr6", "cop6", "chr6B", 4), rod([ax, -0.44, az], [ax, -0.49, az], 0.34, 0.34, "gre6", 16), rod([ax, -0.49, az], [ax, -0.52, az], 0.22, 0.22, "lit6", 16));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; out.push(beam("cop6D", [ax - Math.cos(a) * 0.24, -0.55, az - Math.sin(a) * 0.24], [ax + Math.cos(a) * 0.24, -0.55, az + Math.sin(a) * 0.24], 0.035)); }
  out.push(...coil(ax, 0.7, az + 0.42, 0.13, 0.34), rod([ax, 0.15, az + 0.4], [ax, 0.15, 1.45], 0.06, 0.06, "cop6", 8), rod([ax, 0.15, 1.45], [0.4, 0.55, 1.45], 0.06, 0.06, "cop6", 8), rock("amb6", ax, 0.15, 1.52, 0.08, 0.08, 0.08, rng, 0, 1));
  // the turning table with its cans
  const [tx, ty] = [0.55, -0.82];
  out.push(cyl("nav6", 0.22, 0.28, tx, ty, 0, 12), cyl("glow6", 0.48, 0.03, tx, ty, 0.28, 20), cyl("chr6", 0.55, 0.07, tx, ty, 0.31, 20), cyl("gre6", 0.14, 0.2, tx, ty, 0.38, 10), rock("glow6", tx, ty, 0.64, 0.07, 0.07, 0.07, rng, 0, 1));
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; out.push(...tin(tx + Math.cos(a) * 0.39, ty + Math.sin(a) * 0.39, 0.38, 0.085)); }
  // the cans ready: a belt and a pyramid
  out.push(box("nav6", 0.95, 0.24, 0.16, -1.2, -0.75, 0), box("chr6", 0.99, 0.28, 0.03, -1.2, -0.75, 0.16));
  for (let i = 0; i < 5; i++) out.push(...tin(-1.58 + i * 0.19, -0.75, 0.19, 0.07));
  for (const [x, z] of [[-1.5, 0], [-1.28, 0], [-1.06, 0], [-1.39, 0.2], [-1.17, 0.2], [-1.28, 0.4]] as const) out.push(...tin(x, -1.15, z + 0.02, 0.105));
  out.push(...lamp(1.7, -1.15, 0.95, -0.22), box("gre6", 0.36, 0.36, 0.25, -0.15, -1.1, 0, 0.3), ...tin(-0.15, -1.1, 0.25, 0.09));
  // a tall autoclave tower at the back right, 4 high
  out.push(...autoTower(1.8, 1.24, 4));
  return out;
}

// ---------- sleeper yard ----------
/** A layer of sleepers, lying along x or y. */
const sleepers = (x: number, y: number, z: number, n: number, along: "x" | "y", l = 0.66): Primitive[] => Array.from({ length: n }, (_, i) => {
  const o = (i - (n - 1) / 2) * 0.14, [a, b] = along === "x" ? [x, y + o] : [x + o, y], size = (m: number, t: number): [number, number] => along === "x" ? [m, t] : [t, m];
  return [box(i % 2 ? "wood6" : "cop6C", ...size(l, 0.12), 0.09, a, b, z), box("wood6B", ...size(l + 0.02, 0.05), 0.05, a, b, z + 0.02)];
}).flat();
function sleeper(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.92, 1.92, -1.42, 1.42], 0.55)];
  // the long pressure cylinder, its round door swung open
  const [cy, cz] = [0.45, 0.72];
  for (const x of [0.05, 0.8, 1.5]) out.push(box("shell6B", 0.2, 0.95, 0.36, x, cy, 0));
  out.push(...drum([0.75, cy, cz], 1.8, 0.58, "x", "nav6", "chr6", "nav6B", 5), rod([-0.2, cy, cz], [-0.14, cy, cz], 0.62, 0.62, "cop6", 18), rod([-0.215, cy, cz], [-0.2, cy, cz], 0.5, 0.5, "amb6", 18), rod([-0.23, cy, cz], [-0.215, cy, cz], 0.4, 0.4, "cop6D", 18));
  const door: Vec3 = [-0.28, cy - 0.93, cz];
  out.push(rod(door, [door[0] - 0.09, door[1], cz], 0.46, 0.46, "nav6B", 18), rod([door[0] - 0.09, door[1], cz], [door[0] - 0.13, door[1], cz], 0.32, 0.32, "chr6", 18), rod([door[0] - 0.13, door[1], cz], [door[0] - 0.16, door[1], cz], 0.1, 0.1, "cor6", 10), box("shell6B", 0.24, 0.3, 0.14, door[0] - 0.05, door[1], 0), rod([door[0] - 0.05, door[1], 0.1], [door[0] - 0.05, door[1], cz - 0.4], 0.07, 0.06, "chr6", 8), beam("chr6", [-0.2, cy - 0.55, cz], [door[0], door[1] + 0.4, cz], 0.08));
  out.push(box("glow6", 1.6, 0.04, 0.04, 0.8, cy - 0.6, cz - 0.02), ...coil(0.55, cy, cz + 0.53, 0.14, 0.32), ...coil(1.15, cy, cz + 0.53, 0.14, 0.32), ...cable([0.55, cy, cz + 0.87], [1.15, cy, cz + 0.87], 0.07));
  // the rails into it, the trolley with its load
  for (const d of [-0.2, 0.2]) out.push(box("chr6B", 1.75, 0.045, 0.06, -1.05, cy + d, 0.03));
  for (let x = -1.85; x < -0.25; x += 0.22) out.push(box("nav6", 0.09, 0.56, 0.025, x, cy, 0.02));
  out.push(box("cor6", 0.72, 0.48, 0.07, -0.95, cy, 0.17), ...[-1.2, -0.7].flatMap((x) => [-0.22, 0.22].map((d) => rod([x, cy + d - 0.03, 0.14], [x, cy + d + 0.03, 0.14], 0.1, 0.1, "nav6", 10))), ...sleepers(-0.95, cy, 0.24, 3, "x"), ...sleepers(-0.95, cy, 0.34, 3, "x"), ...sleepers(-0.95, cy, 0.44, 2, "x"));
  // the yellow crane, its curved arm, a sleeper on its hook
  const arm: Vec3[] = [[-1.62, 1.1, 1.3], [-1.56, 1.02, 1.78], [-1.38, 0.86, 2.06], [-1.12, 0.64, 2.15], [-0.9, 0.46, 2.05]];
  out.push(cyl("shell6B", 0.24, 0.16, -1.62, 1.1, 0, 12), cyl("och6B", 0.13, 1.15, -1.62, 1.1, 0.16, 10, 0.1), box("och6", 0.3, 0.3, 0.24, -1.62, 1.1, 1.24, -0.7), box("lit6", 0.32, 0.12, 0.1, -1.62, 1.1, 1.33, -0.7));
  for (let i = 0; i + 1 < arm.length; i++) out.push(beam("och6", arm[i], arm[i + 1], 0.12 - i * 0.012));
  out.push(rod([-0.9, 0.46, 2.05], [-0.9, 0.46, 1.2], 0.012, 0.012, "nav6", 4), box("cop6D", 0.07, 0.07, 0.1, -0.9, 0.46, 1.14), ...sleepers(-0.9, 0.46, 1.03, 1, "x"), rock("amb6", -0.9, 0.46, 2.14, 0.07, 0.07, 0.07, rng, 0, 1));
  // the neat stacks
  for (let i = 0; i < 4; i++) out.push(...sleepers(-1.2, -0.75, 0.03 + i * 0.095, 4, i % 2 ? "x" : "y", 0.58));
  for (let i = 0; i < 3; i++) out.push(...sleepers(-0.2, -0.9, 0.03 + i * 0.095, 4, "y", 0.7));
  // the little cabin
  out.push(...moved([...roundHouse(0, 0, 0.42, 1, "och6"), ...portal(0, -0.45, 0.28, 0.46)], 1.25, -0.8), ...lamp(0.45, -1.15, 1.0));
  return out;
}

// ---------- crystal house ----------
/** A crystal of six faces from its foot to its point. */
const crystal = (role: string, x: number, y: number, z: number, r: number, h: number, dx = 0, dy = 0): Primitive[] => {
  const m: Vec3 = [x + dx * 0.72, y + dy * 0.72, z + h * 0.72];
  return [rod([x, y, z], m, r * 0.82, r, role, 6), rod(m, [x + dx, y + dy, z + h], r, 0.012, `${role}^0.25`, 6)];
};
function crystals(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.42, 1.42, -1.42, 1.42], 0.8)], R = 1.16, Z = 0.34, H = 4.1;
  out.push(cyl("shell6B", R + 0.1, 0.22, 0, 0, 0, 20), cyl("brass5", R + 0.13, 0.08, 0, 0, 0.2, 20), cyl("soil6", R - 0.05, 0.05, 0, 0, 0.26, 20), cyl("glow6", 0.7, 0.04, 0, 0, 0.3, 18), cyl("slab6D", 0.64, 0.07, 0, 0, 0.3, 18));
  // the great crystals
  out.push(...crystal("tea6", 0.02, 0.06, Z, 0.27, 1.42), ...crystal("azu6", 0.38, -0.1, Z, 0.19, 1.05, 0.22, -0.06), ...crystal("ind6C", -0.36, 0.08, Z, 0.18, 0.98, -0.24, 0.04), ...crystal("glass6C", -0.12, -0.34, Z, 0.15, 0.72, -0.1, -0.2), ...crystal("azu6", 0.14, 0.45, Z, 0.17, 1.12, 0.06, 0.2), ...crystal("tea6", 0.34, -0.42, Z, 0.11, 0.55, 0.16, -0.16), ...crystal("ind6C", -0.46, -0.36, Z, 0.1, 0.45, -0.16, -0.1), ...crystal("glass6C", 0.5, 0.3, Z, 0.11, 0.66, 0.2, 0.14));
  // the ribs of the dome and its two rings
  const at = (i: number, t: number): Vec3 => { const a = (i / 10) * TAU + 0.16; return [Math.cos(a) * R * Math.cos(t * 1.5708), Math.sin(a) * R * Math.cos(t * 1.5708), 0.28 + H * Math.sin(t * 1.5708)]; };
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 7; j++) out.push(beam("chr6", at(i, (j / 7) * 0.9), at(i, ((j + 1) / 7) * 0.9), 0.045));
    for (const t of [0.3, 0.64, 0.9]) out.push(beam(t > 0.8 ? "brass5" : "chr6B", at(i, t), at(i + 1, t), t > 0.8 ? 0.06 : 0.03));
    // low panes at the back only, a high one here and there
    const a = (i / 10) * TAU + 0.47;
    if (Math.sin(a) + Math.cos(a) > -0.2) out.push(...leaf(i % 2 ? "glass6" : "glass6C", [at(i, 0), at(i + 1, 0), at(i + 1, 0.3), at(i, 0.3)], 0.012));
    if (i === 1 || i === 3) out.push(...leaf("glass6C", [at(i, 0.64), at(i + 1, 0.64), at(i + 1, 0.9), at(i, 0.9)], 0.012));
  }
  out.push(...dome(0, 0, 0.28 + H * 0.988, R * Math.cos(1.4137), 0.14, ["glass6C", "glass6"], "brass5", 10));
  // the small round porch
  out.push(slab("shell6C", disc(0.29, 0, -1.19), 0.5, 0.56), slab("tea6", disc(0.32, 0, -1.19), 0.54, 0.58), ...[-0.23, 0.23].map((x) => rod([x, -1.3, 0], [x, -1.3, 0.51], 0.03, 0.03, "brass5", 8)), ...portal(0, -1.23, 0.24, 0.34, "brass5"), rock("glow6", 0, -1.19, 0.63, 0.06, 0.06, 0.06, rng, 0, 1));
  for (const [x, y] of [[-1.2, -0.7], [-1.3, -0.42], [1.15, -0.95]] as const) out.push(cyl("shell6B", 0.11, 0.12, x, y, 0, 9), ...crystal(x > 0 ? "tea6" : "azu6", x, y, 0.1, 0.07, 0.34));
  return out;
}

// ---------- ink ----------
/** A small bottle of ink with its cork. */
const bottle = (x: number, y: number, k: number, role = "ind6"): Primitive[] => [cyl(role, 0.13 * k, 0.2 * k, x, y, 0.02, 10), cyl(role, 0.13 * k, 0.06 * k, x, y, 0.02 + 0.2 * k, 10, 0.05 * k), cyl("shell6C", 0.135 * k, 0.07 * k, x, y, 0.02 + 0.06 * k, 10), cyl("chr6", 0.055 * k, 0.07 * k, x, y, 0.02 + 0.26 * k, 8), cyl("wood6B", 0.045 * k, 0.05 * k, x, y, 0.02 + 0.33 * k, 8)];
function ink(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.42, 1.42, -1.42, 1.42], 0.7)];
  // the house: a bottle of indigo glass, its label all round with windows
  out.push(cyl("shell6B", 0.99, 0.16, 0, 0.1, 0, 22));
  out.push(...spun([[0.86, 0.14], [0.94, 0.28], [0.94, 1.08], [0.86, 1.26], [0.64, 1.42], [0.42, 1.5], [0.36, 1.56]], 20, (i, k) => (i + k) % 5 === 0 ? "ind6C" : i % 2 ? "ind6" : "ind6B", 0, 0.1));
  out.push(cyl("shell6C", 0.965, 0.52, 0, 0.1, 0.42, 20), cyl("cop6", 0.975, 0.045, 0, 0.1, 0.4, 20), cyl("cop6", 0.975, 0.045, 0, 0.1, 0.92, 20), cyl("glow6", 0.96, 0.035, 0, 0.1, 1.05, 20));
  for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * TAU, c = Math.cos(a) * 0.958, s = Math.sin(a) * 0.958; if (i < 13 || i > 16) out.push(box("chr6", 0.025, 0.21, 0.34, c, 0.1 + s, 0.51, a), box(i % 3 ? "glass6B" : "lit6", 0.035, 0.16, 0.3, c, 0.1 + s, 0.53, a)); }
  out.push(...portal(0, -0.92, 0.42, 0.72));
  // the collar, the neck open on the ink
  out.push(cyl("shell6C", 0.48, 0.14, 0, 0.1, 1.54, 18), cyl("ind6", 0.36, 0.22, 0, 0.1, 1.68, 18), cyl("shell6C", 0.45, 0.1, 0, 0.1, 1.9, 18), cyl("ind6B", 0.37, 0.012, 0, 0.1, 2, 18), cyl("nav6", 0.24, 0.012, 0, 0.1, 2.008, 14));
  // the giant quill, slanted out of the ink, its broad vane to the front
  const q = (u: number, v: number): Vec3 => { const s = u * 0.62 + v * 0.707, up = u * 0.79 - v * 0.55; return [s * 0.9, 0.1 - s * 0.5, 1.98 + up * 1.3]; };
  out.push(rod(q(-0.05, 0), q(0.5, 0), 0.075, 0.05, "cop6", 8), rod(q(0.5, 0), q(1.5, 0), 0.035, 0.012, "cop6D", 6));
  const edge: [number, number][] = [[0.42, 0.06], [0.62, 0.27], [0.9, 0.35], [1.18, 0.31], [1.42, 0.19], [1.62, 0.01]];
  for (let i = 0; i + 1 < edge.length; i++) for (const k of [1, -0.8]) {
    const [u0, v0] = edge[i], [u1, v1] = edge[i + 1];
    out.push(...leaf(k > 0 ? "ice6" : "ice6B", [q(u0, 0), q(u0, v0 * k), q(u1, v1 * k), q(u1, 0)]));
  }
  out.push(rock("ind6", 0.32, -0.05, 2.06, 0.06, 0.06, 0.09, rng, 0, 1));
  // bottles and pots at the front, a tube of ink going round
  out.push(...bottle(-1.12, -0.55, 1.15), ...bottle(-1.17, -0.92, 0.9, "azu6"), ...bottle(-0.86, -1.14, 1), ...bottle(0.72, -1.1, 0.85, "azu6"), ...bottle(1.0, -0.9, 1.25));
  for (const [x, y] of [[-0.5, -1.2], [1.2, -0.5]] as const) out.push(cyl("cop6", 0.14, 0.15, x, y, 0, 10, 0.17), cyl("nav6", 0.14, 0.012, x, y, 0.15, 10));
  out.push(rod([0.9, 0.35, 0.3], [1.22, 0.55, 0.3], 0.06, 0.06, "cop6", 8), ...drum([1.2, 0.6, 0.45], 0.45, 0.19, "y", "chr6", "cop6", "chr6B", 3), box("shell6B", 0.3, 0.4, 0.28, 1.2, 0.6, 0), ...lamp(-1.1, 0.75, 1.15, 0.2));
  return out;
}

export const CRAFTS6_APART: Record<string, Model> = { mill6: one(4, 4, mill), cannery6: one(4, 3, cannery), sleeper6: one(4, 3, sleeper), crystal6: one(3, 3, crystals), ink6: one(3, 3, ink) };
