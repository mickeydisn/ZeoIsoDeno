/**
 * Storage, age 6: the goods trades under ivory shells, ribbons of glass and lines of light, each keeping the object of
 * its single building, big and in front. Ochre enamel and green doors on every piece. Pure.
 */
import { apron, beam, box, coil, curve, cyl, disc, drawn, lamp, type Model, moved, neck6, one, type Primitive, Q, ribbon, rock, rod, round, type Rng, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** The green door that rolls, its stripes and number of ochre (copy of store5.ts, its frame of ivory). */
const roller = (x: number, y: number, w: number, h: number, z = 0.2): Primitive[] => [box("shell6C", w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** A digit of seven bars on a face along N at y, `h` high. */
function digit(n: number, x: number, y: number, z: number, h: number, role = "nav6"): Primitive[] {
  const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"][n], w = h * 0.55, t = h * 0.14;
  const at: Record<string, [number, number, number, number]> = { a: [0, h - t, w, t], g: [0, (h - t) / 2, w, t], d: [0, 0, w, t], f: [-(w - t) / 2, h / 2, t, h / 2], b: [(w - t) / 2, h / 2, t, h / 2], e: [-(w - t) / 2, 0, t, h / 2], c: [(w - t) / 2, 0, t, h / 2] };
  return [...SEG].map((k) => box(role, at[k][2], 0.025, at[k][3], x + at[k][0], y, z + at[k][1]));
}
/** A round disc facing N or along any level direction. */
const plate = (role: string, c: Vec3, r: number, t: number, sides = 18, a = -Q): Primitive => rod([c[0] - (Math.cos(a) * t) / 2, c[1] - (Math.sin(a) * t) / 2, c[2]], [c[0] + (Math.cos(a) * t) / 2, c[1] + (Math.sin(a) * t) / 2, c[2]], r, r, role, sides);
/** A container: its ribs, its doors, a mark. */
const container = (x: number, y: number, z: number, l: number, role: string, w = 0.42, h = 0.36): Primitive[] => [box(role, l, w, h, x, y, z), box("nav6", l + 0.02, w + 0.02, 0.03, x, y, z), box("shell6C", l + 0.02, w + 0.02, 0.035, x, y, z + h - 0.02), ...Array.from({ length: Math.round(l / 0.16) - 1 }, (_, i) => box("chr6", 0.022, w + 0.025, h - 0.1, x - l / 2 + 0.16 * (i + 1), y, z + 0.05)), box("shell6C", 0.02, w * 0.6, h * 0.5, x - l / 2 - 0.005, y, z + h * 0.25), box("nav6", 0.03, 0.02, h * 0.55, x - l / 2 - 0.01, y, z + h * 0.22)];
/** An egg of a porter: its band of ochre, its green visor toward -y, its wheels, what it carries. */
function carrier(x: number, y: number, rng: Rng, load = true, k = 1): Primitive[] {
  const P: [number, number][] = [[0.13, 0.09], [0.21, 0.2], [0.22, 0.34], [0.17, 0.47], [0.08, 0.54], [0, 0.56]];
  return [
    ...spun(P.map(([r, z]): [number, number] => [r * k, z * k]), 12, (_, ring) => ring === 1 ? "och6" : "shell6C", x, y), cyl("nav6", 0.15 * k, 0.05 * k, x, y, 0.06 * k, 12),
    ...[-1, 1].map((s) => rod([x + s * 0.13 * k, y, 0.08 * k], [x + s * 0.2 * k, y, 0.08 * k], 0.08 * k, 0.08 * k, "nav6B", 10)),
    box("gre6", 0.22 * k, 0.05, 0.12 * k, x, y - 0.19 * k, 0.33 * k), ...[-1, 1].map((s) => ball("glow6", x + s * 0.05 * k, y - 0.22 * k, 0.39 * k, 0.028 * k)),
    ...(load ? [box("chr6", 0.36 * k, 0.3 * k, 0.03, x, y, 0.55 * k), box(rng() < 0.5 ? "crate5" : "crate5B", 0.28 * k, 0.24 * k, 0.2 * k, x, y, 0.55 * k + 0.03), box("och6", 0.05, 0.25 * k, 0.21 * k, x, y, 0.55 * k + 0.03)] : [rod([x, y, 0.54 * k], [x, y, 0.72 * k], 0.012, 0.012, "chr6", 5), ball("amb6", x, y, 0.74 * k, 0.035 * k)]),
  ];
}
/** A rounded building from x0 to x1, y0 to y1, `h` high: foot of ochre, ivory, a ribbon of glass on every side. */
function body(x0: number, x1: number, y0: number, y1: number, h: number, r: number, mid = "shell6"): Primitive[] {
  const R: [number, number, number, number] = [x0, x1, y0, y1], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, d = y1 - y0, out: Primitive[] = [slab("och6B", round(R, r, 0.04), 0, 0.12), slab(mid, round(R, r), 0.12, h * 0.42), slab("glass6B", round(R, r, -0.04), h * 0.42, h * 0.78), slab("shell6C", round(R, r, 0.02), h * 0.78, h), slab("och6", round(R, r, 0.035), h * 0.83, h * 0.91)];
  for (let s = 0; s < 4; s++) { const long = (s % 2 ? d : w) / 2 - r, off = (s % 2 ? w : d) / 2; if (long > 0.15) out.push(...moved(turned(ribbon(-long, long, -off + 0.02, h * 0.42, h * 0.36, 0.26, 0.4, s + 2), s * Q), cx, cy)); }
  return out;
}

// ---------- cold6: the cold store, its great snowflake, its thick round door ----------
function cold(rng: Rng): Primitive[] {
  const Y0 = -0.6, Y1 = 1.55, CY = (Y0 + Y1) / 2, out: Primitive[] = [...apron([-1.96, 1.96, -1.96, 1.96], 0.7)];
  out.push(...body(-1.68, 1.68, Y0, Y1, 3, 0.5, "ice6"));
  // the curved roof in its steps, an edge of light
  const R: [number, number, number, number] = [-1.68, 1.68, Y0, Y1];
  out.push(slab("glow6", round(R, 0.5, 0.02), 3, 3.03), slab("shell6", round(R, 0.5, -0.04), 3.03, 3.14), slab("ice6B", round(R, 0.55, -0.12), 3.14, 3.22), slab("shell6B", round(R, 0.6, -0.24), 3.22, 3.28));
  // the great snowflake of blue
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Q, at = (r: number, b = 0, z = 3.36): Vec3 => [Math.cos(a) * r + Math.cos(a + b) * (b ? 0.26 : 0), CY + Math.sin(a) * r + Math.sin(a + b) * (b ? 0.26 : 0), z];
    out.push(beam("azu6", [0, CY, 3.36], at(0.96), 0.15), ball("azu6B", at(0.98)[0], at(0.98)[1], 3.37, 0.09));
    for (const s of [-1, 1]) out.push(beam("azu6", at(0.52), at(0.52, s * 0.9), 0.1), beam("azu6", at(0.77), [Math.cos(a) * 0.77 + Math.cos(a + s * 0.9) * 0.16, CY + Math.sin(a) * 0.77 + Math.sin(a + s * 0.9) * 0.16, 3.36], 0.08), beam("ice6", at(0.18, 0, 3.44), at(0.84, 0, 3.44), 0.022));
  }
  out.push(cyl("azu6B", 0.22, 0.18, 0, CY, 3.27, 6), cyl("glow6", 0.11, 0.05, 0, CY, 3.45, 6), ...tower(-1.0, 0.6, 4.0));
  // the round door, its ring, the cold light inside
  const Z = 0.66;
  out.push(plate("shell6C", [0, Y0 - 0.03, Z], 0.66, 0.12), plate("och6", [0, Y0 - 0.075, Z], 0.57, 0.06), plate("glow6", [0, Y0 - 0.1, Z], 0.5, 0.03), plate("pane6", [0, Y0 - 0.115, Z], 0.45, 0.02));
  for (const [x, z, s] of [[-0.17, 0.28, 0.24], [0.11, 0.28, 0.27], [-0.02, 0.53, 0.22], [0.2, 0.55, 0.14]]) out.push(box(s > 0.23 ? "ice6" : "ice6B", s, 0.1, s, x, Y0 - 0.16, z), box("glass6C", s * 0.6, 0.012, 0.025, x, Y0 - 0.215, z + s * 0.7));
  // the door swung open: thick, chrome, its wheel
  const a = -Q - 1.15, D: Vec3 = [-1.14, Y0 - 0.4, Z], n: [number, number] = [Math.cos(a), Math.sin(a)];
  const on = (o: number, u: number, v: number): Vec3 => [D[0] + n[0] * o - n[1] * u, D[1] + n[1] * o + n[0] * u, D[2] + v];
  out.push(plate("chr6B", D, 0.55, 0.2, 18, a), plate("chr6", on(0.11, 0, 0), 0.46, 0.04, 18, a), plate("och6", on(0.14, 0, 0), 0.14, 0.05, 12, a));
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; out.push(beam("nav6", on(0.17, 0, 0), on(0.17, Math.cos(t) * 0.28, Math.sin(t) * 0.28), 0.04), ball("shell6C", ...on(0.14, Math.cos(t + 0.5) * 0.39, Math.sin(t + 0.5) * 0.39), 0.04)); }
  out.push(box("nav6", 0.14, 0.14, 1.2, -0.62, Y0 - 0.06, 0), ...[0.4, 0.92].map((z) => beam("chr6B", [-0.62, Y0 - 0.1, z], on(0, 0.3, z - Z), 0.07)), box("slab6C", 1.1, 0.34, 0.05, 0.05, Y0 - 0.2, 0));
  // blocks of ice waiting on their pallet
  for (const [x, y, z, s] of [[0.85, -1.45, 0.07, 0.4], [1.3, -1.45, 0.07, 0.36], [1.08, -1.43, 0.47, 0.32], [1.32, -1.04, 0.07, 0.3], [0.3, -1.6, 0.03, 0.26], [-0.05, -1.66, 0.03, 0.2]]) out.push(box("ice6B", s, s, s * 0.92, x, y, z), box("ice6", s * 0.8, s * 0.8, 0.03, x, y, z + s * 0.92));
  out.push(box("och6", 1.0, 0.52, 0.06, 1.08, -1.45, 0.02));
  // cooling coils and fans on the flanks
  for (const x of [-1.8, 1.8]) out.push(...coil(x, -0.95, 0.02, 0.14, 0.8, "chr6", 5), rod([x, -0.95, 0.8], [x * 0.9, -0.5, 1.05], 0.04, 0.04, "cop6", 7));
  const fanAt = (x: number, y: number, a: number): Primitive[] => { const c: Vec3 = [x, y, 0.36]; return [plate("shell6C", c, 0.27, 0.1, 14, a), plate("nav6", [x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, 0.36], 0.21, 0.02, 14, a), ...[0, 1, 2].map((i) => { const t = (i * Math.PI) / 3, u = Math.cos(t) * 0.19, v = Math.sin(t) * 0.19, o = 0.08; return beam("chr6", [x + Math.cos(a) * o - Math.sin(a) * u, y + Math.sin(a) * o + Math.cos(a) * u, 0.36 + v], [x + Math.cos(a) * o + Math.sin(a) * u, y + Math.sin(a) * o - Math.cos(a) * u, 0.36 - v], 0.04); }), ball("och6", x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, 0.36, 0.05)]; };
  for (const x of [0.95, 1.45]) out.push(...fanAt(x - 0.05, Y0, -Q));
  for (const y of [0.15, 0.8]) out.push(...fanAt(-1.69, y, Math.PI), ...fanAt(1.69, y, 0));
  // the back: green doors, pipes of cold
  out.push(...turned([...roller(0.75, -Y1 - 0.01, 0.46, 0.56, 0.12)], 2 * Q), rod([-1.4, Y1 + 0.1, 0.25], [-0.3, Y1 + 0.1, 0.25], 0.06, 0.06, "cop6", 8), rod([-1.4, Y1 + 0.1, 0.25], [-1.4, Y1 + 0.1, 1.3], 0.06, 0.06, "cop6", 8), ...coil(1.55, 1.75, 0, 0.14, 0.6, "chr6", 4));
  out.push(...lamp(-1.78, 1.76, 1.0), ...lamp(1.8, -1.75 - rng() * 0.02, 0.9, -0.22));
  return [...out, ...neck6(0.5, 1.5, 4, "och6")];
}

/** A tower of ice of height h at x, y: cooling rings, a glow on top, an upright snowflake on its front. */
function tower(x: number, y: number, h: number): Primitive[] {
  const out: Primitive[] = [cyl("ice6", 0.55, h, x, y, 0, 16), cyl("ice6B", 0.5, 0.2, x, y, h - 0.2, 16)];
  for (const z of [2.6, 3.1, 3.6]) out.push(cyl("chr6", 0.62, 0.08, x, y, z, 16), cyl("cop6", 0.6, 0.12, x, y, z + 0.1, 16));
  out.push(cyl("glow6", 0.2, 0.06, x, y, h, 12), ball("shell6C", x, y, h + 0.1, 0.12));
  // the snowflake upright on the front (toward -y)
  const fz = 3.0, fy = y - 0.56;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; out.push(beam("azu6", [x, fy, fz], [x + Math.cos(a) * 0.5, fy, fz + Math.sin(a) * 0.5], 0.07), beam("azu6", [x + Math.cos(a) * 0.22, fy, fz + Math.sin(a) * 0.22], [x + Math.cos(a + 0.9) * 0.3, fy, fz + Math.sin(a + 0.9) * 0.3], 0.025)); }
  return out;
}

/** A crystal: a pointed stone. */
const crystal = (x: number, y: number, z: number, r: number, h: number, role: string): Primitive[] => spun([[r * 0.8, z], [r, z + h * 0.7], [0, z + h]], 6, () => role, x, y);
/** A cell of battery: its band, its cap of copper. */
const cell = (x: number, y: number, z: number, r: number, h: number): Primitive[] => [cyl("gre6", r, h, x, y, z, 10), cyl("shell6C", r * 1.05, h * 0.16, x, y, z + h * 0.3, 10), cyl("cop6", r * 0.75, h * 0.14, x, y, z + h, 10), cyl("chr6", r * 0.3, h * 0.12, x, y, z + h * 1.14, 8)];

// ---------- vault6: the bunker, its huge round door ajar, what glows inside ----------
function safe(rng: Rng): Primitive[] {
  const CY = 0.28, R = 1.02, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55), slab("och6B", disc(R + 0.1, 0, CY), 0, 0.14), slab("shell6", disc(R, 0, CY), 0.14, 0.86), slab("och6", disc(R + 0.04, 0, CY), 0.74, 0.86), slab("glow6", disc(R + 0.02, 0, CY), 0.9, 0.93), slab("shell6C", disc(R + 0.07, 0, CY), 0.93, 1.03)];
  // the low dome: ribs of chrome, a cap of green
  const k: [number, number][] = [[0.98, 1.03], [0.9, 1.26], [0.72, 1.46], [0.46, 1.6], [0, 1.68]];
  out.push(...spun(k, 16, (i) => i % 2 ? "shell6" : "shell6B", 0, CY), cyl("gre6", 0.34, 0.14, 0, CY, 1.6, 14), cyl("chr6", 0.2, 0.1, 0, CY, 1.74, 12, 0.1), ball("glow6", 0, CY, 1.9, 0.07));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; for (let j = 0; j < 4; j++) out.push(beam("och6", [Math.cos(a) * k[j][0], CY + Math.sin(a) * k[j][0], k[j][1] + 0.015], [Math.cos(a) * k[j + 1][0], CY + Math.sin(a) * k[j + 1][0], k[j + 1][1] + 0.015], 0.055)); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (Math.sin(a) > -0.6) out.push(box(i % 3 ? "glass6B" : "lit6", 0.06, 0.24, 0.3, Math.cos(a) * (R - 0.01), CY + Math.sin(a) * (R - 0.01), 0.36, a)); }
  // a round tower of stacked safe rings over the dome
  for (let z = 1.3, k = 0; z < 2.9; z += 0.26, k++) out.push(cyl(k % 2 ? "och6" : "chr6", 0.56, 0.12, 0, CY, z, 16), cyl("pane6", 0.5, 0.14, 0, CY, z + 0.12, 16), box(k % 2 ? "lit6" : "gre6", 0.05, 0.18, 0.09, Math.cos(k * 2.3) * 0.5, CY + Math.sin(k * 2.3) * 0.5, z + 0.14, k * 2.3), box("glow6", 0.06, 0.04, 0.05, 0.28, CY - 0.5, z + 0.1));
  out.push(cyl("och6B", 0.5, 0.1, 0, CY, 3.1, 16), ball("glow6", 0, CY, 3.22, 0.09));
  // the front block, round-headed, and the mouth of the safe
  const F = -0.92, Z = 0.76;
  out.push(drawn("shell6C", curve(0.78, 0.9, 0.66, 12), "y", F, -0.5), box("shell6C", 1.56, 0.42, 0.9, 0, (F - 0.5) / 2, 0), drawn("och6", curve(0.8, 0.88, 0.7, 12), "y", F + 0.1, F + 0.24));
  out.push(plate("chr6B", [0, F - 0.02, Z], 0.62, 0.07), plate("glow6", [0, F - 0.06, Z], 0.53, 0.03), plate("nav6", [0, F - 0.075, Z], 0.48, 0.02));
  // the shelves inside: cells and crystals that glow
  for (const [z, w] of [[0.43, 0.68], [0.86, 0.8]]) out.push(box("chr6", w, 0.24, 0.035, 0, F - 0.18, z), box("glow6", w, 0.02, 0.02, 0, F - 0.3, z));
  for (const x of [-0.22, 0, 0.22]) out.push(...cell(x, F - 0.18, 0.465, 0.085, 0.24));
  for (const [x, h, role] of [[-0.25, 0.26, "teal5C"], [-0.06, 0.34, "glow6"], [0.14, 0.22, "vio5"], [0.28, 0.28, "azu6"]] as [number, number, string][]) out.push(...crystal(x, F - 0.18, 0.895, 0.08, h, role));
  // the great round door of chrome, open on its hinge
  const a = -Q - 0.95, D: Vec3 = [-1.08, F - 0.2, Z], n: [number, number] = [Math.cos(a), Math.sin(a)];
  const on = (o: number, u: number, v: number): Vec3 => [D[0] + n[0] * o - n[1] * u, D[1] + n[1] * o + n[0] * u, D[2] + v];
  out.push(plate("chr6B", D, 0.56, 0.18, 20, a), plate("chr6", on(0.1, 0, 0), 0.48, 0.04, 20, a), plate("chr6B", on(0.125, 0, 0), 0.32, 0.03, 16, a), plate("och6", on(0.16, 0, 0), 0.1, 0.07, 10, a));
  for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU + 0.3; out.push(beam("nav6", on(0.19, 0, 0), on(0.19, Math.cos(t) * 0.25, Math.sin(t) * 0.25), 0.045), ball("och6", ...on(0.19, Math.cos(t) * 0.26, Math.sin(t) * 0.26), 0.05)); }
  for (let i = 0; i < 10; i++) { const t = (i / 10) * TAU; out.push(ball("shell6C", ...on(0.12, Math.cos(t) * 0.42, Math.sin(t) * 0.42), 0.035)); }
  out.push(box("nav6", 0.14, 0.14, 1.1, -0.66, F - 0.04, 0), ...[0.45, 1.05].map((z) => beam("chr6B", [-0.66, F - 0.08, z], on(0, 0.34, z - Z), 0.07)), box("slab6C", 0.9, 0.3, 0.05, 0.1, F - 0.18, 0));
  // the glass showcase at the front
  const X = 1.02, Y = -1.04;
  out.push(box("gre6", 0.66, 0.5, 0.26, X, Y, 0), box("och6", 0.7, 0.54, 0.05, X, Y, 0.26), box("och6", 0.7, 0.54, 0.05, X, Y, 0.86), box("shell6C", 0.56, 0.4, 0.05, X, Y, 0.91));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(box("chr6", 0.035, 0.035, 0.56, X + sx * 0.31, Y + sy * 0.23, 0.31));
  out.push(...crystal(X - 0.15, Y, 0.31, 0.1, 0.48, "glow6"), ...crystal(X - 0.02, Y + 0.1, 0.31, 0.08, 0.36, "vio5"), ...crystal(X - 0.24, Y - 0.08, 0.31, 0.06, 0.26, "azu6"), ...cell(X + 0.17, Y - 0.04, 0.31, 0.09, 0.3));
  // cells waiting, coils, the back door
  out.push(...[-1.2, -0.96, -0.72].flatMap((x) => cell(x + 0.55, -1.36, 0.02, 0.085, 0.22)), ...coil(-1.2, 0.95, 0, 0.17, 0.62, "cop6", 4), ...coil(1.2, 0.95, 0, 0.17, 0.62, "cop6", 4));
  out.push(...turned(roller(0.6, -CY - R - 0.02, 0.36, 0.52, 0.14), 2 * Q), ...lamp(1.32, -0.42 - rng() * 0.02, 1.1, -0.2));
  return [...out, ...neck6(0, 1.25, 3, "och6")];
}

// ---------- silo6: three stout silos on a glass hall, the conveyor between their tops, a cart under the spout ----------
function silo(rng: Rng): Primitive[] {
  const Y = 0.25, R = 0.56, B = 1.0, out: Primitive[] = [...apron([-1.96, 1.96, -1.46, 1.46], 0.55)], S: [number, number, string][] = [[-1.3, 3.5, "och6"], [0, 3.7, "shell6"], [1.3, 3.4, "gre6"]];
  // the glass hall that ties the feet together, its ivory roof and ochre band
  out.push(slab("och6B", round([-1.9, 1.9, Y - 0.6, Y + 0.55], 0.2), 0, 0.1), slab("glass6B", round([-1.84, 1.84, Y - 0.56, Y + 0.5], 0.18), 0.1, B - 0.12), slab("shell6C", round([-1.9, 1.9, Y - 0.6, Y + 0.55], 0.2, 0.04), B - 0.12, B), ...ribbon(-1.7, 1.7, Y - 0.62, 0.14, 0.72, 0.3, 0.4, 3), ...ribbon(-1.7, 1.7, Y + 0.56, 0.14, 0.72, 0.3, 0.4, 5));
  S.forEach(([x, top, role], i) => {
    // the tall body with its rings, on the hall
    out.push(cyl(role, R, top - B, x, Y, B, 16), cyl("shell6C", R + 0.05, 0.1, x, Y, B, 16), cyl("shell6C", R + 0.035, 0.07, x, Y, 1.9, 16), cyl("shell6C", R + 0.035, 0.07, x, Y, top - 0.55, 16), cyl("och6B", R + 0.06, 0.1, x, Y, top, 16), cyl("shell6C", R - 0.06, 0.09, x, Y, top + 0.1, 16, R - 0.2));
    // ribbon windows up its flank, its number on a shield
    for (const a of [-Q - 0.85, -Q + 0.85, Math.PI, 0, Q]) { const px = x + Math.cos(a) * R, py = Y + Math.sin(a) * R; out.push(box("chr6", 0.035, 0.17, top - 1.7, px, py, 1.12, a)); for (let z = 1.15; z < top - 0.75; z += 0.26) out.push(box(rng() < 0.4 ? "lit6" : "glass6B", 0.05, 0.13, 0.2, px, py, z, a)); }
    out.push(box(role === "shell6" ? "och6" : "shell6C", 0.34, 0.05, 0.46, x, Y - R - 0.005, 1.3), ...digit(i + 1, x, Y - R - 0.04, 1.36, 0.34), box("glow6", 0.3, 0.02, 0.03, x, Y - R - 0.04, top - 0.3));
  });
  // the glass conveyor from top to top, its lifts
  const tops: Vec3[] = S.map(([x, top]) => [x, Y, top + 0.42]);
  S.forEach(([x, top], i) => out.push(cyl("shell6C", 0.17, 0.34, x, Y, top + 0.19, 10), cyl("och6", 0.2, 0.07, x, Y, top + 0.53, 10), ball("amb6", x, Y, top + 0.68, 0.06), ...(i ? [rod(tops[i - 1], tops[i], 0.12, 0.12, "glass6", 10), beam("chr6", [tops[i - 1][0], Y - 0.13, tops[i - 1][2]], [x, Y - 0.13, tops[i][2]], 0.025), ...[0.25, 0.5, 0.75].map((t) => { const p = (u: number): Vec3 => [0, 1, 2].map((j) => tops[i - 1][j] + (tops[i][j] - tops[i - 1][j]) * u) as Vec3; return rod(p(t - 0.025), p(t + 0.025), 0.145, 0.145, "och6", 10); })] : [])));
  // the loading spout over the little electric cart
  out.push(rod([0, Y - R + 0.02, 1.06], [0, -0.45, 0.84], 0.09, 0.09, "chr6", 10), rod([0, -0.45, 0.84], [0, -0.78, 0.68], 0.1, 0.075, "och6", 10), rod([0, -0.78, 0.7], [0, -0.82, 0.56], 0.012, 0.03, "yel5", 6));
  const C = -0.85;
  out.push(box("nav6", 1.02, 0.46, 0.08, 0.05, C, 0.13), box("och6", 0.6, 0.52, 0.22, -0.13, C, 0.21), box("shell6C", 0.64, 0.56, 0.04, -0.13, C, 0.43), rock("yel5", -0.13, C, 0.46, 0.27, 0.22, 0.17, rng, 0.2, 1), slab("shell6C", round([0.22, 0.66, C - 0.24, C + 0.24], 0.18), 0.21, 0.5), slab("glass6", round([0.24, 0.64, C - 0.22, C + 0.22], 0.17), 0.5, 0.66), slab("gre6", round([0.22, 0.66, C - 0.24, C + 0.24], 0.18), 0.66, 0.72), ball("amb6", 0.67, C - 0.1, 0.36, 0.045), ball("amb6", 0.67, C + 0.1, 0.36, 0.045));
  for (const x of [-0.3, 0.45]) for (const s of [-1, 1]) out.push(plate("nav6B", [x, C + s * 0.27, 0.13], 0.13, 0.08, 10), plate("chr6", [x, C + s * 0.32, 0.13], 0.06, 0.02, 8));
  // the low gallery behind, sacks, a panel
  out.push(...body(-1.9, 1.9, 0.84, 1.2, 0.72, 0.16), ...turned(roller(1.3, -1.22, 0.36, 0.44, 0.08), 2 * Q), ...turned(roller(-1.3, -1.22, 0.36, 0.44, 0.08), 2 * Q));
  for (const [x, y, z] of [[-1.5, -0.95, 0.03], [-1.15, -1.02, 0.03], [-1.34, -0.92, 0.27]]) out.push(rock("cemB", x, y, z + 0.14, 0.19, 0.16, 0.15, rng, 0.14, 0), cyl("och6", 0.06, 0.04, x, y, z + 0.27, 6));
  out.push(box("nav6", 0.07, 0.07, 0.4, 1.3, -0.95, 0), box("gre6", 0.34, 0.07, 0.24, 1.3, -0.97, 0.38), box("glow6", 0.26, 0.02, 0.05, 1.3, -1.01, 0.52), ball("amb6", 1.22, -1.01, 0.45, 0.028), ball("lit6", 1.36, -1.01, 0.45, 0.028), ...lamp(-1.8, -1.25, 0.9), ...lamp(1.8, -1.25, 0.9, -0.22));
  return [...out, ...neck6(0.5, 1.15, 3, "och6")];
}

// ---------- freight6: the stop under its ivory roof, the flat wagon, the round-nosed shunter ----------
function freight(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-2.46, 2.46, -1.96, 1.96], 0.7)], T = -1.2;
  for (let i = 0; i < 19; i++) out.push(box("slab6D", 0.09, 0.78, 0.03, -2.25 + i * 0.25, T, 0.028));
  for (const s of [-1, 1]) out.push(box("chr6B", 4.6, 0.05, 0.05, 0, T + s * 0.25, 0.055));
  const wheels = (x: number) => { for (const s of [-1, 1]) out.push(plate("nav6", [x, T + s * 0.27, 0.23], 0.14, 0.08, 12), plate("chr6", [x, T + s * 0.32, 0.23], 0.06, 0.02, 8)); };
  // the flat wagon and its containers
  out.push(box("nav6", 1.9, 0.5, 0.11, -1.1, T, 0.28), box("och6", 1.94, 0.54, 0.05, -1.1, T, 0.39), ...[-1.82, -1.45, -0.75, -0.38].flatMap((x) => (wheels(x), [])), ...container(-1.56, T, 0.44, 0.82, "gre6", 0.46, 0.44), ...container(-0.66, T, 0.44, 0.82, "cor6", 0.46, 0.44));
  out.push(rod([-0.14, T, 0.34], [0.2, T, 0.34], 0.035, 0.035, "chr6", 8));
  // the tall portal crane at the back, its container on the hook, the stack of boxes under it
  out.push(...[-2.1, 2.1].flatMap((x) => [1.45, 2.05].map((y) => box("och6", 0.2, 0.2, 3.36, x, y, 0))), ...[-2.1, 2.1].flatMap((x) => [beam("och6", [x, 1.45, 0.64], [x, 2.05, 1.92], 0.05), beam("och6", [x, 2.05, 0.64], [x, 1.45, 1.92], 0.05), beam("och6", [x, 1.45, 1.92], [x, 2.05, 3.12], 0.05), beam("och6", [x, 2.05, 1.92], [x, 1.45, 3.12], 0.05), beam("och6", [x, 1.45, 1.92], [x, 2.05, 1.92], 0.05)]), box("och6B", 4.4, 0.22, 0.22, 0, 1.75, 3.0), box("steel5", 0.5, 0.36, 0.2, 0.4, 1.75, 2.8), rod([0.4, 1.75, 2.7], [0.4, 1.75, 2.1], 0.02, 0.02, "steel5D", 5), ...container(0.4, 1.75, 1.9, 0.7, "azu6"));
  out.push(...container(-1.3, 1.2, 0.4, 0.7, "gre6"), ...container(-1.3, 1.2, 0.76, 0.7, "cor6"), ...container(-1.3, 1.2, 1.12, 0.7, "azu6"), ...container(-0.55, 1.2, 0.4, 0.7, "och6"), ...container(-0.55, 1.2, 0.76, 0.7, "min6"));
  // the shunter: a round nose, a cab of glass
  const P = (x0: number, x1: number, hw: number, r: number) => round([x0, x1, T - hw, T + hw], [r, r, 0.08, 0.08]);
  wheels(0.55), wheels(1.55);
  out.push(slab("nav6", P(0.2, 1.98, 0.26, 0.24), 0.24, 0.36), slab("och6", P(0.18, 2.1, 0.33, 0.32), 0.36, 0.64), slab("shell6C", P(0.17, 2.12, 0.34, 0.33), 0.64, 0.72), slab("och6", P(0.18, 2.0, 0.32, 0.3), 0.72, 0.8));
  out.push(slab("glass6B", round([0.24, 1.14, T - 0.29, T + 0.29], 0.18), 0.8, 1.14), slab("shell6C", round([0.2, 1.18, T - 0.33, T + 0.33], 0.2), 1.14, 1.22), slab("gre6", round([0.3, 1.08, T - 0.25, T + 0.25], 0.16), 1.22, 1.28), ...[0.42, 0.7, 0.98].flatMap((x) => [-1, 1].map((s) => box("chr6", 0.035, 0.03, 0.34, x, T + s * 0.29, 0.8))));
  out.push(rod([2.08, T, 0.52], [2.16, T, 0.52], 0.11, 0.1, "chr6", 12), rod([2.14, T, 0.52], [2.19, T, 0.52], 0.07, 0.06, "lit6", 10), ...coil(1.55, T, 0.8, 0.15, 0.26), box("gre6", 0.55, 0.02, 0.16, 1.55, T - 0.335, 0.43), ...digit(6, 1.55, T - 0.35, 0.445, 0.13, "shell6C"), ball("amb6", 0.7, T, 1.32, 0.055));
  // the platform and its curved roof of ivory on mushroom posts
  out.push(slab("och6B", round([-2.3, 2.3, -0.68, 1.45], 0.25), 0, 0.14), slab("slab6C", round([-2.3, 2.3, -0.68, 1.45], 0.25, -0.04), 0.14, 0.18), box("glow6", 4.0, 0.03, 0.03, 0, -0.7, 0.09));
  out.push(...vault({ half: 0.66, z: 1.56, rise: 0.36, b0: -1.62, b1: 1.34, axis: "x", c: 0.46, role: "shell6", rib: "och6", stripe: "och6", ribs: 4 }));
  for (const x of [-1.3, -0.14, 1.02]) out.push(...spun([[0.13, 0.18], [0.075, 0.36], [0.07, 1.28], [0.3, 1.57]], 12, (_, ring) => ring === 0 ? "gre6" : "shell6C", x, 0.3), cyl("glow6", 0.2, 0.025, x, 0.3, 1.46, 12));
  // the back wall: ribbons, green doors on both faces
  out.push(box("shell6", 4.3, 0.14, 0.4, 0, 1.35, 0.14), box("glass6B", 4.3, 0.1, 0.46, 0, 1.35, 0.54), box("shell6C", 4.36, 0.18, 0.12, 0, 1.35, 1.0), box("och6", 4.38, 0.2, 0.05, 0, 1.35, 1.04), ...ribbon(-2.1, 2.1, 1.29, 0.54, 0.46, 0.3, 0.35, 3), ...turned(ribbon(-2.1, 2.1, -1.41, 0.54, 0.46, 0.3, 0.35, 5), 2 * Q));
  for (const x of [-1.35, 1.35]) out.push(...turned(roller(x, -1.43, 0.46, 0.68, 0.14), 2 * Q));
  // containers stacked at the east end, the fork robot with one more
  out.push(...container(1.95, -0.22, 0.18, 0.7, "azu6"), ...container(1.95, 0.26, 0.18, 0.7, "och6"), ...container(1.95, 0.75, 0.18, 0.7, "min6"), ...container(1.95, -0.02, 0.54, 0.7, "shell6"), ...container(1.95, 0.5, 0.54, 0.7, "gre6"), ...container(1.95, 0.26, 0.9, 0.7, "cor6"));
  out.push(slab("och6", round([0.3, 0.82, -0.28, 0.14], 0.14), 0.23, 0.45), cyl("shell6C", 0.15, 0.2, 0.62, -0.07, 0.45, 12, 0.08), box("gre6", 0.04, 0.2, 0.09, 0.47, -0.07, 0.5), ball("amb6", 0.62, -0.07, 0.72, 0.05), box("nav6", 0.07, 0.3, 0.82, 0.26, -0.07, 0.18), box("chr6", 0.4, 0.05, 0.03, 0.06, -0.18, 0.42), box("chr6", 0.4, 0.05, 0.03, 0.06, 0.04, 0.42), box("crate5", 0.34, 0.32, 0.3, 0.02, -0.07, 0.45), box("och6", 0.06, 0.33, 0.31, 0.02, -0.07, 0.45));
  for (const x of [0.4, 0.72]) for (const y of [-0.3, 0.16]) out.push(plate("nav6", [x, y, 0.26], 0.09, 0.06, 10));
  out.push(...[0, 1].flatMap((i) => [box("crate5B", 0.34, 0.34, 0.3, -0.9 + i * 0.4, 0.75, 0.18), box("och6", 0.35, 0.05, 0.31, -0.9 + i * 0.4, 0.75, 0.18)]));
  // the clock of the station on its round tower
  out.push(cyl("och6B", 0.3, 0.2, -2.02, 0.7, 0.14, 14), cyl("shell6", 0.21, 1.7, -2.02, 0.7, 0.34, 14), cyl("glow6", 0.23, 0.04, -2.02, 0.7, 1.7, 14), plate("och6", [-2.02, 0.68, 2.34], 0.37, 0.32, 20), plate("shell6C", [-2.02, 0.5, 2.34], 0.29, 0.03, 20), beam("nav6", [-2.02, 0.47, 2.34], [-2.02, 0.47, 2.56], 0.04), beam("nav6", [-2.02, 0.47, 2.34], [-1.87, 0.47, 2.3], 0.04), cyl("gre6", 0.16, 0.14, -2.02, 0.7, 2.68, 12, 0.04), ball("amb6", -2.02, 0.7, 2.88, 0.055), plate("shell6C", [-2.02, 0.86, 2.34], 0.29, 0.03, 20));
  out.push(...lamp(-2.2, -0.4 - rng() * 0.02, 1.1), ...lamp(2.3, -1.8, 0.9, -0.22), ...coil(-2.0, -0.25, 0.18, 0.13, 0.4));
  return [...out, ...neck6(0, 1.4, 4, "och6")];
}

// ---------- robot6: the garage of the porters round their charging station ----------
function robots(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-0.96, 0.96, -0.96, 0.96], 0.4)], C = 0.02;
  // the curved back of the garage: bays with their glowing plugs
  for (let i = 0; i < 9; i++) {
    const a = Q + ((i - 4) * Math.PI) / 11, at = (r: number): [number, number] => [Math.cos(a) * r, C + Math.sin(a) * r];
    out.push(box("shell6", 0.1, 0.25, 0.72, ...at(0.84), 0.02, a), box("och6", 0.15, 0.27, 0.1, ...at(0.83), 0.74, a), box("shell6C", 0.34, 0.26, 0.08, ...at(0.77), 0.84, a));
    if (i % 2) out.push(box("gre6", 0.05, 0.17, 0.2, ...at(0.775), 0.2, a), box("glow6", 0.04, 0.09, 0.07, ...at(0.745), 0.27, a));
    else out.push(box("glass6", 0.035, 0.18, 0.22, ...at(0.775), 0.44, a));
  }
  // the round station: its plate of yellow, the red arm of the original
  out.push(cyl("nav6", 0.45, 0.09, 0, C, 0.02, 18), cyl("glow6", 0.4, 0.025, 0, C, 0.11, 18), cyl("chr6B", 0.36, 0.09, 0, C, 0.11, 18), cyl("yel5", 0.29, 0.07, 0, C, 0.2, 18), cyl("shell6C", 0.13, 0.2, 0, C, 0.27, 12, 0.09));
  const p: Vec3[] = [[0, C, 0.45], [-0.14, C + 0.18, 1.02], [-0.02, C - 0.12, 1.4], [0.18, C - 0.3, 1.24]];
  out.push(beam("red6", p[0], p[1], 0.11), beam("red6", p[1], p[2], 0.09), beam("red6B", p[2], p[3], 0.07), ...p.slice(0, 3).map((q) => ball("chr6", q[0], q[1], q[2], 0.085)), ...[-1, 1].map((s) => beam("chr6B", p[3], [p[3][0] + s * 0.11, p[3][1], 1.08], 0.035)), box("crate5", 0.2, 0.2, 0.17, 0.18, C - 0.3, 0.9), box("och6", 0.04, 0.21, 0.18, 0.18, C - 0.3, 0.9));
  // three porters, a cable to each
  for (const [x, y, load] of [[-0.58, -0.3, true], [0.05, -0.66, false], [0.57, -0.24, true]] as [number, number, boolean][]) out.push(...carrier(x, y, rng, load), rod([x * 0.5, C + (y - C) * 0.5, 0.03], [x * 0.85, y * 0.85 + 0.1, 0.04], 0.02, 0.02, "gre6B", 5));
  // a charging tower of 3 with its niches, a porter in each
  const TX = 0.42, TY = 0.42;
  out.push(cyl("pane6", 0.3, 1.8, TX, TY, 0, 14), cyl("och6", 0.325, 0.06, TX, TY, 0.7, 14), cyl("och6", 0.325, 0.06, TX, TY, 1.1, 14), cyl("gre6", 0.325, 0.05, TX, TY, 1.5, 14), ...[0.9, 2.2, 3.5].map((a, i) => box(i % 2 ? "lit6" : "glow6", 0.03, 0.08, 0.16, TX + Math.cos(a) * 0.3, TY + Math.sin(a) * 0.3, 0.5 + i * 0.4, a)), cyl("och6B", 0.36, 0.1, TX, TY, 0, 14), cyl("shell6C", 0.32, 0.08, TX, TY, 1.8, 14), ball("glow6", TX, TY, 1.9, 0.06));
  for (const [z, a] of [[0.45, 0], [1.0, 2.1], [1.4, 4.2]] as [number, number][]) { const nx = TX + Math.cos(a) * 0.26, ny = TY + Math.sin(a) * 0.26; out.push(box("nav6", 0.14, 0.14, 0.4, nx, ny, z, a), ball("shell6C", nx, ny, z + 0.3, 0.06), ball("glow6", nx, ny, z + 0.36, 0.02)); }
  // behind: a green door, ochre posts, a sign
  out.push(...turned(roller(0, -C - 0.975, 0.3, 0.44, 0.06), 2 * Q), box("och6", 0.5, 0.03, 0.09, 0, C + 0.93, 0.58), cyl("cop6", 0.05, 0.3, -0.84, -0.42, 0, 8), ball("amb6", -0.84, -0.42, 0.34, 0.07), cyl("cop6", 0.05, 0.3, 0.84, -0.42, 0, 8), ball("amb6", 0.84, -0.42, 0.34, 0.07));
  return out;
}

// ---------- small things ----------
const thingA = (_rng: Rng): Primitive[] => [box("slab6D", 0.8, 0.66, 0.03, 0, 0, 0), ...container(0, -0.14, 0.03, 0.66, "och6", 0.26, 0.24), ...container(0, 0.15, 0.03, 0.66, "gre6", 0.26, 0.24), ...container(0.06, 0, 0.27, 0.56, "shell6", 0.28, 0.24), ...container(-0.08, 0.02, 0.51, 0.34, "cor6", 0.24, 0.2), box("glow6", 0.2, 0.02, 0.03, 0.06, -0.16, 0.4)];
const thingB = (rng: Rng): Primitive[] => [cyl("och6", 0.34, 0.015, 0, 0, 0, 16), cyl("slab6C", 0.3, 0.022, 0, 0, 0, 16), ...carrier(0, 0, rng, true, 1.15)];
const thingC = (_rng: Rng): Primitive[] => [cyl("och6B", 0.17, 0.07, 0, 0, 0, 12), cyl("shell6", 0.085, 0.5, 0, 0, 0.07, 12), cyl("glow6", 0.095, 0.03, 0, 0, 0.36, 12), slab("shell6C", round([-0.24, 0.24, -0.06, 0.06], 0.05), 0.55, 0.95), box("gre6", 0.4, 0.02, 0.32, 0, -0.065, 0.59), ...digit(5, -0.08, -0.085, 0.65, 0.2, "shell6C"), ...digit(2, 0.08, -0.085, 0.65, 0.2, "shell6C"), box("och6", 0.48, 0.13, 0.05, 0, 0, 0.95), ball("amb6", 0, 0, 1.05, 0.055)];

export const STORE5_NEW: Record<string, Model> = {
  cold6: one(4, 4, cold), vault6: one(3, 3, safe), silo6: one(4, 3, silo), freight6: one(5, 4, freight), robot6: one(2, 2, robots),
  gadget6: { w: 1, d: 1, parts: { A: thingA, B: thingB, C: thingC } },
};
