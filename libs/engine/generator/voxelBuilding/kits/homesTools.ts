/**
 * Tools of the growing homes (kits/homes.ts): their palette, thatch on round and long huts, walls of several floors with
 * their windows, and modules that join their neighbours whatever their heights. Models as in researchTools.ts. Pure.
 */
import { archN, beam, box, bush, cyl, flat, gableWall, hallPart, type HallStyle, JOINS, type Model, moved, type Primitive, rock, rod, type Rng, type Roof, roofY, sheet, slabOf, spun, turned, type Vec3 } from "./researchTools.ts";

export { archN, beam, box, bush, cyl, flat, gableWall, moved, rock, rod, roofY, sheet, slabOf, spun, turned };
export type { HallStyle, Model, Primitive, Rng, Roof, Vec3 };

export const Q = Math.PI / 2, TAU = Math.PI * 2;
export const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

export const HOMES_PALETTE: Record<string, string> = {
  // age 1: straw, reed, bark, mud
  straw: "#dcb458", strawB: "#cda146", strawC: "#e8c672", strawD: "#a87f35", reed: "#c3a765", reedB: "#ab8f50", mud: "#c08a5c", mudB: "#ad7a4f", mudC: "#d09c6e", bark: "#6d4d33", barkB: "#83603f", cut: "#e0b87a",
  sand: "#b4905e", sandB: "#c4a06c", sandC: "#a17f50", hide: "#d9bb92", hideB: "#b98a5c", hideC: "#8f623e", ochre: "#c4572e", bone: "#f1ead8", rope: "#c9ab74", stone1: "#a7a59c", stone1B: "#8f8d86", stone1C: "#bdbab0", soot: "#3a3a40", dark: "#241c18",
  flame: "#f59a2f", flameB: "#ffd45e", ember: "#c8431f", fish: "#b9c2c4", meat: "#a8463a", clay: "#b9683f", clayB: "#9d5533", soil: "#5f4531", leaf: "#5f9c46", leafB: "#4b8038", leafC: "#7fb858", yellow: "#f0cf4d", rose: "#dd6f7e", red: "#cf4a35", ivory: "#efe6cf", hedge: "#4d7f3c", hedgeB: "#5b9146",
  // age 2: logs, straw, shingles, cedar
  cedar: "#a86a3d", cedarB: "#9a5f36", cedarC: "#b5784a", cedarD: "#6d4125",
  log: "#9c6b39", logB: "#8a5c30", logD: "#5e3f28", shake: "#8b9492", shakeB: "#7b8482", shakeD: "#5b6361", ochreP: "#e8b23c", redP: "#d0483a",
  // age 3: oak frame, light infill, the reds of house3
  oak: "#3b2a1f", oakB: "#52382a", infillL: "#e0ae66", infill: "#ece0bf", tileL: "#c9623a", tileLB: "#b65a35", tileLD: "#8f4426", tileM: "#ad4836", tileMB: "#9d4332", tileMD: "#74291f", tileH: "#8a3a48", tileHB: "#7c3440", tileHD: "#552430", brick: "#a8583f", brickP: "#c08264", foot: "#938c7e", footD: "#706a5f", footP: "#bdb7a6",
  // age 4: honey stone, pale brick, dark slate, old tiles
  honey: "#e6cf9c", honeyB: "#dabf88", honeyC: "#c9ab72", honeyD: "#a08555", cream: "#f5ead0", creamB: "#e2d3b1", rosy: "#c98663", rosyB: "#bb7753", rosyC: "#d79a78", slate: "#4b4d57", slateB: "#424450", slateC: "#565965", slateD: "#2e3038", roofT: "#a9573a", roofTB: "#9b4d33", roofTC: "#b7664a", roofTD: "#6f3322",
  glass: "#3b4c58", lit: "#ffcf73", iron: "#30343a", green: "#3f6d55", greenB: "#588a6c", blue: "#4b6d86", wine: "#7e3540", mustard: "#dfa83a", sett: "#b3a68c", settB: "#a3967d", settC: "#c1b59c", settD: "#8a7f69", water: "#5aa3c7", waterB: "#93cbe0", gold: "#e0b04a", wood: "#a67c48", woodD: "#6b4a2d",
};

// ---------- age 1: what is round ----------

/** Ground worn by feet, its edge soft. */
export function worn(rx: number, ry: number, rng: Rng, roles = ["sand", "sandB", "sandC"]): Primitive[] {
  const n = Math.round((rx + ry) * 6), out: Primitive[] = [];
  const pts = Array.from({ length: n }, (_, i): [number, number] => { const [x, y] = polar(0.9 + rng() * 0.1, (i / n) * TAU); return [x * rx, y * ry]; });
  out.push(slabOf(roles[0], hull(pts), 0, 0.012));
  for (let i = 0; i < n * 0.9; i++) {
    const [x, y] = polar(0.86 * Math.sqrt(rng()), rng() * TAU);
    out.push(flat(roles[1 + (i % 2)], 0.07 + rng() * 0.15, 0.012, 0.003, 8, x * rx, y * ry));
  }
  for (let i = 0; i < n * 0.4; i++) { const [x, y] = polar(0.97, rng() * TAU); out.push(rock(i % 3 ? "leaf" : "leafC", x * rx, y * ry, 0.03, 0.06, 0.05, 0.05, rng, 0.25, 0)); }
  return out;
}
/** The outline round some points (a slab must be convex). */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const c of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (c[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (c[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(c); }
    return h.slice(0, -1);
  };
  return [...side(p), ...side(p.reverse())];
}

/** As `spun`, but drawn out along x: two half rounds `long` apart each side of the middle, two flat sides. */
export function drawnOut(profile: [number, number][], long: number, half: number, role: (side: number, ring: number) => string): Primitive[] {
  if (!long) return spun(profile, half * 2, role, 0, 0, -Q);
  const ang = [...Array.from({ length: half + 1 }, (_, i) => ({ a: -Q + (i / half) * Math.PI, d: long })), ...Array.from({ length: half + 1 }, (_, i) => ({ a: Q + (i / half) * Math.PI, d: -long }))], out: Primitive[] = [];
  const at = (r: number, z: number, i: number): Vec3 => { const { a, d } = ang[i % ang.length]; return [d + r * Math.cos(a), r * Math.sin(a), z]; };
  for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < ang.length; i++) {
    const [r0, z0] = profile[k], [r1, z1] = profile[k + 1], s = sheet(role(i, k), [at(r0, z0, i), at(r0, z0, i + 1), at(r1, z1, i + 1), at(r1, z1, i)], 0.02);
    if (s) out.push(s);
  }
  return out;
}

/** Thatch in thick layers over a round or long hut: from the eave (r, z) up to the ridge. */
export function thatch(r: number, z: number, rise: number, long: number, half: number, layers = 4, roles = ["straw", "strawB", "strawC"]): Primitive[] {
  const out: Primitive[] = [], at = (t: number) => r * (1 - t) ** 0.88 + 0.05;
  for (let i = 0; i < layers; i++) {
    const a = i / layers, b = (i + 1) / layers, lip = i ? 0.07 : 0;
    out.push(...drawnOut([[at(a) + lip - 0.07, z + rise * a - 0.07], [at(a) + lip, z + rise * a - 0.03], [at(b), z + rise * b + 0.02]], long, half, (s, k) => k ? roles[(s * 2 + i) % 3 === 1 ? 1 : (s + i) % 4 ? 0 : 2] : "strawD"));
  }
  return out;
}

/** A wall of a hut: mud on wattle or bark, a post now and then. */
export function hutWall(r: number, h: number, long: number, half: number, roles: string[], posts = true): Primitive[] {
  const out = drawnOut([[r + 0.02, 0], [r, h]], long, half, (s) => roles[(s * 3 + (s >> 1)) % roles.length]);
  if (posts) for (let i = 0; i < half * 2; i += 2) { const [x, y] = polar(r + 0.02, -Q + ((i + 0.5) / half) * Math.PI); out.push(rod([x + Math.sign(x) * long, y, 0], [x + Math.sign(x) * long, y, h], 0.04, 0.035, i % 4 ? "bark" : "barkB", 6)); }
  return out;
}

export const stump = (x: number, y: number, r: number, h: number): Primitive[] => [cyl("bark", r, h, x, y, 0, 9, r * 0.92), cyl("cut", r * 0.82, 0.012, x, y, h, 9)];
export const jar = (x: number, y: number, k: number, role = "clay"): Primitive[] => spun([[0.07 * k, 0], [0.14 * k, 0.12 * k], [0.12 * k, 0.24 * k], [0.06 * k, 0.29 * k], [0.08 * k, 0.33 * k]], 9, (i, j) => (i + j) % 4 ? role : `${role}B`, x, y);
export const basket = (x: number, y: number, k: number, full?: string): Primitive[] => [cyl("reed", 0.1 * k, 0.16 * k, x, y, 0, 9, 0.14 * k), cyl("reedB", 0.145 * k, 0.025, x, y, 0.15 * k, 9), ...(full ? [cyl(full, 0.12 * k, 0.03, x, y, 0.16 * k, 8, 0.05 * k)] : [])];

// ---------- walls with floors ----------

export interface Pane {
  w: number;
  h: number;
  frame: string;
  bar?: string;
  lit?: boolean;
  shutter?: string;
  flowers?: boolean;
  arch?: boolean;
  sill?: string;
}
/** A window along N: its face at y, its middle at x, its foot at z. */
export function pane(x: number, y: number, z: number, p: Pane): Primitive[] {
  const fill = p.lit ? "lit" : "glass", bar = p.bar ?? "ivory", out: Primitive[] = [];
  if (p.arch) out.push(...archN(x, y, p.w, z, p.h, p.frame, fill));
  else out.push(box(p.frame, p.w + 0.09, 0.05, p.h + 0.09, x, y - 0.005, z - 0.045), box(fill, p.w, 0.05, p.h, x, y - 0.014, z));
  out.push(box(bar, 0.02, 0.05, p.h * 0.96, x, y - 0.024, z), box(bar, p.w * 0.96, 0.05, 0.02, x, y - 0.024, z + p.h * 0.62), box(p.sill ?? p.frame, p.w + 0.16, 0.12, 0.045, x, y - 0.02, z - 0.065));
  if (p.shutter) out.push(...[-1, 1].flatMap((s) => [box(p.shutter!, p.w * 0.46, 0.045, p.h + 0.03, x + s * (p.w * 0.74 + 0.045), y - 0.012, z - 0.015), box(`${p.shutter}^0.15`, p.w * 0.3, 0.05, p.h * 0.36, x + s * (p.w * 0.74 + 0.045), y - 0.014, z + p.h * 0.52)]));
  if (p.flowers) {
    out.push(box("woodD", p.w + 0.12, 0.12, 0.08, x, y - 0.08, z - 0.09));
    for (let i = 0; i < 5; i++) out.push(rock(["red", "leaf", "rose", "leafC", "yellow"][i], x - p.w / 2 + (p.w * i) / 4, y - 0.09, z + 0.015, 0.05, 0.05, 0.05, () => 0.4 + i * 0.1, 0.2, 0));
  }
  return out;
}

/** An awning along N over a shop: stripes that slope down to the street. */
export function awning(x: number, y: number, z: number, w: number, roles: [string, string], out = 0.34): Primitive[] {
  const n = Math.max(4, Math.round(w / 0.13)), list: (Primitive | null)[] = [];
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + (i * w) / n, b = a + w / n, r = roles[i % 2];
    list.push(sheet(r, [[a, y - out, z - 0.15], [b, y - out, z - 0.15], [b, y, z], [a, y, z]], 0.025), sheet(r, [[a, y - out - 0.002, z - 0.23], [b, y - out - 0.002, z - 0.23], [b, y - out, z - 0.14], [a, y - out, z - 0.14]], 0.02));
  }
  return list.filter((p): p is Primitive => !!p);
}

/** Dressed stones up a corner. */
export const quoins = (x: number, y: number, z: number, h: number, a: string, b: string): Primitive[] => Array.from({ length: Math.floor(h / 0.17) }, (_, i) => box(i % 2 ? a : b, i % 2 ? 0.17 : 0.25, i % 2 ? 0.25 : 0.17, 0.15, x, y, z + i * 0.17));
/** Stones or bricks of another tone, scattered on a wall. */
export const flecks = (roles: string[], x0: number, x1: number, y: number, z0: number, z1: number, n: number, w = 0.17, h = 0.07): Primitive[] => Array.from({ length: n }, (_, i) => box(roles[i % roles.length], w, 0.02, h, x0 + 0.12 + ((i * 0.618) % 1) * (x1 - x0 - 0.24), y, z0 + ((i * 0.381) % 1) * (z1 - z0)));

/** The end of a wall raised over the roof in steps, with its caps. */
export function steps(role: string, cap: string, half: number, z: number, rise: number, y: number, n = 6, thick = 0.18): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const w = 2 * (half + 0.1) * (1 - i / n), top = (rise * (i + 1)) / n + 0.1, low = (rise * i) / n;
    out.push(box(role, w, thick, top - low, 0, y, z + low), box(cap, Math.max(0.2, w + 0.05), thick + 0.07, 0.05, 0, y, z + top));
  }
  return out;
}

export function chimney(x: number, y: number, z: number, h: number, role = "rosyB", cap = "creamB", pots = 2): Primitive[] {
  return [box(role, 0.3, 0.24, h, x, y, z), box(cap, 0.37, 0.31, 0.06, x, y, z + h * 0.86), box(cap, 0.34, 0.28, 0.05, x, y, z + h), ...Array.from({ length: pots }, (_, i) => cyl("clay", 0.045, 0.14, x + (i - (pots - 1) / 2) * 0.13, y, z + h + 0.05, 7, 0.035))];
}

/** A dormer at `x` on the long slope of the side N of a hall. */
export function dormer(x: number, r: Roof, wall: string, frame: string, w = 0.42, h = 0.44, lit = false): Primitive[] {
  const y = -r.half + 0.14, top = r.z + 0.06 + h;
  return [
    box(wall, w, 0.7, h, x, y + 0.36, r.z + 0.06), ...pane(x, y, r.z + 0.16, { w: w * 0.5, h: h * 0.7, frame, lit }),
    ...moved([gableWall(wall, w / 2, top, w * 0.55, y, 0.1), ...roofY({ ...r, half: w / 2, z: top, rise: w * 0.6, eave: 0.06, courses: 3, thick: 0.045 }, y - 0.07, y + 0.85, true, false)], x, 0),
  ];
}

/** The drawings of a hall whose neighbours may be of another height: a wall closes its roof at each joint. */
export function joinedHall(style: HallStyle, party: string, marks?: (r: Roof) => Primitive[]): Model {
  return { w: 3, d: 3, parts: Object.fromEntries(Object.entries(JOINS).map(([part, open]) => [part, () => [...hallPart(style, part), ...open.flatMap((o, s) => o ? turned([gableWall(party, style.roof.half, style.roof.z, style.roof.rise - 0.05, -1.5, 0.06), ...marks?.(style.roof) ?? []], s * Q) : [])]])) };
}
