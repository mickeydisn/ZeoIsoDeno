/**
 * The courts and ornaments of the hidden lab of the desert (age 7), drawn about the middle of their tiles: x from -w/2 to
 * w/2, y from -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them yet. Pure.
 */
import { box, cyl, type Primitive, rock, rod, type Rng, sheet, type Vec3 } from "./homesTools.ts";
import type { Decor } from "./outpostsDecor.ts";
import { crates, lampAt, pipe } from "./outpostsLate.ts";

type P = Primitive[];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const face = (role: string, pts: Vec3[], thick = 0.03): P => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const dot = (role: string, x: number, y: number, z: number, r: number, h = r): Primitive => rock(role, x, y, z, r, r, h, () => 0.5, 0, 1);
/** A ring of rods: flat, or tipped by `tilt` about x then turned by `yaw`. */
const hoop = (role: string, x: number, y: number, z: number, r: number, k = 0.025, tilt = 0, yaw = 0, n = 20): P => {
  const at = (i: number): Vec3 => {
    const a = i / n * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r * Math.cos(tilt);
    return [x + u * Math.cos(yaw) - v * Math.sin(yaw), y + u * Math.sin(yaw) + v * Math.cos(yaw), z + Math.sin(a) * r * Math.sin(tilt)];
  };
  return range(n).map((i) => rod(at(i), at(i + 1), k, k, role, 5));
};
/** Sand, and six-sided plates laid on it with gaps, ragged at the edges. */
function paving(w: number, h: number): P {
  const out: P = [], r = 0.23, dx = 0.42, dy = 0.365;
  for (let j = 0; j * dy + 2 * r <= h; j++) for (let i = 0; i * dx + 2 * r + (j % 2) * dx / 2 <= w; i++) {
    const x = -w / 2 + r + i * dx + (j % 2) * dx / 2, y = -h / 2 + r + j * dy;
    out.push({ shape: "frustum", r0: r, r1: r, h: 0.024, sides: 6, role: (i * 5 + j * 3) % 7 ? "lslab" : "lslabB", pos: [x, y, -0.002], phase: Math.PI / 6 });
  }
  return out;
}
/** A palm: its leaning trunk in rings, the fronds bowed down about its head. */
function palm(x: number, y: number, z: number, h: number, rng: Rng): P {
  const lean = (rng() - 0.5) * 0.18, at = (t: number): Vec3 => [x + lean * t * t, y + lean * 0.5 * t * t, z + h * t];
  const out: P = range(5).map((i) => rod(at(i / 5), at((i + 1) / 5), 0.055 - i * 0.005, 0.042 - i * 0.004, "ltrunk", 6)), [tx, ty, tz] = at(1), turn = rng() * 2;
  for (let k = 0; k < 7; k++) {
    const a = turn + k / 7 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = h * 0.46, w = l * 0.2;
    const mid: Vec3 = [tx + c * l * 0.55, ty + s * l * 0.55, tz + l * 0.2], tip: Vec3 = [tx + c * l, ty + s * l, tz - l * 0.24];
    const side = (d: number): Vec3 => [mid[0] - s * w * d, mid[1] + c * w * d, mid[2] - 0.03];
    out.push(...[-1, 1].flatMap((d) => [...face(d < 0 ? "lleaf" : "lleafB", [[tx, ty, tz], mid, side(d)]), ...face(d < 0 ? "lleaf" : "lleafB", [mid, tip, side(d)])]));
  }
  out.push(dot("lorange", tx, ty, tz - 0.05, 0.06));
  return out;
}
/** A white planter and its bushes. */
const planter = (x: number, y: number, w: number, d: number, rng: Rng): P => [box("lwallC", w, d, 0.16, x, y, 0), box("ltrunk", w - 0.08, d - 0.08, 0.01, x, y, 0.16),
  ...range(Math.round(Math.max(w, d) / 0.17)).map((i, _, all) => { const t = (i + 0.5) / all.length - 0.5; return rock(i % 2 ? "lleaf" : "lleafB", x + (w > d ? t * (w - 0.1) : 0), y + (d >= w ? t * (d - 0.1) : 0), 0.2, 0.1, 0.1, 0.08 + rng() * 0.05, rng, 0.25, 1); })];
/** A bench along x (or y) with its back on the side `back`. */
const bench = (x: number, y: number, alongY: boolean, back: number): P => {
  const w = (a: number, b: number): [number, number] => alongY ? [b, a] : [a, b];
  return [box("ltrunk", ...w(0.56, 0.17), 0.045, x, y, 0.14), box("ltrunk", ...w(0.56, 0.035), 0.14, x + (alongY ? back * 0.085 : 0), y + (alongY ? 0 : back * 0.085), 0.2),
    ...[-0.21, 0.21].map((t) => box("lmetalB", ...w(0.045, 0.16), 0.14, x + (alongY ? 0 : t), y + (alongY ? t : 0), 0))];
};
const bollard = (x: number, y: number): P => [cyl("lmetalB", 0.05, 0.2, x, y, 0, 8), cyl("lglass", 0.055, 0.06, x, y, 0.2, 8), cyl("lwallC", 0.068, 0.025, x, y, 0.26, 8)];

/** The glass garden: a ribbed dome, glazed behind and open to the front on its palms. */
const biodome = (rng: Rng): P => {
  const R = 0.92, at = (i: number, j: number): Vec3 => { const a = i / 16 * Math.PI * 2, b = j / 5 * Math.PI / 2; return [Math.cos(a) * R * Math.cos(b), Math.sin(a) * R * Math.cos(b), 0.2 + Math.sin(b) * R]; };
  const out: P = [...paving(2, 2), cyl("lwallC", 0.98, 0.2, 0, 0, 0, 16), cyl("lleafB", 0.88, 0.02, 0, 0, 0.2, 16), ring("lorange", 0.985, 0.13)];
  out.push(...palm(0.05, 0.12, 0.2, 0.66, rng), ...palm(-0.45, -0.2, 0.2, 0.42, rng), ...[[0.45, -0.3], [0.5, 0.25], [-0.3, 0.45], [0.05, -0.5], [-0.55, 0.15]].map(([x, y], i) => rock(i % 2 ? "lleaf" : "lleafB", x, y, 0.27, 0.15, 0.14, 0.11, rng, 0.3, 1)));
  out.push(dot("lorange", 0.4, -0.34, 0.37, 0.035), dot("lwallC", -0.05, -0.52, 0.37, 0.03));
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 5; j++) {
      if (i % 2 === 0) out.push(rod(at(i, j), at(i, j + 1), 0.022, 0.022, "lwallC", 5));
      // the panes of the back
      if (i >= 1 && i < 7 && j < 4) out.push(...face((i + j) % 2 ? "lglass" : "lglassB", [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], 0.01));
    }
    for (const j of [2, 4]) out.push(rod(at(i, j), at(i + 1, j), 0.015, 0.015, "lwallB", 4));
  }
  out.push(cyl("lwallC", 0.17, 0.07, 0, 0, 0.18 + R, 10), rod([0, 0, 0.2 + R], [0, 0, 0.55 + R], 0.018, 0.008, "lmetalB", 5), dot("lorange", 0, 0, 0.57 + R, 0.035));
  return out;
};
const ring = (role: string, r: number, z: number): Primitive => cyl(role, r, 0.035, 0, 0, z, 16);

/** The long pool: still water between white copings, stones to cross it, reeds and lights. */
const canal = (rng: Rng): P => {
  const out: P = [...paving(2, 3), box("lwallC", 0.94, 2.66, 0.11, 0, 0, 0), box("lwater", 0.8, 2.52, 0.012, 0, 0, 0.11)];
  for (const [x, y] of [[-0.3, -0.12], [-0.1, 0.06], [0.1, -0.08], [0.3, 0.1]]) out.push(box("lslab", 0.13, 0.13, 0.035, x, y, 0.115, 0.3));
  for (const y of [-0.85, 0.82]) out.push(...hoop("lwaterB", 0, y, 0.128, 0.24, 0.008), ...hoop("lwaterB", 0, y, 0.128, 0.13, 0.008), dot("lwallC", 0, y, 0.13, 0.06, 0.04), rod([0, y, 0.14], [0, y, 0.5], 0.025, 0.008, "lwaterB", 6), ...range(5).map((i) => dot("lwaterB", Math.cos(i * 1.26) * 0.07, y + Math.sin(i * 1.26) * 0.07, 0.4 - (i % 2) * 0.08, 0.025)));
  for (const [x, y] of [[-0.3, 0.45], [0.28, -0.5], [0.24, 0.45]]) out.push(cyl("lleaf", 0.09, 0.012, x, y, 0.118, 8), dot("lorange", x, y, 0.14, 0.025));
  for (const x of [-0.7, 0.7]) out.push(...planter(x, -0.72, 0.28, 0.82, rng), ...planter(x, 0.72, 0.28, 0.82, rng), ...bollard(x, -1.33), ...bollard(x, 0), ...bollard(x, 1.33));
  return out;
};

/** The atom: a gold core and its three orbits on a stepped plinth. */
const atom = (rng: Rng): P => {
  const z = 0.98, out: P = [...paving(2, 2), cyl("lslabB", 0.72, 0.08, 0, 0, 0, 8), cyl("lwallC", 0.54, 0.1, 0, 0, 0.08, 8), cyl("lwall", 0.2, 0.34, 0, 0, 0.18, 8, 0.09), cyl("lmetalB", 0.05, z - 0.62, 0, 0, 0.5, 8), dot("lorange", 0, 0, z, 0.17)];
  for (const [tilt, yaw, t] of [[1.2, 0, 1.1], [1.0, 2.1, 3.4], [1.05, 4.2, 5.2]]) {
    out.push(...hoop("lmetalB", 0, 0, z, 0.52, 0.022, tilt, yaw, 24));
    const u = Math.cos(t) * 0.52, v = Math.sin(t) * 0.52 * Math.cos(tilt);
    out.push(dot("lwaterB", u * Math.cos(yaw) - v * Math.sin(yaw), u * Math.sin(yaw) + v * Math.cos(yaw), z + Math.sin(t) * 0.52 * Math.sin(tilt), 0.065));
  }
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(...planter(x * 0.7, y * 0.7, 0.3, 0.3, rng));
  out.push(box("ldark", 0.3, 0.02, 0.07, 0, -0.56, 0.08), box("lorange", 0.22, 0.02, 0.02, 0, -0.575, 0.105));
  return out;
};

/** The drone pad: a marked deck and its edge lights, the machine at rest, its charger. */
const drone = (rng: Rng): P => {
  const out: P = [...paving(2, 2), cyl("lmetalB", 0.82, 0.1, -0.08, -0.08, 0, 8), cyl("ldark", 0.72, 0.012, -0.08, -0.08, 0.1, 8), ...hoop("lorange", -0.08, -0.08, 0.114, 0.55, 0.018)];
  out.push(...[-0.24, 0.24].map((x) => box("lwallC", 0.07, 0.56, 0.008, x - 0.08, -0.08, 0.112)), box("lwallC", 0.48, 0.07, 0.008, -0.08, -0.08, 0.112));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; out.push(dot(k % 2 ? "lgreen" : "lwaterB", -0.08 + Math.cos(a) * 0.74, -0.08 + Math.sin(a) * 0.74, 0.125, 0.035)); }
  const c: [number, number] = [-0.08, -0.08];
  out.push(box("lwallC", 0.3, 0.22, 0.12, ...c, 0.27), box("lorange", 0.31, 0.23, 0.03, ...c, 0.3), dot("lglass", c[0], c[1] - 0.12, 0.31, 0.055));
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([c[0], c[1], 0.36], [c[0] + x * 0.27, c[1] + y * 0.27, 0.39], 0.022, 0.022, "lmetalB", 5), ...hoop("lwall", c[0] + x * 0.27, c[1] + y * 0.27, 0.43, 0.15, 0.012, 0, 0, 12), box("ldark", 0.26, 0.025, 0.008, c[0] + x * 0.27, c[1] + y * 0.27, 0.43, x * y * 0.8), rod([c[0] + x * 0.12, c[1] + y * 0.09, 0.27], [c[0] + x * 0.16, c[1] + y * 0.14, 0.11], 0.014, 0.014, "ldark", 4));
  out.push(box("lwall", 0.3, 0.24, 0.42, 0.72, 0.74, 0), box("lgreen", 0.16, 0.02, 0.05, 0.72, 0.61, 0.3), box("lorange", 0.32, 0.26, 0.04, 0.72, 0.74, 0.42), ...pipe([[0.58, 0.74, 0.03], [0.3, 0.55, 0.03]], 0.025, "ldark"), ...lampAt(-0.84, 0.82, 0.55, "lmetalB", "lorange"), ...crates(0.6, -0.8, "lmetal", "lorange", rng, 2));
  return out;
};

/** The shaded terrace: a deck, two sails on their masts, a table and its stools. */
const terrace = (rng: Rng): P => {
  const out: P = [...paving(2, 2), box("ltrunk", 1.34, 1.34, 0.05, -0.08, -0.08, 0.02), ...range(7).map((i) => box("lslabB", 0.012, 1.32, 0.004, -0.66 + i * 0.193, -0.08, 0.07))];
  const poles: Vec3[] = [[-0.8, 0.66, 1.25], [0.7, 0.7, 0.92], [-0.76, -0.55, 0.86]];
  out.push(...poles.map(([x, y, z]) => rod([x, y, 0], [x, y, z], 0.03, 0.022, "lwallC", 6)), ...face("lwallC", poles, 0.02), ...face("lorange", [[0.82, 0.55, 1.15], [0.74, -0.66, 0.84], [-0.3, 0.2, 1.0]], 0.02), rod([0.82, 0.55, 0], [0.82, 0.55, 1.15], 0.028, 0.022, "lwallC", 6), rod([0.74, -0.66, 0], [0.74, -0.66, 0.84], 0.028, 0.022, "lwallC", 6));
  out.push(cyl("lmetalB", 0.035, 0.22, 0, -0.18, 0.07, 8), cyl("lwallC", 0.24, 0.035, 0, -0.18, 0.29, 14), dot("lwaterB", 0.06, -0.2, 0.36, 0.035, 0.05), dot("lorange", -0.08, -0.14, 0.34, 0.025));
  for (const [x, y] of [[-0.38, -0.18], [0.38, -0.18], [0, -0.55], [0, 0.2]]) out.push(cyl("lorange", 0.085, 0.13, x, y, 0.07, 10), cyl("lwall", 0.095, 0.03, x, y, 0.2, 10));
  out.push(...planter(-0.3, 0.78, 0.72, 0.22, rng), ...planter(0.8, -0.05, 0.22, 0.6, rng), ...bollard(-0.8, -0.82), ...bollard(0.82, -0.84));
  return out;
};

/** The rover bay: the six-wheeled rover under its roof of cells. */
const rover = (rng: Rng): P => {
  const out: P = [...paving(2, 2), ...[-0.38, 0.38].map((x) => box("lorange", 0.035, 1.6, 0.006, x * 1.6, -0.05, 0.034))];
  for (const x of [-0.34, 0.34]) for (const y of [-0.42, 0.02, 0.46]) out.push(rod([x - 0.07, y, 0.16], [x + 0.07, y, 0.16], 0.15, 0.15, "ldark", 12), rod([x * 1.22, y, 0.16], [x * 1.24, y, 0.16], 0.06, 0.06, "lwallB", 8));
  out.push(box("lwallC", 0.54, 1.16, 0.2, 0, 0.02, 0.22), box("lorange", 0.56, 1.18, 0.045, 0, 0.02, 0.26), box("lwall", 0.48, 0.5, 0.26, 0, -0.2, 0.42), box("lglass", 0.4, 0.02, 0.15, 0, -0.455, 0.49), ...[-0.245, 0.245].map((x) => box("lglassB", 0.02, 0.34, 0.13, x, -0.2, 0.5)), box("lmetal", 0.4, 0.4, 0.1, 0, 0.34, 0.42));
  out.push(rod([0.14, 0.34, 0.52], [0.14, 0.34, 0.86], 0.012, 0.012, "lmetalB", 4), dot("lorange", 0.14, 0.34, 0.87, 0.035), ...[-0.15, 0.15].map((x) => dot("lwaterB", x, -0.57, 0.33, 0.04)));
  for (const x of [-0.82, 0.82]) out.push(rod([x, 0.62, 0], [x, 0.62, 1.02], 0.035, 0.035, "lwallC", 6), rod([x, 0.62, 0.75], [x, 0.3, 0.98], 0.022, 0.022, "lwallC", 4));
  out.push(...face("lwallC", [[-0.9, 0.2, 0.96], [0.9, 0.2, 0.96], [0.9, 0.88, 1.14], [-0.9, 0.88, 1.14]], 0.04), ...[-0.6, -0.2, 0.2, 0.6].flatMap((x) => face("lsolar", [[x - 0.17, 0.25, 1.0], [x + 0.17, 0.25, 1.0], [x + 0.17, 0.83, 1.155], [x - 0.17, 0.83, 1.155]], 0.015)));
  out.push(box("lwall", 0.24, 0.22, 0.4, -0.76, -0.5, 0), box("lgreen", 0.12, 0.02, 0.05, -0.76, -0.62, 0.28), ...pipe([[-0.66, -0.5, 0.2], [-0.45, -0.3, 0.05], [-0.28, -0.3, 0.3]], 0.022, "ldark"), ...crates(0.62, -0.75, "lmetal", "lorange", rng, 2));
  return out;
};

/** The dry garden: raked sand in a low white rim, cacti, rocks, a bench. */
const garden = (rng: Rng): P => {
  const out: P = [...paving(2, 2), box("lwallC", 1.7, 1.42, 0.09, 0, 0.1, 0), box("lsand", 1.58, 1.3, 0.012, 0, 0.1, 0.09)];
  for (const r of [0.2, 0.3, 0.4]) out.push(...hoop("lslabB", 0.3, -0.05, 0.103, r, 0.008));
  out.push(...[[0.3, -0.05, 0.14], [0.19, 0.01, 0.08]].map(([x, y, s]) => rock("lmetal", x, y, 0.1 + s * 0.5, s, s * 0.85, s * 0.8, rng, 0.25, 1)));
  const cactus = (x: number, y: number, h: number): P => [rod([x, y, 0.09], [x, y, 0.09 + h], 0.075, 0.065, "lleaf", 8), dot("lleaf", x, y, 0.09 + h, 0.065), ...[-1, 1].flatMap((k) => { const z = 0.09 + h * (k < 0 ? 0.4 : 0.58); return [rod([x, y, z], [x + k * 0.17, y, z], 0.042, 0.042, "lleafB", 6), rod([x + k * 0.17, y, z], [x + k * 0.17, y, z + h * 0.3], 0.042, 0.038, "lleafB", 6), dot("lleafB", x + k * 0.17, y, z + h * 0.3, 0.04)]; }), dot("lorange", x, y, 0.16 + h, 0.03)];
  out.push(...cactus(-0.45, 0.4, 0.8), ...cactus(0.48, 0.5, 0.52), ...[[-0.5, -0.2], [-0.25, 0.1], [0.05, 0.55]].map(([x, y], i) => dot(i === 1 ? "lleafB" : "lleaf", x, y, 0.15, 0.1 - i * 0.015)), dot("lorange", -0.5, -0.2, 0.25, 0.028));
  out.push(...bench(-0.15, -0.8, false, -1), ...bollard(-0.82, -0.78), ...bollard(0.6, -0.78));
  return out;
};

/** The floating stones of the lab: white prisms held above their wells of light, none at the same height. */
const monoliths = (): P => {
  const out: P = [];
  const stone = (x: number, y: number, z: number, r: number, h: number, band: string): void => {
    out.push(cyl("ldark", r * 1.15, 0.05, x, y, 0, 6), cyl("lwaterB", r * 0.8, 0.012, x, y, 0.05, 6), ...hoop("lglass", x, y, z * 0.5, r * 0.5, 0.012, 0, 0, 12));
    out.push(cyl("lwallB", 0.02, r, x, y, z - r, 6, r), cyl("lwallC", r, h, x, y, z, 6), cyl(band, r + 0.012, 0.045, x, y, z + h * 0.68, 6), cyl("lwall", r, r * 0.7, x, y, z + h, 6, 0.02));
  };
  stone(-0.48, 0.3, 0.75, 0.34, 1.9, "lorange");
  stone(0.42, 0.72, 1.35, 0.22, 1.0, "lglassB");
  stone(0.8, -0.18, 0.55, 0.26, 0.7, "lorange");
  stone(-0.92, -0.72, 0.36, 0.17, 0.42, "lglassB");
  stone(0.12, -0.88, 0.95, 0.13, 0.36, "lorange");
  stone(1.08, 0.9, 0.3, 0.15, 0.6, "lglass");
  out.push(...hoop("lwallC", -0.48, 0.3, 1.5, 0.66, 0.022, 0.35, 0.8, 28), dot("lorange", 0.1, -0.02, 1.72, 0.07));
  const path: [number, number][] = [[-0.48, 0.3], [0.8, -0.18], [0.12, -0.88], [-0.92, -0.72], [-0.48, 0.3], [0.42, 0.72], [1.08, 0.9]];
  out.push(...path.slice(1).map((b, i) => rod([path[i][0], path[i][1], 0.012], [b[0], b[1], 0.012], 0.014, 0.014, "lglass", 4)));
  return out;
};

/** The ring gate: a great hoop standing on its two wedges, its skin of light, a ramp up to it. */
const portal = (): P => {
  const out: P = [], c = 1.02, R = 0.84, at = (i: number, r = R, y = 0): Vec3 => [Math.cos(i / 24 * Math.PI * 2) * r, y, c + Math.sin(i / 24 * Math.PI * 2) * r];
  out.push(box("lmetalB", 1.7, 0.56, 0.1, 0, 0, 0), ...[-0.62, 0.62].flatMap((x) => [box("lwall", 0.36, 0.46, 0.3, x, 0, 0.1), box("lorange", 0.38, 0.48, 0.05, x, 0, 0.3)]));
  out.push(...range(24).flatMap((i) => [rod(at(i), at(i + 1), 0.1, 0.1, i % 3 ? "lwallC" : "lmetal", 8), rod(at(i, R - 0.13, -0.04), at(i + 1, R - 0.13, -0.04), 0.022, 0.022, "lwaterB", 5)]));
  out.push(...range(8).map((i) => dot("lorange", at(i * 3 + 1.5)[0], -0.11, at(i * 3 + 1.5)[2], 0.04)));
  for (const [r, role] of [[0.5, "lglassB"], [0.28, "lglass"]] as const) out.push(...range(24).map((i) => rod(at(i, r + Math.sin(i * 1.7) * 0.05, 0), at(i + 1, r + Math.sin((i + 1) * 1.7) * 0.05, 0), 0.02, 0.02, role, 4)));
  out.push(dot("lwaterB", 0, 0, c, 0.11), ...face("lslabB", [[-0.34, -0.48, 0.01], [0.34, -0.48, 0.01], [0.34, -0.26, 0.11], [-0.34, -0.26, 0.11]], 0.02), ...bollard(-0.44, -0.42), ...bollard(0.44, -0.42));
  return out;
};

/** The floating line: a slim guideway on its forked legs, the capsule riding above it without a touch. */
const maglev = (): P => {
  const out: P = [], z = 0.72;
  for (const y of [-1.15, 0, 1.15]) out.push(cyl("lmetalB", 0.16, 0.05, 0, y, 0, 8), ...[-1, 1].map((k) => rod([0, y, 0.04], [k * 0.2, y, z], 0.045, 0.035, "lwallC", 6)), box("lmetal", 0.5, 0.1, 0.06, 0, y, z));
  out.push(...[-0.18, 0.18].flatMap((x) => [box("lwallC", 0.09, 2.96, 0.08, x, 0, z + 0.05), box("lwaterB", 0.03, 2.96, 0.014, x, 0, z + 0.13)]));
  const cz = z + 0.5;
  out.push(rod([0, -0.55, cz], [0, 0.55, cz], 0.24, 0.24, "lwallC", 14), rod([0, -0.55, cz], [0, -0.82, cz - 0.03], 0.24, 0.07, "lglass", 14), rod([0, 0.55, cz], [0, 0.82, cz - 0.03], 0.24, 0.07, "lwallB", 14), rod([0, -0.5, cz], [0, -0.4, cz], 0.248, 0.248, "lorange", 14), rod([0, 0.4, cz], [0, 0.5, cz], 0.248, 0.248, "lorange", 14));
  out.push(...[-0.2, 0, 0.2].map((y) => box("lglassB", 0.02, 0.13, 0.1, -0.24, y, cz)), ...[-0.34, 0.34].map((y) => box("lwaterB", 0.3, 0.16, 0.025, 0, y, z + 0.18)));
  for (const y of [-1.3, 1.3]) out.push(...range(12).map((i) => { const p = (j: number): Vec3 => [Math.cos(j / 12 * Math.PI) * 0.44, y, z + 0.12 + Math.sin(j / 12 * Math.PI) * 0.86]; return rod(p(i), p(i + 1), 0.026, 0.026, "lmetalB", 5); }), dot("lorange", 0, y, z + 0.98, 0.05));
  return out;
};

export const LAB_DECOR: readonly Decor[] = [
  { id: "labMonoliths", name: "Les prismes en lévitation", w: 3, h: 3, draw: monoliths },
  { id: "labBiodome", name: "Jardin sous verre", w: 2, h: 2, draw: biodome },
  { id: "labCanal", name: "Bassin long", w: 2, h: 3, draw: canal },
  { id: "labAtom", name: "Sculpture de l’atome", w: 2, h: 2, draw: atom },
  { id: "labTerrace", name: "Terrasse ombragée", w: 2, h: 2, draw: terrace },
  { id: "labGarden", name: "Jardin sec aux cactus", w: 2, h: 2, draw: garden },
  { id: "labPad", name: "Aire du drone", w: 2, h: 2, draw: drone },
  { id: "labRover", name: "Abri du rover", w: 2, h: 2, draw: rover },
  { id: "labPortal", name: "Le portail annulaire", w: 2, h: 1, draw: portal },
  { id: "labMaglev", name: "La voie à sustentation", w: 1, h: 3, draw: maglev },
];
