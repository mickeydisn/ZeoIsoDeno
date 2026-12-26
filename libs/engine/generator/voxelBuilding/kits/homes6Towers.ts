/**
 * Towers of the residence, age 6: the joining houses. Each part is another building on the podium of its kind: round
 * shafts stepped back (tower), blocks of floors on a rectangle (stack), gardens on stairs and hills, a dome over a
 * winter park. Pure.
 */
import { archway, band, beam, box, cyl, disc, dome, drawn, hedge, JOINS, joined, layer, type Model, moved, planter, portal, type Primitive, Q, type Rect, ribbon, rock, rod, round, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "./electricTools.ts";

/** The podium of a house: its ground, its glass and its terraces, gardens along the front; `top` is its roof. */
export function terraces(part: string, rng: Rng, floors: number, role: string, r = 0.62): { body: Primitive[]; top: number } {
  const F = 0.68, out: Primitive[] = [...layer(part, "slab6D", 0, 0.06, 0.1, r), ...layer(part, "pane6", 0.06, 0.66, -0.14, r), ...layer(part, "shell6C", 0.66, 0.78, 0.06, r), ...band(part, "glow6", 0.63, 0.04, 0.03, r)];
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
    s.push(...(door ? [...ribbon(a, -0.4, -1.06, 0.06, 0.57, 0.28, 0.6, d), ...ribbon(0.4, b, -1.06, 0.06, 0.57, 0.28, 0.6, d + 2), ...moved(portal(0, 0, 0.5, 0.56, role), 0, -1.08), box("shell6C", 1.0, 0.34, 0.06, 0, -1.28, 0.66), box("glow6", 1.0, 0.03, 0.03, 0, -1.45, 0.675)] : ribbon(a, b, -1.06, 0.06, 0.57, 0.28, 0.5, d)));
    out.push(...turned(s, d * Q));
  }
  // over a lower neighbour its joint is seen: bars and light there too
  JOINS[part].forEach((open, d) => { if (open) for (let f = 1; f < floors; f++) out.push(...turned(ribbon(-1, 1, -1.49, 0.91 + (f - 1) * F, F - 0.25, 0.3, 0.42, f * 5 + d), d * Q)); });
  return { body: out, top };
}
/** A roof of grass in its rim. */
export const lawn = (part: string, z: number, r = 0.62): Primitive[] => [...layer(part, "shell6C", z, z + 0.12, 0.05, r), ...layer(part, "leafB", z + 0.09, z + 0.13, -0.06, r)];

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
/** A block of `floors` on the rectangle R with round corners r: a plinth, glass on all four sides, a band of enamel at each foot, balconies (checkered) on the front. */
export function stack(z0: number, R: Rect, r: number, floors: number, F: number, role: string, seed: number, balc?: [string, string]): { body: Primitive[]; top: number } {
  const [x0, x1, y0, y1] = R, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rr = Math.min(r, hx - 0.02, hy - 0.02), out: Primitive[] = [slab("shell6B", round(R, rr, 0.02), z0, z0 + 0.1)];
  let z = z0 + 0.1;
  for (let f = 0; f < floors; f++) {
    const zf = z;
    out.push(slab(f % 2 ? "glass6" : "glass6B", round(R, rr, -0.12), zf, zf + F - 0.12), slab("shell6", round(R, rr, 0.03), zf + F - 0.12, zf + F), slab(f % 2 ? "shell6C" : role, round(R, rr, 0.05), zf, zf + 0.13));
    // ribbons of glass on the four sides, each side drawn as the front and turned into place
    for (let d = 0; d < 4; d++) { const odd = d % 2 === 1, L = (odd ? hy : hx) - 0.3, D = odd ? hx : hy; out.push(...moved(turned(ribbon(-L, L, -D + 0.11, zf + 0.14, F - 0.27, 0.3, 0.4, seed + f * 4 + d), d * Q), cx, cy)); }
    if (balc && f > 0) {
      const n = Math.round((2 * hx - 0.4) / 0.34) + 1;
      for (let i = 0; i < n; i++) { const x = cx - hx + 0.2 + (i * (2 * hx - 0.4)) / (n - 1); out.push(box((i + f) % 2 ? balc[0] : balc[1], 0.3, 0.12, 0.04, x, cy - hy - 0.06, zf + 0.2), box("chr6", 0.3, 0.02, 0.12, x, cy - hy - 0.12, zf + 0.24)); }
    }
    z = zf + F;
  }
  out.push(slab("shell6C", round(R, rr, 0.06), z, z + 0.06));
  return { body: out, top: z };
}
/** A sky restaurant: a round disc of two lit floors, a rim of copper, a cap of enamel, lit windows all round. */
export function restaurant(x: number, y: number, z: number): Primitive[] {
  const out: Primitive[] = [slab("shell6C", disc(1.0, x, y, 24), z, z + 0.05), cyl("glass6", 0.97, 0.5, x, y, z + 0.05, 24), cyl("glass6B", 0.97, 0.55, x, y, z + 0.55, 24), cyl("cor6", 1.0, 0.06, x, y, z + 1.1, 24), cyl("shell6C", 1.02, 0.07, x, y, z + 1.16, 24)];
  for (const zl of [z + 0.12, z + 0.62]) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(box("lit6", 0.12, 0.03, 0.4, x + Math.cos(a) * 0.985, y + Math.sin(a) * 0.985, zl, a + Q)); }
  return out;
}
/** The crown of a needle: a cap of blue, a planter, a tall mast with two rings of light. */
function needle(zt: number, rng: Rng): Primitive[] {
  const mast = Math.min(zt + 1.5, 11.9), out: Primitive[] = [cyl("shell6C", 0.16, 0.05, -0.3, -0.25, zt, 16), cyl("azu6", 0.13, 0.06, -0.3, -0.25, zt + 0.05, 16), drawn("shell6", [[0.02, zt + 0.14], [0.5, zt + 0.1], [0.52, zt + 0.14], [0.06, zt + 0.2]], "x", -0.5, 0.5)];
  out.push(...planter(0.35, -0.35, zt, 0.07, rng), rod([0, -0.2, zt], [0, -0.2, mast], 0.03, 0.02, "chr6", 6));
  for (const zr of [mast - 0.4, mast - 0.15]) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = a + TAU / 10; out.push(beam("glow6", [Math.cos(a) * 0.09, -0.2 + Math.sin(a) * 0.09, zr], [Math.cos(b) * 0.09, -0.2 + Math.sin(b) * 0.09, zr], 0.02)); }
  return out;
}
/** A bridge of glass between two points at the height z, its rail of chrome on top. */
const bridge = (a: [number, number], b: [number, number], z: number): Primitive[] => [rod([a[0], a[1], z], [b[0], b[1], z], 0.09, 0.09, "glass6", 8), rod([a[0], a[1], z + 0.1], [b[0], b[1], z + 0.1], 0.1, 0.1, "chr6", 4)];

// ---------- the residence kinds ----------
const RING_LONE: Body[] = [{ floors: 3, in: 0 }, { floors: 2, in: 0.22, lobby: true }, { floors: 1, in: 0.42 }];
/** Coral: round towers on a garden podium of four floors. */
const ring6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 4, "cor6"), z = top + 0.13;
  body.push(...lawn(part, top));
  if (part === "Lone") {
    // today's round house: a tower of three bodies, a glass dome on a ring of plants
    const t = tower(z, [-0.95, 0.95, -0.95, 0.95], 0.5, RING_LONE, "cor6", rng, 1), zt = t.top;
    body.push(...t.body, cyl("shell6B", 0.36, 0.06, 0, 0, zt, 16), ...dome(0, 0, zt + 0.04, 0.3, 0.28));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; body.push(rock(i % 3 ? "leaf" : "leafC", Math.cos(a) * 0.42, Math.sin(a) * 0.42, zt + 0.06, 0.09, 0.09, 0.08, rng, 0.2, 0)); }
  } else if (part === "End") {
    // two round shafts, eleven and eight floors, a glass sky bridge near the top of the lower one
    const A = tower(z, [-1.06, -0.04, -0.51, 0.51], 0.51, [{ floors: 7, in: 0 }, { floors: 4, in: 0.12, lobby: true }], "cor6", rng, 4), B = tower(z, [0.0, 0.96, -0.48, 0.48], 0.48, [{ floors: 5, in: 0 }, { floors: 3, in: 0.12, lobby: true }], "cor6", rng, 5);
    body.push(...A.body, ...B.body);
    // the bridge: glass tube with a frame at each end
    const zb = z + 4.9;
    body.push(box("glass6", 0.56, 0.2, 0.5, -0.015, 0, zb), box("chr6", 0.6, 0.24, 0.04, -0.015, 0, zb), box("chr6", 0.6, 0.24, 0.04, -0.015, 0, zb + 0.5), box("lit6", 0.5, 0.02, 0.2, -0.015, -0.11, zb + 0.15));
    body.push(...planter(-0.55, 0, A.top, 0.14, rng), ...planter(0.5, 0, B.top, 0.13, rng, "cor6"), rock("glow6", 0.5, 0, B.top + 0.3, 0.06, 0.06, 0.06, rng, 0, 0));
  } else if (part === "Line") {
    // a tall slab, ten floors, balconies in a checkerboard of coral and ivory, a long pergola on the roof
    const s = stack(z, [-1, 1, -0.45, 0.45], 0.12, 10, 0.68, "cor6", 6, ["cor6", "shell6C"]), zt = s.top + 0.8;
    body.push(...s.body);
    for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) for (const y of [-0.3, 0.3]) body.push(cyl("chr6", 0.03, 0.8, x, y, s.top, 6));
    for (const y of [-0.3, 0.3]) body.push(box("cor6", 2.0, 0.06, 0.06, 0, y, zt));
    for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3; body.push(box("wood6", 0.06, 0.7, 0.04, x, 0, zt + 0.02), rock("leaf", x, 0, zt + 0.1, 0.1, 0.2, 0.08, rng, 0.2, 0)); }
  } else if (part === "Turn") {
    // an L of blocks along the free sides, a corner tower of twelve floors with a glass lantern
    body.push(...stack(z, [-0.95, 0.95, -0.95, -0.3], 0.12, 5, 0.66, "cor6", 7, ["cor6", "shell6C"]).body, ...stack(z, [-0.95, -0.3, -0.3, 0.95], 0.12, 5, 0.66, "cor6", 8).body);
    const t = tower(z, [-1.2, -0.2, -1.2, -0.2], 0.5, [{ floors: 8, in: 0 }, { floors: 4, in: 0.08 }], "cor6", rng, 9, 0.66), cx = -0.7, cy = -0.7;
    body.push(...t.body, cyl("shell6C", 0.3, 0.05, cx, cy, t.top, 14), cyl("glass6C", 0.22, 0.45, cx, cy, t.top + 0.05, 12), cyl("chr6", 0.24, 0.05, cx, cy, t.top + 0.5, 12), cyl("lit6", 0.12, 0.06, cx, cy, t.top + 0.55, 12), rock("glow6", cx, cy, t.top + 0.66, 0.07, 0.07, 0.07, rng, 0, 1));
  } else {
    // a wide drum of nine floors, a green court on its roof under a ring canopy on posts
    const d = stack(z, [-0.95, 0.95, -0.95, 0.95], 0.95, 9, 0.68, "cor6", 10), zt = d.top;
    body.push(...d.body, slab("leafB", disc(0.62, 0, 0, 20), zt, zt + 0.05), rock("leaf", -0.25, 0.1, zt + 0.05, 0.22, 0.22, 0.2, rng, 0.2, 0), rock("leafC", 0.3, -0.2, zt + 0.05, 0.18, 0.18, 0.16, rng, 0.2, 0), rock("leaf", 0.05, 0.3, zt + 0.05, 0.15, 0.15, 0.14, rng, 0.2, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; body.push(cyl("chr6", 0.03, 1.0, Math.cos(a) * 0.8, Math.sin(a) * 0.8, zt, 6)); }
    body.push(...spun([[0.7, zt + 1.0], [0.96, zt + 1.05], [0.96, zt + 1.12], [0.7, zt + 1.14]], 24, () => "shell6C", 0, 0));
  }
  return body;
});

/** Blue: needles, blades and shafts with sky bridges, on a podium with a tower of lift. */
const prow6: Model = joined((part, rng) => {
  const { body, top } = terraces(part, rng, 3, "azu6", 1.05), z = top + 0.12;
  body.push(...layer(part, "shell6C", top, z, 0.05, 1.05), ...layer(part, "wood6", z - 0.02, z + 0.015, -0.08, 1.05));
  // the lift house posts on the front of the podium
  const s = sides(part).find((o) => o.door)!;
  body.push(...turned([-0.42, 0.42].flatMap((x) => [box("shell6C", 0.09, 0.2, top - 0.6, x, -1.24, 0.78), box("glow6", 0.03, 0.03, top - 0.7, x, -1.35, 0.84)]), s.d * Q));
  const base = z + 0.015;
  if (part === "Lone") {
    // today's needle: three bodies of floors, a mast with rings of light
    const t = tower(base, [-0.85, 0.85, -0.85, 0.85], 0.8, [{ floors: 4, in: 0 }, { floors: 4, in: 0.14, lobby: true }, { floors: 3, in: 0.28 }], "azu6", rng, 3);
    body.push(...t.body, ...needle(t.top, rng));
  } else if (part === "End") {
    // a tower of fifteen floors with a sky restaurant, a lit disc of two floors, at three quarters of its height
    const t = tower(base, [-0.85, 0.85, -0.85, 0.85], 0.8, [{ floors: 11, in: 0, gap: 1.23, after: (zd) => restaurant(0, 0, zd) }, { floors: 2, in: 0.16 }], "azu6", rng, 4, 0.6);
    body.push(...t.body, ...needle(t.top, rng));
  } else if (part === "Line") {
    // a blade: a thin slab of thirteen floors, its top cut in a sail, blue fins on both long sides
    const bl = stack(base, [-0.4, 0.4, -1.0, 1.0], 0.1, 13, 0.6, "azu6", 50), zt = bl.top;
    body.push(...bl.body);
    const arc: [number, number][] = Array.from({ length: 9 }, (_, i): [number, number] => { const u = i / 8; return [1 - 2 * u, zt + 0.6 * Math.sin(Math.PI * u)]; });
    body.push(drawn("glass6", [[-1, zt - 0.3], [1, zt - 0.3], ...arc], "x", -0.4, 0.4));
    for (const y of [-0.8, -0.4, 0, 0.4, 0.8]) for (const x of [-0.43, 0.43]) body.push(box("azu6", 0.05, 0.05, zt - base - 0.3, x, y, base));
  } else if (part === "Turn") {
    // two slim shafts of fifteen and nine floors, joined by two sky bridges
    const A = tower(base, [-1.0, 0.0, -0.5, 0.5], 0.5, [{ floors: 10, in: 0 }, { floors: 5, in: 0.1 }], "azu6", rng, 5, 0.58), B = tower(base, [0.13, 0.97, -0.42, 0.42], 0.42, [{ floors: 6, in: 0 }, { floors: 3, in: 0.1 }], "cor6", rng, 6, 0.58);
    // the two shafts stand side by side along x, one behind the other from the camera; two bridges join them
    body.push(...A.body, ...B.body, ...bridge([-0.5, 0], [0.55, 0], base + 2.0), ...bridge([-0.5, 0], [0.55, 0], base + 4.2));
    body.push(cyl("azu6", 0.2, 0.06, -0.5, 0, A.top, 14), rock("glow6", -0.5, 0, A.top + 0.2, 0.06, 0.06, 0.06, rng, 0, 0), ...planter(0.55, 0, B.top, 0.13, rng));
  } else {
    // three merged shafts of fourteen, twelve and ten floors; a pool terrace on the lowest
    const S: [number, number, Body[], string][] = [[-0.45, -0.25, [{ floors: 9, in: 0 }, { floors: 5, in: 0.1 }], "azu6"], [0.45, -0.25, [{ floors: 8, in: 0 }, { floors: 4, in: 0.1 }], "cor6"], [0, 0.5, [{ floors: 6, in: 0 }, { floors: 4, in: 0.1 }], "min6"]];
    S.forEach(([cx, cy, bodies, role], i) => {
      const t = tower(base, [cx - 0.5, cx + 0.5, cy - 0.5, cy + 0.5], 0.5, bodies, role, rng, 7 + i, 0.58);
      body.push(...t.body);
      if (i === 2) body.push(slab("shell6C", disc(0.32, cx, cy, 16), t.top, t.top + 0.08), slab("azu6", disc(0.24, cx, cy, 16), t.top + 0.08, t.top + 0.12));
      else body.push(cyl("glow6", 0.05, 0.25, cx, cy, t.top, 8));
    });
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
    // garden stairs: each floor set back toward the back, a hedge on each terrace in front, up to seven floors
    let zs = z;
    for (let k = 0; k < 7; k++) {
      const y0 = -0.88 + k * 0.15, s = stack(zs, [-0.8, 0.8, y0, 0.88], 0.15, 1, 0.6, "min6", 20 + k);
      body.push(...s.body);
      if (k < 6) body.push(...hedge(-0.6, 0.6, y0 + 0.075, s.top + 0.06, rng, 0.12));
      zs = s.top;
    }
  } else if (part === "Line") {
    // two hills with a valley of gardens between them
    const hills: [Rect, Body[], number][] = [[[-0.9, -0.1, -0.85, 0.85], [{ floors: 3, in: 0 }, { floors: 2, in: 0.12 }], 31], [[0.1, 0.9, -0.85, 0.85], [{ floors: 2, in: 0 }, { floors: 3, in: 0.12 }], 32]];
    for (const [R, bodies, seed] of hills) {
      const t = tower(z, R, 0.3, bodies, "min6", rng, seed), cx = (R[0] + R[1]) / 2;
      body.push(...t.body, ...planter(cx, -0.4, t.top, 0.13, rng), ...planter(cx, 0.4, t.top, 0.12, rng, "cor6"));
    }
    body.push(slab("slab6C", round([-0.1, 0.1, -0.85, 0.85], 0.05), z, z + 0.03));
    for (const y of [-0.7, -0.35, 0, 0.35, 0.7]) body.push(rock("leaf", 0, y, z + 0.03, 0.1, 0.1, 0.1, rng, 0.2, 0));
  } else if (part === "Turn") {
    // a spiral of four quarter blocks, each one floor higher than the one before
    [[-0.45, -0.45, 3], [0.45, -0.45, 4], [0.45, 0.45, 5], [-0.45, 0.45, 6]].forEach(([cx, cy, n], i) => {
      const s = stack(z, [cx - 0.42, cx + 0.42, cy - 0.42, cy + 0.42], 0.12, n, 0.68, "min6", 40 + i);
      body.push(...s.body, rock("leaf", cx + 0.15, cy + 0.15, s.top + 0.06, 0.12, 0.12, 0.1, rng, 0.2, 0), rock("leafC", cx - 0.2, cy - 0.1, s.top + 0.06, 0.1, 0.1, 0.09, rng, 0.2, 0));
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
