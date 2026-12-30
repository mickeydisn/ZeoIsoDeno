/**
 * The works of age 7 (« Les usines du ciel »): what joins. Two bodies: `hall7` the atrium, a bright hall under sheds of sun
 * cells, a belt of goods that runs behind an open slot all round it; `fab7` the maker of circuits, a clean room without
 * windows whose walls are its own boards. On the hall: `gate7` the passage, `melt7` the furnace of alloys at a bend, `arms7` the
 * robot arms at a crossing. The ends of wings are in craft7Heads.ts, what stands apart in craft7Apart.ts. Same plan, same line
 * of light as homes7.ts and store7.ts. Drafts: no quarter holds them yet. Pure.
 */
import { beam, box, cyl, disc, drawn, H, joined, M, type Model, moved, type Primitive, Q, rock, rod, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3 } from "../quarters/electricTools.ts";
import { corners, DOOR, loft, R, Z0 } from "./homes7.ts";
import { circle, guard, lattice, mast, PORT_PALETTE, stripes } from "./store7.ts";

export const WORKS7_PALETTE: Record<string, string> = { ...PORT_PALETTE, pcb7: "#175c40", trace7: "#e8b65a", meal7: "#d8483a" };

/** The eave of the hall, where the sheds begin. */
export const EV = 4;
/** The foot of the works: bright steel, wide gates of lit glass, a step; the same line of light as the homes and the stores. */
export function floor7(part: string, accent: string): Primitive[] {
  const out: Primitive[] = [...loft(part, "pad7", 0, 0.05, 0.1, 0.1), ...loft(part, "pad7B", 0.05, 0.07, 0.04, 0.04), ...loft(part, "hull7", 0.07, 0.94, -0.12, -0.12), ...loft(part, "hull7C", 0.94, Z0 - 0.05, -0.04, 0.07), ...loft(part, "glow7", Z0 - 0.05, Z0, 0.09, 0.09)];
  for (const { d, x0, x1, door } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : x0 + 0.4, b = x1 === M ? x1 : x1 - 0.4, y = -H + 0.12;
    for (const x of [-1, 0, 1]) if (x > a && x < b) {
      s.push(box("hull7D", 0.8, 0.06, 0.82, x, y - 0.02, 0.07), box(accent, 0.88, 0.16, 0.05, x, y - 0.06, 0.89));
      if (door && x === 0) s.push(box("lit7", 0.46, 0.05, DOOR, x, y - 0.045, 0.07), box("hull7D", 0.03, 0.055, DOOR, x, y - 0.05, 0.07));
      else for (const [i, e] of [-0.25, 0, 0.25].entries()) s.push(box((i + x + d) % 3 ? "glass7C" : "lit7", 0.21, 0.05, 0.6, x + e, y - 0.045, 0.17));
    }
    out.push(...turned(s, d * Q));
  }
  return out;
}
/** A robot arm on its foot, orange: it turns by `a` and reaches `k`. */
export function arm(x: number, y: number, z: number, k: number, a = 0, tip = "glow7"): Primitive[] {
  const p = (r: number, h: number): Vec3 => [r * k, 0, h * k];
  return moved(turned([cyl("hull7D", 0.2 * k, 0.08 * k, 0, 0, 0, 12), cyl("fuel7", 0.16 * k, 0.18 * k, 0, 0, 0.08 * k, 12), beam("fuel7", p(0, 0.24), p(-0.24, 0.86), 0.15 * k), rod([-0.24 * k, -0.11 * k, 0.86 * k], [-0.24 * k, 0.11 * k, 0.86 * k], 0.11 * k, 0.11 * k, "hull7D", 10), beam("fuel7", p(-0.24, 0.86), p(0.42, 1.02), 0.12 * k), rod([0.42 * k, -0.08 * k, 1.02 * k], [0.42 * k, 0.08 * k, 1.02 * k], 0.08 * k, 0.08 * k, "hull7D", 8), beam("chr7", p(0.42, 1.02), p(0.56, 0.66), 0.08 * k), box(tip, 0.1 * k, 0.1 * k, 0.07 * k, 0.56 * k, 0, 0.58 * k)], a), x, y, z);
}
/** A shed over y0..y1, all of it within its row (the tiles are cut there): glass upright to the north, a slope of sun cells, its two gables of steel. */
export function shed(y0: number, y1: number, z: number, half = H + 0.06): Primitive[] {
  const h = 0.78, s = (y1 - y0 - 0.1), at = (t: number): [number, number] => [y0 + 0.1 + s * t, z + h - (h - 0.14) * t];
  const out: Primitive[] = [drawn("hull7", [[y0 + 0.05, z], [y0 + 0.05, z + h], [y0 + 0.14, z + h], [y1, z + 0.12], [y1, z]], "x", -half, half), box("glass7C", 2 * half - 0.2, 0.03, h - 0.2, 0, y0 + 0.045, z + 0.08)];
  for (const [i, x] of [-0.75, 0, 0.75].entries()) out.push(box("lit7", 0.3, 0.03, h - 0.24, x + 0.12, y0 + 0.036, z + 0.1), box("hull7C", 0.05, 0.05, h - 0.18, x - 0.18 + i * 0.02, y0 + 0.035, z + 0.07));
  // its cells, three leaves side by side
  if (s > 0.6) for (const x of [-0.8, 0, 0.8]) { const [a, b] = [at(0.1), at(0.9)], p = sheet("sun7", [[x - 0.35, a[0], a[1] + 0.03], [x + 0.35, a[0], a[1] + 0.03], [x + 0.35, b[0], b[1] + 0.03], [x - 0.35, b[0], b[1] + 0.03]], 0.02); if (p) out.push(p); for (const t of [0.37, 0.63]) { const q = at(t); out.push(beam("hull7B", [x - 0.35, q[0], q[1] + 0.035], [x + 0.35, q[0], q[1] + 0.035], 0.02)); } }
  // a mark of copper along the ridge
  return [...out, box("hot7", 2 * half + 0.04, 0.12, 0.05, 0, y0 + 0.08, z + h)];
}
/** What the belt carries: what the works of the age make. */
const LOAD = ["circ7", "chr7", "plast7", "haz7", "chip7", "rat7"];
/** The upper floor of the hall. */
const MID = 2.96;
/** The walls of the hall: the slot of the belt, two floors of glass between fins of copper over it. */
function hallWalls(part: string): Primitive[] {
  const out: Primitive[] = [...loft(part, "hull7D", Z0, 1.8, -0.36, -0.36), ...loft(part, "hull7B", Z0, Z0 + 0.12, 0.02, 0.02), ...loft(part, "hull7", 1.76, 1.9, 0.02, 0.06), ...loft(part, "glass7B", 1.9, EV - 0.12, 0, 0), ...loft(part, "hull7", MID - 0.14, MID, 0.02, 0.06), ...loft(part, "hull7", EV - 0.12, EV, 0.06, 0.1)];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [], a = x0 === -M ? x0 : -0.6, b = x1 === M ? x1 : 0.6;
    s.push(box("hull7C", b - a, 0.24, 0.06, (a + b) / 2, -H + 0.16, Z0 + 0.12));
    for (let x = -1.25, i = 0; x < 1.3; x += 0.5, i++) if (x > a - 0.05 && x < b + 0.05) {
      s.push(box(LOAD[(i * 5 + d) % 6], 0.24, 0.18, 0.2, x, -H + 0.15, Z0 + 0.18), box((i + d) % 3 ? "glass7C" : "lit7", 0.4, 0.03, 0.82, x, -H - 0.01, 1.95), box((i * 2 + d) % 5 > 1 ? "glass7C" : "lit7", 0.4, 0.03, EV - MID - 0.22, x, -H - 0.01, MID + 0.05));
      s.push(box("glow7", 0.3, 0.02, 0.03, x, -H + 0.33, 1.66));
    }
    for (let x = -1; x <= 1; x += 0.5) if (x > a - 0.05 && x < b + 0.05) s.push(box(Math.abs(x) === 0.5 ? "hot7" : "chr7", 0.06, 0.16, EV - 1.92, x, -H - 0.06, 1.9), ...(Math.abs(x) === 0.5 ? [box("hull7", 0.09, 0.1, 0.66, x, -H + 0.02, Z0 + 0.1)] : []));
    out.push(...turned(s, d * Q));
  }
  out.push(...corners(part, [0.15, 0.5, 0.85], (i) => [box(i === 1 ? "lit7" : "glass7C", 0.24, 0.03, 0.82, 0, -R - 0.005, 1.95), box(i === 0 ? "lit7" : "glass7C", 0.24, 0.03, EV - MID - 0.22, 0, -R - 0.005, MID + 0.05), box(i === 1 ? "hot7" : "chr7", 0.05, 0.14, EV - 1.92, 0.16, -R - 0.04, 1.9)]));
  return out;
}
/** The flat roof of a bend or a crossing: what stands there finds a round deck at the height told by `DECK`. */
export const DECK = EV + 0.3;
const flat7 = (part: string): Primitive[] => [...loft(part, "hull7B", EV, EV + 0.16, 0.02, 0.02), ...loft(part, "hull7", EV + 0.16, EV + 0.2, -0.1, -0.1), slab("hull7C", disc(1.14, 0, 0, 28), EV + 0.2, DECK), slab("glow7", disc(1.16, 0, 0, 28), EV + 0.23, EV + 0.26)];
/** The rows of sheds of a wing. */
export const sheds7 = (part: string): Primitive[] => (part === "End" ? [[-1.24, -0.5], [-0.5, 0.5], [0.5, 1.5]] : [[-1.5, -0.5], [-0.5, 0.5], [0.5, 1.5]]).flatMap(([a, b]) => shed(a, b, EV));
export const hallBase = (part: string): Primitive[] => [...floor7(part, "hot7"), ...hallWalls(part)];
/** A lantern of glass on a deck: `n` floors of lit panes between fins, a cap of cells. */
function lantern(z: number, r: number, n: number, rng: Rng): Primitive[] {
  const f = 0.86, h = n * f;
  const out: Primitive[] = [cyl("glass7B", r, h, 0, 0, z, 24), cyl("hull7", r + 0.06, 0.08, 0, 0, z, 24), cyl("hull7", r + 0.08, 0.1, 0, 0, z + h, 24)];
  for (let i = 0; i < 16; i++) out.push(...turned([box(i % 2 ? "chr7" : "hot7", 0.05, 0.12, h, 0, -r - 0.02, z), ...Array.from({ length: n }, (_, k) => box((i * 3 + k * 5) % 4 ? "glass7C" : "lit7", TAU * r / 16 - 0.07, 0.03, f - 0.14, 0, -r + 0.01, z + k * f + 0.1))], (i / 16) * TAU));
  for (let k = 1; k < n; k++) out.push(cyl("hull7C", r + 0.05, 0.03, 0, 0, z + k * f, 24));
  out.push(...spun([[r + 0.08, z + h + 0.1], [r * 0.55, z + h + 0.42]], 16, (i) => i % 2 ? "sun7" : "hull7"), cyl("glass7C", r * 0.5, 0.26, 0, 0, z + h + 0.4, 16), slab("hull7", disc(r * 0.6, 0, 0, 16), z + h + 0.66, z + h + 0.74));
  return [...out, rod([0, 0, z + h + 0.7], [0, 0, z + h + 1.4], 0.035, 0.012, "hull7C", 6), rock("glow7", 0, 0, z + h + 1.43, 0.07, 0.07, 0.07, rng, 0, 1)];
}
const hall7: Model = joined((part, rng) => {
  const out = hallBase(part);
  if (part === "End" || part === "Line") return [...out, ...sheds7(part)];
  return [...out, ...flat7(part), ...lantern(DECK, part === "Turn" ? 0.92 : 0.82, part === "Turn" ? 3 : 1, rng)];
});

// ---------- the passage ----------
/** The assembly gantry: a wing goes over a way on two legs of steel; a crane of yellow holds a plate of hull over it. */
function passage(): Primitive[] {
  const z = 1.5, out: Primitive[] = [box("pad7", 2.84, 1.3, 0.012, 0, 0, 0), box("glow7", 2.84, 1.16, 0.018, 0, 0, 0), box("pad7B", 2.84, 1.08, 0.024, 0, 0, 0)];
  for (const s of [-1, 1]) {
    out.push(box("hull7", 2.3, 0.7, z, 0, s * 1.15, 0), box("hull7D", 2.36, 0.72, 0.1, 0, s * 1.15, 0), box("glow7", 2.42, 0.7, 0.05, 0, s * 1.15, Z0 - 0.05), box("hull7C", 2.38, 0.7, 0.1, 0, s * 1.15, Z0 - 0.15));
    for (const e of [-1, 1]) out.push(box("lit7", 0.03, 0.3, 0.5, e * 1.16, s * 1.15, 0.25), ...turned(stripes(-0.27, 0.27, -1.21, 0.1, 0.09), e * Q).map((p) => moved([p], 0, s * 1.15)[0]));
  }
  // the bridge: a tube of glass, its floor, the belt goes on inside
  out.push(box("hull7B", 2.5, 3, 0.14, 0, 0, z), box("hull7D", 2.1, 3, 0.1, 0, 0, z + 0.14), ...[0, 1.2].flatMap((u) => [box("glass7B", 2.2, 3, 0.98, 0, 0, z + 0.24 + u), box("hull7", 2.56, 3, 0.12, 0, 0, z + 1.1 + u)]));
  for (const e of [-1, 1]) for (const y of [-1, 0, 1]) out.push(box(y ? "glass7C" : "lit7", 0.03, 0.8, 0.62, e * 1.11, y, z + 0.34), box(y ? "glass7C" : "lit7", 0.03, 0.8, 0.7, e * 1.11, -y, z + 1.42), box("hot7", 0.16, 0.07, 1.08, e * 1.14, y + 0.5, z + 1.22), box("hot7", 0.16, 0.07, 1.08, e * 1.14, y - 0.5, z + 1.22), box("chr7", 0.2, 0.07, 0.96, e * 1.14, y + 0.5, z + 0.18), box("chr7", 0.2, 0.07, 0.96, e * 1.14, y - 0.5, z + 0.18));
  // the crane: two frames astride the wing, a beam, a carriage and what it holds
  const top = z + 2.42;
  for (const y of [-0.9, 0.9]) { for (const x of [-1.05, 1.05]) out.push(...mast(x, y, top, 1.5, 0.12, "haz7", 0.05)); out.push(...lattice([-1.2, top + 1.5], [1.2, top + 1.5], y, 0.26, "haz7", 0.055)); }
  out.push(box("hull7C", 0.44, 2.0, 0.12, 0.1, 0, top + 1.76), box("fuel7", 0.4, 0.5, 0.2, 0.1, 0, top + 1.62), rod([0.1, 0, top + 1.6], [0.1, 0, top + 1.08], 0.02, 0.02, "hull7D", 5));
  const c = circle(0.1, top + 0.12, 0.94, 24, 0.09, 0.41);
  for (let i = 0; i + 1 < c.length; i += 3) { const a = c[i], b = c[Math.min(c.length - 1, i + 3)]; out.push(drawn(i % 2 ? "chr7" : "hull7", [a, b, [b[0], b[1] - 0.09], [a[0], a[1] - 0.09]], "y", -0.62, 0.62)); }
  return [...out, ...guard(-1.1, 1.1, -1.35, top), ...guard(-1.1, 1.1, 1.35, top)];
}
const gate7: Model = { ...hall7, parts: { ...hall7.parts, Line: passage } };

// ---------- the furnace of alloys, a bend ----------
/** What lifts the furnace: a drum of lit glass between fins of copper, one floor high. */
const DRUM = 1.1;
const drum = (z: number): Primitive[] => [cyl("glass7B", 0.98, DRUM, 0, 0, z, 24), cyl("hull7", 1.06, 0.1, 0, 0, z + DRUM - 0.1, 24), cyl("hull7", 1.04, 0.08, 0, 0, z, 24), ...Array.from({ length: 16 }, (_, i) => turned([box(i % 2 ? "chr7" : "hot7", 0.06, 0.12, DRUM - 0.1, 0, -1, z), box(i % 3 ? "glass7C" : "lit7", 0.27, 0.03, DRUM - 0.3, 0, -0.97, z + 0.12)], (i / 16) * TAU)).flat(), ...mast(0.84, 0.84, z, DRUM, 0.16, "hull7", 0.06)];
/** A crucible that one sees from above, white hot, three electrodes let down in it, copper bus bars, its ring of cooling. */
function furnace(z: number): Primitive[] {
  const r = 0.9, h = 1.5, out: Primitive[] = [cyl("hull7D", r + 0.06, 0.2, 0, 0, z, 24), ...spun([[r - 0.06, z + 0.2], [r, z + 0.55], [r + 0.02, z + 1.05], [r - 0.04, z + h]], 24, (i, k) => k === 1 ? (i % 6 < 1 ? "hull7D" : "hull7B") : i % 6 < 1 ? "hull7D" : "hull7C")];
  // heat behind its slots, bands of copper
  for (let i = 0; i < 12; i++) out.push(...turned([box("fuel7", 0.22, 0.05, 0.42, 0, -r, z + 0.58), box("lit7", 0.12, 0.05, 0.32, 0, -r - 0.012, z + 0.63)], (i / 12) * TAU));
  for (const u of [0.36, 1.12]) out.push(cyl("cop7", r + 0.05, 0.1, 0, 0, z + u, 24));
  // the bath
  out.push(cyl("hull7", r + 0.1, 0.12, 0, 0, z + h, 24), cyl("hot7", r - 0.08, 0.02, 0, 0, z + h + 0.12, 24), cyl("fuel7", r - 0.16, 0.03, 0, 0, z + h + 0.12, 24), cyl("lit7", r - 0.3, 0.04, 0, 0, z + h + 0.12, 20));
  const t = z + h + 0.12;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4, x = Math.cos(a) * 0.3, y = Math.sin(a) * 0.3; out.push(cyl("hull7D", 0.085, 1.5, x, y, t + 0.02, 10), cyl("cop7", 0.15, 0.14, x, y, t + 1.1, 10), beam("cop7", [x, y, t + 1.17], [0.78, 0.78, t + 1.05], 0.07)); }
  // the mast that carries them, at the back
  out.push(...mast(0.84, 0.84, z, h + 1.75, 0.16, "hull7", 0.06), box("hull7C", 0.5, 0.5, 0.12, 0.84, 0.84, z + h + 1.75), cyl("glow7", 0.07, 0.14, 0.84, 0.84, z + h + 1.87, 8));
  return out;
}
const melt7: Model = { ...hall7, parts: { ...hall7.parts, Turn: () => [...hallBase("Turn"), ...flat7("Turn"), ...drum(DECK), ...furnace(DECK + DRUM)] } };

// ---------- the robot arms, a crossing ----------
/** A table that turns, three arms round it, the heart of a machine on it, under a hoop of light. */
function carousel(z: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("hull7D", 0.5, 0.12, 0, 0, z, 24), cyl("haz7", 0.47, 0.03, 0, 0, z + 0.12, 24), cyl("hull7", 0.41, 0.05, 0, 0, z + 0.13, 24), cyl("hull7B", 0.24, 0.5, 0, 0, z + 0.18, 16), cyl("glow7", 0.255, 0.07, 0, 0, z + 0.36, 16), ...spun([[0.24, z + 0.68], [0.15, z + 0.84], [0.04, z + 0.9]], 16, (i) => i % 4 ? "chr7" : "hull7C")];
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Q / 2; out.push(...arm(Math.cos(a) * 0.86, Math.sin(a) * 0.86, z, 1.05, a + Math.PI)); }
  // the hoop: three posts, a ring, its lamps
  for (let i = 0; i < 3; i++) { const a = ((i + 0.5) / 3) * TAU + Q / 2; out.push(rod([Math.cos(a) * 1.02, Math.sin(a) * 1.02, z], [Math.cos(a) * 1.02, Math.sin(a) * 1.02, z + 1.9], 0.05, 0.05, "hull7", 8)); }
  for (let i = 0; i < 24; i++) { const p = (k: number, r = 1.02): Vec3 => [Math.cos((k / 24) * TAU) * r, Math.sin((k / 24) * TAU) * r, z + 1.92]; out.push(beam(i % 6 < 3 ? "haz7" : "hull7D", p(i), p(i + 1), 0.11), beam("glow7", p(i, 0.95), p(i + 1, 0.95), 0.05)); }
  return [...out, rock("circ7", 0, 0, z + 0.95, 0.07, 0.07, 0.07, rng, 0, 1)];
}
const arms7: Model = { ...hall7, parts: { ...hall7.parts, Fork: (rng) => [...hallBase("Fork"), ...flat7("Fork"), ...carousel(DECK, rng)] } };

// ---------- the maker of circuits ----------
const FT = 4.79, ROW = [Z0 + 0.06, 2.42, 3.66];
/** A board of circuits on a wall, one tile wide, its own drawing for each `k`: tracks of gold, chips, a light. */
function board(x: number, w: number, z: number, h: number, k: number, y = -H): Primitive[] {
  const l = x - w / 2, at = (a: number, b: number): Vec3 => [l + a * w, y - 0.03, z + b * h], out: Primitive[] = [box("hull7D", w, 0.04, h, x, y - 0.0, z), box("pcb7", w - 0.07, 0.05, h - 0.07, x, y - 0.012, z + 0.035)];
  const line = (role: string, ...p: [number, number][]) => p.slice(1).forEach((q, i) => out.push(beam(role, at(...p[i]), at(...q), 0.035)));
  const cx = [0.5, 0.36, 0.64][k % 3], cz = [0.52, 0.3, 0.7][(k * 2 + 1) % 3], c = at(cx, cz), s = w > 0.8 ? 0.38 : 0.28;
  line("trace7", [0.08, 0.86], [cx - 0.08, 0.86], [cx, 0.8], [cx, cz]);
  line("trace7", [0.92, 0.16], [cx + 0.1, 0.16], [cx, 0.24], [cx, cz]);
  line("circ7", [0.08, 0.16], [0.16, 0.24], [0.16, cz], [cx, cz]);
  line("circ7", [0.92, 0.86], [0.84, 0.76], [0.84, cz], [cx, cz]);
  // the chip: its pins, its body, its mark
  for (const e of [-1, 0, 1]) out.push(box("chr7", s + 0.12, 0.05, 0.035, c[0], y - 0.05, c[2] + e * s * 0.3 - 0.02), box("chr7", 0.035, 0.05, s + 0.12, c[0] + e * s * 0.3, y - 0.05, c[2] - s / 2 - 0.06));
  out.push(box("hull7D", s, 0.1, s, c[0], y - 0.06, c[2] - s / 2), box(k % 3 === 1 ? "chip7" : k % 3 ? "glow7" : "hull7", s * 0.42, 0.11, s * 0.42, c[0], y - 0.065, c[2] - s * 0.21));
  for (const [a, b] of [[0.08, 0.86], [0.92, 0.16], [0.08, 0.16], [0.92, 0.86]] as const) { const p = at(a, b); out.push(box("chr7", 0.07, 0.04, 0.07, p[0], y - 0.035, p[2] - 0.035)); }
  return out;
}
/** A panel of the clean room, on the floors that carry no board: steel, a long window, a track of gold that goes on from panel to panel. */
function panel(x: number, w: number, z: number, h: number, k: number, y = -H): Primitive[] {
  const v = z + 0.42, n = w > 0.8 ? 3 : 2, p = (w - 0.2) / n;
  return [box("hull7B", w, 0.04, h, x, y, z), box("hull7", w - 0.06, 0.05, h - 0.06, x, y - 0.012, z + 0.03), box("glass7", w - 0.14, 0.055, 0.5, x, y - 0.02, v), ...Array.from({ length: n }, (_, i) => box((i * 2 + k) % 5 < 2 ? "lit7" : "glass7C", p - 0.05, 0.06, 0.4, x - (w - 0.2) / 2 + (i + 0.5) * p, y - 0.025, v + 0.05)),
    box("trace7", w + 0.06, 0.05, 0.04, x, y - 0.03, z + 0.24), box("chr7", 0.1, 0.06, 0.1, x, y - 0.035, z + 0.21)];
}
function fabWalls(part: string): Primitive[] {
  const out: Primitive[] = [...floor7(part, "circ7"), ...loft(part, "hull7", Z0, FT, -0.02, -0.02), ...loft(part, "hull7C", 2.28, 2.38, 0.05, 0.05), ...loft(part, "hull7C", 3.52, 3.62, 0.05, 0.05), ...loft(part, "chr7", FT, FT + 0.16, 0.08, 0.12), ...loft(part, "circ7", FT + 0.16, FT + 0.2, 0.1, 0.1), ...loft(part, "hull7B", FT + 0.2, FT + 0.24, 0, 0)];
  for (const { d, x0, x1 } of sides(part)) {
    const s: Primitive[] = [];
    for (const x of [-1, 0, 1]) {
      const l = Math.max(x - 0.5, x0 === -M ? -M : -0.56), r = Math.min(x + 0.5, x1 === M ? M : 0.56);
      if (r - l < 0.6) continue;
      for (const f of [0, 1, 2]) s.push(...(f === 1 ? board : panel)((l + r) / 2, r - l - 0.06, ROW[f], 1.08, x + f * 2 + d + 5));
    }
    out.push(...turned(s, d * Q));
  }
  return [...out, ...corners(part, [0.5], (_, d) => [0, 1, 2].flatMap((f) => [box("chr7", 0.12, 0.08, 1.0, 0, -R - 0.02, ROW[f] + 0.04), ...[-0.24, 0.24].map((x) => box((d + f) % 2 ? "glow7" : "circ7", 0.05, 0.1, 1.0, x, -R + 0.05, ROW[f] + 0.04))]))];
}
/** What keeps the air clean, one a row: a box of filters with its fan, or a duct that bows. */
const air = (rows: number[], z: number): Primitive[] => rows.flatMap((y) => [box("chr7", 0.92, 0.72, 0.42, -0.5, y, z), box("hull7D", 0.03, 0.56, 0.26, -0.97, y, z + 0.08), box("hull7D", 0.76, 0.03, 0.26, -0.5, y - 0.365, z + 0.08), ...[0, 1, 2].map((i) => box("hull7", 0.8, 0.04, 0.03, -0.5, y - 0.37, z + 0.12 + i * 0.08)), cyl("hull7C", 0.27, 0.08, -0.5, y, z + 0.42, 16), cyl("hull7D", 0.22, 0.02, -0.5, y, z + 0.5, 16), box("glow7", 0.36, 0.06, 0.02, -0.5, y, z + 0.52, 0.5),
  rod([0.5, y - 0.5, z + 0.3], [0.5, y + 0.5, z + 0.3], 0.2, 0.2, "hull7", 12), rod([0.5, y - 0.06, z + 0.3], [0.5, y + 0.06, z + 0.3], 0.23, 0.23, "cop7", 12), box("hull7C", 0.3, 0.12, 0.16, 0.5, y, z), beam("hull7", [-0.06, y, z + 0.24], [0.4, y, z + 0.3], 0.16)]);
/** A wafer of silicon: a disc cut in small squares, each in the colour the light gives it. */
function wafer(z: number, r: number, n = 9): Primitive[] {
  const out: Primitive[] = [slab("hull7D", disc(r + 0.05, 0, 0, 32), z, z + 0.05), slab("chr7", disc(r, 0, 0, 32), z + 0.05, z + 0.07)], s = (2 * r) / n, hue = ["chip7", "sky7D", "circ7", "plast7", "trace7", "sky7E"];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i + 0.5) * s - r, y = (j + 0.5) * s - r; if (Math.hypot(Math.abs(x) + s / 2, Math.abs(y) + s / 2) < r) out.push(box(hue[Math.floor((i + 2 * j) / 3) % 6], s - 0.035, s - 0.035, 0.03, x, y, z + 0.06)); }
  return out;
}
/** Giant chips one over another, their legs of gold, a wafer for a crown. */
function stack(z: number, n: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [], h = 0.72, s = 1.5;
  for (let k = 0; k < n; k++) {
    const u = z + k * h;
    out.push(box("glow7", s - 0.24, s - 0.24, h, 0, 0, u), box("hull7D", s, s, h - 0.2, 0, 0, u + 0.14), box("hull7C", s + 0.03, s + 0.03, 0.05, 0, 0, u + 0.34));
    for (let d = 0; d < 4; d++) out.push(...turned([-0.55, -0.33, -0.11, 0.11, 0.33, 0.55].flatMap((x) => [box("trace7", 0.09, 0.12, 0.07, x, -s / 2 - 0.05, u + 0.26), box("trace7", 0.09, 0.04, 0.24, x, -s / 2 - 0.1, u + 0.06)]), d * Q));
  }
  const t = z + n * h;
  return [...out, box("hull7", s + 0.06, s + 0.06, 0.08, 0, 0, t), cyl("hull7C", 0.4, 0.16, 0, 0, t + 0.08, 16), ...wafer(t + 0.24, 0.92), rod([0.82, 0.82, t - 0.1], [0.82, 0.82, t + 1.0], 0.035, 0.015, "hull7", 6), rock("glow7", 0.82, 0.82, t + 1.03, 0.07, 0.07, 0.07, rng, 0, 1)];
}
const fab7: Model = joined((part, rng) => {
  const out = fabWalls(part), z = FT + 0.24;
  if (part === "End" || part === "Line") return [...out, ...air(part === "End" ? [0, 1] : [-1, 0, 1], z)];
  return [...out, ...(part === "Fork" ? [cyl("hull7C", 0.6, 0.34, 0, 0, z, 20), cyl("glow7", 0.62, 0.05, 0, 0, z + 0.14, 20), ...wafer(z + 0.34, 1.12, 11), ...arm(0.95, 0.95, z, 0.95, Math.PI * 1.25)] : stack(z + 0.02, part === "Turn" ? 4 : 3, rng))];
});

export const CRAFT7: Record<string, Model> = { hall7, gate7, melt7, arms7, fab7 };
