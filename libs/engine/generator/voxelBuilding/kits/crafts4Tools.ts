/**
 * Tools of the growing works of age 4 (kits/crafts4.ts): its palette (dark clinker, bands of ochre stone, weathered
 * copper, glass and iron, the glow of the fires), walls, windows and roofs. Models as in researchTools.ts. Pure.
 */
import { archN, beam, box, cyl, gableWall, HOMES_PALETTE, moved, type Primitive, Q, rock, rod, type Rng, roofY, sheet, spun, turned, type Vec3 } from "./homesTools.ts";

export const CRAFTS4_PALETTE: Record<string, string> = {
  ...HOMES_PALETTE,
  clinker: "#7a4a45", clinkerB: "#693d3a", clinkerC: "#8c5a51", clinkerD: "#4a2b2b", ochreS: "#dfae62", ochreSB: "#c99548", basalt: "#5d5a5e", basaltB: "#6d696c",
  verd: "#6cae95", verdB: "#5f9f88", verdC: "#7dbca3", verdD: "#386a5c", patina: "#4c7d6b", patinaB: "#437161", patinaC: "#5a8c79", skyG: "#a8d2d3", skyGB: "#8fc0c6", bar: "#2d3536", iron4: "#3a3f45", iron4B: "#525961", rust: "#8f5636",
  pane4: "#52747a", lit4: "#ffc95c", hot: "#fff0a8", fire: "#ffa02e", fireB: "#f2662a", copperN: "#c97c4a", copperNB: "#a86238",
  timber: "#8b5f3c", timberB: "#a2744a", timberD: "#5a3c28", paper: "#fbf8ec", paperB: "#e7e0cb", sandY: "#ecc766", sandYB: "#d9b04e", salt: "#ffffff", saltB: "#e3eaec", brine: "#8fcbd3", brineP: "#eab7a8",
  coal: "#2b2a2e", coalB: "#3d3b41", steelL: "#a9bccb", steelB: "#7f95a8", steam: "#f2f3ef", bookR: "#b8402f", bookB: "#35608c", bookG: "#3f7d52", bookO: "#e0a032", bookV: "#7a4a86",
  glassR: "#e0574a", glassB: "#3f86d0", glassGr: "#45b27c", glassY: "#f4c542", glassA: "#8fdad6", way: "#8f786b", wayB: "#80695e", wayC: "#9e887a", wayD: "#5f4e47",
};

/** Things drawn along N with their wall at y = 0, put on side `s` of a building, about (x, y). */
export const onSide = (s: number, x: number, y: number, prims: Primitive[]): Primitive[] => moved(turned(prims, s * Q), x, y);

/** An arched works window with its small panes. */
export function win(x: number, z: number, w: number, h: number, fill = "pane4"): Primitive[] {
  const out = archN(x, 0, w, z, h, "ochreS", fill, false, 0.035), n = w > 0.36 ? 3 : 2;
  for (let i = 1; i < n; i++) out.push(box("bar", 0.02, 0.03, h * 0.93, x - w / 2 + (w * i) / n, -0.034, z));
  for (const t of [0.33, 0.64]) out.push(box("bar", w * 0.98, 0.03, 0.02, x, -0.034, z + h * t));
  return [...out, box("ochreSB", w + 0.14, 0.1, 0.045, x, -0.02, z - 0.045)];
}
export const door = (x: number, w: number, h: number, role = "verdD"): Primitive[] => [...archN(x, 0, w, 0, h, "ochreS", role, false, 0.045), box("bar", 0.025, 0.04, h * 0.72, x, -0.045, 0.02), box("basaltB", w + 0.2, 0.2, 0.05, x, -0.09, 0)];

/** The dress of a wall `w` wide and `h` high: a foot of basalt, bands of ochre, brick piers, a cornice. */
export function dress(w: number, h: number, piers: number[] = []): Primitive[] {
  return [
    box("basalt", w + 0.05, 0.08, 0.15, 0, 0, 0), box("ochreS", w + 0.03, 0.05, 0.045, 0, 0, h * 0.62), box("ochreS", w + 0.07, 0.1, 0.07, 0, 0, h - 0.17),
    ...[-w / 2 + 0.05, w / 2 - 0.05, ...piers].map((x) => box("clinkerB", 0.12, 0.08, h - 0.22, x, -0.01, 0.15)),
  ];
}

export interface Block {
  /** Its middle, its size, the top of its walls, how high its ridge is above them, the way its ridge goes. */
  x: number;
  y: number;
  lx: number;
  ly: number;
  h: number;
  rise: number;
  along: "x" | "y";
  /** Colours of the courses from the eaves to the ridge. */
  tiles?: string[];
  wall?: string;
  z?: number;
  /** No body: a roof on posts. */
  open?: true;
}
export const COPPER = ["verd", "verdB", "verdC", "verdB", "verd"], PATINA = ["patina", "patinaB", "patinaC", "patinaB", "patina"], SKYLIGHT = ["verd", "verdB", "verdC", "skyG", "skyGB"], ALLGLASS = ["skyG", "skyGB", "skyG", "skyGB"];
/** A building under a roof of two slopes, its two gables. */
export function block(b: Block): Primitive[] {
  const wall = b.wall ?? "clinker", z = b.z ?? 0, half = (b.along === "y" ? b.lx : b.ly) / 2, long = (b.along === "y" ? b.ly : b.lx) / 2, tiles = b.tiles ?? COPPER;
  const roof = { half, z: z + b.h, rise: b.rise, eave: 0.09, tiles, line: "verdD", ridge: "verdD", board: "timberD", courses: tiles.length, thick: 0.055 };
  const top: Primitive[] = [...roofY(roof, -long - 0.08, long + 0.08, true, true), ...(b.open ? [] : [0, 2].flatMap((s) => turned([gableWall(wall, half, z + b.h, b.rise, -long, 0.08)], s * Q)))];
  return [...(b.open || !b.h ? [] : [box(wall, b.lx, b.ly, b.h, b.x, b.y, z)]), ...moved(b.along === "y" ? top : turned(top, Q), b.x, b.y)];
}

/** A tall brick chimney, eight sided, its bands and its crown; `glow`: fire in its mouth. */
export function stack(x: number, y: number, z: number, h: number, r: number, glow = false): Primitive[] {
  const t = r * 0.66, out = [box("clinkerB", r * 2.7, r * 2.7, 0.3, x, y, z), box("ochreS", r * 2.9, r * 2.9, 0.05, x, y, z + 0.3), ...spun([[r, z + 0.3], [(r + t) / 2, z + h * 0.5], [t, z + h * 0.9]], 8, (i, k) => (i + k) % 3 ? "clinker" : "clinkerC", x, y)];
  out.push(...spun([[(r + t) / 2 + 0.03, z + h * 0.5], [(r + t) / 2 + 0.03, z + h * 0.5 + 0.06]], 8, () => "ochreS", x, y), ...spun([[t, z + h * 0.9], [t + 0.07, z + h * 0.95], [t + 0.07, z + h]], 8, (_i, k) => k ? "ochreS" : "clinkerB", x, y));
  return [...out, cyl(glow ? "fire" : "coal", t, 0.012, x, y, z + h - 0.01, 8)];
}
/** The passage from the back of a trade (its wall at y) into the hall behind it. */
export const neck = (x: number, y: number): Primitive[] => [box("clinkerB", 0.6, 1.95 - y, 0.66, x, (y + 1.95) / 2, 0), box("lit4", 0.62, 0.2, 0.26, x, (y + 1.95) / 2, 0.24), box("basalt", 0.64, 1.95 - y, 0.12, x, (y + 1.95) / 2, 0), ...moved(roofY({ half: 0.3, z: 0.66, rise: 0.24, eave: 0.06, tiles: ["skyG", "skyGB"], line: "verdD", ridge: "verdD", board: "timberD", courses: 2, thick: 0.04 }, y, 1.95, false, true), x, 0)];
/** Fire heaped in a mouth of a wall at y = 0: lumps, so that it shines from every side. */
export const embers = (w: number, h: number, rng: Rng): Primitive[] => [
  ...[-0.3, 0, 0.3].map((t, i) => rock(i === 1 ? "fire" : "fireB", w * t, -0.05, h * 0.16, w * 0.22, 0.1, h * 0.2, rng, 0.2, 1)), rock("fire", -w * 0.12, -0.04, h * 0.4, w * 0.17, 0.08, h * 0.26, rng, 0.2, 1), rock("fireB", w * 0.17, -0.04, h * 0.36, w * 0.14, 0.08, h * 0.2, rng, 0.2, 1), rock("hot", 0, -0.09, h * 0.2, w * 0.16, 0.08, h * 0.16, rng, 0.2, 1),
];
/** One soft cloud that leans with the wind, its foot in what steams. */
export const steam = (x: number, y: number, z: number, k: number, rng: Rng): Primitive[] => [[0, 0, 0, 0.13], [0.1, -0.03, 0.15, 0.17], [-0.05, 0.05, 0.24, 0.15], [0.24, 0.02, 0.27, 0.19], [0.1, 0.06, 0.38, 0.17], [0.38, -0.02, 0.4, 0.13]].map(([a, b, c, r]) => rock("steam", x + a * k, y + b * k, z + c * k, r * k, r * k, r * 0.85 * k, rng, 0.03, 1));
/** A heap in a cone. */
export const cone = (role: string, x: number, y: number, r: number, h: number, z = 0): Primitive[] => spun([[r, z], [r * 0.62, z + h * 0.42], [0, z + h]], 11, (i, k) => (i * 2 + k) % 5 ? role : `${role}B`, x, y);
/** A quad of cloth, paper or glass. */
export const quad = (role: string, a: Vec3, b: Vec3, c: Vec3, d: Vec3, thick = 0.018): Primitive[] => [sheet(role, [a, b, c, d], thick)].filter((p): p is Primitive => !!p);
export const legs = (x: number, y: number, a: number, b: number, h: number, role = "timberD"): Primitive[] => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => box(role, 0.05, 0.05, h, x + p, y + q, 0));
/** Worn ground of the yard: a soft round of dark earth, so that what stands on it holds together. */
export const patch = (rx: number, ry: number, x: number, y: number, rng: Rng, role = "wayD"): Primitive => ({ shape: "hull", role, planes: [[0, 0, -1, 0], [0, 0, 1, 0.012], ...Array.from({ length: 16 }, (_, i): [number, number, number, number] => {
  const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = Math.hypot(rx * c, ry * s) * (0.95 + rng() * 0.07);
  return [c, s, 0, r + c * x + s * y];
})] });
/** Flags scattered on such ground. */
export const flags = (x0: number, x1: number, y0: number, y1: number, n: number, rng: Rng, roles = ["way", "wayB", "wayC"]): Primitive[] => {
  const out: Primitive[] = [], nx = Math.max(1, Math.round((x1 - x0) / 0.25)), ny = Math.max(1, Math.round((y1 - y0) / 0.25)), a = (x1 - x0) / nx, b = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (((i > 0 && i < nx - 1 && j > 0 && j < ny - 1) || rng() > 0.3) && rng() * 10 < n) out.push(box(roles[(i * 2 + j) % roles.length], a - 0.03, b - 0.03, 0.014, x0 + (i + 0.5) * a, y0 + (j + 0.5) * b, 0.008, (rng() - 0.5) * 0.1));
  return out;
};
export { beam, box, cyl, moved, Q, rock, rod, spun, turned };
export type { Primitive, Rng, Vec3 };
