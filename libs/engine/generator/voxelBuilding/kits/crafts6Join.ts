/** Two trades of age 6 that stand apart, the magnet and the lamps: their object, big and in front, beside a shell of ivory. Pure. */
import { apron, beam, box, cable, coil, cyl, disc, drawn, insulator, lamp, type Model, moved, neck6, one, planter, portal, type Primitive, Q, rock, rod, round, roundHouse, type Rng, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

const even = () => 0.5;
const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, even, 0, 1);
/** A path of straight pieces through `pts`. */
const path = (role: string, pts: Vec3[], w: number): Primitive[] => pts.slice(1).map((p, i) => beam(role, pts[i], p, w));

// ---------- magnet6: a round works of three storeys, the huge red horseshoe upright on its coil on the roof ----------
/** Its drum, radius r: storeys of glass and cream from a red foot, a red band over the ground floor, copper pilasters, a flat roof. */
const magnetDrum = (r: number, rng: Rng): Primitive[] => {
  const n = 32, ap = (r - 0.07) * Math.cos(Math.PI / n), out: Primitive[] = [slab("slab6D", disc(r + 0.08, 0, 0, n), 0, 0.06), slab("red6", disc(r + 0.02, 0, 0, n), 0.06, 0.2)];
  for (const [z0, z1] of [[0.2, 0.74], [1.08, 1.56], [1.68, 2.14]]) {
    out.push(slab(z0 > 1.5 ? "glass6" : "glass6B", disc(r - 0.07, 0, 0, n), z0, z1));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, m = a + Math.PI / n;
      out.push(box("chr6", 0.035, 0.035, z1 - z0, Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), z0, a));
      if (rng() < 0.32) out.push(box("lit6", 0.02, (TAU * r) / n - 0.08, z1 - z0 - 0.04, Math.cos(m) * (ap + 0.004), Math.sin(m) * (ap + 0.004), z0 + 0.02, m));
    }
  }
  out.push(slab("shell6C", disc(r + 0.02, 0, 0, n), 0.74, 0.84), slab("red6", disc(r + 0.05, 0, 0, n), 0.84, 1.02), slab("shell6C", disc(r + 0.07, 0, 0, n), 1.02, 1.08), slab("shell6C", disc(r + 0.02, 0, 0, n), 1.56, 1.68));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, c = Math.cos(a), q = Math.sin(a);
    out.push(box("cop6", 0.11, 0.15, 2.08, c * r, q * r, 0.06, a), box("cop6C", 0.15, 0.19, 0.08, c * r, q * r, 2.06, a), ball("chr6", c * (r + 0.055), q * (r + 0.055), 0.93, 0.045));
  }
  // the cornice, its line of light, the roof with its red kerb
  return [...out, slab("shell6C", disc(r + 0.08, 0, 0, n), 2.14, 2.24), slab("glow6", disc(r + 0.095, 0, 0, n), 2.17, 2.2), slab("red6", disc(r + 0.06, 0, 0, n), 2.24, 2.32), slab("slab6", disc(r - 0.06, 0, 0, n), 2.32, 2.335)];
};
function magnet(rng: Rng): Primitive[] {
  const R = 1.18, A = 0.86, B = 0.42, ROOF = 2.335, FOOT = ROOF + 0.42, Z = FOOT + A - 0.04, TOP = Z + 0.46, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.55), ...magnetDrum(R, rng)];
  // the porch: a frame of cream, the door, a striped awning
  out.push(box("shell6C", 0.7, 0.24, 0.84, 0, -1.1, 0), ...portal(0, -1.22, 0.42, 0.69, "cop6"));
  for (let i = 0; i < 5; i++) out.push(drawn(i % 2 ? "shell6C" : "red6", [[-1.44, 0.84], [-1.44, 0.9], [-1.16, 1.06], [-1.16, 0.96]], "x", -0.4 + i * 0.16, -0.24 + i * 0.16));
  // the coil ring on the roof, its collar of chrome and the saddle of the magnet; vents and insulators round it
  out.push(cyl("nav6", 0.92, 0.05, 0, 0, ROOF, 24));
  for (let i = 0; i < 4; i++) out.push(...spun([[0.79, ROOF + 0.05 + i * 0.08], [0.9, ROOF + 0.09 + i * 0.08], [0.79, ROOF + 0.13 + i * 0.08]], 24, () => i % 2 ? "cop6" : "cop6B"));
  out.push(cyl("shell6C", 0.85, 0.05, 0, 0, ROOF + 0.37, 24), cyl("glow6", 0.62, 0.02, 0, 0, ROOF + 0.42, 20), cyl("chr6", 0.52, 0.025, 0, 0, ROOF + 0.43, 20));
  for (const s of [-1, 1]) out.push(box("cop6C", 0.2, 0.5, 0.3, s * 0.44, 0, FOOT - 0.01), box("chr6", 0.22, 0.54, 0.05, s * 0.44, 0, FOOT + 0.29));
  for (const [x, y] of [[-0.76, -0.76], [0.76, -0.76], [-0.76, 0.76], [0.76, 0.76]]) out.push(...insulator(x, y, ROOF, 1.1));
  // the horseshoe: a half ring and two arms, its poles of chrome and gold
  const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Z + Math.sin(a) * r];
  for (let i = 0; i < 12; i++) { const a = Math.PI * (1 + i / 12), b = Math.PI * (1 + (i + 1) / 12); out.push(drawn("red6", [at(A, a), at(A, b), at(B, b), at(B, a)], "y", -0.22, 0.22)); }
  for (const s of [-1, 1]) {
    const x = (s * (A + B)) / 2, w = A - B;
    out.push(box("red6", w, 0.44, TOP - Z, x, 0, Z), box("shell6C", w + 0.05, 0.49, 0.07, x, 0, TOP), box("chr6", w, 0.44, 0.22, x, 0, TOP + 0.07), box("och6", w + 0.06, 0.5, 0.22, x, 0, TOP + 0.29), box("lit6", w - 0.12, 0.3, 0.04, x, 0, TOP + 0.51));
    for (let i = 0; i < 6; i++) out.push(ball(i % 2 ? "chr6B" : "nav6B", x + (rng() - 0.5) * 0.3, i % 3 ? -0.25 : 0.25, TOP + 0.09 + rng() * 0.3, 0.055));
  }
  // the arcs from pole to pole
  for (const [rise, d] of [[0.04, 0], [0.18, -0.12], [0.32, 0.1]]) out.push(...path("glow6", Array.from({ length: 9 }, (_, i): Vec3 => { const t = i / 8; return [-0.45 + 0.9 * t, d, TOP + 0.44 + Math.sin(t * Math.PI) * rise + (i % 2 ? 0.05 : 0)]; }), 0.045));
  // at the corners: two coils in front, pots behind, scrap drawn to the walls
  out.push(...coil(-1.16, -1.16, 0, 0.19, 0.55), ...coil(1.16, -1.16, 0, 0.19, 0.55));
  out.push(...planter(-1.16, 1.16, 0, 0.21, rng), ...planter(1.16, 1.16, 0, 0.21, rng));
  for (const [x, y] of [[-0.68, -1.3], [0.7, -1.3], [1.3, -0.62], [-1.3, 0.62], [0.72, 1.28]]) for (let i = 0; i < 4; i++) { const s = 0.04 + rng() * 0.045; out.push(rock(i % 3 ? "chr6B" : i ? "cop6" : "nav6B", x + (rng() - 0.5) * 0.2, y + (rng() - 0.5) * 0.14, s * 0.8, s, s, s * 0.8, rng, 0.3, 0)); }
  return [...out, ...neck6(0, 1.04, 3)];
}

// ---------- bulb6: a round house crowned with a great lit bulb, a tray of small ones ----------
function bulb(rng: Rng): Primitive[] {
  const C = 0.3, out: Primitive[] = [...apron([-1.46, 1.46, -1.46, 1.46], 0.6), ...roundHouse(0, C, 0.95, 2, "och6", true)];
  out.push(...moved(turned(portal(0, -0.95, 0.4, 0.56, "cop6"), 3 * Q), 0, C));
  // the screw of copper, the glass swelling above it; the bulb is 1.6 times the one of before, on a tower of three floors
  const z = 1.3, K = 1.04;
  for (let i = 0; i < 4; i++) out.push(...spun([[0.34 * K, z + i * 0.1 * K], [0.45 * K, z + (i * 0.1 + 0.05) * K], [0.34 * K, z + (i * 0.1 + 0.1) * K]], 16, () => i % 2 ? "cop6" : "cop6C", 0, C));
  const k: [number, number][] = [[0.34, 0.4], [0.42, 0.56], [0.64, 0.82], [0.78, 1.1], [0.8, 1.34], [0.72, 1.62], [0.53, 1.85], [0.28, 1.98], [0, 2.03]].map(([r, u]): [number, number] => [r * K, z + u * K]);
  out.push(...spun(k, 18, (s) => s % 3 ? "lit6" : "shell6C", 0, C));
  // its filament glowing through, on the face that looks out
  const p = (d: number, r: number, up: number): Vec3 => [Math.cos(-1.5 * Q + d) * r * K, C + Math.sin(-1.5 * Q + d) * r * K, z + up * K];
  for (const s of [-1, 1]) out.push(...path("nav6", [p(s * 0.09, 0.47, 0.57), p(s * 0.17, 0.79, 1.05), p(s * 0.34, 0.83, 1.45)], 0.03));
  out.push(...path("amb6", Array.from({ length: 9 }, (_, i) => p(-0.34 + i * 0.085, 0.84, i % 2 ? 1.6 : 1.42)), 0.055));
  out.push(ball("glow6", 0, C, z + 2.03 * K + 0.1, 0.1));
  // the tray of small bulbs
  out.push(slab("chr6", round([-0.95, 0.95, -1.36, -0.76], 0.18), 0.26, 0.3), slab("nav6B", round([-0.9, 0.9, -1.31, -0.81], 0.15), 0.3, 0.315));
  for (const x of [-0.75, 0.75]) for (const y of [-1.22, -0.9]) out.push(rod([x, y, 0], [x, y, 0.28], 0.03, 0.03, "chr6B", 6));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = -0.72 + i * 0.288, y = -1.21 + j * 0.27; out.push(cyl("cop6", 0.055, 0.08, x, y, 0.315, 8), ball((i + j * 2) % 3 ? "shell6C" : "lit6", x, y, 0.49, 0.105)); }
  out.push(...coil(1.14, -0.55, 0, 0.18, 0.55), ...cable([1.14, -0.55, 0.55], [0.4, C - 0.2, 0.98], 0.1, "cop6D", 0.022), ...lamp(-1.24, -0.3, 1.1), ...planter(-1.15, 0.9, 0, 0.19, rng), ...planter(1.18, 0.6, 0, 0.19, rng));
  return [...out, ...neck6(0, C + 0.76, 3)];
}

export const CRAFTS6_JOIN: Record<string, Model> = {
  magnet6: one(3, 3, magnet), bulb6: one(3, 3, bulb),
};
