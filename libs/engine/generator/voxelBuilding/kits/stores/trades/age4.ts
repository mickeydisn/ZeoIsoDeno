/**
 * The stores of age 4, of the stone city. The market hall: honey arcades two floors high, a roof of glass in green iron, a
 * cupola with golden scales. The great warehouse: four floors of dark brick, a column of loading doors under each hoist,
 * stepped gables, a crate hung in its gantry. The salt loft: low white walls full of salt under a roof twice their height.
 */
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, type Rng } from "../../drawing/hameauOutils.ts";
import { arch } from "../../crafts/trades/industry.ts";
import { turnPrim } from "../../../model/parts.ts";
import { bar, plate } from "../../houses/slimParts.ts";
import { ribs, type RoofTile } from "../../houses/slimRoofs.ts";
import { at, bays, boards, crate, ingots, type Primitive, roll, sackOf, sized, type StoreTrade, tiles } from "./goods.ts";

const T4 = 2.2;
/** Blocks in two tones over a wall, up to `top`. */
const blocks = (roles: string[], core: string, z0: number, top: number, rows: number, per = 3): Primitive[] => {
  const h = (top - z0) / rows, out: Primitive[] = [box(core, 1, 0.1, top - z0, 0, -0.42, z0)];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i <= per; i++) {
      const a = Math.max(-0.5, -0.5 + (i - (r % 2) / 2) / per), b = Math.min(0.5, -0.5 + (i + 1 - (r % 2) / 2) / per);
      if (b - a > 0.04) out.push(box(roles[(r * 2 + i * 3 + ((r * i) % 2)) % roles.length], b - a - 0.012, 0.04, h - 0.012, (a + b) / 2, -0.472, z0 + r * h));
    }
  }
  return out;
};
const quoin = (a: string, b: string, top: number): Primitive[] => [box(a, 0.17, 0.17, top, -0.48, -0.48, 0), ...Array.from({ length: Math.floor(top / 0.26) }, (_, i) => box(b, i % 2 ? 0.27 : 0.2, i % 2 ? 0.2 : 0.27, 0.14, -0.47, -0.47, 0.06 + i * 0.26))];
/** Four panes and more in a frame, facing N. */
const panes = (x: number, z: number, w: number, h: number, frame: string, glass: string, cols: number, y = -0.51): Primitive[] => [
  box(frame, w + 0.08, 0.06, h + 0.08, x, y + 0.01, z - 0.04), box(glass, w, 0.05, h, x, y - 0.005, z), ...Array.from({ length: cols - 1 }, (_, i) => box(frame, 0.022, 0.03, h, x - w / 2 + (w * (i + 1)) / cols, y - 0.03, z)), box(frame, w, 0.03, 0.022, x, y - 0.03, z + h * 0.6),
];

// ---------- the market hall ----------
const BOOK = ["bookR", "bookB", "bookG", "bookO", "bookV"], GLASS = ["glassR", "glassB", "glassGr", "glassY", "glassA"];
export const flask = (x: number, y: number, z: number, k: number, role: string): Primitive => ({ shape: "lathe", sides: 8, role, pos: [x, y, z], profile: [[0.055 * k, 0], [0.06 * k, 0.11 * k], [0.022 * k, 0.16 * k], [0.024 * k, 0.22 * k], [0, 0.22 * k]] });
const books = (x: number, y: number, z: number, n: number, s: number): Primitive[] => Array.from({ length: n }, (_, i) => [box(BOOK[(i + s) % 5], 0.24, 0.18, 0.05, x + ((i * 7) % 3 - 1) * 0.012, y, z + i * 0.055, (((i * 5) % 3) - 1) * 0.09), box("paperB", 0.225, 0.186, 0.03, x + ((i * 7) % 3 - 1) * 0.012, y, z + i * 0.055 + 0.01, (((i * 5) % 3) - 1) * 0.09)]).flat();
const reams = (x: number, y: number, z: number, s: number): Primitive[] => [-0.12, 0, 0.12].flatMap((d) => roll(x + d, y, z, 0.058, 0.26, "paperB", "paper")).concat([-0.06, 0.06].flatMap((d) => roll(x + d, y, z + 0.1, 0.058, 0.26, "paper", "paperB")), s ? roll(x, y, z + 0.2, 0.058, 0.26, "paperB", "paper") : []);
function stall4(i: number): Primitive[] {
  const [a, b] = [["ochreAwn", "cream4"], ["greenAwn", "cream4"], ["wineAwn", "cream4"], ["blueAwn", "cream4"]][i % 4];
  // the counter and what is on it, the shelves behind
  const out: Primitive[] = [box("cabinet", 0.72, 0.2, 0.3, 0, -0.6, 0), box("cabinetHi", 0.78, 0.25, 0.04, 0, -0.6, 0.3), box("cabinetHi", 0.6, 0.12, 0.03, 0, -0.5, 0.64)];
  const goods = [
    () => [...books(-0.22, -0.6, 0.34, 5, i), ...books(0.05, -0.6, 0.34, 3, i + 2), ...books(0.26, -0.6, 0.34, 4, i + 1), ...[-0.2, -0.12, -0.04, 0.04, 0.12, 0.2].map((x, j) => box(BOOK[(j + i) % 5], 0.06, 0.1, 0.17, x, -0.5, 0.67))],
    () => [...[-0.28, -0.14, 0, 0.14, 0.28].map((x, j) => flask(x, -0.6, 0.34, 1.35, GLASS[(j + i) % 5])), ...[-0.18, 0, 0.18].map((x, j) => flask(x, -0.5, 0.67, 1.0, GLASS[(j + 3) % 5]))],
    () => [...reams(-0.17, -0.6, 0.34, 1), ...reams(0.2, -0.6, 0.34, 0), ...[-0.15, 0.15].flatMap((x) => reams(x, -0.5, 0.67, 0))],
    () => [...[["sandY", -0.25], ["salt", 0], ["glassR", 0.25]].flatMap(([r, x]) => [cyl("cabinet", 0.1, 0.12, x as number, -0.6, 0.34, 9, 0.115), cyl(r as string, 0.105, 0.1, x as number, -0.6, 0.46, 9, 0.015)]), ...[-0.18, 0, 0.18].map((x, j) => flask(x, -0.5, 0.67, 1.0, GLASS[j]))],
  ][i % 4]();
  // the short striped awning
  const awn = Array.from({ length: 6 }, (_, j): Primitive[] => { const x = -0.35 + j * 0.14, r = j % 2 ? b : a; return [box(r, 0.141, 0.32, 0.03, x, -0.66, 0.92, 0, 0.5), box(r, 0.141, 0.025, 0.07, x, -0.805, 0.795)]; }).flat();
  return [...out, ...goods, ...awn];
}
export const MARKET: StoreTrade = {
  kind: "market",
  roof: "trade4",
  palette: {
    honey4: "#e6cf9c", honey4B: "#d9bf88", honey4C: "#efdcb0", honeyCore: "#b89c66", cream4: "#fbf1d8", cream4B: "#dccba4", verdI: "#4f9a80", verdIB: "#3b7a66", verdIC: "#79bea4", roofGlass: "#a9dcdf", roofGlassB: "#8fcbd2", roofGlassL: "#ffe2a0", lit4: "#ffc95c", pane4: "#4d7f8a",
    ochreAwn: "#dfa23a", greenAwn: "#3f8a68", wineAwn: "#a63c40", blueAwn: "#3f6fa0", cabinet: "#7a4d2e", cabinetHi: "#c08a50", bookR: "#b8402f", bookB: "#35608c", bookG: "#3f7d52", bookO: "#e0a032", bookV: "#7a4a86", paper: "#fffaea", paperB: "#e2d6b6",
    glassR: "#e0574a", glassB: "#3f86d0", glassGr: "#45b27c", glassY: "#f4c542", glassA: "#8fdad6", sandY: "#ecc766", salt: "#ffffff", goldA: "#eab93e", goldB: "#b8862a", goldC: "#ffe08a",
  },
  look: {
    base: "verdIB",
    // a course of copper at the eave and under the ridge, great panes between the iron bars
    cover: (t) => [...tiles(t, 4, 7, (u, k) => k === 0 ? "verdI" : k === 6 ? "verdIC" : k === 3 ? "verdI" : (u * 5 + k * 3) % 11 === 4 ? "roofGlassL" : (u + k) % 2 ? "roofGlass" : "roofGlassB", 0.035, 0.03), ...ribs(t, "verdIB", 2, 0.05, 0.06)],
    trim: { band: "cream4", gutter: "verdI", ridge: "verdIB", thick: 0.06 },
  },
  wall: (how) => [
    ...blocks(["honey4", "honey4B", "honey4C"], "honeyCore", 0, 1.5, 7),
    ...arch(0, 0, 0.76, 1.4, "cream4", -0.52, how === "door" ? "verdIB" : "wPit", 11),
    // the fanlight: warm glass between green bars
    rod([0, -0.532, 1.02], [0, -0.545, 1.02], 0.345, 0.345, "lit4", 16), box(how === "door" ? "verdIB" : "wPit", 0.72, 0.04, 0.36, 0, -0.54, 0.66), box("verdI", 0.76, 0.06, 0.05, 0, -0.55, 1.0), ...[0.5, 1, 1.5, 2, 2.5].map((a) => bar("verdI", 0.03, [0, 1.03], [Math.cos((a / 3) * Math.PI) * 0.34, 1.03 + Math.sin((a / 3) * Math.PI) * 0.33], 0.028, -0.56)),
    // the storey of iron and glass between its stone piers
    box("cream4", 1.02, 0.18, 0.09, 0, -0.47, 1.48), box("honeyCore", 1, 0.08, T4 - 1.55, 0, -0.42, 1.55), ...panes(0, 1.64, 0.74, 0.42, "verdI", "pane4", 5), box("cream4B", 0.2, 0.14, T4 - 1.55, 0.5, -0.46, 1.55), box("cream4B", 0.2, 0.14, T4 - 1.55, -0.5, -0.46, 1.55), box("cream4", 1.02, 0.16, 0.07, 0, -0.47, T4 - 0.06), ...[-0.5, 0.5].flatMap((x) => [box("cream4", 0.16, 0.13, 1.48, x, -0.5, 0), box("cream4B", 0.2, 0.17, 0.14, x, -0.5, 0)]),
    ...(how === "door" ? [box("verdI", 0.03, 0.04, 0.98, 0, -0.55, 0), ...[-0.18, 0.18].flatMap((x) => [box("verdI", 0.26, 0.03, 0.34, x, -0.55, 0.1), box("pane4", 0.24, 0.03, 0.4, x, -0.555, 0.52)]), box("goldA", 0.05, 0.05, 0.05, 0.07, -0.58, 0.46), box("cream4", 0.9, 0.24, 0.06, 0, -0.64, 0), box("cream4B", 0.8, 0.14, 0.06, 0, -0.6, 0.05)] : []),
  ],
  corner: () => quoin("cream4B", "cream4", T4),
  top: (cell, t, rng) => bays(cell, t, rng, stall4),
  tipAt: [0.5, 0.38],
  // the cupola and the golden scales
  tip: () => {
    const out: Primitive[] = [cyl("cream4", 0.5, 0.3, 0, 0, -0.26, 8), cyl("cream4B", 0.55, 0.06, 0, 0, 0.02, 8), cyl("lit4", 0.4, 0.34, 0, 0, 0.08, 8), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return box("verdI", 0.07, 0.07, 0.34, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.08, a); }), cyl("cream4", 0.5, 0.07, 0, 0, 0.42, 8), { shape: "lathe", sides: 8, role: "verdI", pos: [0, 0, 0.49], profile: [[0.48, 0], [0.42, 0.14], [0.26, 0.26], [0.09, 0.32], [0, 0.32]] }];
    const z = 0.78, h = z + 0.74;
    out.push(cyl("goldB", 0.13, 0.08, 0, 0, z, 8), rod([0, 0, z], [0, 0, h + 0.08], 0.055, 0.04, "goldA", 8), rock("goldC", 0, 0, h + 0.13, 0.085, 0.085, 0.085, () => 0.5, 0, 1), plate("goldA", 0.1, [[-0.6, h + 0.0], [-0.5, h + 0.08], [0, h + 0.03], [0.5, h - 0.03], [0.6, h - 0.1], [0.5, h - 0.11], [0, h - 0.06], [-0.5, h]]));
    for (const [x, top, load] of [[-0.54, h, "goldC"], [0.54, h - 0.09, "bookR"]] as const) {
      const p = top - 0.44;
      for (const [a, b] of [[-0.17, -0.1], [0.17, -0.1], [0, 0.19]]) out.push(rod([x, 0, top], [x + a, b, p + 0.05], 0.014, 0.014, "goldB", 4));
      out.push({ shape: "lathe", sides: 12, role: "goldA", pos: [x, 0, p], profile: [[0, 0], [0.12, 0.01], [0.21, 0.07], [0, 0.07]] });
      out.push(...(load === "goldC" ? [rock("goldC", x, 0, p + 0.1, 0.14, 0.14, 0.09, () => 0.4, 0.25, 0)] : [box("bookR", 0.2, 0.16, 0.05, x, 0, p + 0.07), box("bookB", 0.18, 0.15, 0.05, x, 0, p + 0.12, 0.3)]));
    }
    return sized(out, 0.82, -0.3);
  },
};

// ---------- the great warehouse ----------
const FLOORS = [0.86, 1.31, 1.76];
/** A loading door: its green leaves folded back on what the floor holds. */
const loading = (x: number, y: number, z: number, i: number, w = 0.26, h = 0.33): Primitive[] => [
  box("ochS", w + 0.08, 0.06, h + 0.07, x, y, z - 0.02), box(i % 4 === 3 ? "wareGreenB" : "wPit", w, 0.07, h, x, y - 0.003, z), ...[-1, 1].map((s) => box("wareGreen", w * 0.46, 0.035, h, x + s * w * 0.76, y - 0.035, z)), ...[-1, 1].flatMap((s) => [0.05, 0.24].map((d) => box("wareGreenB", w * 0.46, 0.02, 0.03, x + s * w * 0.76, y - 0.055, z + d))),
  ...(i % 4 === 0 ? crate(x, y - 0.03, z, 0.2, 0.1, 0.2) : i % 4 === 1 ? sackOf(x, y - 0.02, z, 0.62) : i % 4 === 2 ? [box("bookR", 0.2, 0.08, 0.08, x, y - 0.02, z), box("paperB", 0.2, 0.08, 0.08, x, y - 0.02, z + 0.085)] : []), box("ochS", w + 0.12, 0.12, 0.035, x, y - 0.03, z - 0.04),
];
function wareBay(i: number, _rng: Rng): Primitive[] {
  if (i % 4 === 0) return [...crate(-0.17, -0.58, 0, 0.3, 0.26, 0.28), ...crate(0.16, -0.56, 0, 0.26, 0.24, 0.24), ...crate(-0.08, -0.56, 0.29, 0.24, 0.22, 0.2)];
  if (i % 4 === 1) return [...boards(0, -0.56, 0.05, 6, 3, 0.09, 0.055, 0.34, ["steelA", "steelB"], "steelC"), ...ingots(0, -0.56, 0.26, 3, "steelA", "steelC", 1.1), ...[-0.2, 0.2].map((x) => box("crateB", 0.07, 0.36, 0.05, x, -0.56, 0))];
  if (i % 4 === 2) return [...sackOf(-0.2, -0.58, 0, 0.95), ...sackOf(0.06, -0.6, 0, 0.9), ...sackOf(0.24, -0.54, 0, 0.9), ...sackOf(-0.06, -0.54, 0.31, 0.85)];
  return [-0.18, 0.02, 0.22].flatMap((x, k) => roll(x, -0.56, 0, 0.1, 0.32, "paperB", k % 2 ? "paper" : "ochS")).concat([-0.08, 0.12].flatMap((x) => roll(x, -0.56, 0.17, 0.1, 0.32, "paper", "paperB")));
}
export const WARE: StoreTrade = {
  kind: "ware",
  roof: "trade4",
  palette: {
    brick4: "#8c4f42", brick4B: "#7a4238", brick4C: "#a05f4e", brick4D: "#5b2f2a", ochS: "#e3b566", ochSB: "#c2934a", wareGreen: "#3f8068", wareGreenB: "#2b5c4b", slate4: "#464b5a", slate4B: "#3a3f4d", slate4C: "#586072", slate4D: "#262a35",
    crateA: "#d7a463", crateB: "#8f5f30", jute: "#dcc798", juteB: "#a98a58", steelA: "#8fa3b3", steelB: "#768a9b", steelC: "#c3d2dc", paper: "#fffaea", paperB: "#e2d6b6", ironK: "#2c3036", lit4: "#ffc95c", pane4: "#4d7f8a", bookR: "#b8402f",
  },
  end: "gable",
  look: {
    base: "slate4D", cover: (t) => tiles(t, 6, 8, (u, k) => ["slate4", "slate4B", "slate4C", "slate4"][(u * 3 + k * 2 + ((u * k) % 3)) % 4]), trim: { band: "ochS", gutter: "ironK", ridge: "ochSB", thick: 0.05 }, gable: { role: "brick4" },
  },
  wall: (how) => [
    ...blocks(["ochSB", "ochS"], "ochSB", 0, 0.24, 1, 2), ...blocks(["brick4", "brick4B", "brick4"], "brick4D", 0.24, T4, 11, 3),
    ...arch(0, 0, 0.62, 0.74, "ochS", -0.53, how === "door" ? "wareGreen" : "wPit", 8), box("ochS", 1.02, 0.14, 0.06, 0, -0.46, 0.8), box("ochSB", 1.02, 0.1, 0.035, 0, -0.46, 1.7), ...[-0.5, 0.5].map((x) => box("brick4C", 0.12, 0.12, T4 - 0.24, x, -0.5, 0.24)),
    ...(how === "door" ? [box("wareGreenB", 0.03, 0.03, 0.72, 0, -0.55, 0), ...[0.12, 0.42].map((z) => box("ironK", 0.54, 0.025, 0.045, 0, -0.55, z)), box("ochS", 0.72, 0.2, 0.06, 0, -0.62, 0)] : []),
    ...FLOORS.slice(0, 3).flatMap((z, i) => loading(0, -0.51, z + 0.04, i + (how === "door" ? 1 : 0))), ...[FLOORS[0], FLOORS[2]].flatMap((z, j) => [-0.38, 0.38].flatMap((x): Primitive[] => [box("ochS", 0.1, 0.05, 0.25, x, -0.5, z + 0.08), box(j === 1 && x > 0 ? "lit4" : "pane4", 0.065, 0.055, 0.19, x, -0.505, z + 0.11)])),
  ],
  corner: () => [box("brick4C", 0.2, 0.2, T4, -0.48, -0.48, 0), ...[0, 0.8, 1.68].map((z) => box("ochS", 0.25, 0.25, 0.1, -0.48, -0.48, z))],
  top: (cell, t, rng) => {
    const out = bays(cell, t, rng, (i) => wareBay(i, rng));
    // over a straight wall, the hoist's gablet and its load on the way up
    if (cell === 4 || cell === 5) out.push(...hoist(cell));
    return out;
  },
  front: (tail) => {
    const y = -0.56, out: Primitive[] = [];
    for (const [w, z0, z1] of [[1.1, 2.2, 2.62], [0.86, 2.62, 2.92], [0.6, 2.92, 3.22], [0.32, 3.22, 3.48]]) out.push(box("brick4", 2 * w, 0.2, z1 - z0, 0, y, z0), box("ochS", 2 * w + 0.08, 0.28, 0.07, 0, y, z1 - 0.02));
    const f = y - 0.1;
    out.push(...loading(0, f, 2.36, tail ? 3 : 0, 0.34, 0.4), ...loading(0, f, 2.92, tail ? 3 : 1, 0.26, 0.3).slice(0, 2));
    for (const x of [-0.72, 0.72]) out.push(box("ochS", 0.24, 0.07, 0.34, x, f, 2.32), box(x < 0 ? "lit4" : "pane4", 0.17, 0.08, 0.27, x, f, 2.35), box("ochS", 0.02, 0.09, 0.27, x, f, 2.35));
    out.push(box("ironK", 0.09, 0.4, 0.09, 0, f - 0.14, 3.3));
    if (!tail) out.push(box("wRope", 0.026, 0.026, 1.1, 0, f - 0.21, 2.2), box("crateA", 0.28, 0.24, 0.26, 0, f - 0.21, 1.94), box("crateB", 0.29, 0.25, 0.045, 0, f - 0.21, 1.94), box("crateB", 0.29, 0.25, 0.045, 0, f - 0.21, 2.16), box("crateB", 0.045, 0.25, 0.26, 0, f - 0.21, 1.94));
    return out;
  },
  tipAt: [0.5, 0.14],
  // the gantry astride the ridge, its great block, the crate on its hook
  tip: () => {
    const h = 1.42, out: Primitive[] = [];
    for (const x of [-0.46, 0.46]) out.push(rod([x, -0.36, -0.36], [x, 0, h], 0.055, 0.05, "ironK", 5), rod([x, 0.36, -0.36], [x, 0, h], 0.055, 0.05, "ironK", 5), box("ochS", 0.1, 0.34, 0.07, x, 0, 0.55));
    out.push(box("ochS", 1.24, 0.17, 0.15, 0, 0, h - 0.04), ...[-0.62, 0.62].map((x) => box("ironK", 0.05, 0.21, 0.19, x, 0, h - 0.06)));
    out.push(box("ironK", 0.24, 0.24, 0.09, 0, 0, h - 0.12), rod([0, -0.09, h - 0.24], [0, 0.09, h - 0.24], 0.13, 0.13, "ochSB", 12), rod([0, -0.1, h - 0.24], [0, 0.1, h - 0.24], 0.05, 0.05, "ironK", 8), box("ironK", 0.05, 0.05, 0.22, 0, 0, h - 0.55));
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(rod([0, 0, h - 0.52], [a * 0.26, b * 0.24, h - 0.74], 0.018, 0.018, "wRope", 4));
    out.push(...crate(0, 0, h - 1.27, 0.58, 0.54, 0.52), ...[-1, 1].map((s) => bar("crateB", 0.03, [-0.22, h - 1.17], [0.22, h - 0.84], 0.07, s * 0.28)), ...[-1, 1].map((s) => turnPrim(bar("crateB", 0.03, [-0.2, h - 1.17], [0.2, h - 0.84], 0.07, s * 0.3), 1)));
    return sized(out, 0.95);
  },
};
function hoist(cell: number): Primitive[] {
  const y = -0.5, z = 2.3, w = 0.27, h = 0.42, k = 1;
  const out: Primitive[] = [box("brick4", 2 * w, 0.6, h, 0, y + 0.3, z), ...loading(0, y, z + 0.05, cell === 4 ? 1 : 2, 0.26, 0.32), { shape: "hull", role: "brick4", pos: [0, 0, z + h], planes: [[k, 0, 1, 0.27], [-k, 0, 1, 0.27], [0, 1, 0, y + 0.8], [0, -1, 0, -y], [0, 0, -1, 0]] }];
  for (const s of [-1, 1]) out.push({ shape: "hull", role: s < 0 ? "slate4C" : "slate4B", pos: [0, 0, z + h], planes: [[s * k, 0, 1, 0.34], [-s * k, 0, -1, -0.26], [-s, 0, 0, 0], [s, 0, 0, w + 0.07], [0, 1, 0, y + 0.9], [0, -1, 0, -y + 0.08]] });
  const l = cell === 4 ? 1.36 : 1.0;
  return [...out, box("ironK", 0.08, 0.36, 0.08, 0, y - 0.12, z + h + 0.06), box("wRope", 0.022, 0.022, l, 0, y - 0.25, z + h + 0.06 - l), ...crate(0, y - 0.25, z + h + 0.06 - l - 0.2, 0.22, 0.2, 0.2)];
}

// ---------- the salt loft ----------
const SLOPE = 1.9, LOW = 1.06;
/** A hatch in the great roof on side N, `d` in from the eave: a small sloping lid, salt behind its blue shutter. */
const hatchAt = (d: number, u: number, open: boolean): Primitive[] => {
  const y = -0.56 + d, z = 1.22 + SLOPE * d - 0.03;
  return [
    box("saltWall", 0.24, 0.2, 0.27, u, y + 0.07, z), box(open ? "saltW" : "saltBlue", 0.17, 0.03, 0.17, u, y - 0.03, z + 0.05), box("saltBlueB", 0.17, 0.035, 0.022, u, y - 0.033, z + 0.12),
    { shape: "hull", role: "roofRB", planes: [[1, 0, 0, u + 0.17], [-1, 0, 0, 0.17 - u], [0, -0.55, 1, -0.55 * (y - 0.1) + z + 0.265], [0, 0.55, -1, 0.55 * (y - 0.1) - z - 0.215], [0, -1, 0, 0.1 - y], [0, 1, 0, y + 0.26]] },
  ];
};
function roofHatches(cell: number, t: RoofTile): Primitive[] {
  if (cell === 7) return [];
  const corner = t.slopes.length === 2;
  return t.slopes.flatMap((s, j) => {
    const rows: [number, number, boolean][] = corner ? [[0.2, 0.05, !j]] : [[0.2, -0.25, true], [0.2, 0.25, false], [0.5, 0, cell % 2 === 0], [0.78, -0.25, false], [0.78, 0.25, cell % 2 === 1]];
    return rows.flatMap(([d, u, o]) => hatchAt(d, corner ? (s === 3 ? -u - 0.12 : u + 0.12) : u, o).map((p) => turnPrim(p, s)));
  });
}
const heapN = (x: number, y: number, z: number, r: number, h: number, role = "saltW"): Primitive => ({ shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[r, 0], [r * 0.74, h * 0.34], [r * 0.36, h * 0.8], [r * 0.12, h * 0.98], [0, h]] });
export const SALT: StoreTrade = {
  kind: "salt",
  roof: "salt4",
  palette: {
    saltW: "#ffffff", saltS: "#e4eef2", saltWall: "#f3ead6", saltWallB: "#e4d8bc", saltStone: "#cbbd9d", saltBlue: "#3f79a8", saltBlueB: "#2c587d", roofR: "#b9593a", roofRB: "#a24a2f", roofRC: "#cc6d49", roofRD: "#6f3022", oak4: "#6b4630", shovel: "#a97445", ironK: "#2c3036", steelC: "#c3d2dc", jute: "#dcc798", juteB: "#a98a58",
  },
  end: "gable",
  look: {
    base: "roofRD", cover: (t) => tiles(t, 6, 14, (u, k) => k === 0 ? "roofRB" : ["roofR", "roofRC", "roofRB", "roofR", "roofR"][(u * 3 + k * 2 + ((u * k) % 4)) % 5]), trim: { band: "saltBlue", gutter: "saltBlueB", ridge: "roofRD", thick: 0.05 }, gable: { role: "saltWall" },
  },
  wall: (how) => [
    ...blocks(["saltWall", "saltWallB", "saltWall"], "saltStone", 0, LOW, 5), box("saltStone", 1, 0.14, 0.12, 0, -0.46, 0), ...arch(0, 0, 0.7, 0.92, "saltStone", -0.52, how === "door" ? "saltBlue" : "wPit", 9), ...[-0.5, 0.5].map((x) => box("saltStone", 0.13, 0.13, LOW, x, -0.49, 0)),
    ...(how === "door" ? [box("saltBlueB", 0.03, 0.03, 0.9, 0, -0.545, 0), ...[0.15, 0.5].flatMap((z) => [-0.17, 0.17].map((x) => box("saltBlueB", 0.28, 0.025, 0.05, x, -0.545, z))), bar("saltBlueB", 0.025, [-0.3, 0.2], [-0.04, 0.5], 0.04, -0.545), bar("saltBlueB", 0.025, [0.04, 0.5], [0.3, 0.2], 0.04, -0.545), box("saltStone", 0.78, 0.22, 0.05, 0, -0.62, 0)] : []),
  ],
  corner: () => quoin("saltStone", "saltWallB", LOW),
  top: (cell, t, rng) => [
    ...bays(cell, t, rng, (i) => [
      // the salt runs out of the arch
      ...[[0, -0.46, 0.34, 0.56], [-0.15, -0.55, 0.22, 0.3], [0.14, -0.57, 0.23, 0.26], [0, -0.66, 0.19, 0.17]].map(([x, y, r, h], k) => heapN(x, y, 0, r, h, k % 2 ? "saltS" : "saltW")),
      ...(i % 2 ? [rod([0.22, -0.6, 0.14], [0.12, -0.52, 0.72], 0.018, 0.018, "shovel", 5), box("steelC", 0.13, 0.03, 0.15, 0.24, -0.61, 0.05, 0, -0.1)] : [...sackOf(0.28, -0.72, 0, 0.72, "jute", "saltW")]),
    ]),
    ...roofHatches(cell, t),
  ],
  front: (tail) => {
    // the great white gable: three floors of blue hatches, the salt behind; its raking coping
    const y = -0.55, z = 1.22, out: Primitive[] = [];
    const g = (role: string, grow: number, d: number): Primitive => ({ shape: "hull", role, planes: [[SLOPE, 0, 1, z + SLOPE * 1.06 + grow], [-SLOPE, 0, 1, z + SLOPE * 1.06 + grow], [0, 1, 0, y + 0.06], [0, -1, 0, -y + d], [0, 0, -1, -z + 0.1]] });
    out.push(g("saltBlueB", 0.16, 0.04), g("saltWall", 0.0, 0.075));
    const f = y - 0.08;
    for (const [h, xs] of [[1.32, [-0.5, 0, 0.5]], [1.86, [-0.25, 0.25]], [2.4, [0]]] as [number, number[]][]) {
      out.push(box("saltBlue", 2 * (1.06 - (h - 0.07 - z) / SLOPE) - 0.06, 0.05, 0.05, 0, f, h - 0.07));
      xs.forEach((x, i) => {
        const open = !tail && (i + xs.length) % 2 === 1;
        out.push(box("saltStone", 0.3, 0.06, 0.38, x, f, h), box(open ? "wPit" : "saltBlue", 0.23, 0.065, 0.32, x, f - 0.004, h + 0.02), ...(open ? [box("saltW", 0.23, 0.08, 0.17, x, f - 0.005, h + 0.02), ...[-1, 1].map((s) => box("saltBlue", 0.1, 0.04, 0.32, x + s * 0.18, f - 0.03, h + 0.02))] : [box("saltBlueB", 0.24, 0.075, 0.03, x, f - 0.005, h + 0.08), box("saltBlueB", 0.24, 0.075, 0.03, x, f - 0.005, h + 0.24)]));
      });
    }
    if (!tail) out.push(box("oak4", 0.09, 0.4, 0.09, 0, f - 0.15, 2.88), box("wRope", 0.024, 0.024, 0.86, 0, f - 0.28, 2.04), box("jute", 0.22, 0.18, 0.24, 0, f - 0.28, 1.8), box("saltW", 0.18, 0.15, 0.05, 0, f - 0.28, 2.03));
    return out;
  },
  tipAt: [0.5, 0.14],
  // a mountain of salt on the ridge, the shovel stuck in it
  tip: () => sized(at([
    box("oak4", 1.0, 0.94, 0.09, 0, 0, -0.3), box("saltWall", 0.7, 0.86, 0.5, 0, 0, -0.8), ...[-1, 1].flatMap((s) => [box("shovel", 1.04, 0.06, 0.2, 0, s * 0.47, -0.27), box("shovel", 0.06, 0.98, 0.2, s * 0.5, 0, -0.27)]),
    heapN(0, 0, -0.2, 0.5, 0.86), heapN(0.22, -0.16, -0.2, 0.28, 0.42, "saltS"), heapN(-0.24, 0.14, -0.2, 0.26, 0.4, "saltS"),
    rod([0.08, -0.12, 0.3], [0.36, -0.36, 1.1], 0.034, 0.03, "shovel", 6), rod([0.29, -0.42, 1.1], [0.43, -0.3, 1.1], 0.034, 0.034, "shovel", 6), 
  ], 0, 0, 0.18), 0.82),
};
