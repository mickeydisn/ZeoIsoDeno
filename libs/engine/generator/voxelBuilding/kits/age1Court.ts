/**
 * The open-air pieces of age 1, redrawn: the fire of a quarter's centre (core1), its court (patio1, 3 by 3), a small court
 * (court1, 2 by 2), the hearth (hearth1), the flat stone (slab1), the school (school1) and the porters' relay of age 2 (relay), 2 by 2. Trodden earth with a ragged edge, logs, thatch,
 * as the small houses of harvestHouses.ts. Every piece is open ground: the things stand near the edges, the ways stay free.
 * The "age1court" kit, an album of tiles as the "homes" kit; its own id, as its role names are those of the homes too. Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { lookOf } from "./craft.ts";
import { fromAlbum } from "./research.ts";
import { cellPrims, polysOf } from "./researchTools.ts";
import { beam, box, cyl, flat, type Model, moved, polar, type Primitive, rock, rod, type Rng, sheet, spun, TAU, turned } from "./homesTools.ts";

export const AGE1_COURT_PALETTE: Record<string, string> = {
  earth: "#c29a66", earthPale: "#d3b07a", earthDark: "#a98255", grass: "#7fa648", grassDark: "#62883a", petal: "#f0e3a8",
  bark: "#6b472f", logA: "#9a6a40", logB: "#85582f", cut: "#e2bb80", ring: "#b68a52",
  thatchLight: "#e6c473", thatch: "#cfa650", thatchDark: "#a07e3a", rope: "#c9ab74",
  stone: "#b4b1a8", stoneDark: "#8f8c84", stoneTop: "#d0cdc2", flint: "#6f7b88", soot: "#39363a", ash: "#776a5e",
  ember: "#d2491f", flame: "#f7982c", flameB: "#ffd65a", clay: "#b9653a", clayB: "#98502f", flour: "#f2e3b8", grain: "#e0b647",
  hide: "#d9b98c", hideB: "#b5835a", meat: "#a64a38", reed: "#c6a45c", reedB: "#a68743", berry: "#7d4a63", stew: "#8a6a3a",
  cloth: "#c8432f", linen: "#dccb9c", linenB: "#c3ab78", iron: "#4a4744",
  slate: "#838a96", slateDark: "#686f7d", slateTop: "#a3a9ae",
  paintRed: "#c4442c", paintBlue: "#3f78ad", paintOchre: "#dda033", paintGreen: "#5b9a3f", paintCream: "#efe2c0",
};

const even = () => 0.5;

// ---------- the ground ----------

/** Trodden earth over w by d tiles: a full middle and a ragged edge of round patches, none beyond the footprint. */
function ground(w: number, d: number, rng: Rng): Primitive[] {
  const hx = w / 2 - 0.13, hy = d / 2 - 0.13, out: Primitive[] = [box("earth", w - 0.34, d - 0.34, 0.012, 0, 0, 0)];
  const rim: [number, number][] = [];
  for (let i = 0; i < w * 4; i++) { const x = -hx + (i / (w * 4 - 1)) * 2 * hx; rim.push([x, -hy + 0.04], [x, hy - 0.04]); }
  for (let i = 1; i < d * 4 - 1; i++) { const y = -hy + (i / (d * 4 - 1)) * 2 * hy; rim.push([-hx + 0.04, y], [hx - 0.04, y]); }
  rim.forEach(([x, y], i) => {
    const corner = Math.abs(x) > hx - 0.12 && Math.abs(y) > hy - 0.12, r = corner ? 0.09 : 0.11 + rng() * 0.07;
    const fit = (v: number, h: number) => Math.max(-h - 0.13 + r, Math.min(h + 0.13 - r, v + (rng() - 0.5) * 0.08));
    out.push(flat("earth", r, 0.0121 + i * 0.00001, 0, 9, fit(x, hx), fit(y, hy)));
  });
  for (let i = 0; i < w * d * 3; i++) out.push(flat(i % 3 ? "earthPale" : "earthDark", 0.05 + rng() * 0.09, 0.016 + i * 0.00001, 0, 8, (rng() - 0.5) * (w - 0.6), (rng() - 0.5) * (d - 0.6)));
  return out;
}

/** A tuft of grass, sometimes a flower in it. */
function tuft(x: number, y: number, rng: Rng): Primitive[] {
  const out: Primitive[] = Array.from({ length: 7 }, (_, i) => {
    const [u, v] = polar(0.08, i * 0.9 + rng());
    return rod([x + u * 0.3, y + v * 0.3, 0], [x + u, y + v, 0.09 + rng() * 0.09], 0.02, 0.004, i % 2 ? "grass" : "grassDark", 4);
  });
  if (rng() < 0.35) out.push(rock("petal", x, y, 0.15, 0.028, 0.028, 0.025, even, 0, 0));
  return out;
}
const tufts = (spots: [number, number][], rng: Rng): Primitive[] => spots.flatMap(([x, y]) => tuft(x, y, rng));

// ---------- the things ----------

/** A trunk lying at (x, y), turned by `a`, to sit on, its pale ends with their ring. */
function log(x: number, y: number, a: number, len: number, r = 0.1): Primitive[] {
  const u = Math.cos(a) * len / 2, v = Math.sin(a) * len / 2;
  const end = (s: number): Primitive[] => [
    rod([x + s * u, y + s * v, r], [x + s * u * 1.025, y + s * v * 1.025, r], r * 0.84, r * 0.84, "cut", 9),
    rod([x + s * u * 1.025, y + s * v * 1.025, r], [x + s * u * 1.04, y + s * v * 1.04, r], r * 0.4, r * 0.4, "ring", 8),
  ];
  return [rod([x - u, y - v, r], [x + u, y + v, r], r, r, "bark", 9), ...end(-1), ...end(1)];
}
const stump = (x: number, y: number, r = 0.11, h = 0.17): Primitive[] => [cyl("bark", r, h, x, y, 0, 9, r * 0.9), cyl("cut", r * 0.8, 0.012, x, y, h, 9), cyl("ring", r * 0.4, 0.016, x, y, h, 8)];

/** A fire ring: ash, stones, crossed sticks, flames. */
function fireRing(x: number, y: number, r: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [flat("ash", r * 1.15, 0.02, 0.006, 12, x, y)];
  for (let i = 0; i < 10; i++) { const [u, v] = polar(r, (i / 10) * TAU); out.push(rock(["stone", "stoneDark", "stoneTop"][i % 3], x + u, y + v, 0.05, r * 0.27, r * 0.24, r * 0.26, rng, 0.18, 0)); }
  for (let i = 0; i < 4; i++) { const [u, v] = polar(r * 0.75, i * 1.57 + 0.4); out.push(rod([x + u, y + v, 0.03], [x - u * 0.15, y - v * 0.15, 0.13], 0.032, 0.024, i % 2 ? "logA" : "logB", 6)); }
  return [...out, cyl("ember", r * 0.55, 0.06, x, y, 0.02, 8, r * 0.3), cyl("flame", r * 0.6, r * 2, x - r * 0.15, y - r * 0.15, 0.06, 7, 0), cyl("flameB", r * 0.36, r * 1.4, x - r * 0.42, y - r * 0.42, 0.06, 6, 0)];
}

/** A tripod over (x, y), a pot hung from it. */
function tripod(x: number, y: number, h: number, spread: number): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) { const [u, v] = polar(spread, i * 2.09 + 0.5); out.push(rod([x + u, y + v, 0], [x - u * 0.16, y - v * 0.16, h], 0.028, 0.022, "logB", 6)); }
  const z = h * 0.6;
  out.push(cyl("rope", 0.035, 0.05, x, y, h * 0.89, 8), rod([x, y, h * 0.91], [x, y, z + 0.2], 0.01, 0.01, "rope", 4));
  return [...out, ...spun([[0.07, z], [0.14, z + 0.06], [0.15, z + 0.15], [0.11, z + 0.2]], 9, () => "soot", x, y), cyl("stew", 0.115, 0.012, x, y, z + 0.19, 9)];
}

const jar = (x: number, y: number, k = 1): Primitive[] => [...spun([[0.07 * k, 0], [0.13 * k, 0.11 * k], [0.11 * k, 0.22 * k], [0.06 * k, 0.27 * k], [0.08 * k, 0.31 * k]], 9, (i, j) => (i + j) % 4 ? "clay" : "clayB", x, y), cyl("soot", 0.06 * k, 0.008, x, y, 0.3 * k, 9)];
const basket = (x: number, y: number, k: number, full: string): Primitive[] => [cyl("reed", 0.09 * k, 0.14 * k, x, y, 0, 9, 0.13 * k), cyl("reedB", 0.137 * k, 0.025, x, y, 0.13 * k, 10), cyl(full, 0.11 * k, 0.04 * k, x, y, 0.15 * k, 9, 0.03 * k)];

/** A flat grinding stone, its rubber, the flour about it. */
const quern = (x: number, y: number, a: number, rng: Rng): Primitive[] => moved(turned([
  rock("stoneDark", 0, 0, 0.05, 0.2, 0.15, 0.07, rng, 0.14, 1), box("stoneTop", 0.3, 0.2, 0.025, 0, 0, 0.1),
  rod([-0.01, -0.09, 0.155], [0.01, 0.09, 0.155], 0.042, 0.042, "stone", 8), flat("flour", 0.085, 0.127, 0.008, 9, 0.07, 0), flat("flour", 0.06, 0.02, 0.01, 8, 0.24, 0.02),
], a), x, y);

/** A stack of round wood, turned by `a`, pale ends out. */
function woodpile(x: number, y: number, a: number, n = 4, len = 0.34): Primitive[] {
  const out: Primitive[] = [], r = 0.062;
  for (let row = 0; row < 3; row++) for (let i = 0; i < n - row; i++) {
    const px = (i - (n - row - 1) / 2) * 2 * r, z = r + row * r * 1.72;
    out.push(rod([px, -len / 2, z], [px, len / 2, z], r, r, (i + row) % 2 ? "bark" : "logB", 8), rod([px, -len / 2 - 0.01, z], [px, -len / 2, z], r * 0.78, r * 0.78, "cut", 8), rod([px, len / 2, z], [px, len / 2 + 0.01, z], r * 0.78, r * 0.78, "cut", 8));
  }
  return moved(turned(out, a), x, y);
}

/** Two forked poles and a bar, strips of meat drying. */
const rack = (x: number, y: number, a: number): Primitive[] => moved(turned([
  ...[-0.34, 0.34].flatMap((u) => [rod([u, 0, 0], [u, 0, 0.62], 0.03, 0.022, "logB", 6), rod([u, 0, 0.56], [u * 1.14, 0, 0.7], 0.016, 0.012, "bark", 5)]),
  rod([-0.42, 0, 0.6], [0.42, 0, 0.6], 0.018, 0.018, "logA", 6),
  ...[-0.22, -0.08, 0.07, 0.21].map((u, i) => box(i % 2 ? "meat" : "hideB", 0.075, 0.022, 0.2 + (i % 3) * 0.04, u, 0, 0.39 - (i % 3) * 0.04)),
], a), x, y);

/** A hide laced in a frame that leans back. */
function hide(x: number, y: number, a: number): Primitive[] {
  const skin = sheet("hide", [[-0.22, 0.04, 0.16], [0, 0.03, 0.1], [0.22, 0.04, 0.16], [0.25, 0.1, 0.42], [0.19, 0.16, 0.68], [-0.19, 0.16, 0.68], [-0.25, 0.1, 0.42]], 0.025);
  const out: Primitive[] = [...[-1, 1].map((s) => rod([s * 0.32, 0, 0], [s * 0.28, 0.2, 0.82], 0.026, 0.02, "logB", 6)), rod([-0.34, 0.018, 0.07], [0.34, 0.018, 0.07], 0.02, 0.02, "logA", 6), rod([-0.34, 0.18, 0.75], [0.34, 0.18, 0.75], 0.02, 0.02, "logA", 6), ...(skin ? [skin] : [])];
  return moved(turned(out, a), x, y);
}

/** A lean-to of thatch on four poles, high at the back so that its slope is seen: courses one over the other, as the roofs of the houses. */
function leanTo(x: number, y: number, w: number, rng: Rng): Primitive[] {
  const h = w / 2, out: Primitive[] = [];
  for (const [u, v, z] of [[-h, -0.22, 0.56], [h, -0.22, 0.56], [-h, 0.24, 0.94], [h, 0.24, 0.94]]) out.push(rod([u, v, 0], [u, v, z], 0.036, 0.03, "logB", 7));
  out.push(rod([-h - 0.06, -0.22, 0.55], [h + 0.06, -0.22, 0.55], 0.03, 0.03, "logA", 7), rod([-h - 0.06, 0.24, 0.93], [h + 0.06, 0.24, 0.93], 0.03, 0.03, "logA", 7));
  const at = (t: number): [number, number] => [-0.36 + t * 0.66, 0.5 + t * 0.55];
  for (let i = 0; i < 3; i++) {
    const [y0, z0] = at(i / 3), [y1, z1] = at((i + 1) / 3 + 0.04), lift = i * 0.02;
    const s = sheet(["thatchDark", "thatch", "thatchLight"][i], [[-h - 0.1, y0, z0 + lift], [h + 0.1, y0, z0 + lift], [h + 0.1, y1, z1 + lift], [-h - 0.1, y1, z1 + lift]], 0.06);
    if (s) out.push(s);
    const n = Math.round(w * 9);
    for (let k = 0; k < n; k++) { const u = -h - 0.07 + (k + rng()) * (w + 0.14) / n; out.push(beam(i ? "thatch" : "thatchDark", [u, y0 + 0.07, z0 + lift + 0.09], [u, y0 - 0.04, z0 + lift + 0.01], 0.028)); }
  }
  out.push(rod([-h - 0.11, 0.31, 1.09], [h + 0.11, 0.31, 1.09], 0.035, 0.035, "logA", 7));
  return moved(out, x, y);
}

// ---------- the pieces: what is tall stands at the back, so it hides little ----------

/** core1, 1 by 1: the fire of the quarter, its pot, two trunks to sit on. */
function core1(rng: Rng): Primitive[] {
  return [...ground(1, 1, rng), ...fireRing(-0.02, -0.02, 0.2, rng), ...tripod(-0.02, -0.02, 0.9, 0.31),
    ...log(0, 0.39, 0, 0.56, 0.075), ...log(0.39, -0.02, Math.PI / 2, 0.5, 0.075), ...stump(-0.34, -0.33, 0.08, 0.12),
    ...tufts([[-0.37, 0.33], [0.34, -0.37]], rng)];
}

/** patio1, 3 by 3: the court about the fire. The middle tile and the four ways to it stay bare of tall things. */
function patio1(rng: Rng): Primitive[] {
  return [...ground(3, 3, rng),
    // one corner: the shelter and what is stored in it
    ...leanTo(0.93, 0.98, 0.8, rng), ...jar(0.74, 1.05, 1.1), ...jar(1.02, 1.13, 0.85), ...basket(1.17, 0.9, 1, "grain"),
    // the sitting places round the middle
    ...log(0, 0.66, 0, 0.58), ...log(0.66, 0, Math.PI / 2, 0.58), ...stump(-0.6, -0.34), ...stump(-0.34, -0.62), ...stump(-0.66, -0.66, 0.08, 0.12),
    // the other corners: wood, meat, a hide, a grinding place
    ...woodpile(-1.02, 1.06, 0, 4), ...stump(-0.62, 1.12, 0.13, 0.2), ...rack(1.14, -0.82, Math.PI / 2), ...hide(-1.14, -0.4, -Math.PI / 2),
    ...quern(-0.98, -1.06, 0.3, rng), ...basket(-0.64, -1.14, 0.9, "flour"), ...basket(0.62, -1.16, 1, "berry"),
    ...tufts([[-1.25, 0.6], [-0.35, 1.3], [0.3, 1.3], [1.3, 0.3], [1.28, -0.3], [1.15, -1.25], [0.2, -1.3], [-1.3, -1.28], [-1.3, 1.3]], rng)];
}

/** court1, 2 by 2: a small court, a sitting place, wood and jars. The two middle ways stay free. */
function court1(rng: Rng): Primitive[] {
  return [...ground(2, 2, rng),
    ...woodpile(0.58, 0.68, 0, 4), ...jar(-0.62, 0.66, 1.1), ...jar(-0.38, 0.74, 0.8), ...basket(-0.72, 0.42, 1, "grain"),
    ...log(0.68, -0.34, Math.PI / 2, 0.56), ...stump(0.35, -0.68), ...stump(-0.56, -0.54, 0.14, 0.22), ...quern(-0.58, -0.12, 1.4, rng),
    ...tufts([[0, 0.8], [0.82, 0.22], [0.76, -0.76], [-0.02, -0.8], [-0.8, -0.8], [-0.82, 0.1]], rng)];
}

/** hearth1, 2 by 2: the great cooking fire, its pot, trunks, meat drying, jars. */
function hearth1(rng: Rng): Primitive[] {
  return [...ground(2, 2, rng), ...fireRing(0, 0, 0.29, rng), ...tripod(0, 0, 1.16, 0.45),
    ...log(0, 0.72, 0, 0.72), ...log(0.72, 0, Math.PI / 2, 0.72), ...stump(-0.68, 0.06), ...stump(-0.5, -0.42, 0.09, 0.13),
    ...rack(-0.5, 0.74, 0), ...woodpile(0.7, -0.66, Math.PI / 2, 3), ...jar(0.76, 0.7, 1.15), ...jar(0.56, 0.82, 0.8),
    ...basket(-0.34, -0.72, 1.1, "berry"), ...quern(-0.7, -0.7, 0.5, rng),
    ...tufts([[-0.82, 0.42], [0.12, -0.82], [0.83, 0.42], [-0.82, -0.34]], rng)];
}

/** The flat stone of the clan (`slab` of age1Rest.ts), larger: one thick slab on four standing stones, its flints, its hammer. */
function table(rng: Rng): Primitive[] {
  const Z = 0.5, out: Primitive[] = [];
  for (const [x, y] of [[-0.5, -0.24], [0.5, -0.24], [-0.42, 0.3], [0.42, 0.3]]) out.push(rock("slateDark", x, y, 0.24, 0.15, 0.14, 0.31, rng, 0.14, 1));
  out.push(box("slate", 1.32, 0.74, 0.15, 0, 0, Z), rock("slate", -0.58, 0, Z + 0.075, 0.16, 0.34, 0.085, rng, 0.12, 1), rock("slate", 0.58, 0.02, Z + 0.075, 0.16, 0.33, 0.085, rng, 0.12, 1),
    box("slateTop", 1.2, 0.62, 0.012, 0, 0, Z + 0.15));
  const T = Z + 0.16;
  out.push(rock("flint", -0.36, -0.06, T + 0.04, 0.15, 0.09, 0.055, rng, 0.25, 0), rock("flint", -0.1, 0.13, T + 0.03, 0.1, 0.07, 0.045, rng, 0.3, 0), rock("flint", -0.12, -0.16, T + 0.02, 0.06, 0.05, 0.03, rng, 0.3, 0),
    rod([0.16, 0.14, T + 0.05], [0.5, -0.18, T + 0.04], 0.026, 0.03, "cut", 7), box("slateDark", 0.2, 0.14, 0.13, 0.18, 0.12, T));
  return out;
}

/** slab1, 2 by 2: one flat stone in the middle, the flakes at its foot, a stump to sit on. */
function slab1(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(2, 2, rng), ...table(rng), ...stump(-0.3, -0.66, 0.12, 0.2), ...basket(0.66, -0.56, 1, "flint")];
  for (let i = 0; i < 16; i++) { const [u, v] = polar(0.1 + rng() * 0.3, rng() * TAU); out.push(rock("flint", 0.2 + u, -0.62 + v * 0.6, 0.03, 0.045, 0.034, 0.022, rng, 0.3, 0)); }
  return [...out, ...tufts([[-0.8, 0.5], [0.82, 0.2], [-0.8, -0.5], [0.1, 0.82]], rng)];
}

const PAINTS = ["paintRed", "paintBlue", "paintOchre", "paintGreen"];

/** The painted stone of the school: a tall hewn slab, a sun over a deer and the strokes of a count on its face (toward -y). */
function lessonStone(x: number, y: number, rng: Rng): Primitive[] {
  const F = -0.105, out: Primitive[] = [box("slate", 0.68, 0.2, 0.84, 0, 0, 0.04), rock("slate", 0, 0, 0.88, 0.34, 0.1, 0.13, rng, 0.1, 1)];
  for (const [u, r] of [[-0.36, 0.13], [0.36, 0.12], [0.1, 0.1]]) out.push(rock("slateDark", u, -0.08, 0.06, r, 0.12, r * 0.85, rng, 0.16, 0));
  const line = (role: string, a: [number, number], b: [number, number], r = 0.022) => out.push(rod([a[0], F, a[1]], [b[0], F, b[1]], r, r, role, 5));
  out.push(rod([-0.14, F + 0.02, 0.76], [-0.14, F - 0.012, 0.76], 0.075, 0.075, "paintOchre", 12));
  for (let i = 0; i < 8; i++) { const [u, v] = polar(1, (i / 8) * TAU); line("paintOchre", [-0.14 + u * 0.1, 0.76 + v * 0.1], [-0.14 + u * 0.14, 0.76 + v * 0.14], 0.014); }
  // the deer: its back, legs, neck and antlers
  line("paintRed", [-0.12, 0.5], [0.12, 0.5], 0.045);
  for (const u of [-0.13, -0.07, 0.07, 0.13]) line("paintRed", [u, 0.49], [u, 0.35], 0.015);
  line("paintRed", [0.13, 0.52], [0.2, 0.64], 0.025), line("paintRed", [0.2, 0.64], [0.26, 0.62], 0.022), line("paintRed", [0.19, 0.65], [0.15, 0.76], 0.012), line("paintRed", [0.21, 0.65], [0.25, 0.77], 0.012);
  for (let i = 0; i < 5; i++) line("paintCream", [-0.2 + i * 0.1, 0.19], [-0.2 + i * 0.1, 0.28], 0.015);
  return moved(out, x, y);
}

/** An awning of hides sewn side by side over `w` tiles, its painted gourds hung along the front. */
function hideRoof(x: number, y: number, w: number): Primitive[] {
  const h = w / 2, out: Primitive[] = [], n = 4;
  for (const [u, v, z] of [[-h, -0.2, 1.24], [h, -0.2, 1.24], [-h, 0.24, 1.56], [h, 0.24, 1.56]]) out.push(rod([u, v, 0], [u, v, z], 0.036, 0.03, "logB", 7), rod([u, v, z - 0.12], [u, v, z - 0.05], 0.045, 0.045, "rope", 7));
  for (const [v, z] of [[-0.2, 1.21], [0.24, 1.53]]) out.push(rod([-h - 0.07, v, z], [h + 0.07, v, z], 0.028, 0.028, "logA", 7));
  for (let i = 0; i < n; i++) {
    const a = -h - 0.06 + i * (w + 0.12) / n, b = a + (w + 0.12) / n + 0.01, s = sheet(i % 2 ? "hideB" : "hide", [[a, -0.31, 1.17], [b, -0.31, 1.17], [b, 0.3, 1.62], [a, 0.3, 1.62]], 0.035);
    if (s) out.push(s);
    const u = -h + (i + 0.5) * w / n;
    out.push(rod([u, -0.25, 1.2], [u, -0.25, 1.09], 0.01, 0.01, "rope", 4), cyl(PAINTS[i], 0.065, 0.13, u, -0.25, 0.97, 8, 0.03));
  }
  return moved(out, x, y);
}

/** school1, 2 by 2: one painted stone under its awning, the benches of the pupils round a small fire, the shelf of vials. */
function school1(rng: Rng): Primitive[] {
  const out: Primitive[] = [...ground(2, 2, rng), ...hideRoof(0.16, 0.56, 1.1), ...lessonStone(0.16, 0.36, rng), ...fireRing(0.02, -0.24, 0.15, rng),
    ...log(0, -0.74, 0, 0.7), ...log(-0.72, -0.22, Math.PI / 2, 0.62), ...log(0.68, -0.26, Math.PI / 2, 0.62)];
  out.push(box("logA", 0.2, 0.5, 0.05, -0.7, 0.56, 0.34), box("logB", 0.16, 0.05, 0.34, -0.7, 0.37, 0), box("logB", 0.16, 0.05, 0.34, -0.7, 0.75, 0));
  PAINTS.forEach((role, i) => out.push(cyl(role, 0.045, 0.14, -0.7, 0.38 + i * 0.12, 0.39, 8), cyl("cut", 0.025, 0.04, -0.7, 0.38 + i * 0.12, 0.53, 6)));
  return [...out, ...tufts([[-0.82, 0.18], [0.82, 0.2], [-0.72, -0.76], [0.74, -0.76]], rng)];
}

/** A loaded hand cart, its shafts resting toward +x, turned by `a`. */
function cart(x: number, y: number, a: number, rng: Rng): Primitive[] {
  const R = 0.21, bed = 0.27, out: Primitive[] = [box("logA", 0.72, 0.44, 0.05, 0, 0, bed), box("logB", 0.035, 0.44, 0.13, -0.34, 0, bed + 0.05)];
  for (const s of [-1, 1]) {
    out.push(box("logB", 0.72, 0.035, 0.13, 0, s * 0.22, bed + 0.05));
    const rim = (i: number): [number, number, number] => [Math.cos(i * Math.PI / 7) * R, s * 0.29, R + 0.02 + Math.sin(i * Math.PI / 7) * R];
    for (let i = 0; i < 14; i++) out.push(rod(rim(i), rim(i + 1), 0.028, 0.028, "bark", 6), ...(i % 2 ? [] : [rod([0, s * 0.29, R + 0.02], rim(i), 0.014, 0.014, "cut", 5)]));
    out.push(rod([0, s * 0.255, R + 0.02], [0, s * 0.325, R + 0.02], 0.05, 0.05, "iron", 9), rod([0.3, s * 0.15, bed + 0.02], [0.8, s * 0.15, 0.06], 0.026, 0.022, "logA", 6));
  }
  out.push(rod([0.78, -0.19, 0.075], [0.78, 0.19, 0.075], 0.02, 0.02, "logB", 5),
    ...sack(-0.16, -0.1, bed + 0.05, "linen", rng), ...sack(-0.16, 0.11, bed + 0.05, "linenB", rng), ...sack(0.14, -0.1, bed + 0.05, "linenB", rng), ...sack(0.14, 0.11, bed + 0.05, "linen", rng), ...sack(-0.02, 0, bed + 0.19, "linen", rng));
  return moved(turned(out, a), x, y);
}

/** A tied sack standing on `z`. */
const sack = (x: number, y: number, z: number, role: string, rng: Rng, k = 1): Primitive[] => [
  rock(role, x, y, z + 0.085 * k, 0.14 * k, 0.12 * k, 0.11 * k, rng, 0.08, 1), cyl(role, 0.045 * k, 0.07 * k, x, y, z + 0.17 * k, 7, 0.06 * k), cyl("rope", 0.052 * k, 0.018, x, y, z + 0.18 * k, 8),
];

/** A carrier's back basket, flaring up, its load over the rim and its two straps. */
const hotte = (x: number, y: number, full: string, rng: Rng): Primitive[] => [
  cyl("reed", 0.075, 0.25, x, y, 0, 9, 0.125), cyl("reedB", 0.132, 0.028, x, y, 0.24, 9), cyl("reedB", 0.1, 0.02, x, y, 0.1, 9),
  rock(full, x, y, 0.28, 0.095, 0.095, 0.07, rng, 0.2, 0), ...[-0.06, 0.06].map((d) => box("hideB", 0.025, 0.02, 0.24, x + d, y - 0.115, 0.01)),
];

/** A coil of rope flat on the ground. */
const coil = (x: number, y: number): Primitive[] => [0.14, 0.11, 0.08].map((r, i) => cyl(i % 2 ? "bark" : "rope", r, 0.02 + i * 0.022, x, y, 0, 12)).concat(rod([x + 0.13, y, 0.02], [x + 0.25, y - 0.1, 0.018], 0.018, 0.018, "rope", 5));

/** The carriers' rack: two forked posts, a bar, the carrying yokes leaning on it. */
const carriers = (x: number, y: number): Primitive[] => moved([
  ...[-0.33, 0.33].flatMap((u) => [rod([u, 0, 0], [u, 0, 0.66], 0.032, 0.024, "logB", 6), rod([u, 0, 0.6], [u * 1.14, 0, 0.74], 0.018, 0.012, "bark", 5)]),
  rod([-0.4, 0, 0.64], [0.4, 0, 0.64], 0.022, 0.022, "logA", 6),
  ...[-0.2, -0.02, 0.17].map((u) => rod([u, -0.2, 0], [u + 0.05, 0.01, 0.82], 0.018, 0.016, "cut", 6)),
], x, y);

/** The porters' flag: a red cloth with a swallow tail. */
function redFlag(x: number, y: number): Primitive[] {
  const cloth = sheet("cloth", [[0, 0, 1.36], [0.38, -0.02, 1.33], [0.26, -0.02, 1.22], [0.38, -0.02, 1.11], [0, 0, 1.08]], 0.025);
  return [rod([x, y, 0], [x, y, 1.42], 0.03, 0.022, "logB", 7), cyl("cut", 0.035, 0.04, x, y, 1.42, 7), ...(cloth ? moved([cloth], x, y) : [])];
}

/** relay, 2 by 2: the porters' halt. One loaded cart, one thatched shelter over the goods, their rack and baskets. */
function relay(rng: Rng): Primitive[] {
  return [...ground(2, 2, rng),
    ...leanTo(0.4, 0.62, 0.78, rng), ...sack(0.26, 0.64, 0, "linen", rng), ...sack(0.56, 0.6, 0, "linenB", rng),
    ...redFlag(-0.82, 0.78), ...carriers(-0.44, 0.64), ...hotte(-0.74, 0.14, "grain", rng), ...hotte(-0.46, 0.24, "stone", rng),
    ...cart(-0.42, -0.52, -0.1, rng),
    ...sack(0.72, -0.2, 0, "linenB", rng, 1.1), ...coil(0.6, -0.66),
    ...tufts([[-0.82, -0.14], [0.82, 0.22], [0.1, -0.84], [-0.84, -0.8]], rng)];
}

const one = (draw: (rng: Rng) => Primitive[], n: number): Model => ({ w: n, d: n, parts: { Lone: draw } });
/** The pieces by their name, footprint in tiles. */
export const AGE1_COURT: Record<"core1" | "patio1" | "court1" | "hearth1" | "slab1" | "school1" | "relay", Model> = {
  core1: one(core1, 1), patio1: one(patio1, 3), court1: one(court1, 2), hearth1: one(hearth1, 2), slab1: one(slab1, 2), school1: one(school1, 2), relay: one(relay, 2),
};

const drawn = new Map<string, ReturnType<typeof polysOf>>();
/** Tile `i` of a piece. */
function courtTile(kind: string, i: number): Primitive[] {
  const m: Model | undefined = AGE1_COURT[kind as keyof typeof AGE1_COURT];
  if (!m || i >= m.w * m.d) return [];
  if (!drawn.has(kind)) drawn.set(kind, polysOf(m.parts.Lone(subRng(7, `${kind} Lone`))));
  return cellPrims(drawn.get(kind)!, m.w, m.d, i % m.w, Math.floor(i / m.w));
}

const WOOD = /^(bark|cut|log|ring)/, STONE = /^(stone|flint|slate)/;
export const age1court: BuildingArchetype = {
  id: "age1court",
  label: "Open-air pieces of age 1 (kind)",
  defaults: { kind: "core1", from: 0, count: 24, cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: AGE1_COURT_PALETTE,
  materials: Object.fromEntries(Object.keys(AGE1_COURT_PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const kind = String(params.kind), v = lookOf(ctx.seed), cell = Number(params.cell ?? -1), size = AGE1_COURT[kind as keyof typeof AGE1_COURT]?.w ?? 1;
    if (cell >= 0) return courtTile(kind, size > 1 ? cell : cell + v);
    return fromAlbum(shape.sides, (i) => i + v >= Number(params.count) ? [] : courtTile(kind, Number(params.from ?? 0) + i + v));
  },
};
