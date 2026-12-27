/**
 * Research, age 1: "Le cercle des anciens". Round and open: standing stones about a fire, the elder's hut, painted
 * hides on frames, herbs to dry, the cache of the ochre vials, a small sky circle.
 */
import { beam, bush, box, cyl, flat, type Model, moved, type Primitive, rock, rod, type Rng, sheet, slabOf, spun, turned, vial } from "./researchTools.ts";

const TAU = Math.PI * 2;
const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** Trodden earth in a round with a ragged edge. */
export function earth(r: number, rng: Rng, roles = ["earth1", "earth1B", "earth1C"]): Primitive[] {
  const out: Primitive[] = [flat(roles[0], r * 0.94, 0, 0.012, 20)];
  for (let i = 0; i < Math.round(r * 9); i++) {
    const [x, y] = polar(r * (0.82 + rng() * 0.1), (i / Math.round(r * 9)) * TAU);
    out.push(flat(roles[i % 3 === 1 ? 1 : 0], r * 0.12 + rng() * 0.06, 0.001 * (i % 3), 0.012, 9, x, y));
  }
  for (let i = 0; i < r * 6; i++) {
    const [x, y] = polar(r * 0.85 * Math.sqrt(rng()), rng() * TAU);
    out.push(flat(roles[1 + (i % 2)], 0.08 + rng() * 0.16, 0.012, 0.003, 8, x, y));
  }
  return out;
}

/** A standing stone, its painted band and sign turned to the middle of the circle. */
function menhir(x: number, y: number, h: number, w: number, rng: Rng, paint = 0): Primitive[] {
  const a = Math.atan2(-y, -x) + Math.PI / 2, lean = (rng() - 0.5) * 0.1;
  const own: Primitive[] = [
    { shape: "frustum", r0: w * 0.95, r1: w * 0.62, h, sides: 5, phase: rng(), role: ["stone1", "stone1B", "stone1C"][Math.floor(rng() * 3)], scale: [1, 0.68, 1], rot: [lean, lean * 0.6, 0] } as Primitive,
    rock("stone1C", w * (rng() - 0.5) * 0.3, 0, h - 0.02, w * 0.6, w * 0.4, 0.15, rng, 0.25, 0), rock("stone1B", w * 0.6, 0.1, 0.04, 0.12, 0.1, 0.08, rng, 0.2, 0), rock("stone1", -w * 0.7, -0.05, 0.03, 0.1, 0.1, 0.07, rng, 0.2, 0),
  ];
  if (paint) own.push({ shape: "frustum", r0: w * 0.79, r1: w * 0.755, h: 0.1, sides: 5, role: "indigo", pos: [0, 0, h * 0.62], scale: [1, 0.72, 1] } as Primitive);
  return moved(turned(own, a), x, y);
}

const stump = (x: number, y: number, r = 0.13, h = 0.2): Primitive[] => [cyl("bark", r, h, x, y, 0, 9, r * 0.92), cyl("cut", r * 0.88, 0.015, x, y, h, 9), cyl("barkB", r * 0.4, 0.004, x, y, h + 0.015, 8)];

function fire(rng: Rng, k = 1): Primitive[] {
  const out: Primitive[] = [flat("soot", 0.4 * k, 0.012, 0.01, 12)];
  for (let i = 0; i < 10; i++) {
    const [x, y] = polar(0.42 * k, (i / 10) * TAU);
    out.push(rock(i % 2 ? "stone1" : "stone1B", x, y, 0.06, 0.11, 0.09, 0.09, rng, 0.2, 0));
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = polar(0.3 * k, (i / 5) * TAU + 0.3);
    out.push(rod([x, y, 0.03], [x * 0.15, y * 0.15, 0.36 * k], 0.045, 0.035, i % 2 ? "bark" : "barkB", 6));
  }
  return [...out, cyl("ember", 0.17 * k, 0.12, 0, 0, 0.03, 8, 0.1), cyl("flame", 0.15 * k, 0.5 * k, 0, 0, 0.08, 7, 0), cyl("flameB", 0.09 * k, 0.32 * k, 0.05, -0.05, 0.08, 6, 0), cyl("flame", 0.08 * k, 0.32 * k, -0.1, 0.05, 0.1, 6, 0)];
}

/** The heart: stones in a round about the fire, a gate of three stones at the back with the sun in it. */
function circle(rng: Rng): Primitive[] {
  const out: Primitive[] = [...earth(2.42, rng), flat("earth1B", 1.5, 0.013, 0.006, 24), ...fire(rng, 1.15)];
  const n = 11, tall = [0.72, 0.95, 0.8, 1.15, 0.9, 1.05];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU, [x, y] = polar(2.08, a);
    if (Math.abs(x) < 0.62) continue;
    out.push(...menhir(x, y, tall[i % 6], 0.24 + (i % 3) * 0.06, rng, i % 2));
  }
  // the gate of the sun, at the back
  for (const s of [-1, 1]) out.push(...menhir(s * 0.5, 2.0, 1.3, 0.25, rng));
  out.push(box("stone1C", 1.55, 0.36, 0.24, 0, 2.0, 1.28, 0.02), rod([0, 1.82, 1.4], [0, 1.77, 1.4], 0.2, 0.2, "indigo", 14), rod([0, 1.78, 1.4], [0, 1.74, 1.4], 0.12, 0.12, "gold", 12));
  // seats, a spiral of white pebbles from the fire to the gate
  for (let i = 0; i < 7; i++) {
    const [x, y] = polar(1.18, -Math.PI / 2 + 0.75 + (i / 6) * (TAU - 1.5));
    if (i !== 3) out.push(...stump(x, y, 0.13 + (i % 2) * 0.03, 0.17 + (i % 3) * 0.03));
  }
  for (let i = 0; i < 16; i++) {
    const [x, y] = polar(0.62 + i * 0.026, Math.PI / 2 - 1.5 + i * 0.2);
    out.push(rock("bone", x, y, 0.025, 0.045, 0.04, 0.03, rng, 0.1, 0));
  }
  return out;
}

/** The elder's hut: a round house of hides on a wall of stones, its indigo belt, tusks at the door. */
function elder(rng: Rng): Primitive[] {
  const n = 14, hides = ["hide", "hideB", "hideC", "hide", "hideD"], out: Primitive[] = [...earth(1.42, rng)];
  for (let i = 0; i < 20; i++) {
    const [x, y] = polar(1.1, (i / 20) * TAU);
    if (y > -1 || Math.abs(x) > 0.3) out.push(rock(["stone1", "stone1B", "stone1C"][i % 3], x, y, 0.1, 0.19, 0.16, 0.15, rng, 0.18, 0));
  }
  const prof: [number, number][] = [[1.08, 0.12], [1.04, 0.62], [0.99, 0.76], [0.72, 1.22], [0.36, 1.62], [0.15, 1.8]];
  out.push(...spun(prof, n, (i, k) => k === 1 ? (i % 2 ? "indigo" : "indigoB") : hides[(i * 3 + k * 2) % 5], 0, 0, 0.1));
  // gold dots on the belt, seams, poles through the smoke hole
  for (let i = 0; i < n; i++) {
    const [x, y] = polar(1.045, 0.1 + ((i + 0.5) / n) * TAU), [a, b] = [polar(1.0, 0.1 + (i / n) * TAU), polar(0.74, 0.1 + (i / n) * TAU)];
    out.push(cyl("gold", 0.045, 0.045, x, y, 0.665, 6));
    if (i % 2) out.push(beam("bark", [a[0], a[1], 0.77], [b[0], b[1], 1.23], 0.035), beam("bark", [b[0], b[1], 1.23], [b[0] * 0.2, b[1] * 0.2, 1.8], 0.035));
  }
  for (let i = 0; i < 6; i++) {
    const [x, y] = polar(0.12, (i / 6) * TAU), [p, q] = polar(0.3, (i / 6) * TAU + 2.9);
    out.push(rod([x, y, 1.7], [p, q, 2.1 + (i % 2) * 0.1], 0.028, 0.02, i % 2 ? "bark" : "barkB", 5));
  }
  // painted signs of ochre on the hides
  for (const [a, z] of [[-2.2, 1.0], [-2.75, 0.95], [-0.8, 1.0], [2.9, 1.05]]) {
    const [x, y] = polar(0.94 - (z - 0.8) * 0.45, a);
    out.push(...[0, 1, 2].map((i) => rock("ochre", x + Math.cos(a + 1.57) * (i - 1) * 0.11, y + Math.sin(a + 1.57) * (i - 1) * 0.11, z + (i % 2) * 0.07, 0.05, 0.05, 0.05, rng, 0.1, 0)));
  }
  // the porch: two great tusks, a flap held open, a skull with horns
  out.push(slabOf("dark", [[-0.24, -1.2], [0.24, -1.2], [0.24, -0.8], [-0.24, -0.8]], 0.02, 0.68), box("indigoD", 0.13, 0.03, 0.62, -0.19, -1.22, 0.04, 0.35), box("hideD", 0.66, 0.5, 0.05, 0, -1.12, 0.72, 0, -0.22));
  for (const s of [-1, 1]) out.push(rod([s * 0.36, -1.32, 0], [s * 0.42, -1.3, 0.5], 0.06, 0.05, "bone", 7), rod([s * 0.42, -1.3, 0.5], [s * 0.1, -1.24, 0.96], 0.05, 0.02, "bone", 7));
  out.push(rock("bone", 0, -1.28, 0.96, 0.1, 0.09, 0.12, rng, 0.05, 1), ...[-1, 1].map((s) => rod([s * 0.06, -1.28, 1.0], [s * 0.26, -1.3, 1.16], 0.03, 0.008, "bone", 6)));
  // bowls of pigment by the door
  for (const [x, y, c] of [[0.72, -1.12, "ochre"], [0.94, -0.92, "indigoB"], [-0.8, -1.08, "ochreB"]] as [number, number, string][]) out.push(cyl("hideD", 0.09, 0.08, x, y, 0, 9, 0.13), cyl(c, 0.11, 0.015, x, y, 0.075, 9));
  return out;
}

/** Herbs that dry on racks, a flat stone to grind the ochre. */
function rack(rng: Rng): Primitive[] {
  const out: Primitive[] = [...earth(0.94, rng)];
  for (const y of [0.16, 0.62]) {
    for (const x of [-0.72, 0.72]) for (const d of [-0.14, 0.14]) out.push(rod([x, y + d, 0], [x, y - d * 0.35, 0.98], 0.032, 0.026, "bark", 6));
    out.push(rod([-0.84, y, 0.9], [0.84, y, 0.9], 0.028, 0.028, "barkB", 6));
    for (let i = 0; i < 6; i++) {
      const x = -0.56 + i * 0.225, c = [["leaf", "leafB"], ["lav", "lavB"], ["leafC", "leaf"], ["yellow", "leafB"]][(i + (y > 0.3 ? 1 : 0)) % 4];
      out.push(cyl(c[0], 0.1, 0.24, x, y, 0.48, 7, 0.045), cyl(c[1], 0.045, 0.17, x, y, 0.72, 6, 0.02), box("rope", 0.05, 0.05, 0.03, x, y, 0.72));
    }
  }
  out.push(rock("stone1C", -0.2, -0.45, 0.08, 0.34, 0.26, 0.12, rng, 0.12, 1), cyl("ochre", 0.17, 0.02, -0.2, -0.45, 0.18, 10), rod([-0.3, -0.42, 0.22], [-0.08, -0.5, 0.24], 0.045, 0.045, "stone1", 7));
  return [...out, ...vial("ochre", 0.26, -0.6, 0, 1.5), ...vial("ochreB", 0.42, -0.45, 0, 1.5), ...vial("ochre", 0.52, -0.66, 0, 1.4)];
}

/** The cache: a cairn with shelves for the vials, under hides on crooked poles. */
function niche(rng: Rng): Primitive[] {
  const out: Primitive[] = [...earth(0.96, rng)];
  // the cairn is a horseshoe of stones, open to the front
  for (let k = 0; k < 4; k++) for (let i = 0; i < 13; i++) {
    const a = -0.95 + ((i + (k % 2) * 0.5) / 12.5) * (Math.PI + 1.9), [x, y] = polar(0.66 - k * 0.035, a);
    out.push(rock(["stone1", "stone1B", "stone1C"][(i + k) % 3], x, y + 0.1, 0.09 + k * 0.17, 0.17, 0.14, 0.12, rng, 0.14, 0));
  }
  out.push(slabOf("dark", [[-0.5, -0.12], [0.5, -0.12], [0.4, 0.5], [-0.4, 0.5]], 0, 0.06));
  for (const z of [0.12, 0.42]) {
    out.push(box("barkB", 1.0, 0.42, 0.05, 0, 0.0, z));
    for (let i = 0; i < 6; i++) out.push(...vial(i % 3 === 1 ? "ochreB" : "ochre", -0.38 + i * 0.152, -0.1, z + 0.05, 1.35));
  }
  const top: [number, number, number][] = [[-0.84, -0.6, 1.08], [0.84, -0.6, 1.16], [0.84, 0.74, 0.92], [-0.84, 0.74, 0.86]];
  for (const [x, y, z] of top) out.push(rod([x * 1.03, y, 0], [x * 0.98, y, z + 0.14], 0.04, 0.028, "bark", 6));
  // stripes of hide, sagging in the middle, two of them indigo
  const n = 7;
  for (let i = 0; i < n; i++) {
    const at = (t: number, back: boolean): [number, number, number] => {
      const [a, b] = back ? [top[3], top[2]] : [top[0], top[1]];
      return [a[0] + (b[0] - a[0]) * t, back ? 0.86 : -0.74, a[2] + (b[2] - a[2]) * t - Math.sin(t * Math.PI) * 0.1];
    };
    const s = sheet(i === 1 || i === 5 ? "indigo" : ["hide", "hideC", "hideB"][i % 3], [at(i / n, false), at((i + 1) / n, false), at((i + 1) / n, true), at(i / n, true)], 0.03);
    if (s) out.push(s);
  }
  return [...out, box("gold", 0.06, 0.02, 0.2, -0.38, -0.76, 0.86), box("gold", 0.06, 0.02, 0.2, 0.38, -0.76, 0.88)];
}

/** One face of a painted hide, looking to -y: a great beast and its runners, the night sky, or the hands of the clan. */
function painting(kind: "beast" | "sky" | "hands", k: number, rng: Rng): Primitive[] {
  const y = -0.028, mark = (role: string, x: number, z: number, w: number, h: number, tilt = 0): Primitive => box(role, w * k, 0.012, h, x * k, y, z - h / 2, 0, 0, tilt);
  if (kind === "sky") {
    const out: Primitive[] = [rod([-0.2 * k, y + 0.004, 0.91], [-0.2 * k, y - 0.012, 0.91], 0.13 * k, 0.13 * k, "gold", 12), rod([-0.14 * k, y - 0.006, 0.95], [-0.14 * k, y - 0.018, 0.95], 0.11 * k, 0.11 * k, "indigoD", 12)];
    for (const [x, z, r] of [[0.14, 0.98, 0.09], [0.36, 0.78, 0.06], [0.1, 0.68, 0.055], [-0.14, 0.56, 0.075], [-0.38, 0.68, 0.05], [0.3, 0.46, 0.065], [-0.34, 0.41, 0.05], [0.04, 0.4, 0.05]]) out.push(box(r > 0.06 ? "gold" : "ivory", r * k, 0.012, r, x * k, y, z - r / 2, 0, 0, Math.PI / 4));
    return [...out, beam("ivory", [-0.14 * k, y, 0.56], [0.1 * k, y, 0.68], 0.012), beam("ivory", [0.1 * k, y, 0.68], [0.36 * k, y, 0.78], 0.012)];
  }
  if (kind === "hands") {
    const out: Primitive[] = [];
    for (const [x, z, c, t] of [[-0.27, 0.82, "ochre", 0.2], [0.24, 0.92, "indigo", -0.15], [0.05, 0.55, "ochre", -0.05]] as [number, number, string, number][]) {
      out.push(mark(c, x, z, 0.15, 0.13, t), ...[-0.06, -0.02, 0.02, 0.06].map((d, i) => mark(c, x + d * 1.1, z + 0.13 - Math.abs(i - 1.5) * 0.015, 0.03, 0.12, t)), mark(c, x + 0.11, z + 0.02, 0.09, 0.035, t));
    }
    for (let i = 0; i < 9; i++) out.push(mark(i % 2 ? "soot" : "ochreB", -0.36 + i * 0.09, 0.38 + (i % 2) * 0.03, 0.04, 0.04));
    return out;
  }
  const out: Primitive[] = [rock("ochre", -0.02 * k, y + 0.008, 0.76, 0.25 * k, 0.02, 0.15, rng, 0.05, 1), rock("ochre", -0.24 * k, y + 0.006, 0.84, 0.13 * k, 0.02, 0.12, rng, 0.05, 1), mark("soot", -0.33, 0.96, 0.03, 0.12, -0.5), mark("soot", -0.21, 0.98, 0.03, 0.12, 0.5), mark("ochre", 0.27, 0.86, 0.03, 0.16, 0.7)];
  for (const x of [-0.18, -0.07, 0.09, 0.19]) out.push(mark("ochre", x, 0.64, 0.04, 0.17));
  for (const x of [-0.28, 0.02, 0.32]) out.push(mark("soot", x, 0.45, 0.03, 0.1), mark("soot", x, 0.5, 0.045, 0.045), mark("soot", x - 0.025, 0.37, 0.022, 0.08, -0.5), mark("soot", x + 0.025, 0.37, 0.022, 0.08, 0.5), mark("soot", x + 0.02, 0.45, 0.1, 0.018, 0.5));
  return out;
}

/** A hide laced in a stout frame, painted on both faces, stones at its feet; `w` wide, its front to -y. */
function stretched(w: number, front: "beast" | "sky" | "hands", back: "beast" | "sky" | "hands", rng: Rng): Primitive[] {
  const out: Primitive[] = [], h = w / 2, e = h - 0.08;
  for (const s of [-1, 1]) out.push(cyl("bark", 0.055, 1.3, s * h, 0, 0, 7, 0.045), cyl("indigo", 0.062, 0.07, s * h, 0, 1.17, 7), cyl("cut", 0.05, 0.04, s * h, 0, 1.3, 7, 0.02));
  for (const z of [0.2, 1.17]) out.push(rod([-h - 0.03, 0, z], [h + 0.03, 0, z], 0.04, 0.04, "barkB", 6));
  const edge: [number, number][] = [[-e, 0.3], [-e * 0.6, 0.26], [e * 0.6, 0.26], [e, 0.31], [e + 0.02, 0.68], [e - 0.01, 1.08], [e * 0.6, 1.11], [-e * 0.6, 1.11], [-e, 1.07], [-e - 0.02, 0.68]];
  for (const [d, kind] of [[-0.022, front], [0.022, back]] as [number, string][]) {
    const s = sheet(kind === "sky" ? "indigoD" : kind === "beast" ? "hideC" : "hide", (d < 0 ? edge : [...edge].reverse()).map(([x, z]) => [x, d, z]), 0.022);
    if (s) out.push(s);
  }
  for (const [x, z] of [[-e, 0.3], [e, 0.31], [e, 1.08], [-e, 1.07], [-e - 0.02, 0.68], [e + 0.02, 0.68]]) out.push(beam("rope", [x * 0.96, 0, z], [Math.sign(x) * h, 0, z > 0.9 ? 1.16 : z < 0.5 ? 0.21 : z], 0.022));
  for (let i = 0; i < 5; i++) out.push(rock(["stone1", "stone1B", "stone1C"][i % 3], -h + (i * w) / 4, 0, 0.07, 0.13, 0.1, 0.09, rng, 0.18, 0));
  return [...out, ...painting(front, w, rng), ...turned(painting(back, w, rng), Math.PI)];
}

/** What the clan knows, painted on hides: a shelter of three stretched hides about the painter's place, under a roof of hides. */
function hides(rng: Rng): Primitive[] {
  const out: Primitive[] = [...earth(0.94, rng), flat("earth1B", 0.62, 0.013, 0.006, 16)];
  out.push(...moved(stretched(1.14, "sky", "beast", rng), 0, 0.62), ...moved(turned(stretched(0.8, "beast", "hands", rng), Math.PI / 2 - 0.3), -0.66, -0.02), ...moved(turned(stretched(0.8, "hands", "sky", rng), 0.3 - Math.PI / 2), 0.66, -0.02));
  // the roof of hides over the back, on two forked posts
  const x1 = 0.82, n = 6, ridge: [number, number] = [0.52, 1.68], eaves: [number, number][] = [[0.06, 1.34], [0.92, 1.28]];
  for (const s of [-1, 1]) out.push(rod([s * 0.7, 0.14, 0], [s * 0.7, 0.14, 1.39], 0.05, 0.04, "bark", 7), rod([s * 0.68, 0.52, 1.14], [s * 0.68, 0.52, 1.66], 0.04, 0.032, "bark", 6));
  for (let i = 0; i < n; i++) {
    const a = -x1 + (2 * x1 * i) / n, b = -x1 + (2 * x1 * (i + 1)) / n, role = ["hideD", "indigo", "hide", "hideB", "indigo", "hideD"][i];
    for (const [j, [y, z]] of eaves.entries()) {
      const pts: [number, number, number][] = [[a, y, z], [b, y, z], [b, ridge[0], ridge[1]], [a, ridge[0], ridge[1]]];
      const c = sheet(role, j ? pts.reverse() : pts, 0.04);
      if (c) out.push(c);
      out.push(box("gold", 0.05, 0.03, 0.07, (a + b) / 2, y + (j ? 0.005 : -0.005), z - 0.075));
    }
  }
  out.push(rod([-x1 - 0.07, ridge[0], ridge[1] + 0.01], [x1 + 0.07, ridge[0], ridge[1] + 0.01], 0.04, 0.04, "barkB", 6));
  for (const [y, z] of eaves) out.push(rod([-x1 - 0.02, y, z - 0.02], [x1 + 0.02, y, z - 0.02], 0.028, 0.028, "bark", 6));
  // the painter's place: a small fire, bowls of colour, a grinding stone, a stump to sit on
  out.push(...moved(fire(rng, 0.46), 0.06, -0.34), ...stump(0.4, -0.66, 0.12, 0.17), rock("stone1C", -0.34, -0.62, 0.05, 0.2, 0.15, 0.08, rng, 0.12, 1), rod([-0.44, -0.6, 0.14], [-0.22, -0.66, 0.15], 0.035, 0.035, "stone1B", 6));
  for (const [x, y, c] of [[-0.6, -0.56, "ochre"], [-0.46, -0.78, "indigoB"], [-0.18, -0.8, "soot"], [0.14, -0.76, "ochreB"]] as [number, number, string][]) out.push(cyl("hideD", 0.065, 0.08, x, y, 0, 9, 0.095), cyl(c, 0.08, 0.015, x, y, 0.075, 9));
  return out;
}

/** The sky circle: tall posts that mark where the stars rise, a rope from one to the next, a stone in the middle. */
function stars(rng: Rng): Primitive[] {
  const out: Primitive[] = [...earth(1.34, rng)], n = 8, top: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / n) * TAU, [x, y] = polar(1.14, a), h = 1.0 + 0.55 * (0.5 + 0.5 * Math.sin(a + 0.4));
    top.push([x, y, h]);
    out.push(rod([x, y, 0], [x, y, h], 0.05, 0.038, i % 2 ? "bark" : "barkB", 7), cyl("indigo", 0.056, 0.1, x, y, h * 0.72, 7), rock(i % 2 ? "bone" : "gold", x, y, h + 0.06, 0.075, 0.075, 0.085, rng, 0.05, 1), rock("stone1", x * 1.08, y * 1.08, 0.04, 0.1, 0.09, 0.07, rng, 0.2, 0));
  }
  top.forEach((a, i) => {
    const b = top[(i + 1) % n], mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2], b[2]) * 0.72];
    if (i === n - 1) return;
    out.push(rod([a[0], a[1], a[2] * 0.93], mid, 0.012, 0.012, "rope", 4), rod(mid, [b[0], b[1], b[2] * 0.93], 0.012, 0.012, "rope", 4), box(i % 2 ? "indigoB" : "ochre", 0.05, 0.05, 0.13, mid[0], mid[1], mid[2] - 0.13));
  });
  // twelve pebbles and the stone that throws the shade
  for (let i = 0; i < 16; i++) {
    const [x, y] = polar(0.68, (i / 16) * TAU);
    out.push(rock(i % 4 ? "bone" : "ochre", x, y, 0.03, 0.055, 0.05, 0.04, rng, 0.1, 0));
  }
  return [...out, cyl("stone1C", 0.24, 0.1, 0, 0, 0.012, 9, 0.2), ...moved(menhir(0, -0.01, 0.72, 0.2, rng, 1), 0, 0, 0.08)];
}

/** Small things that stand alone: a carved pole, a drum with two stumps, a torch and a bowl. */
const pole = (rng: Rng): Primitive[] => {
  const out: Primitive[] = [cyl("bark", 0.13, 0.4, 0, 0, 0, 8), cyl("cut", 0.14, 0.34, 0, 0, 0.36, 8), cyl("indigo", 0.145, 0.14, 0, 0, 0.7, 8), cyl("barkB", 0.13, 0.36, 0, 0, 0.84, 8), cyl("ochre", 0.14, 0.09, 0, 0, 1.2, 8), cyl("cut", 0.11, 0.1, 0, 0, 1.29, 8, 0.07)];
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) out.push(...turned([...[-0.05, 0.05].flatMap((x) => [box("bone", 0.05, 0.03, 0.05, x, -0.135, 0.56), box("dark", 0.022, 0.03, 0.025, x, -0.145, 0.57)]), box("dark", 0.1, 0.03, 0.03, 0, -0.135, 0.45), ...[-0.045, 0.045].map((x) => box("bone", 0.045, 0.03, 0.045, x, -0.125, 1.04)), box("ochre", 0.03, 0.05, 0.08, 0, -0.14, 0.95)], a));
  return [...out, ...[-1, 1].map((s) => rod([s * 0.08, 0, 1.3], [s * 0.3, 0, 1.56], 0.03, 0.008, "bone", 6)), ...[0, 1, 2, 3].map((i) => rock("stone1", Math.cos(i * 1.57 + 0.5) * 0.19, Math.sin(i * 1.57 + 0.5) * 0.19, 0.04, 0.09, 0.08, 0.07, rng, 0.2, 0))];
};
const drum = (): Primitive[] => [cyl("ochre", 0.17, 0.3, 0.12, 0.12, 0, 11, 0.2), cyl("hideC", 0.205, 0.025, 0.12, 0.12, 0.3, 11), cyl("indigo", 0.188, 0.06, 0.12, 0.12, 0.12, 11, 0.192), ...stump(-0.22, -0.12, 0.12, 0.18), ...stump(0.14, -0.28, 0.1, 0.15), rod([0.05, 0.1, 0.34], [0.26, 0.18, 0.36], 0.014, 0.02, "bark", 5)];
const torch = (rng: Rng): Primitive[] => [...[0, 1, 2].map((i) => rod([Math.cos(i * 2.09) * 0.2, Math.sin(i * 2.09) * 0.2, 0], [Math.cos(i * 2.09 + 3) * 0.05, Math.sin(i * 2.09 + 3) * 0.05, 0.86], 0.026, 0.02, "bark", 5)), cyl("stone1B", 0.08, 0.09, 0, 0, 0.8, 9, 0.16), cyl("flame", 0.11, 0.3, 0, 0, 0.88, 7, 0), cyl("flameB", 0.06, 0.18, 0.03, -0.03, 0.88, 6, 0), ...bush(0.26, 0.2, 0, 0.11, rng, ["leafC", "leaf"])];

/** The painted stone that says what the next age asks for. */
const sign = (rng: Rng): Primitive[] => [{ shape: "frustum", r0: 0.42, r1: 0.33, h: 0.92, sides: 6, role: "stone1C", pos: [0, 0.05, 0], scale: [1, 0.42, 1], rot: [0.06, 0, 0] } as Primitive, rod([0, -0.09, 0.62], [0, -0.17, 0.62], 0.15, 0.15, "indigo", 12), rod([0, -0.12, 0.62], [0, -0.18, 0.62], 0.07, 0.07, "gold", 9), ...[-0.2, 0, 0.2].map((x) => rock("ochre", x, -0.15, 0.3, 0.05, 0.03, 0.06, rng, 0.1, 0)), rock("stone1", 0.34, -0.05, 0.06, 0.13, 0.1, 0.09, rng, 0.2, 0), rock("stone1B", -0.36, 0, 0.06, 0.12, 0.1, 0.09, rng, 0.2, 0)];
const fern = (rng: Rng): Primitive[] => [...Array.from({ length: 9 }, (_, i) => rod([0, 0, 0.02], [Math.cos(i * 0.7) * 0.3, Math.sin(i * 0.7) * 0.3, 0.22 + (i % 2) * 0.12], 0.035, 0.01, i % 2 ? "leaf" : "leafB", 4)), rock("stone1", 0.26, 0.24, 0.05, 0.13, 0.11, 0.09, rng, 0.2, 0)];
const boulder = (rng: Rng): Primitive[] => [rock("stone1", 0, 0.05, 0.12, 0.28, 0.22, 0.18, rng, 0.18, 1), rock("stone1B", 0.25, -0.12, 0.06, 0.13, 0.12, 0.09, rng, 0.2, 0), ...bush(-0.26, -0.12, 0, 0.11, rng)];
const berries = (rng: Rng): Primitive[] => [...bush(0, 0, 0, 0.24, rng), ...[0, 1, 2, 3, 4].map((i) => rock("ochre", Math.cos(i * 1.3) * 0.18, Math.sin(i * 1.3) * 0.18, 0.24, 0.035, 0.035, 0.035, rng, 0, 0))];

export const RESEARCH1: Record<string, Model> = {
  circle: { w: 5, d: 5, parts: { Lone: circle } }, elder: { w: 3, d: 3, parts: { Lone: elder } }, rack: { w: 2, d: 2, parts: { Lone: rack } }, niche: { w: 2, d: 2, parts: { Lone: niche } },
  hides: { w: 2, d: 2, parts: { Lone: hides } }, stars: { w: 3, d: 3, parts: { Lone: stars } }, sign1: { w: 1, d: 1, parts: { Lone: sign } }, plants1: { w: 1, d: 1, parts: { A: fern, B: boulder, C: berries } }, thing1: { w: 1, d: 1, parts: { A: pole, B: drum, C: torch } },
};
