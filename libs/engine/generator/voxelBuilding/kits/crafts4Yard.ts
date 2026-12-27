/**
 * Works, age 4: what stands between the workshops: the court and its clock tower, the canteen under glass, the crane, a
 * covered way, lamps, coal and water, ways of brown setts. No fence. Pure.
 */
import { gallery } from "./homes3.ts";
import { homeGround } from "./homesGrounds.ts";
import type { Model } from "./homesTools.ts";
import { archN, bush, flat, polar, TAU } from "./homesTools.ts";
import { beam, box, cyl, moved, onSide, patch, type Primitive, Q, rock, rod, type Rng, spun, turned, win } from "./crafts4Tools.ts";

/** An ore cart on its rails along x, `load` heaped in it. */
const cart = (x: number, y: number, load: string, rng: Rng): Primitive[] => [box("rust", 0.42, 0.3, 0.2, x, y, 0.11), box("iron4", 0.46, 0.34, 0.035, x, y, 0.29), ...[-0.12, 0.12].flatMap((a) => [-0.15, 0.15].map((b) => rod([x + a, y + b - 0.02, 0.08], [x + a, y + b + 0.02, 0.08], 0.07, 0.07, "iron4", 9))), ...[-0.1, 0.02, 0.12].map((a, i) => rock(load, x + a, y + (i - 1) * 0.05, 0.34, 0.1, 0.1, 0.07, rng, 0.2, 0))];
const rails = (x0: number, x1: number, y: number): Primitive[] => [...Array.from({ length: Math.round((x1 - x0) / 0.24) }, (_, i) => box("timberD", 0.08, 0.46, 0.014, x0 + 0.12 + i * 0.24, y, 0.01)), ...[-0.15, 0.15].map((d) => box("iron4B", x1 - x0, 0.03, 0.035, (x0 + x1) / 2, y + d, 0.015))];

/** The court: rings of brown setts, the clock tower on its stepped foot with four spouts, lindens, benches. */
function court(rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("wayD", 2.5, 0, 0.01, 30)];
  for (let k = 0; k < 8; k++) {
    const r = 0.98 + k * 0.196, n = Math.round(r * 13);
    for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * TAU, [x, y] = polar(r, a); if (k < 7 || rng() < 0.65) out.push(box(k === 2 || k === 5 ? "ochreS" : ["way", "wayB", "wayC"][Math.floor(rng() * 3)], 0.165, (TAU * r) / n - 0.03, 0.014, x, y, 0.008, a)); }
  }
  // the basin about the tower
  out.push(...spun([[0.84, 0], [0.86, 0.24]], 8, (i) => i % 2 ? "basalt" : "basaltB", 0, 0, Q / 4), ...spun([[0.91, 0.22], [0.91, 0.29], [0.74, 0.29], [0.74, 0.2]], 8, () => "ochreS", 0, 0, Q / 4), cyl("water", 0.76, 0.01, 0, 0, 0.22, 8));
  // the tower: a brick shaft, four clocks, the bell in its open lantern, a copper dome
  const w = 0.62, h = 1.62;
  out.push(box("basalt", w + 0.16, w + 0.16, 0.36, 0, 0, 0), box("clinker", w, w, h - 0.3, 0, 0, 0.3), box("ochreS", w + 0.1, w + 0.1, 0.06, 0, 0, 0.97), box("ochreS", w + 0.18, w + 0.18, 0.09, 0, 0, h));
  for (let s = 0; s < 4; s++) {
    out.push(...onSide(s, [0, w / 2, 0, -w / 2][s], [-w / 2, 0, w / 2, 0][s], [
      ...win(0, 0.46, 0.22, 0.44, "lit4"), rod([0, 0.02, 1.32], [0, -0.05, 1.32], 0.245, 0.245, "ochreS", 16), rod([0, 0, 1.32], [0, -0.065, 1.32], 0.2, 0.2, "paper", 16), box("bar", 0.025, 0.02, 0.15, 0, -0.07, 1.32), box("bar", 0.12, 0.02, 0.025, 0.05, -0.07, 1.31),
      box("copperN", 0.09, 0.1, 0.07, 0, -0.1, 0.5), rod([0, -0.14, 0.5], [0, -0.3, 0.23], 0.018, 0.026, "waterB", 5), ...[-1, 1].map((d) => box("clinkerB", 0.1, 0.07, h - 0.36, d * (w / 2 - 0.04), -0.01, 0.36)),
    ]), box("ochreSB", 0.1, 0.1, 0.42, [-1, 1, 1, -1][s] * 0.25, [-1, -1, 1, 1][s] * 0.25, h + 0.08));
  }
  out.push(...spun([[0.06, h + 0.4], [0.09, h + 0.3], [0.16, h + 0.14], [0.17, h + 0.11]].reverse() as [number, number][], 10, () => "gold"), box("ochreS", w + 0.08, w + 0.08, 0.06, 0, 0, h + 0.5), ...spun([[0.42, h + 0.55], [0.39, h + 0.72], [0.26, h + 0.88], [0.09, h + 0.98], [0.05, h + 1.14], [0.005, h + 1.22]], 12, (i, k) => (i + k) % 2 ? "verd" : "verdC"), rod([0, 0, h + 1.1], [0, 0, h + 1.36], 0.014, 0.01, "gold", 5), rock("gold", 0, 0, h + 1.24, 0.045, 0.045, 0.045, rng, 0, 0));
  // lindens and benches stand on the nine tiles in the middle: the ring about them is walked
  for (const a of [Q / 2, 1.5 * Q]) { const [x, y] = polar(1.63, a); out.push(...spun([[0.3, 0], [0.3, 0.12]], 8, () => "ochreSB", x, y), cyl("soil", 0.25, 0.02, x, y, 0.1, 8), rod([x, y, 0.1], [x, y, 0.8], 0.05, 0.04, "bark", 7), rock("leaf", x, y, 1.06, 0.38, 0.38, 0.36, rng, 0.12, 1), rock("leafC", x - 0.12, y - 0.1, 1.25, 0.22, 0.22, 0.2, rng, 0.12, 1)); }
  for (const a of [0, 1.57, 3.14]) out.push(...moved(turned(bench(), a - Q), ...polar(1.3, a)));
  return out;
}
const bench = (): Primitive[] => [box("timberB", 0.7, 0.2, 0.05, 0, 0, 0.2), box("timberB", 0.7, 0.04, 0.15, 0, 0.11, 0.31), ...[-0.26, 0.26].map((x) => box("iron4", 0.05, 0.2, 0.3, x, 0.04, 0))];

/** The canteen: a round roof of iron and glass over a table, a stove with its kettle. */
function canteen(rng: Rng): Primitive[] {
  const n = 8, out: Primitive[] = [flat("wayD", 0.94, 0, 0.01, 16)];
  for (let k = 0; k < 4; k++) { const r = 0.16 + k * 0.2, m = Math.max(5, Math.round(r * 13)); for (let i = 0; i < m; i++) { const a = ((i + (k % 2) / 2) / m) * TAU, [x, y] = polar(r, a); out.push(box(["way", "wayB", "wayC"][(i + k) % 3], 0.17, (TAU * r) / m - 0.03, 0.014, x, y, 0.008, a)); } }
  for (let i = 0; i < n; i++) { const [x, y] = polar(0.72, (i + 0.5) / n * TAU), [u, v] = polar(0.85, (i + 0.5) / n * TAU), [p, q] = polar(0.85, (i + 1.5) / n * TAU); if (i % 2) out.push(cyl("iron4", 0.03, 0.96, x, y, 0, 7)); out.push(beam("verdD", [u, v, 0.95], [p, q, 0.95], 0.06), beam("verdD", [u, v, 0.96], [u * 0.24, v * 0.24, 1.33], 0.035)); }
  out.push(...spun([[0.85, 0.95], [0.21, 1.32]], n, (i) => i % 2 ? "skyG" : "skyGB", 0, 0, TAU / n / 2), ...spun([[0.24, 1.3], [0.2, 1.42], [0.01, 1.58]], n, (i) => i % 2 ? "verd" : "verdC", 0, 0, TAU / n / 2));
  out.push(cyl("timberB", 0.36, 0.05, 0, 0, 0.32, 12), cyl("iron4", 0.05, 0.32, 0, 0, 0, 7));
  for (const [a, c] of [[0.2, "clay"], [2.2, "paper"], [4.1, "copperN"]] as [number, string][]) { const [x, y] = polar(0.22, a); out.push(cyl(c, 0.05, 0.08, x, y, 0.37, 8)); }
  for (let i = 0; i < 5; i++) { const [x, y] = polar(0.53, i * 1.257 + 0.3); out.push(cyl("timber", 0.1, 0.19, x, y, 0, 8)); }
  return [...out, ...bush(0.78, 0.72, 0, 0.13, rng), ...bush(-0.8, 0.7, 0, 0.1, rng)];
}

/** A bin of the loading bay, its open side to +x: brick walls with stone caps, its load heaped. */
const bin = (x: number, y: number, load: string, lit: string, rng: Rng): Primitive[] => [
  box("clinkerB", 0.1, 0.62, 0.4, x - 0.2, y, 0), box("ochreS", 0.13, 0.64, 0.045, x - 0.2, y, 0.4),
  ...[-0.31, 0.31].flatMap((d) => [box("clinker", 0.42, 0.07, 0.26, x + 0.02, y + d, 0), box("ochreS", 0.44, 0.09, 0.035, x + 0.02, y + d, 0.26)]),
  ...Array.from({ length: 12 }, (_, i) => rock(i % 3 ? load : lit, x - 0.1 + (i % 3) * 0.13, y - 0.21 + Math.floor(i / 3) * 0.14, 0.12 + (2 - (i % 3)) * 0.07, 0.11, 0.1, 0.09, rng, 0.25, 0)),
];
const barrel = (x: number, y: number, z: number): Primitive[] => [...spun([[0.11, z], [0.14, z + 0.15], [0.11, z + 0.31]], 10, (i) => i % 2 ? "timber" : "timberB", x, y), cyl("timberD", 0.105, 0.012, x, y, z + 0.3, 10), cyl("iron4", 0.135, 0.03, x, y, z + 0.06, 10), cyl("iron4", 0.135, 0.03, x, y, z + 0.22, 10)];

/** The loading bay: a paved floor, coal and ore in brick bins, a turning crane on its brick drum with a winch cabin under copper, casks and crates. */
function crane(rng: Rng): Primitive[] {
  const out: Primitive[] = [box("wayD", 1.86, 1.86, 0.03, 0, 0, 0)];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) out.push(box(["way", "wayB", "wayC"][Math.floor(rng() * 3)], 0.19, 0.19, 0.014, -0.735 + i * 0.21, -0.735 + j * 0.21, 0.028));
  for (let s = 0; s < 4; s++) out.push(...turned(Array.from({ length: 6 }, (_, i) => box(i % 2 ? "basaltB" : "basalt", 0.3, 0.09, 0.07, -0.755 + i * 0.302, -0.9, 0)), s * Q));
  out.push(...bin(-0.62, -0.36, "coal", "coalB", rng), ...bin(-0.62, 0.34, "rust", "copperN", rng));
  // the drum: brick on a basalt foot, its door, a stone walk round the top
  const cx = 0.08, cy = 0.2;
  out.push(...spun([[0.5, 0], [0.49, 0.14]], 8, (i) => i % 2 ? "basalt" : "basaltB", cx, cy, Q / 4), ...spun([[0.45, 0.12], [0.43, 0.56]], 8, (i) => i % 2 ? "clinker" : "clinkerC", cx, cy, Q / 4), ...spun([[0.43, 0.52], [0.5, 0.56], [0.5, 0.63]], 8, () => "ochreS", cx, cy, Q / 4), cyl("timberD", 0.46, 0.02, cx, cy, 0.62, 8));
  for (let s = 0; s < 4; s++) out.push(...onSide(s, cx + [0, 0.405, 0, -0.405][s], cy + [-0.405, 0, 0.405, 0][s], s ? win(0, 0.22, 0.16, 0.24, "lit4") : [...archN(0, 0, 0.2, 0.03, 0.4, "ochreS", "verdD", false, 0.04)]));
  // the turning head, its jib along +x before it is turned
  const head: Primitive[] = [cyl("iron4", 0.3, 0.05, 0, 0, 0.64, 12), box("timber", 0.46, 0.42, 0.4, -0.06, 0, 0.68), box("timberD", 0.5, 0.46, 0.05, -0.06, 0, 1.06),
    ...[-0.27, 0.15].flatMap((x) => [-0.21, 0.21].map((y) => box("timberD", 0.06, 0.06, 0.4, x, y, 0.68))),
    ...[-1, 1].map((s) => box("lit4", 0.14, 0.012, 0.15, -0.06, s * 0.213, 0.82)), box("lit4", 0.012, 0.16, 0.15, -0.296, 0, 0.84),
    ...spun([[0.45, 1.1], [0.22, 1.36], [0.02, 1.54]], 4, (i) => i % 2 ? "verd" : "verdC", -0.06, 0, Q / 2), box("verdD", 0.66, 0.54, 0.035, -0.06, 0, 1.09),
    rod([-0.06, 0, 1.45], [-0.06, 0, 1.9], 0.035, 0.028, "iron4", 7), rock("gold", -0.06, 0, 1.91, 0.045, 0.045, 0.045, rng, 0, 0),
    // the jib and its stay, the tie to the counterweight
    beam("timberB", [0.14, 0, 0.74], [0.9, 0, 1.76], 0.11), beam("timber", [0.14, 0, 1.08], [0.55, 0, 1.29], 0.07), ...[0.34, 0.7].map((t) => box("iron4", 0.09, 0.15, 0.06, 0.14 + 0.76 * t, 0, 0.71 + 1.02 * t, 0, 0, -0.93)),
    rod([-0.06, 0, 1.87], [0.9, 0, 1.78], 0.013, 0.013, "rope", 4), rod([-0.06, 0, 1.87], [-0.52, 0, 1.0], 0.016, 0.016, "iron4B", 4), rod([0.9, -0.08, 1.75], [0.9, 0.08, 1.75], 0.07, 0.07, "copperN", 10),
    beam("timberD", [-0.28, 0, 0.8], [-0.52, 0, 0.82], 0.1), box("iron4", 0.22, 0.34, 0.3, -0.52, 0, 0.7), box("iron4B", 0.24, 0.36, 0.05, -0.52, 0, 0.82)];
  // the treadwheel on each cheek of the cabin
  for (const s of [-1, 1]) {
    const y = s * 0.29, r = s < 0 ? 0.33 : 0.17, z = s < 0 ? 0.97 : 0.88, at = (i: number): [number, number, number] => [-0.06 + Math.cos(i / 12 * TAU) * r, y, z + Math.sin(i / 12 * TAU) * r];
    for (let i = 0; i < 12; i++) head.push(beam(s < 0 ? "timberB" : "copperNB", at(i), at(i + 1), 0.065));
    for (let i = 0; i < 6; i++) head.push(beam("timberD", [-0.06, y, z], at(i * 2), 0.032));
    head.push(rod([-0.06, s * 0.2, z], [-0.06, s * 0.35, z], 0.06, 0.06, "copperN", 9));
  }
  const a = -0.92, tx = cx + Math.cos(a) * 0.9, ty = cy + Math.sin(a) * 0.9;
  out.push(...moved(turned(head, a), cx, cy));
  // the load on its rope
  out.push(rod([tx, ty, 1.73], [tx, ty, 0.86], 0.013, 0.013, "rope", 4), ...[-1, 1].map((s) => rod([tx, ty, 0.9], [tx + s * 0.13, ty, 0.68], 0.012, 0.012, "rope", 4)), rock("iron4", tx, ty, 0.89, 0.045, 0.045, 0.05, rng, 0, 0));
  out.push(box("timberB", 0.32, 0.32, 0.28, tx, ty, 0.4, 0.25), ...[0.4, 0.65].map((z) => box("timberD", 0.34, 0.34, 0.035, tx, ty, z, 0.25)));
  // casks and crates on the other side
  out.push(...barrel(0.72, 0.66, 0.03), ...barrel(0.44, 0.74, 0.03), ...barrel(0.73, 0.37, 0.03), ...barrel(0.64, 0.57, 0.33));
  for (const [x, y, k, t] of [[-0.12, -0.67, 0.28, 0.1], [0.2, -0.72, 0.2, -0.25]]) out.push(box("timber", k, k, k * 0.85, x, y, 0.04, t), box("timberD", k + 0.02, k + 0.02, 0.03, x, y, 0.04 + k * 0.38, t));
  return out;
}

const lamp = (): Primitive[] => [...spun([[0.15, 0], [0.13, 0.1], [0.06, 0.16]], 8, () => "basalt"), rod([0, 0, 0.1], [0, 0, 1.3], 0.036, 0.028, "iron4", 7), cyl("copperN", 0.055, 0.05, 0, 0, 0.5, 8), rod([-0.24, 0, 1.26], [0.24, 0, 1.26], 0.018, 0.018, "iron4", 5), ...[-0.24, 0.24].flatMap((x) => [rock("lit4", x, 0, 1.14, 0.085, 0.085, 0.1, () => 0.5, 0, 1), cyl("verdD", 0.1, 0.06, x, 0, 1.22, 8, 0.03)]), rock("copperN", 0, 0, 1.34, 0.04, 0.04, 0.05, () => 0.5, 0, 0)];
const coal = (rng: Rng): Primitive[] => [...rails(-0.45, 0.45, 0.06), ...cart(0.02, 0.06, "coal", rng), ...[[-0.3, -0.3], [-0.2, -0.36], [-0.38, -0.2]].map(([x, y]) => rock("coal", x, y, 0.04, 0.07, 0.06, 0.05, rng, 0.25, 0))];
const pump = (rng: Rng): Primitive[] => [...spun([[0.25, 0], [0.25, 0.22]], 10, (i) => i % 2 ? "clinker" : "clinkerC", 0.05, -0.12), ...spun([[0.29, 0.2], [0.29, 0.26], [0.2, 0.26], [0.2, 0.18]], 10, () => "ochreS", 0.05, -0.12), cyl("water", 0.21, 0.01, 0.05, -0.12, 0.2, 10), cyl("iron4", 0.07, 0.72, 0.05, 0.24, 0, 8), cyl("copperN", 0.1, 0.07, 0.05, 0.24, 0.7, 8), rod([0.05, 0.2, 0.52], [0.05, -0.02, 0.46], 0.028, 0.028, "copperN", 6), rod([0.05, 0.24, 0.66], [0.32, 0.26, 0.5], 0.018, 0.018, "iron4", 5), ...bush(-0.32, 0.24, 0, 0.12, rng)];
const plants: Model = { w: 1, d: 1, parts: {
  A: (r) => [rock("hedge", 0, 0, 0.16, 0.25, 0.23, 0.2, r, 0.1, 1), rock("leafB", 0.23, 0.12, 0.1, 0.15, 0.15, 0.13, r, 0.12, 1), rock("leafC", -0.2, 0.17, 0.07, 0.1, 0.1, 0.09, r, 0.2, 0)],
  // foxgloves in the grass
  B: (r) => Array.from({ length: 6 }, (_, i) => { const [x, y] = polar(0.08 + (i % 3) * 0.1, i * 2.1), h = 0.26 + (i % 3) * 0.06; return [rock("leaf", x, y, 0.05, 0.08, 0.08, 0.06, r, 0.2, 0), rod([x, y, 0], [x, y, h], 0.012, 0.01, "leafB", 4), ...[0, 0.07, 0.13].map((d) => rock(i % 2 ? "ivory" : "yellow", x, y, h - d, 0.03 + d * 0.15, 0.03 + d * 0.15, 0.035, r, 0.1, 0))]; }).flat(),
  C: (r) => [...spun([[0.13, 0], [0.18, 0.2], [0.2, 0.24]], 9, (i) => i % 2 ? "iron4" : "iron4B", -0.05, 0), rock("leaf", -0.05, 0, 0.33, 0.2, 0.2, 0.14, r, 0.25, 1), ...[0, 1, 2, 3].map((i) => rock(i % 2 ? "ivory" : "ochre", -0.05 + Math.cos(i * 1.6) * 0.13, Math.sin(i * 1.6) * 0.13, 0.44, 0.05, 0.05, 0.045, r, 0.1, 0))],
} };
/** The gate stone: a brick pier with a cogwheel of copper, a small green roof. */
function sign(): Primitive[] {
  const out: Primitive[] = [box("basalt", 0.5, 0.4, 0.12, 0, 0, 0), box("clinker", 0.38, 0.27, 0.84, 0, 0, 0.12), box("ochreS", 0.46, 0.35, 0.06, 0, 0, 0.94), ...spun([[0.33, 1.0], [0.03, 1.24]], 4, (i) => i % 2 ? "verd" : "verdC", 0, 0, Q / 2)];
  out.push(rod([0, -0.13, 0.6], [0, -0.18, 0.6], 0.13, 0.13, "copperN", 12), rod([0, -0.13, 0.6], [0, -0.19, 0.6], 0.055, 0.055, "clinkerD", 8));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(box("copperN", 0.05, 0.045, 0.05, Math.cos(a) * 0.145, -0.155, 0.575 + Math.sin(a) * 0.145)); }
  return out;
}


/** The setts of the homes in the brown of the works. */
const BROWN: Record<string, string> = { sett: "way", settB: "wayB", settC: "wayC", settD: "wayD" };
const ground = (): Model => ({ w: 1, d: 1, parts: Object.fromEntries(Object.entries(homeGround(4).parts).map(([k, draw]) => [k, (r: Rng) => draw(r).map((p) => ({ ...p, role: BROWN[p.role] ?? p.role }))])) });
const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
export const CRAFTS4_YARD: Record<string, Model> = { works: one(5, 5, court), canteen4: one(2, 2, canteen), crane4: one(2, 2, crane), thing4: { w: 1, d: 1, parts: { A: lamp, B: coal, C: pump } }, plants4: plants, sign4: one(1, 1, sign), gallery4: gallery("verd", "timberD", "way"), ground4: ground() };
