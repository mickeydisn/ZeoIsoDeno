/**
 * The research of age 6 redrawn (documents/refonte-ages/kits-age6.html): a closed ball of night with its stars, no slit and
 * no telescope, set in a ring of glass; the mast of the radio in front of its dish.
 * The planetarium and the high tension end a wing of the laboratories now (kits6New.ts). Pure.
 */
import { apron, band, beam, box, coil, cyl, disc, lamp, layer, type Model, neck6, one, planter, portal, type Primitive, Q, ribbon, rock, rod, round, type Rng, slab, spun, TAU, moved, turned, type Vec3 } from "../../quarters/electricTools.ts";
import { brickFloor, dress6 } from "./dress6New.ts";
import { head } from "../../drawing/headTools.ts";
import { remap, seen, without } from "../../quarters/redraw6Tools.ts";
import { RESEARCH5_NEW } from "./research5New.ts";

const C = 2.35, R = 1.5;
/** A point of the ball: `a` round it, `e` up from its middle, `k` off its face. */
const on = (a: number, e: number, k = 1.01): Vec3 => [Math.cos(a) * Math.cos(e) * R * k, Math.sin(a) * Math.cos(e) * R * k, C + Math.sin(e) * R * k];
/** Constellations on the sides that look at us: stars (round, up) and the lines between them. */
const SKY: { stars: [number, number][]; lines: [number, number][] }[] = [
  { stars: [[-2.75, 0.2], [-2.55, 0.42], [-2.3, 0.45], [-2.1, 0.32], [-1.85, 0.38], [-1.82, 0.12], [-2.08, 0.05]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { stars: [[-1.45, 0.75], [-1.2, 0.52], [-0.95, 0.72], [-0.75, 0.42], [-0.45, 0.6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { stars: [[-2.9, 0.75], [-2.4, 0.85], [-2.0, 1.0], [-2.6, 1.1]], lines: [[0, 1], [1, 2], [1, 3]] },
  { stars: [[-1.3, 0.15], [-1.0, 0.25], [-0.75, 0.05], [-1.05, -0.05]], lines: [[0, 1], [1, 2], [2, 3], [3, 0]] },
  { stars: [[2.8, 0.3], [2.5, 0.55], [2.2, 0.3], [0.2, 0.4], [0.5, 0.65], [0.9, 0.4]], lines: [[0, 1], [1, 2], [3, 4], [4, 5]] },
];
function sky(rng: Rng): Primitive[] {
  const out: Primitive[] = [...apron([-1.94, 1.94, -1.94, 1.94], 0.8, "slab6", "brass5")], n = 28;
  // the ring of glass at its foot, two floors, a terrace round the ball
  out.push(slab("ind6B", disc(1.72, 0, 0, n), 0, 0.14));
  for (const f of [0, 1]) {
    const z = 0.14 + f * 0.62;
    out.push(slab(f ? "glass6" : "glass6B", disc(1.62, 0, 0, n), z, z + 0.46), slab("shell6C", disc(1.72, 0, 0, n), z + 0.46, z + 0.62));
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU; out.push(box("chr6", 0.05, 0.05, 0.46, Math.cos(a) * 1.62, Math.sin(a) * 1.62, z, a)); if ((i * 7 + f * 3) % 10 < 4) out.push(box("lit6", 0.03, 0.28, 0.42, Math.cos((i / n) * TAU) * 1.605, Math.sin((i / n) * TAU) * 1.605, z + 0.02, (i / n) * TAU)); }
  }
  out.push(slab("brass5", disc(1.75, 0, 0, n), 1.3, 1.36), slab("ind6C", disc(1.68, 0, 0, n), 1.36, 1.4));
  // the ball of night: deep below, paler to its top, its seams of brass
  const E = Array.from({ length: 11 }, (_, i) => -0.68 + (i * (Q + 0.68)) / 10);
  out.push(...spun(E.map((e): [number, number] => [i0(Math.cos(e) * R), C + Math.sin(e) * R]), n, (i, k) => k > 7 ? "ind6" : k > 3 ? (i % 2 ? "ind6B" : "ind6") : "ind6B"));
  for (const s of SKY) {
    for (const [a, b] of s.lines) { const p = s.stars[a], q = s.stars[b], m: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; out.push(beam("glow6", on(...p), on(...m), 0.025), beam("glow6", on(...m), on(...q), 0.025)); }
    s.stars.forEach((p, i) => { const [x, y, z] = on(...p), r = i % 2 ? 0.06 : 0.09; out.push(rock("lit6", x, y, z, r, r, r, () => 0.5, 0, 0)); });
  }
  for (let i = 0; i < 46; i++) { const [x, y, z] = on(rng() * TAU, -0.35 + rng() * 1.6); out.push(rock("ivory", x, y, z, 0.026, 0.026, 0.026, () => 0.5, 0, 0)); }
  // the ring of a planet about it, tilted, and two moons on it
  const at = (a: number, r: number): Vec3 => [Math.cos(a) * r, Math.sin(a) * r, C + 0.18 + 0.32 * Math.cos(a - 0.8)], m = 40;
  for (const [r, role, w] of [[1.8, "brass5", 0.07], [1.9, "och6", 0.05]] as const) for (let i = 0; i < m; i++) out.push(beam(role, at((i / m) * TAU, r), at(((i + 1) / m) * TAU, r), w));
  for (const [a, role, r] of [[-2.0, "cor6", 0.2], [-0.35, "min6", 0.15], [2.6, "azu6", 0.17]] as const) { const p = at(a, 1.85); out.push(rock(role, ...p, r, r, r, () => 0.5, 0, 2)); }
  // the lamp on its crown
  out.push(cyl("brass5", 0.22, 0.08, 0, 0, C + R - 0.03, 14), rock("lit6", 0, 0, C + R + 0.16, 0.14, 0.14, 0.14, () => 0.5, 0, 1));
  // the way in: a dark porch, one goes from day into night
  out.push(...moved([box("ind6B", 0.96, 0.6, 1.0, 0, 0, 0), box("brass5", 1.04, 0.66, 0.08, 0, 0, 1.0), ...portal(0, -0.3, 0.56, 0.8, "brass5", "nav6"), ...[-0.12, 0.1, 0.02].map((x, i) => rock("lit6", x, -0.37, 0.3 + i * 0.17, 0.03, 0.03, 0.03, () => 0.5, 0, 0))], 0.25, -1.48));
  // the projector of stars on its foot: two balls full of eyes, a waist between them
  const P: Primitive[] = [cyl("ind6", 0.27, 0.12, 0, 0, 0.02, 14), rod([0, -0.24, 0.1], [0, -0.1, 0.62], 0.035, 0.035, "brass5", 6), rod([0, 0.24, 0.1], [0, 0.1, 0.62], 0.035, 0.035, "brass5", 6)];
  for (const s of [-1, 1]) { P.push(rod([0, 0, 0.62], [s * 0.2, 0, 0.62 + s * 0.12], 0.09, 0.12, "nav6", 10), rock("nav6B", s * 0.33, 0, 0.62 + s * 0.19, 0.2, 0.2, 0.2, () => 0.5, 0, 2)); for (let i = 0; i < 9; i++) { const a = i * 2.4, u = -0.6 + i * 0.16, c = Math.sqrt(1 - u * u) * 0.2; P.push(rock("lit6", s * 0.33 + Math.cos(a) * c, Math.sin(a) * c, 0.62 + s * 0.19 + u * 0.2, 0.032, 0.032, 0.032, () => 0.5, 0, 0)); } }
  out.push(...moved(P, -1.42, -1.42));
  return [...out, ...planter(1.55, -1.55, 0.03, 0.16, rng), ...planter(-1.62, 1.55, 0.03, 0.16, rng), ...lamp(1.6, 1.5, 1.0)];
}
const i0 = (v: number): number => Math.max(0, v);
/** The planetarium as the end of a wing of the laboratories: two floors like theirs, the ball of night on their roof. */
function planetarium(rng: Rng): Primitive[] {
  const F = 0.78, k = 0.84, top = 0.3 + 2 * F, out: Primitive[] = brickFloor("Lone", 0.3 + F);
  for (const f of [1]) {
    const z = 0.3 + f * F;
    out.push(...layer("Lone", f ? "glass6" : "glass6B", z, z + F - 0.28, -0.07), ...layer("Lone", "shell6", z + F - 0.28, z + F - 0.1, 0.02), ...band("Lone", f ? "ind6" : "shell6C", z + F - 0.12, 0.12, 0.05), ...band("Lone", f ? "brass5" : "glow6", z + F - 0.03, 0.035, 0.06));
    for (let d = 0; d < 4; d++) out.push(...turned(f || d ? ribbon(-0.78, 0.78, -1.14, z + 0.01, F - 0.3, 0.26, 0.35, f * 3 + d) : [...ribbon(-0.78, -0.4, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, 1), ...ribbon(0.4, 0.78, -1.14, z + 0.01, F - 0.3, 0.26, 0.5, 2)], d * Q));
  }
  // one goes from day into night: a dark porch, its stars
  out.push(box("ind6B", 0.8, 0.3, 0.9, 0, -1.28, 0), box("brass5", 0.88, 0.34, 0.07, 0, -1.28, 0.9), ...portal(0, -1.43, 0.5, 0.72, "brass5", "nav6"));
  // the ball, its ring and its moons, set lower into the roof
  const ball = without(sky(rng), (s) => s.low < 1.3 || Math.hypot(s.x, s.y) > 2.2);
  return [...dress6(out), ...band("Lone", "zinc5C", top, 0.02, -0.02), cyl("ind6C", 1.12, 0.12, 0, 0, top, 24), cyl("cop6", 1.14, 0.05, 0, 0, top + 0.1, 24), ...remap(ball, ([x, y, z]) => [x * k * 0.92, y * k * 0.92, top + 0.06 + (z - 1.3) * k * 0.92])];
}

// ---------- volt6: as it is, a tube of glass takes it into the laboratory ----------
const { volt6, radio6, gadget6 } = RESEARCH5_NEW;
const FOOT = round([-1.14, 1.14, -0.4, 1.12], 0.16);
/** Its hall stands on the same bricks; copper at the head of its columns. */
const volt = (rng: Rng): Primitive[] => [...dress6([...volt6.parts.Lone(rng), ...neck6(0, 1.1, 3, "brass5")], { ind6: "cop6B", ind6C: "cop6" }), slab("red5", FOOT, 0.1, 0.46), slab("cem", round([-1.14, 1.14, -0.4, 1.12], 0.16, 0.04), 0.46, 0.53)];

// ---------- radio6: the great mast in front, the dish behind it ----------
/** The mast to the front east, a quarter higher; the round dial takes its place at the back; what stood in the way goes. */
function radio(rng: Rng): Primitive[] {
  const mast: Primitive[] = [], rest: Primitive[] = [];
  for (const p of radio6.parts.Lone(rng)) {
    const s = seen(p), away = s.x > 0.5 && s.y < 0.1 && s.high < 1.6;
    if (Math.abs(s.x - 1.36) < 0.66 && Math.abs(s.y - 1.36) < 0.66 && s.high >= 0.1) mast.push(p); else if (!away) rest.push(p);
  }
  const big = remap(mast, ([x, y, z]) => [(x - 1.36) * 1.05 + 1.2, (y - 1.36) * 1.05 - 1.16, z * 1.22]);
  // the foot of the mast, the voices that leave it: arcs of light on both sides
  const out = [...rest, ...big, box("ind6", 1.4, 1.4, 0.1, 1.2, -1.16, 0.02), box("brass5", 1.3, 1.3, 0.04, 1.2, -1.16, 0.11)];
  for (const s of [-1, 1]) for (const r of [0.42, 0.66]) { const at = (a: number): Vec3 => [1.2 + s * Math.cos(a) * r * 0.71, -1.16 - s * Math.cos(a) * r * 0.71, 5.35 + Math.sin(a) * r]; for (let i = 0; i < 6; i++) out.push(beam("glow6", at(-0.7 + i * 0.233), at(-0.7 + (i + 1) * 0.233), 0.05)); }
  // the ground floor in brick, as the halls
  out.push(slab("red5", disc(1.05, -0.2, 0.5), 0.1, 0.6), slab("cem", disc(1.1, -0.2, 0.5), 0.6, 0.7), ...moved(turned(portal(0, -1.06, 0.44, 0.78, "cop6"), -0.5), -0.2, 0.5));
  return [...dress6(out), ...planter(1.5, 1.4, 0, 0.2, rng), ...planter(0.9, 1.6, 0, 0.16, rng), ...coil(1.5, 0.5, 0.02, 0.24, 0.62)];
}

/** The redrawn research, by the names they replace. */
export const RESEARCH6_NEW: Record<string, Model> = { sky6: head(3, planetarium), volt6: head(3, volt), radio6: one(4, 4, radio), gadget6: { ...gadget6, parts: Object.fromEntries(Object.entries(gadget6.parts).map(([k, draw]) => [k, (rng: Rng) => dress6(draw(rng))])) } };
