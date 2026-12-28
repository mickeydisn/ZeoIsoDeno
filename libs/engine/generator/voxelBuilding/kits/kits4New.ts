/**
 * The drawings of age 4 redone: the great observatory of the academy; the yard,
 * the porters' lodge, the well, the bench and the lamp of the storage, in the pale stone and the weathered copper of its
 * halls; the timber cart of the harvest camp and the hay barn of the farm. Models as in researchTools.ts. Pure.
 */
import { archN, beam, box, cyl, flat, gableWall, type Model, moved, type Primitive, rock, rod, type Rng, roofY, sheet, spun, starN, turned, type Vec3 } from "./researchTools.ts";
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { grown } from "./hameauOutils.ts";
import { horse } from "./tradePosts.ts";

const Q = Math.PI / 2, TAU = Math.PI * 2;
export const KITS4_PALETTE: Record<string, string> = {
  stoK4: "#c9bc9c", stoK4B: "#ddd3b8", stoK4C: "#a89b7f", pavK4: "#b9ae97", pavK4B: "#ada28b", pavK4C: "#c5baa3", pavK4D: "#8d8270",
  verK4: "#7ba38f", verK4B: "#6b9481", verK4D: "#4f6f60", timK4: "#8f6b45", timK4B: "#a57e52", timK4D: "#553c28", iroK4: "#3b3f45", braK4: "#d9a93f", linK4: "#e6dab6", linK4B: "#cfc096", redK4: "#b5533f",
  hayK4: "#e2bd55", hayK4B: "#cfa43e", hayK4C: "#f0d37c", logK4: "#7a583d", logK4B: "#8b6748", logK4C: "#dfb277", tilK4: "#a9573a", tilK4B: "#9b4d33", tilK4C: "#b7664a", tilK4D: "#6f3322",
  coaK4: "#8a5a38", coaK4D: "#6b4229", haiK4: "#33261f", broK4: "#6f8f7d", broK4B: "#7fa18d", thiK4: "#7b5a3a", thiK4B: "#5f452d", nigD4: "#4a556b", nigD4B: "#59657c", glaK4: "#ffd27a", watK4: "#6fb0cb", nigK4: "#2b2a33",
};
const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
const face = (role: string, pts: Vec3[], thick = 0.03): Primitive[] => [sheet(role, pts, thick)].filter((p): p is Primitive => !!p);

// ---------- the observatory ----------
const column = (x: number, y: number, z: number, h: number, r = 0.075): Primitive[] => [box("marbleB", r * 2.9, r * 2.9, 0.05, x, y, z), cyl("marble", r, h - 0.1, x, y, z + 0.05, 9, r * 0.86), box("gold", r * 2.4, r * 2.4, 0.02, x, y, z + h - 0.09), box("marble", r * 3, r * 3, 0.07, x, y, z + h - 0.07)];
const topiary = (x: number, y: number, z: number, rng: Rng): Primitive[] => [box("marbleB", 0.4, 0.4, 0.22, x, y, z), box("marble", 0.46, 0.46, 0.05, x, y, z + 0.22), rock("leaf", x, y, z + 0.46, 0.23, 0.23, 0.24, rng, 0.06, 1)];

/**
 * A round hall under a great dome of bronze, open on a long telescope; a porch before it, a small domed room on each side.
 * Its three stages in the rules: the foundations (terrace, footings), the dome and what bears it, the telescope and the gardens.
 */
function observatoryStages(rng: Rng): [foot: Primitive[], out: Primitive[], last: Primitive[]] {
  const out: Primitive[] = [], last: Primitive[] = [], foot: Primitive[] = [box("marbleC", 4.94, 4.94, 0.1, 0, 0, 0), box("marbleB", 4.66, 4.66, 0.1, 0, 0, 0.1)], z = 0.2;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) foot.push(box(["pave4", "pave4C", "pave4B"][(i * 2 + j * 3 + ((i * j) % 2)) % 3], 0.49, 0.49, 0.012, -2 + i * 0.5, -2 + j * 0.5, z));
  // the side rooms, their passages into the hall
  for (const s of [-1, 1]) {
    const x = s * 1.78, y = 0.15, h = 1.15;
    foot.push(box("marbleC", 1.06, 1.18, 0.16, x, y, z));
    out.push(box("marbleB", 0.7, 0.74, 0.92, s * 1.3, y, z), box("marble", 0.74, 0.84, 0.07, s * 1.3, y, z + 0.92), box("lead", 0.7, 0.7, 0.03, s * 1.3, y, z + 0.99));
    out.push(box("marbleB", 0.98, 1.1, h, x, y, z), box("indigo", 1.01, 1.13, 0.07, x, y, z + h - 0.1), box("marble", 1.12, 1.24, 0.08, x, y, z + h));
    for (let q = 0; q < 4; q++) out.push(...moved(turned([...archN(0, -0.5 - (q % 2 ? 0 : 0.06), 0.34, z + 0.3, 0.6, "marble", q % 2 ? "lit" : "glassG"), ...[-0.42, 0.42].map((d) => box("marble", 0.11, 0.06, h - 0.16, d, -0.5 - (q % 2 ? 0 : 0.06), z + 0.16))], q * Q), x, y));
    out.push(...spun([[0.44, z + h + 0.08], [0.44, z + h + 0.26]], 16, () => "marble", x, y), ...spun([[0.48, z + h + 0.24], [0.48, z + h + 0.3]], 16, () => "gold", x, y), ...spun(Array.from({ length: 6 }, (_, i): [number, number] => [0.45 * Math.cos((i / 5) * Q), z + h + 0.3 + 0.42 * Math.sin((i / 5) * Q)]), 16, (i) => i % 4 ? "broK4" : "broK4B", x, y), rock("gold", x, y, z + h + 0.78, 0.06, 0.06, 0.08, rng, 0, 0));
  }
  // the round hall: tall windows between its pilasters, a frieze of indigo, balusters on its edge
  const cy = 0.25, R = 1.5, H = 1.72, n = 16;
  foot.push(...spun([[R + 0.1, z], [R + 0.1, z + 0.2]], 32, () => "marbleC", 0, cy));
  out.push(...spun([[R, z + 0.2], [R, z + H]], 32, () => "marbleB", 0, cy), ...spun([[R + 0.015, z + H - 0.2], [R + 0.015, z + H - 0.07]], 32, () => "indigo", 0, cy), ...spun([[R + 0.12, z + H - 0.02], [R + 0.16, z + H + 0.08], [1.2, z + H + 0.08]], 32, () => "marble", 0, cy));
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n, arch = i % 2 ? [] : [...archN(0, -R + 0.01, 0.38, z + 0.42, 0.92, "marble", i % 4 ? "lit" : "glassG"), box("frame", 0.025, 0.05, 0.86, 0, -R - 0.02, z + 0.42), box("frame", 0.36, 0.05, 0.02, 0, -R - 0.02, z + 0.86)];
    out.push(...moved(turned(i % 2 ? [box("marble", 0.15, 0.1, H - 0.36, 0, -R - 0.02, z + 0.2), box("gold", 0.18, 0.12, 0.04, 0, -R - 0.02, z + H - 0.24), ...starN(0, -R - 0.06, z + H - 0.13, 0.045)] : arch, a), 0, cy));
    out.push(...moved(turned([...[-0.19, -0.06, 0.07, 0.2].map((d) => cyl("marbleB", 0.03, 0.16, d, -R - 0.02, z + H + 0.08, 6)), box("marble", 0.63, 0.1, 0.05, 0, -R - 0.02, z + H + 0.23)], a), 0, cy));
  }
  // the porch: four columns, a pediment with the star, steps
  const py = -1.62;
  foot.push(box("marbleC", 1.78, 0.52, 0.08, 0, py - 0.02, z), box("marbleB", 1.6, 0.34, 0.09, 0, -2.0, z));
  out.push(box("marbleB", 1.5, 0.7, H - 0.3, 0, -1.2, z), ...[-0.72, -0.34, 0.34, 0.72].flatMap((x) => column(x, py - 0.12, z + 0.08, H - 0.4, 0.075)), box("marble", 1.76, 0.62, 0.15, 0, py + 0.06, z + H - 0.32), box("gold", 1.5, 0.02, 0.045, 0, py - 0.26, z + H - 0.27));
  out.push(gableWall("marble", 0.88, z + H - 0.17, 0.42, py - 0.23, 0.18), rod([0, py - 0.22, z + H - 0.02], [0, py - 0.26, z + H - 0.02], 0.12, 0.12, "indigo", 12), ...starN(0, py - 0.27, z + H - 0.02, 0.095), ...roofY({ half: 0.86, z: z + H - 0.16, rise: 0.42, eave: 0.08, tiles: ["lead", "leadB"], line: "leadD", ridge: "leadD", board: "marble", courses: 3, thick: 0.05 }, py - 0.2, -1.0, true, false));
  out.push(...archN(0, -1.56, 0.5, z + 0.08, 1.04, "marble", "indigoD", false, 0.05), box("gold", 0.02, 0.03, 0.8, 0, -1.62, z + 0.12));
  // the ring that turns, then the dome: ribs of gold, a wide slit
  const zr = z + H + 0.08, zd = zr + 0.5, D = 1.4, K = 40, N = 10, prof = Array.from({ length: N }, (_, i): [number, number] => { const a = (i / (N - 0.6)) * Q; return [D * Math.cos(a), zd + D * 0.98 * Math.sin(a)]; });
  out.push(...spun([[1.36, zr], [1.36, zr + 0.4]], K, (i) => i % 5 === 2 ? "glassN" : "marbleB", 0, cy), ...spun([[1.45, zr + 0.36], [1.45, zd], [1.36, zd]], K, () => "gold", 0, cy));
  const slit = (i: number) => i >= 28 && i <= 31;
  out.push(...spun(prof, K, (i, k) => slit(i) && k < N - 2 ? "nigK4" : (Math.floor(i / 2) + k) % 2 ? "broK4" : "broK4B", 0, cy), cyl("gold", 0.2, 0.08, 0, cy, zd + D * 0.965, 12), cyl("gold", 0.05, 0.3, 0, cy, zd + D, 6, 0.01));
  const rib = (a: number, w: number, role: string, lift: number) => { for (let k = 0; k + 1 < N; k++) { const p = (q: number): Vec3 => [Math.cos(a) * (prof[q][0] + lift), cy + Math.sin(a) * (prof[q][0] + lift), prof[q][1] + lift * 0.4]; out.push(beam(role, p(k), p(k + 1), w)); } };
  for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; if (i !== 6) rib(a, 0.05, "gold", 0.012); }
  rib((28 * TAU) / K, 0.09, "gold", 0.03), rib((32 * TAU) / K, 0.09, "gold", 0.03);
  // the telescope: three tubes of brass, their rings, its glass; the small finder beside it
  const u: Vec3 = [0, -0.72, 0.694], base: Vec3 = [0, cy - 0.35, zd + 0.62], at = (t: number, x = 0, up = 0): Vec3 => [x, base[1] + u[1] * t + up * 0.694, base[2] + u[2] * t + up * 0.72];
  const tube = (a: number, b: number, r: number, role: string, x = 0, up = 0): Primitive => rod(at(a, x, up), at(b, x, up), r, r, role, 14);
  last.push(tube(0, 1.0, 0.2, "goldD"), tube(0.7, 1.75, 0.245, "gold"), tube(1.7, 1.95, 0.3, "indigo"), tube(1.93, 1.99, 0.32, "goldD"), tube(1.97, 2.0, 0.25, "waterB"), ...[0.98, 1.35].map((t) => tube(t, t + 0.07, 0.27, "goldD")), tube(0.7, 1.4, 0.06, "goldD", 0.24, 0.16), tube(1.38, 1.44, 0.08, "gold", 0.24, 0.16));
  // round the terrace
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) last.push(...topiary(a * 2.02, b * 2.02, z, rng));
  for (const s of [-1, 1]) last.push(box("marbleC", 0.3, 0.3, 0.34, s * 1.18, -2.05, z), cyl("goldD", 0.03, 0.12, s * 1.18, -2.05, z + 0.34, 6), rock(s > 0 ? "bookB" : "indigoB", s * 1.18, -2.05, z + 0.58, 0.15, 0.15, 0.15, rng, 0, 1), flat("gold", 0.18, z + 0.57, 0.02, 14, s * 1.18, -2.05));
  return [foot, out, last];
}
const observatory = (rng: Rng): Primitive[] => observatoryStages(rng).flat();

/** Poles and planks round the hall, `top` high. */
function scaffold(top: number): Primitive[] {
  const out: Primitive[] = [], n = 14, R = 1.86;
  for (let i = 0; i < n; i++) {
    // behind the hall only: the porch and the side rooms have the rest
    const a = (i + 0.5) * TAU / n, b = (i + 1.5) * TAU / n, [x, y] = polar(R, a), [u, v] = polar(R, b), free = (p: number, q: number) => q > 0.8 && Math.abs(p) < 1.8;
    if (!free(x, y)) continue;
    out.push(rod([x, y + 0.25, 0.2], [x, y + 0.25, top], 0.035, 0.035, "timK4B", 6));
    if (free(u, v)) for (let z = 1.0; z < top; z += 0.95) out.push(beam("timK4", [x, y + 0.25, z], [u, v + 0.25, z], 0.09), beam("timK4B", [x * 0.92, y * 0.92 + 0.25, z], [u * 0.92, v * 0.92 + 0.25, z], 0.09));
  }
  return out;
}
/** The crane before the hall, a rib of the dome on its rope. */
const crane = (): Primitive[] => {
  const x = -1.95, y = -1.35, z = 0.2, tip: Vec3 = [-1.0, -1.75, 3.7];
  return [box("timK4D", 0.7, 0.12, 0.1, x, y, z), box("timK4D", 0.12, 0.7, 0.1, x, y, z), rod([x, y, z], [x, y, 3.0], 0.07, 0.06, "timK4", 7), beam("timK4B", [x, y, 1.9], tip, 0.1), rod([x, y, 2.95], tip, 0.015, 0.015, "iroK4", 4), rod([x - 0.12, y, 0.75], [x + 0.12, y, 0.75], 0.12, 0.12, "linK4B", 10), rod(tip, [tip[0], tip[1], 2.75], 0.014, 0.014, "linK4B", 4), beam("gold", [tip[0] - 0.4, tip[1], 2.6], [tip[0], tip[1], 2.75], 0.07), beam("gold", [tip[0], tip[1], 2.75], [tip[0] + 0.4, tip[1], 2.6], 0.07)];
};
/** Stage `n` (from 1) of the observatory while it is built: what stands of it, the works round it. */
export function observatoryStage(n: number): Primitive[] {
  const rng = subRng(7, "observatory Lone"), all = observatoryStages(rng).slice(0, n).flat(), z = 0.2, blocks = (x: number, y: number): Primitive[] => [box("marbleB", 0.4, 0.26, 0.22, x, y, z), box("marble", 0.4, 0.26, 0.22, x + 0.44, y, z), box("marbleC", 0.4, 0.26, 0.22, x + 0.2, y, z + 0.23)];
  // the walls that begin, the drums of the columns; then the scaffold; then the cases of the glasses
  if (n === 1) return [...all, ...spun([[1.5, z + 0.2], [1.5, z + 0.48], [1.36, z + 0.48], [1.36, z + 0.2]], 32, (i, k) => k === 1 ? "marble" : i % 3 ? "marbleB" : "marbleC", 0, 0.25), cyl("pave4B", 1.37, 0.03, 0, 0.25, z, 32), ...[-1, 1].flatMap((s) => [box("marbleB", 0.98, 1.1, 0.3, s * 1.78, 0.15, z), box("marble", 0.8, 0.92, 0.02, s * 1.78, 0.15, z + 0.3)]), ...[-0.72, -0.34, 0.34, 0.72].map((x, i) => cyl("marble", 0.075, 0.2 + (i % 3) * 0.16, x, -1.74, z + 0.08, 9)), ...blocks(1.35, -1.8), ...crate(-1.7, -1.75, z, 0.4, 0.2), ...crate(-1.72, -1.72, z + 0.33, 0.3, 0.5), ...scaffold(1.5)];
  if (n === 2) return [...all, ...scaffold(3.0), ...crane(), ...blocks(1.35, -1.9), ...crate(-1.45, -2.0, z, 0.36, 0.2)];
  return [...all, ...crate(-1.5, -1.45, z, 0.36, 0.3), ...crate(1.5, -1.4, z, 0.3, 0.1), rod([-1.75, -1.2, z + 0.1], [-1.3, -1.05, z + 0.1], 0.1, 0.1, "goldD", 12)];
}


// ---------- what the storage keeps ----------
const crate = (x: number, y: number, z: number, k: number, a = 0): Primitive[] => moved(turned([box("timK4B", k, k, k * 0.82, 0, 0, 0), ...[0.02, 0.4, 0.74].map((t) => box("timK4D", k + 0.02, k + 0.02, 0.03, 0, 0, k * t)), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => box("timK4", 0.045, 0.045, k * 0.84, s * k / 2, t * k / 2, 0))], a), x, y, z);
const cask = (x: number, y: number, z: number, k = 1): Primitive[] => [...spun([[0.11 * k, z], [0.145 * k, z + 0.17 * k], [0.11 * k, z + 0.34 * k]], 10, (i) => i % 2 ? "timK4" : "timK4B", x, y), cyl("timK4D", 0.105 * k, 0.012, x, y, z + 0.33 * k, 10), ...[0.06, 0.25].map((t) => cyl("iroK4", 0.135 * k, 0.03, x, y, z + t * k, 10))];
const sack = (x: number, y: number, z: number, rng: Rng, k = 1): Primitive[] => [rock("linK4", x, y, z + 0.13 * k, 0.14 * k, 0.12 * k, 0.15 * k, rng, 0.1, 1), cyl("linK4B", 0.05 * k, 0.07 * k, x, y, z + 0.25 * k, 7, 0.075 * k)];
/** Dressed flags from edge to edge, a border of pale stone. */
function flagged(w: number, d: number, n: number): Primitive[] {
  const out: Primitive[] = [box("pavK4D", w - 0.04, d - 0.04, 0.02, 0, 0, 0)], nx = Math.round((w - 0.3) * n), ny = Math.round((d - 0.3) * n), a = (w - 0.3) / nx, b = (d - 0.3) / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) out.push(box(["pavK4", "pavK4C", "pavK4B", "pavK4C"][(i * 3 + j * 5 + ((i * j) % 3)) % 4], a - 0.02, b - 0.02, 0.016, -w / 2 + 0.15 + (i + 0.5) * a, -d / 2 + 0.15 + (j + 0.5) * b, 0.018));
  for (const s of [-1, 1]) out.push(box("stoK4B", w - 0.04, 0.12, 0.05, 0, s * (d / 2 - 0.08), 0), box("stoK4B", 0.12, d - 0.28, 0.05, s * (w / 2 - 0.08), 0, 0));
  return out;
}
const bollard = (x: number, y: number): Primitive[] => [cyl("stoK4", 0.09, 0.3, x, y, 0.03, 8, 0.075), rock("stoK4B", x, y, 0.36, 0.095, 0.095, 0.07, () => 0.5, 0, 1)];

/** The yard: the great scales of the merchants on their stone, the goods ranged in the corners, a clipped tree and a bench. */
function yard(rng: Rng): Primitive[] {
  const out: Primitive[] = [...flagged(3, 3, 3.4), flat("stoK4C", 0.92, 0.034, 0.012, 24), flat("stoK4B", 0.84, 0.04, 0.012, 24)];
  // the scales
  out.push(cyl("stoK4C", 0.5, 0.12, 0, 0, 0.04, 8), cyl("stoK4B", 0.38, 0.12, 0, 0, 0.16, 8), cyl("verK4D", 0.12, 0.1, 0, 0, 0.28, 10), rod([0, 0, 0.3], [0, 0, 1.42], 0.05, 0.04, "verK4", 9), rock("braK4", 0, 0, 1.5, 0.09, 0.09, 0.1, rng, 0, 1), beam("braK4", [-0.56, 0, 1.34], [0.56, 0, 1.34], 0.06));
  for (const s of [-1, 1]) {
    const x = s * 0.54, z = 0.62;
    out.push(...[0, 1, 2].map((i) => { const [a, b] = polar(0.22, i * TAU / 3 + 0.5); return rod([x, 0, 1.33], [x + a, b, z + 0.03], 0.011, 0.011, "iroK4", 4); }), ...spun([[0.13, z - 0.05], [0.25, z + 0.03], [0.21, z + 0.03]], 12, () => "braK4", x, 0), cyl("braK4", 0.2, 0.02, x, 0, z - 0.02, 12));
    out.push(...(s < 0 ? sack(x, 0, z, rng, 0.9) : [cyl("iroK4", 0.09, 0.14, x, 0, z, 9), cyl("iroK4", 0.04, 0.06, x, 0, z + 0.14, 7)]));
  }
  // a corner of crates and bales, a corner of casks, a barrow, the lime tree in its ring with a bench
  out.push(...crate(-1.05, 1.05, 0.03, 0.42), ...crate(-0.6, 1.13, 0.03, 0.34, 0.1), ...crate(-1.08, 0.62, 0.03, 0.32, -0.15), ...crate(-1.02, 1.04, 0.38, 0.32, 0.25));
  out.push(...[[1.12, 1.1], [0.82, 1.13], [1.13, 0.8]].flatMap(([x, y]) => cask(x, y, 0.03, 1.05)), ...cask(1.03, 1.02, 0.39, 0.9));
  out.push(cyl("stoK4", 0.36, 0.14, 1.02, -1.02, 0.02, 12), cyl("soil", 0.29, 0.02, 1.02, -1.02, 0.14, 12), rod([1.02, -1.02, 0.1], [1.02, -1.02, 0.4], 0.045, 0.04, "bark", 7), rock("leaf", 1.02, -1.02, 0.55, 0.25, 0.25, 0.24, rng, 0.1, 1), ...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "rose" : "yellow", ...polar2(1.02, -1.02, 0.24, i * 1.26), 0.18, 0.05, 0.05, 0.05, rng, 0.1, 0)));
  out.push(...moved(bench(), -1.02, -1.08), ...sack(-0.62, -1.12, 0.03, rng), ...[[-1.3, -0.45], [1.3, 0.2]].flatMap(([x, y]) => bollard(x, y)));
  return out;
}
/** A bench of planks on two scrolls of pale stone. */
const bench = (): Primitive[] => [...[-0.27, 0.27].flatMap((x) => [box("stoK4", 0.1, 0.3, 0.2, x, 0, 0.02), box("stoK4B", 0.12, 0.34, 0.035, x, 0, 0.22), box("verK4D", 0.045, 0.045, 0.32, x, 0.14, 0.24)]), ...[-0.1, 0, 0.1].map((y) => box("timK4B", 0.74, 0.085, 0.035, 0, y, 0.255)), ...[0.37, 0.49].map((z) => box("timK4B", 0.74, 0.035, 0.08, 0, 0.12, z))];
const slab1 = (): Primitive[] => [box("pavK4D", 0.94, 0.94, 0.015, 0, 0, 0), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box(i * j > 0 ? "pavK4C" : "pavK4", 0.45, 0.45, 0.016, i * 0.23, j * 0.23, 0.012)))];
const pots = (x: number, y: number, rng: Rng, role = "rose"): Primitive[] => [cyl("stoK4C", 0.1, 0.17, x, y, 0.03, 8, 0.13), rock("leaf", x, y, 0.28, 0.15, 0.15, 0.12, rng, 0.2, 1), ...[0, 1, 2].map((i) => rock(role, ...polar2(x, y, 0.1, i * 2.1 + 0.4), 0.36, 0.045, 0.045, 0.045, rng, 0, 0))];
const polar2 = (x: number, y: number, r: number, a: number): [number, number] => [x + Math.cos(a) * r, y + Math.sin(a) * r];
/** The lamp: a fluted post of green bronze, its lantern, a second look with two arms. */
const lamp = (arms: number): Primitive[] => {
  const light = (x: number, z: number): Primitive[] => [cyl("verK4D", 0.07, 0.03, x, 0, z, 6, 0.09), cyl("glaK4", 0.075, 0.17, x, 0, z + 0.03, 6, 0.1), ...spun([[0.135, z + 0.2], [0.03, z + 0.31]], 6, () => "verK4D", x, 0), rock("braK4", x, 0, z + 0.33, 0.03, 0.03, 0.035, () => 0.5, 0, 0)];
  return [...slab1(), cyl("stoK4C", 0.19, 0.1, 0, 0, 0.02, 8), cyl("stoK4B", 0.14, 0.12, 0, 0, 0.12, 8), cyl("verK4D", 0.075, 0.1, 0, 0, 0.24, 8), rod([0, 0, 0.3], [0, 0, 1.3], 0.042, 0.032, "verK4", 8), cyl("braK4", 0.055, 0.03, 0, 0, 0.74, 8), ...(arms ? [beam("verK4D", [-0.27, 0, 1.24], [0.27, 0, 1.24], 0.035), ...light(-0.27, 1.25), ...light(0.27, 1.25), rock("braK4", 0, 0, 1.36, 0.05, 0.05, 0.06, () => 0.5, 0, 1)] : light(0, 1.3))];
};
/** The well: a drum of dressed stone, two posts, a little hood of copper, its bucket. */
const well = (rng: Rng, extra: Primitive[]): Primitive[] => [
  ...slab1(), ...spun([[0.36, 0], [0.33, 0.34]], 12, (i) => i % 2 ? "stoK4" : "stoK4C"), ...spun([[0.38, 0.33], [0.38, 0.41], [0.25, 0.41], [0.25, 0.28]], 12, () => "stoK4B"), cyl("watK4", 0.25, 0.012, 0, 0, 0.3, 12),
  ...[-0.31, 0.31].map((x) => box("timK4D", 0.065, 0.065, 0.78, x, 0, 0.38)), rod([-0.36, 0, 0.88], [0.4, 0, 0.88], 0.045, 0.045, "timK4B", 8), box("iroK4", 0.025, 0.03, 0.14, 0.41, 0, 0.76),
  ...spun([[0.55, 1.12], [0.36, 1.26], [0.12, 1.5], [0.02, 1.56]], 4, (i, k) => (i + k) % 2 ? "verK4" : "verK4B", 0, 0, Q / 2), box("verK4D", 0.8, 0.8, 0.03, 0, 0, 1.1), rock("braK4", 0, 0, 1.58, 0.045, 0.045, 0.05, rng, 0, 0),
  rod([0, 0, 0.86], [0, 0, 0.62], 0.012, 0.012, "linK4B", 4), cyl("timK4B", 0.06, 0.13, 0, 0, 0.49, 8, 0.08), cyl("iroK4", 0.082, 0.02, 0, 0, 0.56, 8), ...extra,
];

/** The porters' lodge: a small stone house under copper, its clock and its wide door; handcarts laden before it. */
function relay(rng: Rng): Primitive[] {
  const out: Primitive[] = [...flagged(2, 2, 4)], x = -0.14, y = 0.42, w = 1.3, d = 0.84, h = 0.92, F = y - d / 2;
  out.push(box("stoK4", w, d, h, x, y, 0.03), box("stoK4C", w + 0.08, d + 0.08, 0.14, x, y, 0.03), box("stoK4B", w + 0.1, d + 0.1, 0.07, x, y, h - 0.02));
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 4; i++) out.push(box("stoK4B", i % 2 ? 0.13 : 0.2, i % 2 ? 0.2 : 0.13, 0.13, x + a * (w / 2 - 0.06), y + b * (d / 2 - 0.06), 0.18 + i * 0.18));
  // the hipped roof of copper, its little clock tower
  const e = h + 0.05, r = 0.44, X = w / 2 + 0.12, Y = d / 2 + 0.12;
  const lap = (a: number, b: number, role: string) => { const c = (t: number): [number, number, number] => [X - t * (X - 0.24), Y * (1 - t), e + r * t], [x0, y0, z0] = c(a), [x1, y1, z1] = c(b);
    out.push(...face(role, [[x - x0, y - y0, z0], [x + x0, y - y0, z0], [x + x1, y - y1, z1], [x - x1, y - y1, z1]]), ...face(role, [[x + x0, y + y0, z0], [x - x0, y + y0, z0], [x - x1, y + y1, z1], [x + x1, y + y1, z1]]), ...face(role, [[x + x0, y - y0, z0], [x + x0, y + y0, z0], [x + x1, y + y1, z1], [x + x1, y - y1, z1]]), ...face(role, [[x - x0, y + y0, z0], [x - x0, y - y0, z0], [x - x1, y - y1, z1], [x - x1, y + y1, z1]])); };
  for (let i = 0; i < 5; i++) lap(i / 5, Math.min(0.99, (i + 1) / 5), i % 2 ? "verK4B" : "verK4");
  out.push(box("verK4D", X * 2, Y * 2, 0.03, x, y, e - 0.03), box("verK4D", 0.5, 0.07, 0.05, x, y, e + r - 0.03), box("stoK4B", 0.32, 0.32, 0.44, x, y, e + r - 0.18), box("stoK4C", 0.38, 0.38, 0.04, x, y, e + r + 0.26), ...spun([[0.29, e + r + 0.3], [0.13, e + r + 0.42], [0.015, e + r + 0.62]], 4, (i) => i % 2 ? "verK4" : "verK4B", x, y, Q / 2), rock("braK4", x, y, e + r + 0.65, 0.04, 0.04, 0.05, rng, 0, 0));
  for (let q = 0; q < 4; q++) out.push(...moved(turned([rod([0, -0.15, e + r + 0.1], [0, -0.175, e + r + 0.1], 0.115, 0.115, "braK4", 12), rod([0, -0.16, e + r + 0.1], [0, -0.183, e + r + 0.1], 0.09, 0.09, "frame", 12), box("iroK4", 0.016, 0.01, 0.075, 0, -0.187, e + r + 0.1), box("iroK4", 0.055, 0.01, 0.016, 0.025, -0.187, e + r + 0.095)], q * Q), x, y));
  // the wide door, two windows, the shelf of parcels
  out.push(...archN(x - 0.24, F, 0.44, 0.03, 0.68, "stoK4B", "timK4D", false, 0.04), ...[-0.1, 0, 0.1].map((t) => box("timK4", 0.075, 0.03, 0.5, x - 0.24 + t, F - 0.03, 0.05)), ...archN(x + 0.32, F, 0.3, 0.36, 0.4, "stoK4B", "glaK4", false, 0.035), box("iroK4", 0.02, 0.03, 0.36, x + 0.32, F - 0.03, 0.36));
  for (const [q, px, py] of [[1, x + w / 2, y], [3, x - w / 2, y], [2, x, y + d / 2]]) out.push(...moved(turned([...archN(0, 0, 0.28, 0.36, 0.38, "stoK4B", q === 2 ? "glassG" : "glaK4", false, 0.035), box("iroK4", 0.02, 0.03, 0.34, 0, -0.03, 0.36)], q * Q), px, py));
  // a handcart: its bed, two wheels, its shafts
  const cart = (load: Primitive[]): Primitive[] => [box("timK4", 0.58, 0.36, 0.05, 0, 0, 0.24), ...[-1, 1].map((s) => box("verK4D", 0.6, 0.03, 0.13, 0, s * 0.18, 0.27)), box("verK4D", 0.03, 0.36, 0.13, 0.29, 0, 0.27), ...[-1, 1].flatMap((s) => [rod([0.06, s * 0.215, 0.2], [0.06, s * 0.255, 0.2], 0.19, 0.19, "timK4D", 12), rod([0.06, s * 0.21, 0.2], [0.06, s * 0.265, 0.2], 0.14, 0.14, "timK4B", 12), rod([0.06, s * 0.2, 0.2], [0.06, s * 0.28, 0.2], 0.045, 0.045, "iroK4", 8), beam("timK4", [-0.28, s * 0.14, 0.26], [-0.66, s * 0.14, 0.17], 0.035)]), box("timK4", 0.035, 0.32, 0.035, -0.65, 0, 0.155), box("timK4D", 0.035, 0.035, 0.22, -0.26, 0, 0.03), ...load];
  out.push(...moved(turned(cart([...crate(0.12, 0, 0.29, 0.24), ...sack(-0.14, 0.05, 0.27, rng, 0.8), ...sack(-0.13, -0.08, 0.27, rng, 0.7)]), 0.2), -0.28, -0.56, 0.03), ...moved(turned(cart([...cask(0.12, 0, 0.29, 0.72), ...sack(-0.12, 0, 0.27, rng, 0.85)]), -1.35), 0.62, -0.44, 0.03));
  // the flag of the porters
  out.push(rod([0.8, 0.78, 0], [0.8, 0.78, 1.75], 0.026, 0.02, "timK4D", 6), ...face("redK4", [[0.8, 0.78, 1.7], [0.8, 0.78, 1.38], [0.42, 0.7, 1.42], [0.42, 0.7, 1.66]], 0.02), ...face("redK4", [[0.42, 0.705, 1.66], [0.42, 0.705, 1.42], [0.8, 0.785, 1.38], [0.8, 0.785, 1.7]], 0.02), rock("braK4", 0.8, 0.78, 1.77, 0.04, 0.04, 0.04, rng, 0, 0), ...crate(0.76, 0.42, 0.03, 0.27), ...cask(0.8, 0.08, 0.03, 0.8));
  return out;
}

// ---------- the harvest camp: the timber cart ----------
const COAT: Record<string, string> = { horse: "coaK4", horseD: "coaK4D", red: "redK4", hair: "haiK4", linen: "linK4", hoof: "haiK4", goldD: "braK4" };
const wheel = (x: number, y: number, z: number, r: number): Primitive[] => {
  const n = 12, p = (i: number, k: number): Vec3 => [x + Math.cos((i / n) * TAU) * k, y, z + Math.sin((i / n) * TAU) * k];
  return [...Array.from({ length: n }, (_, i) => beam("timK4D", p(i, r - 0.025), p(i + 1, r - 0.025), 0.06)), ...[0, 2, 4, 6, 8, 10].map((i) => beam("timK4B", p(i, 0), p(i, r - 0.03), 0.035)), rod([x, y - 0.06, z], [x, y + 0.06, z], 0.06, 0.06, "iroK4", 8)];
};
/** A long low cart laden with trunks, chained between its stakes; a draught horse in its shafts. */
function timberCart(rng: Rng): Primitive[] {
  const out: Primitive[] = [], along: Primitive[] = [];
  for (const s of [-1, 1]) along.push(beam("timK4", [-0.95, s * 0.17, 0.36], [0.28, s * 0.17, 0.36], 0.075), beam("timK4B", [0.2, s * 0.17, 0.36], [0.92, s * 0.215, 0.5], 0.04), ...wheel(-0.68, s * 0.36, 0.27, 0.27), ...wheel(0.02, s * 0.36, 0.23, 0.23));
  for (const x of [-0.68, 0.02]) along.push(rod([x, -0.36, 0.26], [x, 0.36, 0.26], 0.035, 0.035, "iroK4", 6), box("timK4D", 0.1, 0.66, 0.07, x, 0, 0.39), ...[-1, 1].map((s) => beam("timK4D", [x, s * 0.31, 0.42], [x, s * 0.35, 0.86], 0.05)));
  // the trunks: three below, two over them, one on top, their pale ends
  const log = (y: number, z: number, r: number, a: number, b: number, i: number) => along.push(rod([a, y, z], [b, y, z], r, r * 0.93, i % 2 ? "logK4" : "logK4B", 9), rod([a - 0.012, y, z], [a + 0.02, y, z], r * 0.84, r * 0.84, "logK4C", 9), rod([b - 0.02, y, z], [b + 0.012, y, z], r * 0.78, r * 0.78, "logK4C", 9), rod([a - 0.018, y, z], [a, y, z], r * 0.4, r * 0.4, "logK4B", 8));
  [-0.2, 0, 0.2].forEach((y, i) => log(y, 0.56, 0.098, -1.0 + i * 0.03, 0.3 - i * 0.04, i)), [-0.1, 0.1].forEach((y, i) => log(y, 0.73, 0.096, -0.97 + i * 0.05, 0.27, i + 1)), log(0, 0.895, 0.09, -0.93, 0.2, 0);
  for (const x of [-0.5, -0.16]) along.push(beam("iroK4", [x, -0.31, 0.54], [x, -0.18, 0.8], 0.025), beam("iroK4", [x, -0.18, 0.8], [x, -0.05, 0.985], 0.025), beam("iroK4", [x, -0.05, 0.985], [x, 0.05, 0.985], 0.025), beam("iroK4", [x, 0.05, 0.985], [x, 0.18, 0.8], 0.025), beam("iroK4", [x, 0.18, 0.8], [x, 0.31, 0.54], 0.025));
  along.push(...moved(horse().map((p) => ({ ...p, role: COAT[p.role] ?? p.role }) as Primitive), 0.62, 0));
  // from corner to corner of its two tiles
  out.push(...grown(moved(along, -0.13, 0.3), 0.84));
  // chips, an axe in its block, a fallen branch
  out.push(cyl("logK4", 0.16, 0.2, -0.55, -0.7, 0, 9, 0.14), cyl("logK4C", 0.13, 0.012, -0.55, -0.7, 0.2, 9), beam("timK4B", [-0.55, -0.68, 0.26], [-0.28, -0.72, 0.5], 0.035), box("iroK4", 0.12, 0.03, 0.12, -0.56, -0.68, 0.18, 0, 0, 0.5), ...Array.from({ length: 7 }, (_, i) => box("logK4C", 0.08, 0.04, 0.014, -0.2 + i * 0.13, -0.62 - (i % 3) * 0.1, 0.002, i * 0.7)), rod([0.3, -0.78, 0.06], [0.82, -0.6, 0.06], 0.055, 0.045, "logK4B", 7), rod([0.36, -0.62, 0.055], [0.86, -0.42, 0.05], 0.05, 0.04, "logK4", 7));
  return out.concat(rock("leaf", -0.86, -0.76, 0.05, 0.09, 0.08, 0.07, rng, 0.2, 0));
}

// ---------- the farm: the hay barn ----------
const bale = (x: number, y: number, z: number, a = 0): Primitive[] => moved(turned([box("hayK4", 0.42, 0.26, 0.22, 0, 0, 0), box("hayK4C", 0.4, 0.24, 0.02, 0, 0, 0.21), ...[-0.12, 0.12].map((d) => box("timK4", 0.022, 0.275, 0.235, d, 0, 0))], a), x, y, z);
/** A stack of hay, round, combed in rings, about its pole. */
const stack = (x: number, y: number, k: number): Primitive[] => [...spun([[0.4 * k, 0], [0.5 * k, 0.24 * k], [0.47 * k, 0.5 * k], [0.3 * k, 0.82 * k], [0.05 * k, 1.05 * k]], 13, (i, r) => ["hayK4", "hayK4C", "hayK4B", "hayK4"][(i * 2 + r * 3) % 4], x, y), rod([x, y, 0.9 * k], [x, y, 1.25 * k], 0.025, 0.02, "timK4D", 5)];
/** Open all round between its posts on piers of cut stone: hay to the beams, a great roof of tiles, a hoist at the gable. */
function hayBarn(rng: Rng): Primitive[] {
  const X = 1.3, Y0 = -0.95, Y1 = 1.75, Z = 1.5, m = (Y0 + Y1) / 2, l = Y1 - Y0, rise = 1.0;
  const out: Primitive[] = [box("pavK4", 2 * X + 0.3, l + 0.3, 0.06, 0, m, 0), box("stoK4C", 2 * X + 0.12, l + 0.12, 0.05, 0, m, 0.05)];
  // the hay, in courses one over the other, its tufts out between the posts
  for (let k = 0; k < 5; k++) { const s = (k % 2) * 0.05; out.push(box(["hayK4B", "hayK4", "hayK4C", "hayK4", "hayK4C"][k], 2 * X - 0.18 - s, l - 0.62 - s, 0.27, 0, m + 0.2, 0.1 + k * 0.265)); }
  for (let i = 0; i < 46; i++) { const side = i % 3, t = rng(), z = 0.18 + rng() * 1.15, r = 0.09 + rng() * 0.09; out.push(rock(["hayK4", "hayK4C", "hayK4B"][Math.floor(rng() * 3)], side === 2 ? (t - 0.5) * 2.2 : (side ? 1 : -1) * (X - 0.12), side === 2 ? Y0 + 0.5 : Y0 + 0.6 + t * (l - 0.8), z, side === 2 ? r * 1.5 : r * 0.7, side === 2 ? r * 0.7 : r * 1.5, r * 0.7, rng, 0.25, 0)); }
  // low walls of cut stone behind and at the sides, the posts on their piers, the braces, the beams
  for (const s of [-1, 1]) {
    out.push(box("stoK4", 0.14, l - 0.1, 0.36, s * X, m, 0.06), box("stoK4B", 0.19, l - 0.06, 0.05, s * X, m, 0.42), beam("timK4D", [s * X, Y0 - 0.02, Z - 0.05], [s * X, Y1 + 0.02, Z - 0.05], 0.13));
    [0, 1, 2, 3].forEach((i) => { const y = Y0 + 0.06 + (i * (l - 0.12)) / 3; out.push(box("stoK4B", 0.24, 0.24, 0.5, s * X, y, 0.05), box("timK4", 0.13, 0.13, Z - 0.55, s * X, y, 0.55)); for (const d of [-1, 1]) if ((d > 0 || i) && (d < 0 || i < 3)) out.push(beam("timK4", [s * X, y, Z - 0.42], [s * X, y + d * 0.3, Z - 0.1], 0.07)); });
  }
  out.push(box("stoK4", 2 * X, 0.14, 0.36, 0, Y1, 0.06), box("stoK4B", 2 * X, 0.19, 0.05, 0, Y1, 0.42), ...[Y0 + 0.06, Y1 - 0.06].map((y) => beam("timK4D", [-X, y, Z - 0.05], [X, y, Z - 0.05], 0.13)));
  // the gables of boards; the front one opens on the loft full of hay
  out.push(gableWall("timK4B", X, Z, rise, Y1 - 0.06, 0.08), gableWall("timK4B", X, Z, rise, Y0 + 0.02, 0.08));
  for (const y of [Y0 + 0.012, Y1 + 0.028]) for (let i = -5; i <= 5; i++) { const x = i * 0.23, h = rise * (1 - Math.abs(x) / X) - 0.03; if (h > 0.05) out.push(box("timK4", 0.028, 0.02, h, x, y, Z)); }
  out.push(...archN(0, Y0, 0.52, Z + 0.1, 0.62, "stoK4B", "nigK4", false, 0.05), rock("hayK4", 0, Y0 - 0.02, Z + 0.24, 0.24, 0.14, 0.17, rng, 0.25, 1), rock("hayK4C", 0.08, Y0 - 0.08, Z + 0.19, 0.13, 0.1, 0.1, rng, 0.25, 0));
  out.push(...roofY({ half: X, z: Z, rise, eave: 0.24, tiles: ["tilK4", "tilK4B", "tilK4C", "tilK4B", "tilK4", "tilK4C", "tilK4B"], line: "tilK4D", ridge: "tilK4D", board: "timK4D", courses: 7, thick: 0.08 }, Y0 - 0.16, Y1 + 0.16, true, true));
  // the hoist and its bale
  out.push(box("timK4D", 0.1, 0.62, 0.1, 0, Y0 - 0.32, Z + rise - 0.2), rod([-0.06, Y0 - 0.55, Z + rise - 0.24], [0.06, Y0 - 0.55, Z + rise - 0.24], 0.07, 0.07, "iroK4", 9), rod([0, Y0 - 0.55, Z + rise - 0.25], [0, Y0 - 0.55, 1.42], 0.014, 0.014, "linK4B", 4), ...bale(0, Y0 - 0.55, 1.2));
  // before it: bales, the round stack, a fork, straw on the ground
  out.push(...bale(0.62, -1.3, 0.04, 0.1), ...bale(1.06, -1.28, 0.04, -0.06), ...bale(0.84, -1.28, 0.27, 0.05), ...stack(-1.12, -1.38, 0.95), rod([-0.5, -1.35, 0], [-0.62, -1.02, 0.95], 0.018, 0.018, "timK4B", 5), ...[-0.05, 0, 0.05].map((d) => rod([-0.62 + d, -1.02, 0.93], [-0.65 + d * 1.4, -0.95, 1.14], 0.01, 0.008, "iroK4", 4)));
  for (let i = 0; i < 26; i++) out.push(box(i % 2 ? "hayK4" : "hayK4C", 0.13, 0.018, 0.01, (rng() - 0.5) * 2.8, -1.05 - rng() * 0.8, 0.004 + (i % 3) * 0.004, rng() * 3));
  return out;
}

export const KITS4_NEW: Readonly<Record<string, Model>> = {
  observatory: one(5, 5, observatory), cart4: one(2, 2, timberCart), barn4: one(4, 4, hayBarn), yard4: one(3, 3, yard), relay4: one(2, 2, relay),
  well4: { w: 1, d: 1, parts: { A: (r) => well(r, []), B: (r) => well(r, pots(0.38, -0.38, r)), C: (r) => well(r, pots(-0.38, -0.38, r, "yellow")) } },
  lamp4: { w: 1, d: 1, parts: { A: () => lamp(0), B: () => lamp(1), C: (r) => [...lamp(0), ...pots(0.32, -0.3, r)] } },
  bench4: { w: 1, d: 1, parts: { A: () => [...slab1(), ...bench()], B: (r) => [...slab1(), ...moved(bench(), -0.08, 0), ...pots(0.4, 0.05, r)], C: (r) => [...slab1(), ...bench(), ...sack(-0.26, -0.3, 0.03, r, 0.8)] } },
};
