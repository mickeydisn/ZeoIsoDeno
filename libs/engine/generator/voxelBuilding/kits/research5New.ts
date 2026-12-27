/**
 * Research, age 6 pieces: each keeps the object of its single building, big and in front, in shells of ivory with
 * ribbons of glass and lines of light. Indigo enamel and brass on every piece. Pure.
 */
import { floorRect, floorRound } from "./research5Halls.ts";
import { apron, beam, box, bush, cable, coil, curve, cyl, disc, dome, drawn, insulator, lamp, type Model, moved, neck6, one, planter, portal, type Primitive, Q, ribbon, rock, rod, round, roundHouse, type Rng, sheet, shellHouse, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A lattice mast of square section at x, y: legs of r0 at its foot narrowing to r1 at its top, H high, in `levels` panels. */
const lattice = (x: number, y: number, H: number, r0: number, r1: number, levels: number, role: (k: number) => string): Primitive[] => {
  const wz = (z: number) => r0 + ((r1 - r0) * z) / H, c = (z: number, i: number): Vec3 => [x + [-1, 1, 1, -1][i % 4] * wz(z), y + [-1, -1, 1, 1][i % 4] * wz(z), z], out: Primitive[] = [];
  for (let k = 0; k < levels; k++) {
    const z = (k * H) / levels, t = ((k + 1) * H) / levels, ro = role(k);
    for (let i = 0; i < 4; i++) out.push(beam(ro, c(z, i), c(t, i), 0.05), beam(ro, c(t, i), c(t, i + 1), 0.03), beam(ro, c(z, i), c(t, i + 1), 0.024));
  }
  return out;
};
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));
const face = (role: string, pts: Vec3[], t = 0.02): Primitive[] => { const s = sheet(role, pts, t); return s ? [s] : []; };
const ground = (w: number, d: number, r = 0.55): Primitive[] => apron([-w / 2 + 0.04, w / 2 - 0.04, -d / 2 + 0.04, d / 2 - 0.04], r, "slab6", "brass5");
/** A ring about an upright axis, as straight pieces. */
const ring = (role: string, x: number, y: number, z: number, r: number, w: number, n = 20): Primitive[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; return beam(role, [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], w); });

// ---------- wire6: the telegraph office, its great morse key and paper tape ----------
function wire(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 3)];
  // the desk of the key: indigo, rounded, with its line of brass
  out.push(slab("nav6", round([-1.82, -0.12, -1.3, -0.3], 0.3), 0, 0.1), slab("ind6", round([-1.76, -0.18, -1.24, -0.36], 0.28), 0.1, 0.42), slab("brass5", round([-1.76, -0.18, -1.24, -0.36], 0.28, 0.02), 0.36, 0.4), slab("shell6C", round([-1.72, -0.22, -1.2, -0.4], 0.24), 0.42, 0.5));
  // the huge key: its lever on two ears, the black knob, the spring and the contacts
  const Y = -0.8;
  for (const s of [-1, 1]) out.push(drawn("brass5B", [[-0.82, 0.5], [-0.5, 0.5], [-0.58, 0.92], [-0.74, 0.92]], "y", Y + s * 0.2 - 0.04, Y + s * 0.2 + 0.04), rod([-0.66, Y + s * 0.25, 0.84], [-0.66, Y + s * 0.29, 0.84], 0.07, 0.07, "ind6", 10));
  out.push(rod([-0.66, Y - 0.24, 0.84], [-0.66, Y + 0.24, 0.84], 0.055, 0.055, "chr6", 8), beam("brass5", [-1.56, Y, 0.95], [-0.3, Y, 0.74], 0.15));
  out.push(cyl("chr6", 0.05, 0.14, -1.46, Y, 0.95, 8), cyl("nav6", 0.29, 0.1, -1.46, Y, 1.08, 16), cyl("ind6", 0.21, 0.14, -1.46, Y, 1.18, 16, 0.15), ball("brass5", -1.46, Y, 1.34, 0.06));
  out.push(cyl("brass5", 0.09, 0.14, -1.46, Y, 0.5, 10), ball("amb6", -1.46, Y, 0.68, 0.055), cyl("brass5B", 0.08, 0.18, -0.34, Y, 0.5, 10), ...[0, 1, 2, 3].flatMap((i) => ring("chr6", -0.96, Y, 0.53 + i * 0.07, 0.075, 0.025, 6)), rod([-0.96, Y, 0.5], [-0.96, Y, 0.86], 0.02, 0.02, "chr6B", 6));
  // the tape: two reels, the ribbon of dots and dashes running between them and down
  for (const [x, z, r] of [[0.28, 1.06, 0.42], [1.5, 0.86, 0.32]]) {
    out.push(rod([x, -0.66, z], [x, -0.58, z], r, r, "brass5", 18), rod([x, -0.84, z], [x, -0.66, z], r * 0.72, r * 0.72, "shell6C", 18), rod([x, -0.87, z], [x, -0.84, z], r * 0.28, r * 0.28, "ind6", 12));
    for (let i = 0; i < 6; i++) out.push(beam("brass5B", [x, -0.865, z], [x + Math.cos(i) * r * 0.64, -0.865, z + Math.sin(i * TAU / 6) * r * 0.64], 0.035));
    out.push(beam("ind6B", [x - 0.2, -0.56, 0.02], [x, -0.56, z], 0.09), beam("ind6B", [x + 0.2, -0.56, 0.02], [x, -0.56, z], 0.09));
  }
  const tape: Vec3[] = [[0.28, -0.8, 1.37], [0.9, -0.82, 1.27], [1.5, -0.8, 1.18]];
  const low: Vec3[] = [[-0.02, -0.82, 0.8], [0.02, -1.06, 0.42], [0.2, -1.28, 0.06], [0.7, -1.3, 0.06], [1.25, -1.18, 0.06], [1.72, -1.28, 0.06]];
  for (const [pts, flat] of [[tape, false], [low, true]] as const) pts.slice(1).forEach((b, i) => {
    const a = pts[i], lie = flat && i > 1, up = lie ? 0 : 0.09, side = lie ? 0.09 : 0;
    out.push(...face("shell6C", [[a[0], a[1] - side, a[2] - up], [b[0], b[1] - side, b[2] - up], [b[0], b[1] + side, b[2] + up], [a[0], a[1] + side, a[2] + up]]));
    for (let j = 0; j < 3; j++) { const t = (j + 0.5) / 3; out.push(box("ind6", (i + j) % 2 ? 0.035 : 0.1, lie ? 0.035 : 0.014, lie ? 0.014 : 0.04, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (lie ? 0 : 0.028), a[2] + (b[2] - a[2]) * t + (lie ? 0.014 : -0.02))); }
  });
  // the long vaulted office, its bell on the roof
  out.push(...shellHouse({ x: 0, y: 0.6, w: 3.3, d: 1.3, wall: 0.85, rise: 0.95, role: "shell6", stripe: "ind6", rib: "brass5", doors: [3, 1] }));
  out.push(cyl("ind6", 0.14, 0.14, 0.95, 0.6, 1.8, 10), ...dome(0.95, 0.6, 1.94, 0.22, 0.2, ["ind6", "ind6C"], "brass5", 8));
  // posts with insulators, the wires between them
  for (const [x, y] of [[-1.82, 1.22], [1.82, 1.22], [1.84, -0.45]]) out.push(cyl("shell6B", 0.1, 0.09, x, y, 0, 8), rod([x, y, 0.05], [x, y, 1.72], 0.04, 0.03, "ind6", 8), beam("brass5", [x, y - 0.22, 1.62], [x, y + 0.22, 1.62], 0.05), ...insulator(x, y - 0.2, 1.63, 0.6), ...insulator(x, y + 0.2, 1.63, 0.6), ball("amb6", x, y, 1.8, 0.055));
  out.push(...cable([-1.82, 1.42, 1.86], [1.82, 1.42, 1.86], 0.22, "cop6D", 0.014), ...cable([1.82, 1.02, 1.86], [1.84, -0.25, 1.86], 0.14, "cop6D", 0.014), ...cable([1.84, -0.65, 1.86], [1.5, -0.7, 1.2], 0.05, "cop6D"), ...planter(-1.75, 0.0, 0, 0.14, rng));
  // a transmission tower of 5 at the back, its arms of insulators, a cable to the post
  out.push(...lattice(-1.25, 1.25, 3.0, 0.22, 0.08, 4, (k) => (k % 2 ? "chr6" : "red6")), ...insulator(-1.55, 1.25, 2.86, 0.6), ...insulator(-0.95, 1.25, 2.86, 0.6), ...cable([-1.25, 1.25, 2.9], [-1.82, 1.22, 1.86], 0.2, "cop6D", 0.014));
  return [...out, ...neck6(0.5, 1.02, 3, "brass5")];
}

// ---------- tape6: the studio behind its giant tape recorder ----------
function tape(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(3, 3)], Y = -0.18, X = 0.16;
  // the case: an upright slab with round shoulders, its foot and its band
  const case_ = (role: string, g: number, y0: number, y1: number) => drawn(role, [[X - 1.1 - g, 0.1], [X + 1.1 + g, 0.1], [X + 1.1 + g, 2.9], [X + 0.9, 3.1 + g], [X - 0.9, 3.1 + g], [X - 1.1 - g, 2.9]], "y", y0, y1);
  out.push(slab("nav6", round([X - 1.2, X + 1.2, Y - 0.36, Y + 0.36], 0.2), 0, 0.12), case_("shell6", 0, Y - 0.22, Y + 0.22), case_("brass5", 0.05, Y - 0.1, Y - 0.04), case_("brass5", 0.05, Y + 0.1, Y + 0.16), box("ind6", 2.06, 0.05, 1.12, X, Y - 0.23, 0.68));
  // the two great reels, the tape from one to the other under the head
  const F = Y - 0.27;
  for (const z of [0.82, 2.17]) for (const [x, turn] of [[X - 0.53, 0.3], [X + 0.53, 0.9]]) {
    const at = (r: number, a: number, y: number): Vec3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    out.push(rod([x, F, z], [x, F - 0.05, z], 0.5, 0.5, "nav6", 20), rod([x, F - 0.05, z], [x, F - 0.08, z], 0.4, 0.4, "chr6", 20));
    for (let i = 0; i < 3; i++) { const a = turn + (i / 3) * TAU; out.push(...face("nav6", [at(0.13, a - 0.5, F - 0.095), at(0.33, a - 0.36, F - 0.095), at(0.33, a + 0.36, F - 0.095), at(0.13, a + 0.5, F - 0.095)])); }
    out.push(...Array.from({ length: 20 }, (_, i) => beam("brass5", at(0.5, (i / 20) * TAU, F - 0.07), at(0.5, ((i + 1) / 20) * TAU, F - 0.07), 0.035)), rod([x, F - 0.08, z], [x, F - 0.14, z], 0.11, 0.11, "brass5", 12), rod([x, F - 0.14, z], [x, F - 0.17, z], 0.045, 0.045, "ind6", 8));
  }
  out.push(...path("nav6", [[X - 0.98, F - 0.05, 0.72], [X - 0.22, F - 0.05, 0.47], [X + 0.22, F - 0.05, 0.47], [X + 0.98, F - 0.05, 0.72]], 0.035), ...path("nav6", [[X - 0.98, F - 0.05, 2.27], [X - 0.22, F - 0.05, 2.02], [X + 0.22, F - 0.05, 2.02], [X + 0.98, F - 0.05, 2.27]], 0.035), box("chr6", 0.3, 0.1, 0.17, X, F, 0.66), box("brass5", 0.16, 0.12, 0.08, X, F, 0.71), rod([X - 0.24, F, 0.76], [X - 0.24, F - 0.1, 0.76], 0.05, 0.05, "chr6", 8), rod([X + 0.24, F, 0.76], [X + 0.24, F - 0.1, 0.76], 0.05, 0.05, "chr6", 8));
  // the dials, the keys
  for (const x of [X - 0.68, X + 0.68]) {
    out.push(box("shell6C", 0.46, 0.04, 0.3, x, Y - 0.24, 0.3), box("lit6", 0.4, 0.02, 0.24, x, Y - 0.265, 0.33), beam("nav6", [x, Y - 0.285, 0.36], [x + 0.12, Y - 0.285, 0.52], 0.022), box("red6", 0.1, 0.012, 0.04, x + 0.12, Y - 0.28, 0.51));
  }
  for (let i = 0; i < 4; i++) out.push(box(["amb6", "shell6C", "shell6C", "glow6"][i], 0.11, 0.1, 0.07, X - 0.23 + i * 0.155, Y - 0.3, 0.3));
  for (const x of [X - 0.6, X, X + 0.6]) out.push(rod([x, Y, 3.1], [x, Y, 3.16], 0.08, 0.08, "brass5", 10), ball("amb6", x, Y, 3.22, 0.06));
  for (const z of [1.36, 2.73]) for (const x of [-0.8, -0.27, 0.27, 0.8]) out.push(box("lit6", 0.22, 0.02, 0.4, X + x, Y - 0.24, z));
  for (const z of [1.36, 1.86, 2.36, 2.73]) for (const x of [-0.8, 0.8]) out.push(box("lit6", 0.22, 0.02, 0.4, X + x, Y + 0.24, z));
  // the back of the case: vents and a ribbon
  for (let i = 0; i < 7; i++) out.push(box("chr6B", 0.1, 0.03, 0.42, X - 0.66 + i * 0.22, Y + 0.23, 1.2));
  out.push(box("ind6", 2.0, 0.03, 0.14, X, Y + 0.23, 0.92));
  // the ball microphone on its stand
  const mx = -1.24, my = -0.7;
  out.push(cyl("nav6", 0.27, 0.07, mx, my, 0, 14), cyl("brass5", 0.14, 0.05, mx, my, 0.07, 12), rod([mx, my, 0.1], [mx, my, 1.0], 0.035, 0.03, "chr6", 8), ball("chr6B", mx, my, 1.26, 0.26), ...ring("brass5", mx, my, 1.26, 0.275, 0.05, 16), ...ring("nav6", mx, my, 1.38, 0.235, 0.018, 12), ...ring("nav6", mx, my, 1.14, 0.235, 0.018, 12), ...cable([mx, my, 0.1], [X - 0.8, Y - 0.36, 0.2], 0.08, "nav6", 0.018));
  out.push(...[0, 1, 2].flatMap((i) => [cyl(i % 2 ? "nav6" : "brass5", 0.26 - i * 0.02, 0.06, 1.0, -1.06, i * 0.065, 14), cyl("ind6", 0.08, 0.065, 1.0, -1.06, i * 0.065, 8)]), ...planter(1.22, -0.62, 0, 0.13, rng));
  out.push(...shellHouse({ y: 0.72, w: 2.5, d: 0.84, wall: 0.7, rise: 0.72, role: "ind6C", stripe: "shell6C", rib: "brass5", doors: [3, 1] }));
  return [...out, ...neck6(0, 1.12, 3, "brass5")];
}

// ---------- brain6: the thinking machine ----------
/** A rounded cabinet facing N: its indigo face of lamps, its screen. */
function cabinet(x: number, y: number, w: number, h: number, seed: number, screen: boolean): Primitive[] {
  const r: [number, number, number, number] = [-w / 2, w / 2, -0.24, 0.24], out: Primitive[] = [slab("nav6", round(r, 0.14), 0, 0.1), slab("shell6", round(r, 0.16, -0.015), 0.1, h), slab("brass5", round(r, 0.16, 0.012), h - 0.14, h - 0.1), slab("shell6C", round(r, 0.14, -0.05), h, h + 0.06), box("ind6", w - 0.18, 0.04, h - 0.42, 0, -0.235, 0.2)];
  const cols = Math.round((w - 0.22) / 0.13), rows = Math.floor((h - (screen ? 0.82 : 0.5)) / 0.14);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) out.push(box(["amb6", "glow6", "shell6D", "cor6", "shell6D", "lit6"][(i * 5 + j * 3 + seed) % 6], 0.07, 0.03, 0.07, -((cols - 1) * 0.13) / 2 + i * 0.13, -0.265, 0.26 + j * 0.14));
  if (screen) { const z = h - 0.56; out.push(box("chr6", w - 0.26, 0.04, 0.34, 0, -0.255, z), box("pane6", w - 0.32, 0.03, 0.28, 0, -0.27, z + 0.03), ...path("glow6", Array.from({ length: 9 }, (_, i): Vec3 => [-(w - 0.4) / 2 + (i * (w - 0.4)) / 8, -0.29, z + 0.17 + Math.sin(i * 1.7 + seed) * 0.08]), 0.022)); }
  for (const s of [-1, 1]) out.push(...[0, 1, 2, 3].map((i) => box("chr6B", 0.03, 0.26, 0.035, s * (w / 2 - 0.008), 0, h - 0.5 + i * 0.08)));
  out.push(...[0, 1, 2].map((i) => box(i % 2 ? "amb6" : "glow6", 0.07, 0.03, 0.07, -0.13 + i * 0.13, 0.245, h - 0.3)), box("ind6", w - 0.24, 0.03, h * 0.4, 0, 0.235, 0.2));
  return moved(out, x, y);
}
function brain(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 3)], C = -0.66;
  // the curved canopy at the back on its posts
  // the glass tower behind: nine floors, a glowing core in each, a lit crown
  // the top floor is set back: its left half only, the right half is a terrace on the floor below
  for (let f = 0; f < 3; f++) out.push(...moved(floorRect([-1.45, 1.45, -0.4, 0.4], 0.1, f * 0.62, 0.62, f % 3 === 2 ? "ind6" : "shell6", f), 0, 0.6), box("glow6", 0.6, 0.03, 0.3, 0, 0.19, f * 0.62 + 0.2));
  out.push(...moved(floorRect([-0.725, 0.725, -0.4, 0.4], 0.1, 1.86, 0.62, "shell6", 3), -0.725, 0.6), box("glow6", 0.6, 0.03, 0.3, -0.725, 0.19, 2.06));
  out.push(slab("shell6C", round([-1.5, 0, 0.15, 1.05], 0.1), 2.48, 2.56), ball("glow6", -0.725, 0.6, 2.7, 0.12));
  // the terrace on the freed half: a deck, two planters, two bushes
  out.push(slab("slab6C", round([0.05, 1.5, 0.15, 1.05], 0.1), 1.86, 1.9), ...planter(0.35, 0.4, 1.9, 0.12, rng), ...planter(1.15, 0.4, 1.9, 0.12, rng), ...bush(0.75, 0.85, 1.9, 0.2, rng), ...bush(1.35, 0.85, 1.9, 0.18, rng));
  // the back row of cabinets, the two side ones in front
  out.push(...cabinet(-0.98, -0.1, 0.86, 1.3, 1, true), ...cabinet(0, -0.1, 0.92, 1.4, 4, false), ...cabinet(0.98, -0.1, 0.86, 1.3, 2, true));
  out.push(...moved(turned(cabinet(0, 0, 0.8, 1.02, 5, true), -0.35), -1.45, -0.48), ...moved(turned(cabinet(0, 0, 0.8, 1.02, 3, true), 0.35), 1.45, -0.48));
  // the core: a sphere of glass on its pedestal, rings of brass, light inside
  out.push(cyl("nav6", 0.56, 0.1, 0, C, 0, 18), cyl("ind6", 0.46, 0.22, 0, C, 0.1, 18, 0.34), cyl("brass5", 0.38, 0.07, 0, C, 0.32, 18), cyl("glow6", 0.3, 0.05, 0, C, 0.39, 18));
  const Z = 0.94, R = 0.52, p = (a: number, t: number): Vec3 => [Math.cos(a) * Math.cos(t) * R, C + Math.sin(a) * Math.cos(t) * R, Z + Math.sin(t) * R];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) out.push(beam(i % 2 ? "glow6" : "chr6", p((i / 8) * TAU, -1.2 + j * 0.4), p((i / 8) * TAU, -0.8 + j * 0.4), 0.022));
  out.push(...ring("brass5", 0, C, Z, R + 0.02, 0.055), ...ring("glow6", 0, C, Z + 0.34, 0.4, 0.022, 14), ...ring("glow6", 0, C, Z - 0.34, 0.4, 0.022, 14), rock("glow6", 0, C, Z, 0.27, 0.27, 0.3, rng, 0.35, 1), ball("lit6", 0, C - 0.2, Z + 0.06, 0.1), ball("brass5", 0, C, Z + R + 0.04, 0.09), rod([0, C, Z + R], [0, C, Z + R + 0.34], 0.022, 0.012, "brass5", 6), ball("amb6", 0, C, Z + R + 0.36, 0.05));
  // cables from the cabinets to the core
  for (const [x, y, z] of [[-1.25, -0.66, 0.5], [1.25, -0.66, 0.5], [-0.85, 0.4, 0.3], [0.85, 0.4, 0.3], [0, 0.46, 0.3]]) out.push(...cable([x, y, z], [x * 0.3, C + (y - C) * 0.28, 0.32], 0.2, x > 0 ? "cop6D" : "nav6", 0.028, 7));
  // the desk of its master, a stool, paper out
  out.push(box("ind6", 0.5, 0.2, 0.06, -0.72, -1.22, 0.34, 0.2), box("chr6B", 0.08, 0.14, 0.34, -0.72, -1.22, 0, 0.2), ...[0, 1, 2, 3].map((i) => box(i % 2 ? "shell6C" : "amb6", 0.06, 0.05, 0.03, -0.86 + i * 0.095, -1.26 + i * 0.019, 0.4)), cyl("brass5", 0.11, 0.05, 0.74, -1.2, 0.24, 10), cyl("chr6B", 0.03, 0.24, 0.74, -1.2, 0, 6), ...planter(1.72, -1.2, 0, 0.14, rng), ...planter(-1.74, -1.18, 0, 0.14, rng));
  return [...out, ...neck6(-0.5, 1.02, 3, "brass5")];
}

// ---------- radio6: the great dish on the round house, coils, tubes, the mast ----------
/** A dish opening along `n` from its middle c: its back, its face, its rim, the feed on three struts. */
function dish(c: Vec3, n: Vec3, r: number, deep: number, sides = 16): Primitive[] {
  const l = Math.hypot(...n), a: Vec3 = [n[0] / l, n[1] / l, n[2] / l], h = Math.hypot(a[0], a[1]) || 1, u: Vec3 = [-a[1] / h, a[0] / h, 0], v: Vec3 = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]];
  const at = (k: number, t: number, d: number): Vec3 => [0, 1, 2].map((i) => c[i] + (u[i] * Math.cos(t) + v[i] * Math.sin(t)) * k + a[i] * d) as Vec3, out: Primitive[] = [], K = [[0, 0], [0.5, 0.25], [1, 1]];
  for (let s = 0; s < sides; s++) {
    const t = (s / sides) * TAU, e = ((s + 1) / sides) * TAU;
    for (let j = 0; j < 2; j++) {
      const [r0, d0] = K[j], [r1, d1] = K[j + 1], pts = j ? [at(r0 * r, t, d0 * deep), at(r1 * r, t, d1 * deep), at(r1 * r, e, d1 * deep), at(r0 * r, e, d0 * deep)] : [at(0, 0, 0), at(r1 * r, t, d1 * deep), at(r1 * r, e, d1 * deep)];
      out.push(...face(s % 2 ? "shell6C" : "shell6", pts), ...face(j ? "ind6" : "ind6C", pts.map((q) => q.map((w, i) => w - a[i] * 0.05) as Vec3)));
    }
    out.push(beam("brass5", at(r, t, deep), at(r, e, deep), 0.06));
  }
  const f = at(0, 0, deep + r * 0.42);
  return [...out, ...[0, 2.1, 4.2].map((t) => beam("chr6B", at(r, t + 0.5, deep), f, 0.028)), rod(at(0, 0, 0.02), f, 0.03, 0.02, "brass5", 6), ball("amb6", f[0], f[1], f[2], 0.1)];
}
function radio(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 4, 0.8)], HX = -0.2, HY = 0.5;
  for (let f = 0; f < 3; f++) out.push(...floorRound(HX, HY, 1.0, f * 0.74, 0.74, f % 2 ? "shell6" : "ind6", f));
  out.push(slab("ind6", disc(1.1, HX, HY), 2.22, 2.3), ...moved(turned(portal(0, -1.0, 0.44, 0.72, "brass5"), -0.5), HX, HY));
  // the dish on its yoke, on the roof, looking up to the front west
  out.push(cyl("brass5", 0.36, 0.12, HX, HY, 2.22, 14), cyl("ind6", 0.2, 0.36, HX, HY, 2.32, 12, 0.14), ...[-1, 1].map((s) => beam("chr6B", [HX + s * 0.28, HY - s * 0.2, 2.3], [HX + 0.02, HY + 0.02, 3.0], 0.09)), ...dish([HX, HY, 2.98], [-0.55, -0.7, 0.55], 1.02, 0.36));
  // the lattice mast at the back east, to 4.6, twice as wide at its foot, red and ivory panels, its rings
  const X = 1.36, Y = 1.36, H = 4.2;
  out.push(...lattice(X, Y, H, 0.6, 0.22, 6, (k) => (k % 2 ? "shell6C" : "red6")), rod([X, Y, H], [X, Y, H + 0.3], 0.025, 0.012, "brass5", 6), ball("amb6", X, Y, H + 0.34, 0.08), ...ring("brass5", X, Y, H - 0.6, 0.45, 0.035, 14), ...ring("glow6", X, Y, H - 1.4, 0.36, 0.03, 12));
  // the coils of copper wound on their frames
  for (const [x, y, r, h] of [[-1.42, -0.62, 0.3, 0.8], [1.45, -0.2, 0.25, 0.62]]) {
    out.push(slab("ind6", round([x - r - 0.12, x + r + 0.12, y - r - 0.12, y + r + 0.12], 0.14), 0, 0.14), ...coil(x, y, 0.14, r, h, "cop6", 3));
    for (const s of [-1, 1]) out.push(rod([x + s * (r + 0.06), y, 0.14], [x + s * (r + 0.06), y, h + 0.24], 0.03, 0.03, "brass5", 6));
    out.push(beam("brass5", [x - r - 0.06, y, h + 0.24], [x + r + 0.06, y, h + 0.24], 0.05), ball("amb6", x, y, h + 0.32, 0.07));
  }
  // the bench of glowing valves, the great round dial
  out.push(box("ind6", 1.5, 0.46, 0.3, -0.45, -1.45, 0), box("brass5", 1.54, 0.5, 0.045, -0.45, -1.45, 0.3));
  for (let i = 0; i < 4; i++) {
    const x = -0.98 + i * 0.36, h = 0.34 + (i % 2) * 0.1;
    out.push(cyl("nav6", 0.13, 0.08, x, -1.45, 0.345, 10), cyl("amb6", 0.035, h - 0.08, x, -1.45, 0.44, 6), ...ring("brass5", x, -1.45, 0.46 + h * 0.4, 0.1, 0.018, 8), ...[0, 1, 2, 3, 4, 5].map((j) => rod([x + Math.cos(j) * 0.11, -1.45 + Math.sin(j) * 0.11, 0.42], [x + Math.cos(j) * 0.11, -1.45 + Math.sin(j) * 0.11, 0.42 + h], 0.011, 0.011, "glass6C", 4)), ...spun([[0.12, 0.42 + h], [0.09, 0.5 + h], [0, 0.55 + h]], 10, () => "glass6C", x, -1.45), ball("lit6", x, -1.45, 0.58 + h, 0.035));
  }
  out.push(rod([0.95, -1.4, 0.55], [0.95, -1.5, 0.55], 0.34, 0.34, "brass5", 18), rod([0.95, -1.5, 0.55], [0.95, -1.52, 0.55], 0.27, 0.27, "shell6C", 18), beam("red6", [0.95, -1.535, 0.55], [1.09, -1.535, 0.71], 0.03), ball("ind6", 0.95, -1.54, 0.55, 0.045), box("ind6", 0.3, 0.2, 0.24, 0.95, -1.4, 0));
  out.push(...cable([-1.42, -0.62, 1.2], [-0.95, 0.15, 1.34], 0.12, "cop6D", 0.022), ...cable([1.45, -0.2, 0.98], [0.62, 0.15, 1.34], 0.1, "cop6D", 0.022), ...planter(-1.55, 1.4, 0, 0.2, rng), ...planter(1.6, -1.4, 0, 0.17, rng), ...planter(-1.62, -1.55, 0, 0.14, rng), ...lamp(1.78, 0.55, 1.1, -0.22));
  return out;
}

// ---------- volt6: the two great columns, the lightning between them ----------
function volt(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(3, 3, 0.7)], Y = -0.5;
  out.push(slab("slab6D", disc(1.0, 0, Y), 0, 0.1), slab("brass5", disc(0.94, 0, Y), 0.1, 0.13), slab("nav6", disc(0.85, 0, Y), 0.13, 0.15), ...ring("glow6", 0, Y, 0.16, 0.72, 0.03, 24));
  // the copper drum of the dynamo lying in the pit, on its indigo yoke
  out.push(box("ind6", 0.84, 0.5, 0.22, 0, Y - 0.1, 0.14), rod([-0.42, Y - 0.1, 0.6], [0.42, Y - 0.1, 0.6], 0.31, 0.31, "cop6D", 16));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; out.push(beam(i % 2 ? "cop6" : "cop6C", [-0.34, Y - 0.1 + Math.cos(a) * 0.3, 0.6 + Math.sin(a) * 0.3], [0.34, Y - 0.1 + Math.cos(a) * 0.3, 0.6 + Math.sin(a) * 0.3], 0.09)); }
  for (const s of [-1, 1]) out.push(rod([s * 0.34, Y - 0.1, 0.6], [s * 0.45, Y - 0.1, 0.6], 0.36, 0.36, "brass5", 16), rod([s * 0.45, Y - 0.1, 0.6], [s * 0.56, Y - 0.1, 0.6], 0.1, 0.1, "chr6", 10));
  // the two columns, 3.8 high and 0.7 thick: indigo foot, ivory stem, plates of glass, a mushroom head and its chrome ball
  for (const s of [-1, 1]) {
    const x = s * 0.92;
    out.push(cyl("ind6", 0.4, 0.42, x, Y, 0.1, 14, 0.34), cyl("brass5", 0.34, 0.07, x, Y, 0.52, 14), cyl("shell6", 0.27, 2.3, x, Y, 0.58, 12, 0.22));
    for (let i = 0; i < 7; i++) { const z = 0.82 + i * 0.3, role = i % 2 ? "glass6" : "shell6C"; out.push(cyl(role, 0.34, 0.06, x, Y, z, 14, 0.29), cyl(role, 0.29, 0.05, x, Y, z + 0.06, 14, 0.34)); }
    out.push(cyl("brass5", 0.36, 0.09, x, Y, 2.95, 14), ...spun([[0.3, 3.05], [0.5, 3.17], [0.46, 3.27], [0, 3.31]], 16, (i) => i % 2 ? "ind6" : "ind6C", x, Y), ...ring("brass5", x, Y, 3.2, 0.5, 0.04, 16), ball("chr6", x, Y, 3.52, 0.24), ...ring("glow6", x, Y, 3.52, 0.26, 0.03, 16));
  }
  // the lightning: an arc of light between the two heads
  const zig = (role: string, z: number, seed: number, w: number) => path(role, Array.from({ length: 8 }, (_, i): Vec3 => [-0.64 + (i * 1.28) / 7, Y, z + (i && i < 7 ? ((i + seed) % 2 ? 0.16 : -0.12) + ((i * 7 + seed) % 3) * 0.03 : 0)]), w);
  out.push(...zig("glow6", 2.7, 0, 0.075), ...zig("glow6", 2.1, 1, 0.035), ...path("glow6", [[0, Y, 2.5], [-0.1, Y, 1.9], [0.06, Y, 1.3], [-0.04, Y - 0.05, 0.8], [0.05, Y - 0.1, 0.5]], 0.035));
  // small insulators and cables round the pit, the control cabin at the back
  out.push(...insulator(-1.22, -1.22, 0.02, 1.1, "amb6"), ...insulator(1.22, -1.22, 0.02, 1.1, "amb6"), ...cable([-1.22, -1.22, 0.42], [-0.92, Y - 0.2, 0.75], 0.12, "cop6D", 0.022), ...cable([1.22, -1.22, 0.42], [0.92, Y - 0.2, 0.75], 0.12, "cop6D", 0.022));
  out.push(box("ind6", 0.55, 0.16, 0.36, 0, -1.26, 0, 0), box("shell6C", 0.5, 0.18, 0.04, 0, -1.26, 0.36), ...[0, 1, 2].map((i) => box(["amb6", "glow6", "cor6"][i], 0.08, 0.03, 0.08, -0.15 + i * 0.15, -1.35, 0.22)));
  out.push(...shellHouse({ y: 1.0, w: 2.4, d: 1.0, wall: 0.9, rise: 0.6, role: "shell6", stripe: "ind6", rib: "brass5", doors: [3, 1] }), ...coil(-1.2, 0.2, 0, 0.17, 0.5, "cop6", 2), ...coil(1.2, 0.2, 0, 0.17, 0.5, "cop6", 2), ...planter(1.3, -0.1, 0, 0.14, rng));
  return out;
}

// ---------- sky6: the planetarium ----------
function sky(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(4, 4, 1.0)], R = 1.18, Z = 2.72, rise = 2.4;
  out.push(slab("slab6D", disc(R + 0.2), 0, 0.1), slab("ind6B", disc(R + 0.1), 0.1, 0.24));
  // three floors of glass round the planetarium, a lid of brass under the dome
  for (let f = 0; f < 3; f++) out.push(...floorRound(0, 0, R, 0.24 + f * 0.8, 0.8, f % 2 ? "shell6" : "ind6B", f));
  out.push(slab("brass5", disc(R + 0.08), 2.64, 2.72));
  // the dome of indigo, its slit open toward the front
  const n = 24, k = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): [number, number] => [R * Math.cos(t * Q * 0.97), Z + rise * Math.sin(t * Q * 0.97)]), at = (j: number, i: number, g = 1): Vec3 => [Math.cos((i / n) * TAU) * k[j][0] * g, Math.sin((i / n) * TAU) * k[j][0] * g, k[j][1]];
  const slit = (i: number) => i >= 14 && i <= 16;
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) if (!slit(i) || j === 0) out.push(...face((i >> 1) % 2 ? "ind6" : "ind6C", [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)]));
  for (const i of [14, 17]) for (let j = 1; j < 5; j++) out.push(beam("brass5", at(j, i, 1.02), at(j + 1, i, 1.02), 0.09), beam("glow6", at(j, i, 1.06), at(j + 1, i, 1.06), 0.022));
  for (const i of [2, 6, 10, 20]) for (let j = 0; j < 5; j++) out.push(beam("brass5", at(j, i, 1.01), at(j + 1, i, 1.01), 0.03));
  out.push(slab("nav6", disc(R - 0.12), Z - 0.06, Z), cyl("brass5", 0.3, 0.07, 0, 0, Z + rise - 0.06, 14), ...ring("brass5", 0, 0, Z + rise + 0.2, 0.26, 0.05, 16), rod([0, 0, Z + rise], [0, 0, Z + rise + 0.34], 0.025, 0.012, "brass5", 6), ball("glow6", 0, 0, Z + rise + 0.38, 0.07));
  // the great telescope out of the slit, over the crystals that light it
  const a = (15.5 / n) * TAU, ux = Math.cos(a), uy = Math.sin(a), t = (l: number, z: number): Vec3 => [ux * l, uy * l, z + 1.74];
  out.push(rod(t(0.12, 1.3), t(1.02, 2.18), 0.17, 0.17, "brass5", 14), rod(t(0.94, 2.1), t(1.3, 2.45), 0.22, 0.22, "shell6C", 14), rod(t(1.28, 2.43), t(1.34, 2.49), 0.17, 0.17, "glass6C", 14), rod(t(0.55, 1.72), t(0.66, 1.83), 0.2, 0.2, "ind6", 14), rod(t(0.3, 1.0), t(0.45, 1.55), 0.06, 0.05, "chr6", 8));
  for (const [dx, h, role] of [[-0.2, 0.5, "glow6"], [0.02, 0.7, "azu6"], [0.22, 0.44, "glass6C"]] as const) { const x = ux * 0.82 - uy * dx, y = uy * 0.82 + ux * dx; out.push(cyl(role, 0.085, h, x, y, 2.74, 6, 0.07), cyl(role, 0.07, 0.14, x, y, 2.74 + h, 6, 0.005)); }
  // stars of brass on the dome
  for (const [i, j, s] of [[3, 2, 0.09], [5, 3, 0.06], [8, 1, 0.07], [12, 2, 0.08], [19, 2, 0.1], [21, 3, 0.06], [23, 1, 0.07], [11, 4, 0.05], [1, 1, 0.06]]) {
    const c = at(j, i + 0.5, 1.02), d = Math.atan2(c[1], c[0]), side = (l: number, up: number): Vec3 => [c[0] - Math.sin(d) * l, c[1] + Math.cos(d) * l, c[2] + up];
    out.push(beam("brass5", side(-s, 0), side(s, 0), 0.028), beam("brass5", side(0, -s), side(0, s), 0.028), ball("lit6", ...side(0, 0), s * 0.36));
  }
  // the entrance
  out.push(...moved(turned([drawn("ind6", curve(0.4, 0.5, 0.42, 8), "y", -0.24, 0.12), box("shell6", 0.8, 0.36, 0.5, 0, -0.06, 0), ...portal(0, -0.26, 0.46, 0.72, "brass5")], -0.32), Math.sin(-0.32) * -R, -Math.cos(0.32) * R));
  // the ring of planets on arms round it
  const planets: [number, string, number, number][] = [[0.35, "cor6", 0.18, 2.36], [1.4, "min6", 0.13, 2.06], [2.45, "och6", 0.22, 2.5], [3.4, "azu6", 0.17, 2.28], [4.35, "ros6", 0.12, 1.94], [5.45, "amb6", 0.19, 2.4]];
  out.push(...ring("brass5", 0, 0, 2.0, 1.66, 0.035, 36));
  for (const [p, role, r, z] of planets) {
    const x = Math.cos(p) * 1.66, y = Math.sin(p) * 1.66;
    out.push(beam("brass5", [Math.cos(p) * R, Math.sin(p) * R, 2.06], [x, y, 2.0], 0.05), rod([x, y, 2.0], [x, y, z], 0.022, 0.022, "brass5", 6), ball(role, x, y, z, r));
    if (role === "och6") out.push(...ring("shell6C", x, y, z, r * 1.5, 0.035, 14));
  }
  out.push(...planter(-1.55, 1.55, 0, 0.19, rng), ...planter(1.55, 1.55, 0, 0.19, rng), ...planter(-1.55, -1.55, 0, 0.16, rng), ...lamp(1.76, -1.3, 1.1, -0.22));
  return out;
}

// ---------- the small things ----------
const foot = (): Primitive[] => [cyl("slab6D", 0.34, 0.03, 0, 0, 0, 14), cyl("brass5", 0.3, 0.02, 0, 0, 0.03, 14), cyl("ind6", 0.24, 0.05, 0, 0, 0.05, 14)];
function thingA(_rng: Rng): Primitive[] {
  return [...foot(), rod([0.16, 0.12, 0.08], [0.16, 0.12, 0.86], 0.03, 0.025, "chr6", 8), beam("chr6", [0.16, 0.12, 0.84], [0, 0, 0.98], 0.03), ball("lit6", 0, 0, 1.0, 0.11), ...ring("ind6", 0, 0, 1.0, 0.27, 0.06, 18), ...ring("glow6", 0, 0, 0.96, 0.27, 0.025, 18), ...ring("brass5", 0, 0, 1.18, 0.18, 0.035, 14), ...[0, 1, 2].map((i) => beam("brass5", [Math.cos(i * 2.1) * 0.27, Math.sin(i * 2.1) * 0.27, 1.0], [Math.cos(i * 2.1) * 0.18, Math.sin(i * 2.1) * 0.18, 1.18], 0.018))];
}
function thingB(_rng: Rng): Primitive[] {
  return [...foot(), cyl("shell6C", 0.11, 0.32, 0, 0, 0.08, 10, 0.07), cyl("brass5", 0.09, 0.05, 0, 0, 0.38, 10), rod([0, 0, 0.4], [-0.03, -0.04, 0.6], 0.04, 0.04, "chr6B", 8), ...dish([-0.04, -0.05, 0.66], [-0.5, -0.75, 0.55], 0.36, 0.13, 12), box("glow6", 0.05, 0.03, 0.05, 0, -0.105, 0.22)];
}
function thingC(_rng: Rng): Primitive[] {
  const out: Primitive[] = [...foot(), box("shell6", 0.12, 0.08, 0.4, 0, 0, 0.08), slab("ind6", round([-0.34, 0.34, -0.06, 0.06], 0.05), 0.46, 1.08), slab("brass5", round([-0.34, 0.34, -0.06, 0.06], 0.05, 0.012), 1.04, 1.08), box("pane6", 0.56, 0.02, 0.48, 0, -0.07, 0.52), ball("amb6", 0, -0.11, 0.76, 0.055)];
  for (const tilt of [0, 1.05, -1.05]) {
    const p = (i: number): Vec3 => { const t = (i / 14) * TAU, x = Math.cos(t) * 0.22, z = Math.sin(t) * 0.085; return [x * Math.cos(tilt) - z * Math.sin(tilt), -0.095, 0.76 + x * Math.sin(tilt) + z * Math.cos(tilt)]; };
    out.push(...Array.from({ length: 14 }, (_, i) => beam("glow6", p(i), p(i + 1), 0.018)), ball("shell6C", p(3)[0], -0.1, p(3)[2], 0.03));
  }
  return out;
}

export const RESEARCH5_NEW: Record<string, Model> = {
  wire6: one(4, 3, wire), tape6: one(3, 3, tape), brain6: one(4, 3, brain), radio6: one(4, 4, radio),
  volt6: one(3, 3, volt), sky6: one(4, 4, sky), gadget6: { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } },
};
