/**
 * The stores of age 6: ivory shells, round corners, lines of light. The racking: shelves of coloured boxes as high as the
 * house, the lifts that serve them, a robot arm on the roof. The cold store: panels of ice blue under frost, a round
 * door, a giant snowflake. The silos: numbered towers on a glazed hall, tied by a gallery and tubes.
 */
import { rock, rod } from "../../camp/camp.ts";
import { box, cyl, turned } from "../../drawing/hameauOutils.ts";
import { hash } from "../../harvest/trades/logWalls.ts";
import { turnPrim } from "../../../model/parts.ts";
import { roundel } from "../../houses/slimParts.ts";
import { bar } from "../../houses/slimParts.ts";
import type { RoofTile } from "../../houses/slimRoofs.ts";
import { around, at, bays, mass, type Primitive, sized, type StoreTrade } from "./goods.ts";

const SHELL = {
  shell6: "#dcd0b8", shell6B: "#cbbea4", shell6C: "#efe6d3", glass6: "#6cc3cc", glass6B: "#4fa7b4", glass6C: "#a5e3e6", pane6: "#24505c", lit6: "#ffdb8c", glow6: "#8ff5ee", amb6: "#ffb545", chr6: "#bccad0", chr6B: "#94a5ad", nav6: "#2b3a52", nav6B: "#3d5070",
  cop6: "#cf7a42", cor6: "#ea7253", min6: "#8ed0b6", och6: "#e2aa3a", och6B: "#c38d29", gre6: "#4b9570", gre6B: "#3a7a5a", azu6: "#4a8fd4", azu6B: "#3873b0", ice6: "#e2f5fa", ice6B: "#aeddea", ice6C: "#c9ebf3", frost: "#ffffff", vio6: "#8d6fd1",
};
/** A digit of seven bars on a face along N at y, `h` high. */
function digit(n: number, x: number, y: number, z: number, h: number, role = "nav6"): Primitive[] {
  const SEG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"][n], w = h * 0.55, t = h * 0.16;
  const seg: Record<string, [number, number, number, number]> = { a: [0, h - t, w, t], g: [0, (h - t) / 2, w, t], d: [0, 0, w, t], f: [-(w - t) / 2, h / 2, t, h / 2], b: [(w - t) / 2, h / 2, t, h / 2], e: [-(w - t) / 2, 0, t, h / 2], c: [(w - t) / 2, 0, t, h / 2] };
  return [...SEG].map((k) => box(role, seg[k][2], 0.03, seg[k][3], x + seg[k][0], y, z + seg[k][1]));
}
const DECK = 2.66;
/** The foot of every store of the age, the crown and the line of light of the two high ones. */
const shell = (t: RoofTile, foot: string, crown: string): Primitive[] => [...mass(t, foot, 0, 0.1, 0.05), ...mass(t, "glow6", 0.1, 0.125, 0.03), ...mass(t, "shell6C", DECK - 0.3, DECK - 0.02, 0.03), ...mass(t, crown, DECK - 0.22, DECK - 0.13, 0.045), ...mass(t, "glow6", DECK - 0.335, DECK - 0.3, 0.02)];
/** The way in for trucks: a frame of ivory with its line of light, a door that rolls, half open. */
const gate = (door: string, line: string, n: number): Primitive[] => [
  box("shell6C", 0.8, 0.44, 0.98, 0, -0.33, 0.1), box("glow6", 0.72, 0.03, 0.84, 0, -0.55, 0.1), box("nav6", 0.7, 0.05, 0.8, 0, -0.55, 0.1), box(door, 0.7, 0.07, 0.46, 0, -0.55, 0.44), ...[0, 1, 2, 3].map((i) => box(line, 0.7, 0.08, 0.02, 0, -0.55, 0.48 + i * 0.11)), ...digit(n, -0.2, -0.595, 0.6, 0.2, "shell6C"), ...[-1, 1].map((s) => box("och6", 0.05, 0.1, 0.8, s * 0.38, -0.55, 0.1)),
  box("shell6B", 0.8, 0.3, 0.08, 0, -0.62, 0), box("och6", 0.8, 0.03, 0.03, 0, -0.78, 0.05), ...[-0.3, 0.3].map((x) => box("amb6", 0.06, 0.04, 0.05, x, -0.56, 1.0)),
];

// ---------- the racking ----------
const BOX = ["cor6", "och6", "min6", "azu6", "shell6C", "cop6", "gre6", "och6"], LEVEL = 0.52;
const parcel = (x: number, y: number, z: number, w: number, d: number, h: number, role: string): Primitive[] => [box(role, w, d, h, x, y, z), box("shell6C", w * 0.14, d + 0.012, h + 0.006, x, y, z), box("nav6", w * 0.3, 0.014, h * 0.26, x + w * 0.29, y - d / 2 - 0.003, z + h * 0.12)];
function racks(cell: number, t: RoofTile): Primitive[] {
  return around(t, (l, r, s) => {
    const door = t.shape.sides[s] === "door", out: Primitive[] = [], cols = [-1, 0, 1].filter((c) => !(l && c < 0) && !(r && c > 0));
    const lift = !door && cols.length === 3 ? 0 : 9;
    for (const c of cols) {
      if (c === lift) continue;
      for (let j = door ? 2 : 0; j < 4; j++) {
        const h = hash(cell * 7 + c * 3 + s, j * 5 + cell), z = 0.2 + j * LEVEL, x = c / 3;
        if (h < 0.05) continue;
        if (h < 0.22) out.push(...[-0.075, 0.075].flatMap((d, i) => parcel(x + d, -0.4, z, 0.135, 0.18, 0.2 + (i % 2) * 0.06, BOX[Math.floor(h * 97 + i * 3 + j) % 8])));
        else out.push(...parcel(x, -0.4, z, 0.285, 0.2, 0.25 + h * 0.07, BOX[Math.floor(h * 131 + j) % 8]));
      }
    }
    // uprights of enamel, from foot to crown
    for (const x of [-0.5, -1 / 6, 1 / 6, 0.5]) if (!(l && x < -0.2) && !(r && x > 0.2)) out.push(box("och6", 0.045, 0.07, door && Math.abs(x) < 0.3 ? 1.28 : 2.2, x, -0.49, door && Math.abs(x) < 0.3 ? 1.1 : 0.14));
    if (lift === 0) {
      // the lift that serves the racks: its lit shaft, the carriage and its box
      const z = 0.5 + ((cell * 3 + s) % 3) * LEVEL;
      out.push(box("glass6C", 0.26, 0.03, 2.16, 0, -0.36, 0.18), ...[-0.12, 0.12].map((x) => box("chr6", 0.03, 0.05, 2.2, x, -0.5, 0.14)), box("glow6", 0.03, 0.02, 2.1, 0, -0.38, 0.2), box("nav6", 0.3, 0.2, 0.06, 0, -0.53, z), box("nav6", 0.3, 0.1, 0.05, 0, -0.53, z + 0.36), ...parcel(0, -0.55, z + 0.06, 0.22, 0.2, 0.22, "cor6"), box("amb6", 0.07, 0.05, 0.05, 0, -0.6, z + 0.36));
    }
    if (door) out.push(...at(gate("gre6", "gre6B", 6), r ? -0.08 : 0, 0, 0));
    return out;
  });
}
export const RACK6: StoreTrade = {
  kind: "rack6",
  roof: "deck6",
  palette: { ...SHELL },
  look: { base: "shell6B" },
  wall: () => [],
  top: (cell, t) => {
    const out: Primitive[] = [...shell(t, "och6B", "och6"), ...mass(t, "pane6", 0.12, DECK - 0.3, -0.24), ...[0, 1, 2, 3].flatMap((j) => mass(t, "shell6C", 0.15 + j * LEVEL, 0.195 + j * LEVEL, -0.01)), ...racks(cell, t)];
    // the round glass lift of an outer corner
    if (t.slopes.length === 2) {
      const [a, b] = [-0.26, -0.26], q = t.slopes.includes(0) && t.slopes.includes(3) ? 0 : 1;
      out.push(...[cyl("glass6", 0.215, DECK - 0.44, a, b, 0.12, 14), ...[0, 1, 2, 3].map((j) => cyl("shell6C", 0.235, 0.05, a, b, 0.15 + j * LEVEL, 14)), box("lit6", 0.2, 0.2, 0.24, a - 0.09, b - 0.09, 0.62 + (cell % 3) * LEVEL, Math.PI / 4), box("cor6", 0.22, 0.22, 0.05, a - 0.09, b - 0.09, 0.6 + (cell % 3) * LEVEL, Math.PI / 4)].map((p) => turnPrim(p, q)));
    }
    // the deck: panels that take the sun, a rail of light along the house
    if (cell > 3) out.push(...(cell === 7 ? [] : [box("nav6B", 0.8, 0.36, 0.05, 0, -0.16, DECK + 0.05), ...[-0.2, 0.0, 0.2].map((x) => box("azu6", 0.18, 0.32, 0.02, x * 1.32, -0.16, DECK + 0.1))]));
    else if (cell === 2 || cell === 3) out.push(cyl("shell6C", 0.17, 0.16, -0.1, -0.12, DECK + 0.05, 14), cyl("nav6", 0.13, 0.02, -0.1, -0.12, DECK + 0.21, 12));
    else out.push(...parcel(cell ? 0.14 : -0.14, -0.2, DECK + 0.05, 0.3, 0.26, 0.26, cell ? "azu6" : "min6"));
    return out;
  },
  tipAt: [0.5, 0.24],
  // the robot arm: it lifts a box over the roof
  tip: () => {
    const A = [-0.42, 0, 0.82] as [number, number, number], B = [0.2, 0, 1.42] as [number, number, number];
    return sized([
      cyl("nav6", 0.42, 0.08, 0, 0, 0, 18), cyl("glow6", 0.38, 0.03, 0, 0, 0.08, 18), cyl("shell6C", 0.33, 0.2, 0, 0, 0.1, 16, 0.24), cyl("och6", 0.22, 0.12, 0, 0, 0.3, 14),
      ...[-0.11, 0.11].map((y) => rod([0.02, y, 0.42], [A[0], y, A[2]], 0.09, 0.075, "cor6", 8)), rod([0.02, -0.19, 0.42], [0.02, 0.19, 0.42], 0.15, 0.15, "shell6C", 12), rod([A[0], -0.2, A[2]], [A[0], 0.2, A[2]], 0.14, 0.14, "shell6C", 12), rod(A, B, 0.105, 0.08, "cor6", 8), rod([B[0], -0.15, B[2]], [B[0], 0.15, B[2]], 0.12, 0.12, "shell6C", 12), ...[-0.205, 0.205].map((y) => rod([A[0], y - 0.01, A[2]], [A[0], y + 0.01, A[2]], 0.06, 0.06, "glow6", 10)),
      rod([B[0], 0, B[2]], [0.4, 0, 1.24], 0.07, 0.06, "nav6", 8), box("nav6", 0.44, 0.18, 0.07, 0.42, 0, 1.17), ...[-0.2, 0.2].map((x) => box("chr6", 0.045, 0.16, 0.24, 0.42 + x, 0, 0.95)), ...parcel(0.42, 0, 0.72, 0.36, 0.36, 0.36, "och6"),
    ], 0.95);
  },
};

// ---------- the cold store ----------
const fanAt = (x: number, z: number, r: number, y = -0.52): Primitive[] => [roundel("shell6C", 0.08, x, z, r, y, 16), roundel("nav6", 0.09, x, z, r * 0.8, y, 16), ...[0, 1, 2].map((i) => { const a = (i * Math.PI) / 3 + 0.3; return bar("ice6B", 0.1, [x - Math.cos(a) * r * 0.74, z - Math.sin(a) * r * 0.74], [x + Math.cos(a) * r * 0.74, z + Math.sin(a) * r * 0.74], r * 0.22, y); }), roundel("azu6", 0.13, x, z, r * 0.2, y, 8)];
const ice = (x: number, y: number, z: number, s: number): Primitive[] => [box("ice6B", s, s * 0.9, s * 0.9, x, y, z), box("frost", s * 0.8, s * 0.72, 0.02, x, y, z + s * 0.9)];
/** What waits behind the curtain of strips: ice, cans, boxes. */
function dock(i: number): Primitive[] {
  const out: Primitive[] = [box("shell6C", 0.78, 0.12, 0.84, 0, -0.46, 0.1), box("azu6", 0.7, 0.13, 0.76, 0, -0.465, 0.1), box("nav6", 0.6, 0.14, 0.68, 0, -0.47, 0.1), ...[-0.25, -0.15, -0.05, 0.05, 0.15, 0.25].map((x, j) => box(j % 2 ? "ice6C" : "ice6", 0.085, 0.03, 0.34 + ((j * 7) % 3) * 0.05, x, -0.555, 0.76 - 0.34 - ((j * 7) % 3) * 0.05 + 0.02)), box("glow6", 0.6, 0.03, 0.025, 0, -0.56, 0.79)];
  if (i % 3 === 0) out.push(...ice(-0.16, -0.62, 0.02, 0.26), ...ice(0.14, -0.64, 0.02, 0.23), ...ice(-0.03, -0.6, 0.26, 0.2));
  else if (i % 3 === 1) out.push(...[-0.2, 0, 0.2].flatMap((x, k) => [cyl("chr6", 0.095, 0.2, x, -0.63, 0.02, 12), cyl(["cor6", "gre6", "och6"][k], 0.098, 0.11, x, -0.63, 0.065, 12)]), ...[-0.1, 0.1].flatMap((x, k) => [cyl("chr6", 0.095, 0.2, x, -0.63, 0.22, 12), cyl(["och6", "cor6"][k], 0.098, 0.11, x, -0.63, 0.265, 12)]));
  else out.push(...parcel(-0.15, -0.62, 0.02, 0.28, 0.24, 0.26, "azu6"), ...parcel(0.17, -0.62, 0.02, 0.24, 0.24, 0.2, "min6"));
  return out;
}
export const COLD6: StoreTrade = {
  kind: "cold6",
  roof: "deck6",
  palette: { ...SHELL },
  look: { base: "ice6B" },
  wall: () => [],
  top: (cell, t, rng) => {
    const out: Primitive[] = [...shell(t, "azu6B", "azu6"), ...mass(t, "ice6", 0.12, DECK - 0.33, -0.02), ...mass(t, "azu6", 1.08, 1.16, 0.0), ...mass(t, "ice6B", 1.16, 1.2, 0.0)];
    out.push(...around(t, (l, r, s) => {
      const door = t.shape.sides[s] === "door", p: Primitive[] = [], a = l ? -0.1 : -0.5, b = r ? 0.1 : 0.5;
      // the joints of the panels, the frost that hangs from the crown
      for (let x = -0.5; x <= 0.501; x += 0.25) if (x >= a - 0.01 && x <= b + 0.01) p.push(box("ice6B", 0.025, 0.03, DECK - 0.45, x, -0.48, 0.12));
      for (let i = 0; i < 9; i++) { const x = -0.45 + i * 0.1125; if (x > a - 0.12 && x < b + 0.12) p.push(rod([x, -0.51, DECK - 0.3], [x, -0.51, DECK - 0.38 - hash(i + cell, s) * 0.2], 0.035, 0.004, "frost", 5)); }
      if (door) {
        // the thick round door of the vault, its wheel, the light all round
        p.push(box("shell6C", 0.9, 0.5, 0.98, 0, -0.26, 0.1), roundel("chr6B", 0.12, 0, 0.6, 0.47, -0.53, 20), roundel("glow6", 0.13, 0, 0.6, 0.42, -0.54, 20), roundel("azu6", 0.16, 0, 0.6, 0.385, -0.55, 18), roundel("ice6", 0.18, 0, 0.6, 0.3, -0.555, 18), ...[0, 1, 2].map((i) => { const u = (i * Math.PI) / 3 + 0.26; return bar("nav6", 0.03, [-Math.cos(u) * 0.24, 0.6 - Math.sin(u) * 0.24], [Math.cos(u) * 0.24, 0.6 + Math.sin(u) * 0.24], 0.045, -0.66); }), roundel("och6", 0.06, 0, 0.6, 0.085, -0.67, 10), ...Array.from({ length: 8 }, (_, i) => { const u = (i / 8) * Math.PI * 2 + 0.2; return roundel("shell6C", 0.05, Math.cos(u) * 0.345, 0.6 + Math.sin(u) * 0.345, 0.032, -0.63, 6); }), box("shell6B", 0.8, 0.26, 0.09, 0, -0.62, 0));
      }
      // the great fans over the dock
      if (!l && !r) p.push(...fanAt(-0.24, 1.72, 0.2), ...fanAt(0.24, 1.72, 0.2));
      else p.push(...fanAt(l ? 0.16 : -0.16, 1.72, 0.235));
      return p;
    }), ...bays(cell, t, rng, dock));
    // frost lies on the roof in drifts
    out.push(...mass(t, "ice6C", DECK + 0.03, DECK + 0.09, -0.02), ...mass(t, "frost", DECK + 0.08, DECK + 0.15, -0.1));
    if (cell === 4 || cell === 5 || cell === 2 || cell === 3) out.push(cyl("shell6C", 0.25, 0.2, 0, -0.05, DECK + 0.14, 16), cyl("nav6", 0.2, 0.02, 0, -0.05, DECK + 0.34, 14), ...[0, 1, 2].map((i) => box("ice6B", 0.38, 0.05, 0.02, 0, -0.05, DECK + 0.36, (i * Math.PI) / 3)));
    if (cell === 0 || cell === 1) out.push(rod([cell ? 0.2 : -0.2, -0.2, DECK + 0.1], [cell ? 0.2 : -0.2, -0.2, DECK + 0.5], 0.09, 0.09, "chr6", 10), cyl("azu6", 0.12, 0.05, cell ? 0.2 : -0.2, -0.2, DECK + 0.46, 10));
    return out;
  },
  tipAt: [0.5, 0.3],
  // the giant snowflake
  tip: () => {
    const Z = 0.92, R = 0.62, out: Primitive[] = [cyl("shell6C", 0.36, 0.14, 0, 0, 0.12, 16, 0.3), cyl("glow6", 0.29, 0.03, 0, 0, 0.26, 16), cyl("azu6B", 0.17, 0.14, 0, 0, 0.26, 12, 0.1)];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6, on = (r: number, d = 0, l = 0): [number, number] => [Math.cos(a) * r + Math.cos(a + d) * l, Z + Math.sin(a) * r + Math.sin(a + d) * l];
      out.push(bar("azu6", 0.16, on(0.05), on(R), 0.105), bar("frost", 0.2, on(0.12), on(R - 0.06), 0.036));
      for (const s of [-0.95, 0.95]) out.push(bar("azu6", 0.14, on(0.3), on(0.3, s, 0.24), 0.08), bar("azu6", 0.14, on(0.46), on(0.46, s, 0.14), 0.07));
    }
    return sized([...out, roundel("azu6B", 0.22, 0, Z, 0.14, 0, 6), roundel("glow6", 0.26, 0, Z, 0.08, 0, 6)], 0.98);
  },
};

// ---------- the silos ----------
const HALL = 1.18, TOPS = 2.95, RS = 0.445;
const TINT = ["och6", "shell6C", "gre6", "cor6", "shell6C", "och6", "min6", "azu6"], NUMBER = [1, 2, 4, 3, 5, 6, 7, 8];
function silo(cell: number, t: RoofTile): Primitive[] {
  const role = TINT[cell], pale = role === "shell6C", band = pale ? "och6" : "shell6C", out: Primitive[] = [
    cyl("shell6B", RS + 0.03, 0.1, 0, 0, HALL + 0.05, 18), cyl(role, RS, TOPS - HALL, 0, 0, HALL, 18), cyl(band, RS + 0.018, 0.07, 0, 0, HALL + 0.34, 18), cyl(band, RS + 0.018, 0.07, 0, 0, TOPS - 0.32, 18), cyl("glow6", RS + 0.012, 0.03, 0, 0, TOPS - 0.24, 18), cyl("shell6C", RS + 0.03, 0.08, 0, 0, TOPS, 18), { shape: "lathe", sides: 18, role: pale ? "shell6B" : role, pos: [0, 0, TOPS + 0.08], profile: [[RS, 0], [RS * 0.8, 0.13], [RS * 0.42, 0.22], [0, 0.24]] }, cyl("chr6", 0.12, 0.24, 0, 0, TOPS + 0.24, 10),
  ];
  // its number on each side seen from the street, a gauge that glows with what is left
  for (const s of around(t, (_l, _r, side) => [box(pale ? "nav6" : "shell6C", 0.34, 0.07, 0.46, 0, -RS + 0.0, HALL + 0.72), ...digit(NUMBER[cell], 0, -RS - 0.045, HALL + 0.79, 0.32, pale ? "shell6C" : "nav6"), box("nav6", 0.1, 0.05, 0.2, 0, -RS + 0.01, HALL + 0.46), box("glow6", 0.06, 0.055, 0.05 + ((cell + side) % 3) * 0.05, 0, -RS + 0.005, HALL + 0.48)])) out.push(s);
  return out;
}
export const SILO6: StoreTrade = {
  kind: "silo6",
  roof: "drum6",
  palette: { ...SHELL },
  look: { base: "shell6B" },
  wall: () => [],
  top: (cell, t) => {
    // the glazed hall under the towers
    const out: Primitive[] = [...mass(t, "och6B", 0, 0.1, 0.05), ...mass(t, "shell6", 0.1, 0.24, 0.0), ...mass(t, "pane6", 0.24, 0.86, -0.06), ...mass(t, "glass6B", 0.24, 0.84, -0.045), ...mass(t, "shell6C", 0.84, HALL - 0.02, 0.02), ...mass(t, "och6", 0.94, 1.02, 0.035), ...mass(t, "glow6", 0.82, 0.845, 0.0)];
    out.push(...around(t, (l, r, s) => {
      const p: Primitive[] = [], door = t.shape.sides[s] === "door";
      if (door) return at(gate("gre6", "gre6B", 9), r ? -0.08 : 0, 0, 0);
      for (let i = 0; i < 6; i++) { const x = -0.417 + i * 0.1667; if (!(l && x < -0.15) && !(r && x > 0.15) && Math.abs(x) > 0.2) p.push(box("shell6C", 0.03, 0.05, 0.62, x, -0.46, 0.24), box(i % 2 ? "lit6" : "glass6C", 0.1, 0.03, 0.58, x + (x < 0 ? 0.08 : -0.08), -0.455, 0.25)); }
      // the spout of the tower over a cart
      p.push(rod([0, -0.42, 0.98], [0, -0.64, 0.72], 0.1, 0.075, "och6", 10), rod([0, -0.64, 0.73], [0, -0.64, 0.6], 0.08, 0.08, "chr6", 10), rod([0, -0.64, 0.62], [0, -0.64, 0.4], 0.035, 0.05, ["glow6", "lit6", "vio6"][cell % 3], 7));
      p.push(box("nav6", 0.46, 0.26, 0.07, 0, -0.64, 0.08), box(["cor6", "azu6", "gre6"][cell % 3], 0.44, 0.26, 0.17, 0, -0.64, 0.15), box("shell6C", 0.47, 0.29, 0.03, 0, -0.64, 0.31), rock(["glow6", "lit6", "vio6"][cell % 3], 0, -0.64, 0.35, 0.18, 0.1, 0.09, () => 0.3 + cell * 0.05, 0.3, 0), ...[-0.15, 0.15].map((x) => rod([x, -0.79, 0.08], [x, -0.74, 0.08], 0.07, 0.07, "nav6B", 10)));
      return p;
    }), ...silo(cell, t));
    // the tubes from top to top, over the neighbours' edges
    t.shape.sides.forEach((side, s) => { if (side === "along") out.push(...[rod([0, 0, TOPS + 0.4], [0, -0.5, TOPS + 0.4], 0.085, 0.085, "glass6", 10), rod([0, -0.24, TOPS + 0.4], [0, -0.3, TOPS + 0.4], 0.105, 0.105, "och6", 10)].map((p) => turnPrim(p, s))); });
    out.push(cyl("shell6C", 0.15, 0.2, 0, 0, TOPS + 0.31, 12), cyl("och6", 0.17, 0.05, 0, 0, TOPS + 0.5, 12));
    return out;
  },
  tipAt: [0.5, 0.36],
  // the lift between the four towers, its great funnel full of crystals
  tip: () => {
    const z = TOPS - 1.23, out: Primitive[] = [cyl("glass6", 0.15, z + 0.75, 0, 0, 0, 12), ...[0.4, 0.9, 1.4, 1.9].map((h) => cyl("shell6C", 0.165, 0.05, 0, 0, h, 12)), { shape: "lathe", sides: 14, role: "och6", pos: [0, 0, z + 0.62], profile: [[0.15, 0], [0.18, 0.08], [0.41, 0.36], [0.42, 0.44], [0, 0.44]] }, cyl("shell6C", 0.44, 0.07, 0, 0, z + 1.02, 14), cyl("glow6", 0.445, 0.025, 0, 0, z + 0.98, 14)];
    for (const [x, y, h, r, a, role] of [[0, 0, 0.72, 0.17, 0, "glow6"], [0.22, -0.1, 0.48, 0.13, 0.35, "vio6"], [-0.2, -0.16, 0.5, 0.13, -0.3, "azu6"], [-0.16, 0.2, 0.46, 0.13, -0.3, "glow6"], [0.18, 0.2, 0.42, 0.12, 0.3, "azu6"], [0.02, -0.3, 0.34, 0.11, 0, "glass6C"], [-0.33, 0.03, 0.3, 0.1, -0.5, "vio6"], [0.36, 0.08, 0.28, 0.1, 0.5, "glass6C"]] as [number, number, number, number, number, string][]) {
      const b: [number, number, number] = [x * 0.8, y * 0.8, z + 1.04], m: [number, number, number] = [x * 0.8 + Math.sin(a) * h * 0.5, y * 0.92, z + 1.04 + h * 0.65], e: [number, number, number] = [x * 0.8 + Math.sin(a) * h * 0.75, y * 0.95, z + 1.04 + h];
      out.push(rod(b, m, r * 0.8, r, role, 6), rod(m, e, r, 0.004, role, 6));
    }
    return sized(turned(out, 0.2), 1);
  },
};
