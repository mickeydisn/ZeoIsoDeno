/**
 * Towers of the residence, age 6: the joining houses. Each part is another building on the podium of its kind: round
 * bodies stepped back (tower), wide blocks of floors (stack, stepped), gardens on stairs and hills, a dome over a
 * winter park. Pure.
 */
import { archway, band, beam, box, cyl, disc, dome, drawn, hedge, JOINS, joined, layer, type Model, moved, planter, portal, type Primitive, Q, type Rect, ribbon, rock, round, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

/** The podium of a house: its ground, its glass and its terraces, gardens along the front; `top` is its roof. */
export function terraces(part: string, rng: Rng, floors: number, role: string, r = 0.62): { body: Primitive[]; top: number } {
  const F = 0.68, out: Primitive[] = [...layer(part, "slab6D", 0, 0.06, 0.1, r), ...layer(part, "glass6B", 0.06, 0.66, -0.14, r), ...layer(part, "shell6C", 0.66, 0.78, 0.06, r), ...band(part, "glow6", 0.63, 0.04, 0.03, r)];
  for (let f = 1; f < floors; f++) {
    const z = 0.78 + (f - 1) * F, back = f % 2 ? -0.16 : -0.1;
    out.push(...layer(part, f % 2 ? "glass6" : "glass6B", z, z + F - 0.12, back, r), ...layer(part, "shell6", z + F - 0.12, z + F, 0.04, r));
    // a parapet of enamel, the green behind it
    out.push(...layer(part, f % 2 ? role : "shell6C", z, z + 0.13, 0.05, r), ...layer(part, "soil6", z + 0.1, z + 0.135, 0.0, r));
  }
  const top = 0.78 + (floors - 1) * F;
  for (const { d, x0, x1, door } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -1.5 ? x0 : x0 + r * 0.8, b = x1 === 1.5 ? x1 : x1 - r * 0.8;
    for (let f = 1; f < floors; f++) { const z = 0.78 + (f - 1) * F, y = -1.2 + (f % 2 ? 0.16 : 0.1); s.push(...ribbon(a, b, y, z + 0.13, F - 0.25, 0.3, 0.42, f * 3 + d), ...(f % 2 ? hedge(a, b, -1.17, z + 0.12, rng, 0.11) : [])); }
    s.push(...(door ? [...ribbon(a, -0.5, -1.06, 0.06, 0.57, 0.28, 0.65, d), ...ribbon(0.5, b, -1.06, 0.06, 0.57, 0.28, 0.65, d + 2), ...moved(portal(0, 0, 0.7, 0.6, role), 0, -1.08), ...awning(role), box("glow6", 1.1, 0.03, 0.03, 0, -1.4, 0.67), ...planter(-0.62, -1.3, 0.06, 0.12, rng), ...planter(0.62, -1.3, 0.06, 0.12, rng, "cor6")] : ribbon(a, b, -1.06, 0.06, 0.57, 0.28, 0.65, d)));
    out.push(...turned(s, d * Q));
  }
  // over a lower neighbour its joint is seen: bars and light there too
  JOINS[part].forEach((open, d) => { if (open) for (let f = 1; f < floors; f++) out.push(...turned(ribbon(-1, 1, -1.49, 0.91 + (f - 1) * F, F - 0.25, 0.3, 0.42, f * 5 + d), d * Q)); });
  return { body: out, top };
}
/** The awning over a door: six stripes of enamel, alternating the role and ivory, 1.1 wide and 0.32 deep, at 0.66. */
const awning = (role: string): Primitive[] => Array.from({ length: 6 }, (_, i) => box(i % 2 ? "shell6C" : role, 1.1 / 6, 0.32, 0.05, -0.55 + (i + 0.5) * (1.1 / 6), -1.24, 0.66));
/** A roof of grass in its rim. */
export const lawn = (part: string, z: number, r = 0.62): Primitive[] => [...layer(part, "shell6C", z, z + 0.12, 0.05, r), ...layer(part, "leafB", z + 0.09, z + 0.13, -0.06, r)];

/** A curved balcony over a quarter turn of a round wall about (cx, cy): from radius r out 0.16, a floor of ivory 0.04 thick, a parapet of `role` 0.13 high on its edge; five short turned boxes each, from the angle a0. */
export function arcBalcony(cx: number, cy: number, r: number, z: number, a0: number, role: string): Primitive[] {
  const out: Primitive[] = [], n = 5, da = (Math.PI / 2) / n, rm = r + 0.08, len = rm * da * 1.12;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * da, t = a + Math.PI / 2, px = Math.cos(a), py = Math.sin(a);
    out.push(box("shell6C", len, 0.16, 0.04, cx + px * rm, cy + py * rm, z, t), box(role, len, 0.03, 0.13, cx + px * (r + 0.145), cy + py * (r + 0.145), z + 0.04, t));
  }
  return out;
}
/** A balcony on a front: `y` is the wall face (the glass), `x` its centre, `z` its floor. A slab of ivory sticks out toward -y, a parapet of `role` on its outer edge and at both ends, the green and a chair, a parasol, a plant or a lamp behind it (k picks), and a lit door on the wall. */
export function balcony(x: number, y: number, z: number, w: number, role: string, k: number): Primitive[] {
  const still = () => 0.5, yi = y - 0.11, zi = z + 0.04;
  const out: Primitive[] = [box("shell6C", w, 0.22, 0.04, x, yi, z), box(role, w, 0.03, 0.13, x, y - 0.205, zi), box(role, 0.03, 0.22, 0.13, x - w / 2 + 0.015, yi, zi), box(role, 0.03, 0.22, 0.13, x + w / 2 - 0.015, yi, zi), box("lit6", 0.16, 0.03, 0.3, x, y + 0.005, zi)];
  if (k % 3 === 0) out.push(rock("leaf", x - 0.06, yi, zi, 0.07, 0.07, 0.07, still, 0.2, 0), rock("leafC", x + 0.07, yi - 0.02, zi, 0.07, 0.07, 0.07, still, 0.2, 0));
  else if (k % 3 === 1) out.push(box("wood6", 0.1, 0.08, 0.09, x - 0.08, yi, zi), cyl("chr6", 0.012, 0.24, x + 0.08, yi, zi, 6), cyl("cor6", 0.1, 0.05, x + 0.08, yi, zi + 0.22, 10, 0.02));
  else out.push(rock("leafC", x - 0.06, yi, zi, 0.08, 0.08, 0.08, still, 0.2, 0), rock("leaf", x + 0.05, yi - 0.02, zi, 0.06, 0.06, 0.06, still, 0.2, 0), rock("glow6", x + 0.12, yi, zi + 0.12, 0.03, 0.03, 0.03, still, 0, 1));
  return out;
}
/** A body of a tower: its floors, how far its plan is set back, a sky lobby at its foot, what stands on its roof. */
export interface Body { floors: number; in: number; lobby?: boolean; gap?: number; after?: (z: number) => Primitive[] }
/** A tower on a podium at z0: bodies stacked, each its plan shrunk by `in`, floors of F, a planted terrace at each set-back. */
export function tower(z0: number, [x0, x1, y0, y1]: Rect, r: number, bodies: Body[], role: string, rng: Rng, seed: number, F = 0.68): { body: Primitive[]; top: number } {
  const out: Primitive[] = [];
  let z = z0, below: Rect | null = null;
  bodies.forEach((b, k) => {
    const R: Rect = [x0 + b.in, x1 - b.in, y0 + b.in, y1 - b.in], hw = (R[1] - R[0]) / 2, rr = Math.min(r, hw - 0.02), cx = (R[0] + R[1]) / 2, cy = (R[2] + R[3]) / 2;
    if (below) {
      // the terrace of the body below: soil and lawn round its rim, bushes along the rim
      const pw = (below[1] - below[0]) / 2, rp = Math.min(r, pw - 0.02), m = (hw + pw) / 2, s = Math.max(0, hw - rr - 0.05);
      out.push(slab("soil6", round(below, rp, -0.02), z, z + 0.04), slab("leafB", round(below, rp, -0.09), z + 0.04, z + 0.08));
      const bx = (below[0] + below[1]) / 2, by = (below[2] + below[3]) / 2;
      for (const t of [-s, 0, s]) for (const [x, y] of [[t, -m], [t, m], [-m, t], [m, t]]) out.push(rock(t > 0 ? "leaf" : "leafC", bx + x, by + y, z + 0.08, 0.08, 0.08, 0.07, rng, 0.2, 0));
    }
    // the plinth of the body, then its floors
    out.push(slab("shell6B", round(R, rr, 0.02), z, z + 0.1));
    z += 0.1;
    const base = z;
    for (let f = 0; f < b.floors; f++) {
      const lobby = !!b.lobby && f === 0, h = lobby ? 1 : F, zf = z, seedF = seed * 17 + k * 7 + f * 3;
      out.push(slab(lobby ? "glass6C" : f % 2 ? "glass6" : "glass6B", round(R, rr, -0.12), zf, zf + h - 0.12), slab("shell6", round(R, rr, 0.03), zf + h - 0.12, zf + h), slab(f % 2 ? "shell6C" : role, round(R, rr, 0.05), zf, zf + 0.13));
      // ribbons of glass on all four sides, a sky lobby all lit
      for (let d = 0; d < 4; d++) out.push(...moved(turned(ribbon(-hw + 0.3, hw - 0.3, -hw + 0.11, zf + 0.14, h - 0.27, 0.3, lobby ? 0.95 : 0.4, seedF + d), d * Q), cx, cy));
      // every fourth floor a thin line of light
      if (f % 4 === 3 && f < b.floors - 1) out.push(slab("glow6", round(R, rr, 0.075), zf + 0.13, zf + 0.16));
      z = zf + h;
    }
    // the lift line on the front: two enamel fins and the light between them, the whole body high
    const H = z - base;
    out.push(box("shell6C", 0.05, 0.1, H, cx - 0.1, cy - hw + 0.02, base), box("shell6C", 0.05, 0.1, H, cx + 0.1, cy - hw + 0.02, base), box("glow6", 0.1, 0.03, H, cx, cy - hw + 0.03, base));
    if (b.after) out.push(...b.after(z));
    z += b.gap ?? 0;
    below = R;
  });
  return { body: out, top: z };
}
/** A block of `floors` on the rectangle R with round corners r: a plinth, glass on all four sides, a band of enamel at each foot. On a block with square sides (not a drum), balc: two balconies per side from the second floor up (one when the side is short), alternating its two colours, shifted by floor. */
export function stack(z0: number, R: Rect, r: number, floors: number, F: number, role: string, seed: number, balc?: [string, string]): { body: Primitive[]; top: number } {
  const [x0, x1, y0, y1] = R, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rr = Math.min(r, hx - 0.02, hy - 0.02), out: Primitive[] = [slab("shell6B", round(R, rr, 0.02), z0, z0 + 0.1)];
  let z = z0 + 0.1;
  for (let f = 0; f < floors; f++) {
    const zf = z;
    out.push(slab(f % 2 ? "glass6" : "glass6B", round(R, rr, -0.12), zf, zf + F - 0.12), slab("shell6", round(R, rr, 0.03), zf + F - 0.12, zf + F), slab(f % 2 ? "shell6C" : role, round(R, rr, 0.05), zf, zf + 0.13));
    // ribbons of glass on the four sides, each side drawn as the front and turned into place
    if (rr > hx - 0.1) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, q = rr - 0.1; out.push(box((i * 7 + f * 5) % 10 < 4 ? "lit6" : "chr6", 0.03, (i * 7 + f * 5) % 10 < 4 ? 0.22 : 0.04, F - 0.27, cx + Math.cos(a) * q, cy + Math.sin(a) * q, zf + 0.14, a)); }
    else for (let d = 0; d < 4; d++) {
      const odd = d % 2 === 1, L = (odd ? hy : hx) - Math.max(0.3, rr * 0.7), D = odd ? hx : hy;
      out.push(...moved(turned(ribbon(-L, L, -D + 0.11, zf + 0.14, F - 0.27, 0.3, 0.55, seed + f * 4 + d), d * Q), cx, cy));
      if (balc && f > 0) {
        // two balconies on a long side, one on a short one, the pair moved a little on the odd floors
        const n = L >= 0.5 ? 2 : 1, sh = f % 2 ? 0.12 : 0, xs = n === 2 ? [-L / 2 + sh, L / 2 + sh] : [sh], bp: Primitive[] = [];
        xs.forEach((x, i) => bp.push(...balcony(x, -D + 0.11, zf + 0.2, 0.42, balc[(i + f + d) % 2], f * 4 + d + i)));
        out.push(...moved(turned(bp, d * Q), cx, cy));
      }
    }
    z = zf + F;
  }
  out.push(slab("shell6C", round(R, rr, 0.06), z, z + 0.06));
  return { body: out, top: z };
}
/** One storey block of a stepped building: its plan, its corners, its floors, its colour; `lawn`: a garden on its roof. */
export interface Step { at: Rect; r?: number; floors: number; role?: string; lawn?: boolean; pool?: boolean; balc?: [string, string] }
/** A building of wide blocks, each on the one before it (or beside it with `from`), gardens and pools on the free roofs. */
export function stepped(z0: number, steps: Step[], role: string, rng: Rng, seed: number, F = 0.62): { body: Primitive[]; top: number } {
  const body: Primitive[] = [];
  let z = z0;
  steps.forEach((k, i) => {
    const b = stack(z, k.at, k.r ?? 0.2, k.floors, F, k.role ?? role, seed + i * 5, k.balc), next = steps[i + 1]?.at;
    body.push(...b.body);
    z = b.top + 0.06;
    if (k.pool || k.lawn) body.push(slab(k.pool ? "wood6" : "leafB", round(k.at, k.r ?? 0.2, -0.1), z, z + 0.03));
    // what stands on the free part of the roof: bushes along the rim, where the next block is not
    const [x0, x1, y0, y1] = k.at, free = (x: number, y: number) => !next || x < next[0] - 0.08 || x > next[1] + 0.08 || y < next[2] - 0.08 || y > next[3] + 0.08;
    // a bush is kept only inside the rounded corner: its centre at least its radius (0.12) inside the arc
    const cr = k.r ?? 0.2, inArc = (x: number, y: number) => Math.hypot(x - Math.min(Math.max(x, x0 + cr), x1 - cr), y - Math.min(Math.max(y, y0 + cr), y1 - cr)) <= cr - 0.12;
    if (k.lawn) for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.26) for (const y of [y0 + 0.16, y1 - 0.16]) if (free(x, y)) { const bush = rock((x * 10 | 0) % 2 ? "leaf" : "leafC", x, y, z + 0.08, 0.12, 0.1, 0.09, rng, 0.2, 0); if (inArc(x, y)) body.push(bush); }
  });
  return { body, top: z };
}
/** A pool on a roof: its rim, its water, two deck chairs and a parasol. */
const pool = (x: number, y: number, z: number, w: number, d: number): Primitive[] => [slab("shell6C", round([x - w / 2, x + w / 2, y - d / 2, y + d / 2], 0.14, 0.06), z, z + 0.07), slab("azu6", round([x - w / 2, x + w / 2, y - d / 2, y + d / 2], 0.14), z + 0.06, z + 0.085), slab("glow6", round([x - w / 2 + 0.08, x + w / 2 - 0.08, y - d / 2 + 0.06, y + d / 2 - 0.06], 0.08), z + 0.085, z + 0.09)];
/** A low lift house on a roof, with its canopy. */
const attic = (x: number, y: number, z: number, w: number, d: number, role: string): Primitive[] => [slab("glass6C", round([x - w / 2, x + w / 2, y - d / 2, y + d / 2], 0.08), z, z + 0.4), slab("shell6C", round([x - w / 2, x + w / 2, y - d / 2, y + d / 2], 0.08, 0.1), z + 0.4, z + 0.47), slab(role, round([x - w / 2, x + w / 2, y - d / 2, y + d / 2], 0.08, 0.04), z + 0.47, z + 0.52)];
/** A low pergola on a roof, along x about 0 at y: `half` long to each side, `d` to each side of y. */
const pergola = (z: number, y: number, half: number, d: number, rng: Rng): Primitive[] => [-half, half].flatMap((x) => [y - d, y + d].map((py) => cyl("chr6", 0.025, 0.36, x, py, z, 6))).concat([y - d, y + d].map((py) => box("cor6", half * 2 + 0.12, 0.05, 0.05, 0, py, z + 0.36)), [-1, 0, 1].flatMap((i) => [box("wood6", 0.06, d * 2 + 0.08, 0.03, i * half * 0.8, y, z + 0.4), rock("leaf", i * half * 0.8, y + i * d * 0.4, z + 0.47, 0.12, 0.13, 0.07, rng, 0.2, 0)]));
// ---------- the residence kinds ----------
/** Coral: full round and stepped blocks on a garden podium. */
const ring6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 3, "cor6"), z = top + 0.13, C: [string, string] = ["cor6", "shell6C"];
  body.push(...lawn(part, top));
  if (part === "Lone") {
    // the round house: a full drum of three floors, a smaller one with a glass dome on its garden
    const t = stepped(z, [{ at: [-1.05, 1.05, -1.05, 1.05], r: 0.8, floors: 3, lawn: true }, { at: [-0.68, 0.68, -0.6, 0.76], r: 0.6, floors: 1 }], "cor6", rng, 1);
    body.push(...t.body, ...dome(0, 0.08, t.top, 0.5, 0.42));
  } else if (part === "End") {
    // in row 0 a slab tower of three floors, a set-back block of two on its garden and the attic; a low block with its lawn in row 1, a garden in row 2
    const a = stack(z, [-0.95, 0.95, -1.18, -0.64], 0.2, 3, 0.64, "cor6", 4, C), b = stack(a.top + 0.06, [-0.72, 0.45, -1.16, -0.66], 0.2, 2, 0.64, "ros6", 5, C);
    const L: Rect = [-0.95, 0.75, -0.34, 0.34], w = stack(z, L, 0.2, 2, 0.64, "cor6", 7, C), wt = w.top + 0.06;
    body.push(...a.body, ...b.body, ...attic(-0.14, -0.91, b.top + 0.06, 0.6, 0.34, "cor6"), ...hedge(0.55, 0.88, -0.91, a.top + 0.06, rng, 0.12));
    body.push(...w.body, slab("leafB", round(L, 0.2, -0.06), wt, wt + 0.03), ...hedge(-0.85, 0.65, 0.12, wt + 0.03, rng, 0.14), ...planter(-0.65, 0.85, z, 0.17, rng), ...planter(0.65, 0.85, z, 0.15, rng, "cor6"), ...pergola(z, 0.85, 0.36, 0.22, rng));
  } else if (part === "Line") {
    // a slim slab of four floors across row 1, balconies in a checkerboard of coral and ivory, a pergola on the roof
    const t = stack(z, [-1, 1, -0.36, 0.36], 0.2, 4, 0.64, "cor6", 6, C), zt = t.top + 0.62;
    body.push(...t.body, slab("leafB", round([-0.92, 0.92, -0.32, 0.32], 0.15), t.top + 0.06, t.top + 0.09));
    for (const x of [-0.8, 0, 0.8]) for (const y of [-0.27, 0.27]) body.push(cyl("chr6", 0.03, 0.62, x, y, t.top, 6));
    for (const y of [-0.27, 0.27]) body.push(box("cor6", 1.9, 0.06, 0.06, 0, y, zt));
    for (let i = 0; i < 7; i++) { const x = -0.84 + i * 0.28; body.push(box("wood6", 0.06, 0.7, 0.04, x, 0, zt + 0.02), rock("leaf", x, (i % 3 - 1) * 0.18, zt + 0.1, 0.13, 0.18, 0.08, rng, 0.2, 0)); }
    body.push(...planter(-0.7, -0.86, z, 0.17, rng), ...planter(0.5, -0.86, z, 0.14, rng, "cor6"), ...hedge(-0.3, 0.2, -0.9, z, rng, 0.13), ...pergola(z, 0.85, 0.36, 0.22, rng));
  } else if (part === "Turn") {
    // an L of blocks round the corner, its corner higher, round, with a lounge of glass; the wings lawned on their roofs
    const c = stack(z, [-1.1, 0.25, -1.1, 0.25], 0.6, 4, 0.64, "cor6", 9, C);
    const w1 = stack(z, [0.1, 1.05, -1.02, 0.0], 0.15, 2, 0.64, "cor6", 7, C), w2 = stack(z, [-1.02, 0.0, 0.1, 1.05], 0.15, 2, 0.64, "cor6", 8, C);
    body.push(...w1.body, ...w2.body, ...c.body, ...[[-0.5, -0.5, Math.PI], [-0.5, -0.35, Math.PI / 2], [-0.35, -0.35, 0]].flatMap(([x, y, a0], i) => arcBalcony(x, y, 0.6, z + 0.3 + (i + 1) * 0.64, a0, "cor6")), slab("leafB", round([0.1, 1.05, -1.02, 0.0], 0.15, -0.1), w1.top + 0.06, w1.top + 0.09), slab("leafB", round([-1.02, 0.0, 0.1, 1.05], 0.15, -0.1), w2.top + 0.06, w2.top + 0.09));
    for (const [x, y] of [[0.65, -0.5], [-0.5, 0.65]]) body.push(...planter(x, y, z + 1.44, 0.17, rng));
    body.push(slab("glass6C", round([-0.85, 0.0, -0.85, 0.0], 0.36), c.top + 0.06, c.top + 0.5), slab("shell6C", round([-0.85, 0.0, -0.85, 0.0], 0.36, 0.16), c.top + 0.5, c.top + 0.58), slab("cor6", round([-0.85, 0.0, -0.85, 0.0], 0.36, 0.08), c.top + 0.58, c.top + 0.62));
  } else {
    // a wide drum of three floors, a green court on its roof under a ring canopy on posts
    const d = stack(z, [-1.05, 1.05, -1.05, 1.05], 1.03, 3, 0.64, "cor6", 10), zt = d.top + 0.06;
    body.push(...d.body, ...[1, 2].flatMap((f) => arcBalcony(0, 0, 1.05, z + 0.3 + f * 0.64, ((f - 1) * Math.PI) / 2, "cor6")), slab("leafB", disc(0.72, 0, 0, 20), zt, zt + 0.05), rock("leaf", -0.25, 0.1, zt + 0.2, 0.24, 0.24, 0.2, rng, 0.2, 0), rock("leafC", 0.3, -0.2, zt + 0.17, 0.18, 0.18, 0.16, rng, 0.2, 0), rock("leaf", 0.05, 0.36, zt + 0.17, 0.18, 0.18, 0.16, rng, 0.2, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; body.push(cyl("chr6", 0.03, 0.55, Math.cos(a) * 0.9, Math.sin(a) * 0.9, zt, 6)); }
    body.push(...spun([[0.74, zt + 0.55], [1.08, zt + 0.6], [1.08, zt + 0.67], [0.74, zt + 0.69]], 24, () => "shell6C", 0, 0));
  }
  return body;
});

/** Floors of the wide podium, by part: the towers get their height from it. */
const PROW_FLOORS: Record<string, number> = { Lone: 3, End: 3, Line: 3, Turn: 6, Fork: 6 };

/** Blue: wide blocks of glass with pools and sky lounges, the highest of the joining houses. */
const prow6: Model = joined((part, rng) => {
  const r = part === "End" ? 0.66 : 1.05; // the round corners of the gable stay in its row
  const { body, top } = terraces(part, rng, PROW_FLOORS[part], "azu6", r), z = top + 0.12, B: [string, string] = ["azu6", "shell6C"];
  body.push(...layer(part, "shell6C", top, z, 0.05, r), ...layer(part, "wood6", z - 0.02, z + 0.015, -0.08, r));
  const base = z + 0.015;
  if (part === "Lone") {
    // the pool house: a wide block, over it a second one pulled back, the pool and its deck on the terrace between them
    const t = stepped(base, [{ at: [-1.05, 1.05, -1.05, 1.05], r: 0.4, floors: 3, pool: true, balc: B }, { at: [-1.0, 1.0, 0.0, 1.0], r: 0.35, floors: 3, role: "azu6B" }], "azu6", rng, 3), zp = base + 3 * 0.62 + 0.19;
    body.push(...t.body, ...pool(-0.1, -0.52, zp, 1.3, 0.5), cyl("chr6", 0.02, 0.36, 0.78, -0.5, zp, 6), cyl("cor6", 0.24, 0.08, 0.78, -0.5, zp + 0.34, 10, 0.03), ...attic(0.35, 0.5, t.top, 0.9, 0.55, "azu6"));
  } else if (part === "End") {
    // the one true tower of the row, in row 0: eight floors, a sky lounge that juts out, a garden on its canopy; a low block in row 1, the pool in row 2
    const t = stack(base, [-0.95, 0.95, -1.19, -0.63], 0.27, 8, 0.6, "azu6", 4), zl = t.top + 0.06, R: Rect = [-0.97, 0.97, -1.2, -0.66];
    body.push(...t.body, slab("lit6", round(R, 0.27, -0.08), zl, zl + 0.5), slab("glow6", round(R, 0.27, 0.07), zl, zl + 0.05), slab("cor6", round(R, 0.27, 0.11), zl + 0.5, zl + 0.58));
    for (const y of [R[2] + 0.07, R[3] - 0.07]) body.push(...ribbon(-0.65, 0.65, y, zl + 0.03, 0.47, 0.22, 0.2, 2));
    body.push(slab("leafB", round(R, 0.27, -0.06), zl + 0.58, zl + 0.61), ...planter(-0.45, -0.93, zl + 0.61, 0.18, rng), ...planter(0.4, -0.93, zl + 0.61, 0.16, rng, "cor6"));
    const w = stack(base, [-1.0, 0.65, -0.34, 0.34], 0.2, 3, 0.6, "azu6B", 6, B), wt = w.top + 0.06;
    body.push(...w.body, slab("wood6", round([-1.0, 0.65, -0.34, 0.34], 0.2, -0.06), wt, wt + 0.03), ...planter(-0.6, 0, wt + 0.03, 0.15, rng), ...planter(0.3, 0.05, wt + 0.03, 0.13, rng, "cor6"), ...pool(-0.2, 0.85, base, 1.2, 0.45), cyl("chr6", 0.02, 0.36, 0.78, 0.85, base, 6), cyl("cor6", 0.24, 0.08, 0.78, 0.85, base + 0.34, 10, 0.03));
  } else if (part === "Line") {
    // a sail across row 1: a slab whose roof runs down in a curve from one side to the other, fins of blue on its long sides
    const bl = stack(base, [-1.05, 1.05, -0.41, 0.41], 0.12, 5, 0.6, "azu6", 50), zt = bl.top + 0.06, N = 10;
    const arc: [number, number][] = Array.from({ length: N + 1 }, (_, i): [number, number] => { const u = i / N; return [-1.02 + 2.04 * u, zt + 0.12 + 1.25 * Math.sin(u * Q)]; }).reverse();
    body.push(...bl.body, drawn("glass6B", [[-1.02, zt], [1.02, zt], ...arc], "y", -0.36, 0.36));
    for (const y of [-0.38, 0, 0.38]) for (let i = 0; i < N; i++) body.push(beam("shell6C", [arc[i][0], y, arc[i][1]], [arc[i + 1][0], y, arc[i + 1][1]], 0.09));
    for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) for (const y of [-0.43, 0.43]) body.push(box("azu6", 0.07, 0.06, bl.top - base, x, y, base));
    body.push(...planter(-0.65, -0.86, base, 0.17, rng), ...planter(0.65, -0.86, base, 0.15, rng, "cor6"), ...hedge(-0.3, 0.3, -0.88, base, rng, 0.13), ...pergola(base, 0.85, 0.36, 0.2, rng));
  } else if (part === "Turn") {
    // a wide block of four floors on the corner, a deck on its roof with a pool and a parasol, a block of two floors on the deck under a planted canopy
    const a = stack(base, [-1.1, 1.1, -1.1, 1.1], 0.35, 4, 0.64, "azu6", 5, B), at = a.top + 0.06, C: Rect = [-1.0, 0.45, -0.45, 1.0];
    const c = stack(at + 0.03, C, 0.35, 2, 0.6, "azu6B", 8, B), ct = c.top + 0.06;
    body.push(...a.body, slab("wood6", round([-1.1, 1.1, -1.1, 1.1], 0.35, -0.1), at, at + 0.03), ...c.body, slab("cor6", round(C, 0.35, 0.1), ct, ct + 0.07), ...planter(-0.6, 0.0, ct + 0.07, 0.15, rng), ...planter(0.0, 0.6, ct + 0.07, 0.13, rng, "cor6"));
    body.push(...pool(-0.1, -0.78, at + 0.03, 1.2, 0.4), cyl("chr6", 0.02, 0.36, 0.8, 0.4, at + 0.03, 6), cyl("cor6", 0.24, 0.08, 0.8, 0.4, at + 0.03 + 0.34, 10, 0.03), ...planter(0.8, -0.1, at + 0.03, 0.14, rng), ...planter(0.8, 0.85, at + 0.03, 0.14, rng));
  } else {
    // the fork: a wide block of three floors with its deck, a one-floor block on the deck's corner with a garden and an attic, a pool and two planters on the deck
    const a = stack(base, [-1.1, 1.1, -1.1, 1.1], 0.35, 3, 0.62, "azu6", 7, B), at = a.top + 0.06, C: Rect = [-1.0, 0.35, -0.3, 1.0];
    const c = stack(at + 0.03, C, 0.3, 1, 0.6, "cor6", 8), ct = c.top + 0.06;
    body.push(...a.body, slab("wood6", round([-1.1, 1.1, -1.1, 1.1], 0.35, -0.1), at, at + 0.03), ...c.body, slab("leafB", round(C, 0.3, -0.1), ct, ct + 0.03), ...attic(-0.32, 0.35, ct, 0.65, 0.65, "azu6"));
    body.push(...pool(0, -0.7, at + 0.03, 1.2, 0.45), ...planter(0.75, 0.1, at + 0.03, 0.15, rng), ...planter(0.75, 0.75, at + 0.03, 0.15, rng, "cor6"));
  }
  return body;
});

const WAVE_LONE: Body[] = [{ floors: 2, in: 0 }, { floors: 1, in: 0.28 }];
/** Mint: stepped gardens, hills, a spiral of quarter blocks, and a winter park under a dome. */
const wave6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 3, "min6", 0.8), z = top + 0.13;
  if (part !== "Fork") body.push(...lawn(part, top, 0.8));
  if (part === "Lone") {
    // today's stepped hill: two floors of gardens, a step set back, trees and sun panels in petals on top
    const t = tower(z, [-0.9, 0.9, -0.9, 0.9], 0.5, WAVE_LONE, "min6", rng, 2), zt = t.top;
    body.push(...t.body);
    for (const [x, y] of [[-0.3, -0.2], [0.25, 0.3], [-0.1, 0.4]]) body.push(cyl("bark", 0.035, 0.24, x, y, zt, 6), rock("leaf", x, y, zt + 0.38, 0.22, 0.22, 0.2, rng, 0.2, 0), rock("leafC", x - 0.08, y - 0.08, zt + 0.46, 0.12, 0.12, 0.11, rng, 0.2, 0));
    body.push(...sunPanels(0.3, 0.3, zt));
  } else if (part === "End") {
    // garden stairs in row 0, each step shorter than the one below, trees and a parasol on top; lower steps with their hedges in rows 1 and 2
    const step = (zs: number, R: Rect, floors: number, seed: number) => { const s = stack(zs, R, 0.28, floors, 0.6, "min6", seed), g = s.top + 0.06; body.push(...s.body, slab("leafB", round(R, 0.28, -0.07), g, g + 0.03)); return { top: s.top, g: g + 0.03 }; };
    const a = step(z, [-0.95, 0.95, -1.17, -0.59], 2, 20), b = step(a.top, [-0.95, 0.5, -1.17, -0.59], 1, 21), c = step(b.top, [-0.95, 0.05, -1.17, -0.59], 1, 22);
    body.push(...hedge(0.6, 0.85, -0.88, a.g, rng, 0.11), ...hedge(0.18, 0.4, -0.88, b.g, rng, 0.11), slab("wood6", round([-0.4, -0.05, -1.05, -0.7], 0.05), c.g, c.g + 0.03), cyl("chr6", 0.012, 0.24, -0.22, -0.88, c.g + 0.03, 6), cyl("cor6", 0.13, 0.05, -0.22, -0.88, c.g + 0.25, 10, 0.02));
    for (const x of [-0.7, -0.45]) body.push(cyl("bark", 0.035, 0.24, x, -0.88, c.g, 6), rock("leaf", x, -0.88, c.g + 0.38, 0.18, 0.18, 0.19, rng, 0.2, 0), rock("leafC", x - 0.08, -0.94, c.g + 0.46, 0.11, 0.11, 0.11, rng, 0.2, 0));
    const m = step(z, [-0.95, 0.7, -0.4, 0.4], 2, 23), n = step(z, [-0.95, 0.4, 0.57, 1.12], 1, 24);
    body.push(...hedge(-0.8, 0.55, 0.12, m.g, rng, 0.14), ...planter(-0.5, -0.12, m.g, 0.14, rng, "cor6"), ...hedge(-0.8, 0.25, 0.85, n.g, rng, 0.13), ...planter(0.8, 0.85, z, 0.15, rng));
  } else if (part === "Line") {
    // two round hills side by side in row 1, their floors stepped back, a valley of gardens between them
    const hills: [Rect, Body[], number][] = [[[-1.14, -0.28, -0.43, 0.43], [{ floors: 3, in: 0 }, { floors: 1, in: 0.11 }], 31], [[0.2, 1.06, -0.43, 0.43], [{ floors: 2, in: 0 }, { floors: 1, in: 0.11 }], 32]];
    for (const [R, bodies, seed] of hills) {
      const t = tower(z, R, 0.3, bodies, "min6", rng, seed), cx = (R[0] + R[1]) / 2;
      body.push(...t.body, ...planter(cx - 0.1, -0.08, t.top, 0.13, rng), ...planter(cx + 0.13, 0.12, t.top, 0.11, rng, "cor6"));
    }
    body.push(slab("slab6C", round([-0.18, 0.1, -0.4, 0.4], 0.05), z, z + 0.03));
    for (const y of [-0.28, 0, 0.28]) body.push(rock("leaf", -0.04, y, z + 0.08, 0.1, 0.1, 0.1, rng, 0.2, 0));
    body.push(...hedge(-0.95, -0.2, -0.88, z, rng, 0.14), ...planter(0.65, -0.86, z, 0.17, rng), ...planter(-0.7, 0.86, z, 0.15, rng, "cor6"), box("wood6", 0.6, 0.16, 0.05, 0.3, 0.85, z + 0.1), box("chr6", 0.05, 0.12, 0.1, 0.05, 0.85, z), box("chr6", 0.05, 0.12, 0.1, 0.55, 0.85, z));
  } else if (part === "Turn") {
    // a spiral of four quarter blocks, the first two level, then each one floor higher; a lawn on each roof under its bushes
    [[-0.45, -0.45, 3], [0.45, -0.45, 3], [0.45, 0.45, 4], [-0.45, 0.45, 5]].forEach(([cx, cy, n], i) => {
      const R: Rect = [cx - 0.52, cx + 0.52, cy - 0.52, cy + 0.52], s = stack(z, R, 0.15, n - 2, 0.68, "min6", 40 + i, ["min6", "shell6C"]), zt = s.top + 0.06;
      body.push(...s.body, slab("leafB", round(R, 0.15, -0.1), zt, zt + 0.03), rock("leaf", cx + 0.15, cy + 0.15, zt + 0.03, 0.12, 0.12, 0.1, rng, 0.2, 0), rock("leafC", cx - 0.2, cy - 0.1, zt + 0.03, 0.1, 0.1, 0.09, rng, 0.2, 0));
    });
  } else {
    // a winter park: a big glass dome on the podium, planters and a pool inside
    body.push(slab("slab6C", disc(1.0, 0, 0, 24), top, z), ...dome(0, 0, z, 1.0, 0.9), slab("azu6", disc(0.38, 0, 0.1, 16), z, z + 0.03), ...planter(-0.5, 0.25, z, 0.16, rng), ...planter(0.5, 0.3, z, 0.14, rng, "cor6"), ...planter(0, -0.45, z, 0.15, rng));
  }
  return body;
});
/** The sun panels of a crown: a round disc of enamel, six petals of blue and enamel on stems. */
function sunPanels(cx: number, cy: number, zt: number): Primitive[] {
  const out: Primitive[] = [slab("slab6C", disc(0.5, cx, cy), zt, zt + 0.02), slab("min6", disc(0.25, cx, cy), zt, zt + 0.035)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, e = (r: number, up: number, o: number): Vec3 => [cx + Math.cos(a + o) * r, cy + Math.sin(a + o) * r, zt + up];
    for (const [role, s, h] of [["shell6C", 1, 0], ["azu6B", 0.88, 0.012]] as const) { const l = sheet(role, [e(0.12, 0.52 + h, -0.4), e(0.56 * s, 0.68 + h, -0.42 * s), e(0.56 * s, 0.68 + h, 0.42 * s), e(0.12, 0.52 + h, 0.4)], 0.02); if (l) out.push(l); }
    out.push(beam("chr6", [cx + Math.cos(a) * 0.02, cy + Math.sin(a) * 0.02, zt + 0.4], [cx + Math.cos(a) * 0.4, cy + Math.sin(a) * 0.4, zt + 0.58], 0.02));
  }
  return out;
}
/** The passage: an arch, two floors over it, a gap of posts and plants, then a two-storey glass bridge building. */
function through(rng: Rng): Primitive[] {
  const z = 1.24, F = 0.68, out: Primitive[] = [...archway(z, "shell6", "cor6")];
  for (const d of [1, 3]) for (const t of [-1, 1]) out.push(...turned([box("pane6", 0.68, 0.04, 0.8, t * 1.06, -1.2, 0.12), ...ribbon(t * 1.06 - 0.33, t * 1.06 + 0.33, -1.22, 0.13, 0.78, 0.22, 0.6, d + t)], d * Q));
  // two floors over the arch
  for (let f = 0; f < 2; f++) {
    const y = z + f * F;
    out.push(...layer("Line", f ? "glass6B" : "glass6", y, y + F - 0.12, -0.14, 0), ...layer("Line", "shell6", y + F - 0.12, y + F, 0.04, 0), ...layer("Line", f ? "shell6C" : "ros6", y, y + 0.13, 0.05, 0), ...layer("Line", "soil6", y + 0.1, y + 0.135, 0, 0));
    for (const d of [0, 1, 2, 3]) out.push(...turned(d % 2 ? [...ribbon(-1.45, 1.45, -1.06, y + 0.13, F - 0.25, 0.3, 0.45, f * 3 + d), ...(f ? [] : hedge(-1.4, 1.4, -1.17, y + 0.12, rng, 0.11))] : ribbon(-1, 1, -1.49, y + 0.13, F - 0.25, 0.3, 0.45, f * 3 + d), d * Q));
  }
  // the gap: a floor of slabs, four slim posts, plants and lights
  const g = z + 2 * F;
  out.push(slab("slab6D", round([-1.2, 1.2, -0.8, 0.8], 0.1), g, g + 0.08));
  for (const x of [-1.1, 1.1]) for (const y of [-0.6, 0.6]) out.push(cyl("chr6", 0.05, 0.6, x, y, g, 8));
  out.push(...planter(-0.6, 0.1, g + 0.08, 0.14, rng), ...planter(0.6, -0.2, g + 0.08, 0.13, rng, "cor6"), rock("leaf", -1.1, -0.6, g + 0.5, 0.14, 0.14, 0.14, rng, 0.2, 0), rock("leafC", 1.1, 0.6, g + 0.5, 0.14, 0.14, 0.14, rng, 0.2, 0));
  // the two-storey glass bridge building on the posts
  const b = g + 0.6;
  for (let f = 0; f < 2; f++) {
    const y = b + f * F;
    out.push(...layer("Line", f ? "glass6B" : "glass6", y, y + F - 0.12, -0.14, 0), ...layer("Line", "shell6", y + F - 0.12, y + F, 0.04, 0));
    for (const d of [0, 1, 2, 3]) out.push(...turned(d % 2 ? ribbon(-1.45, 1.45, -1.06, y + 0.13, F - 0.25, 0.3, 0.45, f * 5 + d) : ribbon(-1, 1, -1.49, y + 0.13, F - 0.25, 0.3, 0.45, f * 5 + d), d * Q));
  }
  const top = b + 2 * F;
  out.push(...layer("Line", "soil6", top - 0.02, top + 0.02, 0, 0), ...lawn("Line", top, 0));
  for (const x of [-0.8, 0.8]) for (let i = 0; i < 4; i++) out.push(rock(i % 2 ? "leaf" : "leafC", x + rng() * 0.1, -0.9 + i * 0.6, top + 0.2, 0.17, 0.17, 0.14, rng, 0.2, 0));
  return out;
}
/** The coral and mint and blue and the gate, as the models of the residence. */
export const HOMES6_TOWERS: Record<string, Model> = { ring6, wave6, prow6, gate6: { ...ring6, parts: { ...ring6.parts, Line: through } } };
