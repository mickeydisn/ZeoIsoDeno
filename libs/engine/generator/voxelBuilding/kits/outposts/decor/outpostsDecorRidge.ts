/** The work, courts and yards of the ridge shepherds, about the middle of their tiles, fronts to -y. Pure. */
import { box, cyl, flat, moved, type Primitive, rod, type Rng, turned, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dot, face, type P, patch, range } from "../cut/outpostsCutShell.ts";
import { bale, drywall, haystack, hung, rack, RG_STONES, sheep, stone, wheelOfCheese } from "../cut/outpostsCutRidge.ts";
import type { Decor } from "../outpostsDecor.ts";

const soil = (w: number, h: number, rng: Rng): P => [...patch("rgSoil", w, h, rng), ...range(w * h * 8).map((i) => flat(i % 3 ? "rgSoilB" : "rgSoilC", 0.06 + rng() * 0.11, 0.014 + i * 0.00008, 0.003, 8, (rng() - 0.5) * (w - 0.4), (rng() - 0.5) * (h - 0.4)))];
const side = (x: number, y: number, len: number, h?: number): P => moved(turned(drywall(-len / 2, len / 2, 0, h), Math.PI / 2), x, y);
const trough = (x: number, y: number, len: number): P => [box("rgWood", len, 0.22, 0.14, x, y, 0.06), box("water", len - 0.08, 0.15, 0.012, x, y, 0.2), ...[-1, 1].map((k) => box("rgStone", 0.08, 0.24, 0.08, x + k * (len / 2 - 0.1), y, 0))];
const sack = (x: number, y: number, z = 0): P => [dot("rgWool", x, y, z + 0.13, 0.13, 0.15), cyl("rgWood", 0.045, 0.05, x, y, z + 0.25, 7, 0.03)];

/** The stone windmill: a round tower, its turf cap and four great sails to the front. */
const mill = (rng: Rng): P => {
  const out: P = [...soil(3, 3, rng), cyl("rgStone", 0.95, 0.24, 0, 0.15, 0, 14), cyl("rgStoneB", 0.8, 2.0, 0, 0.15, 0.2, 14, 0.56)];
  for (let j = 0; j < 8; j++) {
    const r = 0.8 - j * 0.03;
    out.push(...range(9).map((i) => { const a = i / 9 * Math.PI * 2 + j * 0.37; return stone(Math.cos(a) * r, 0.15 + Math.sin(a) * r, 0.34 + j * 0.24, 0.11, 0.11, 0.075, i + j); }));
  }
  out.push(cyl("rgWood", 0.66, 0.11, 0, 0.15, 2.18, 14), ...cone(["rgTurf", "rgTurfB", "rgTurfC"], 0, 0.15, 2.28, 0.76, 0.8, 12, "rgWood"), box("dark", 0.34, 0.1, 0.56, 0, -0.64, 0.2), box("rgDoor", 0.27, 0.05, 0.5, 0, -0.69, 0.2), box("rgStoneC", 0.52, 0.16, 0.12, 0, -0.66, 0.76), box("flameB", 0.16, 0.05, 0.2, 0, -0.55, 1.3));
  const y = -0.9, z = 2.02;
  out.push(rod([0, -0.35, z], [0, y - 0.1, z], 0.1, 0.1, "rgWood", 8), dot("rgStoneC", 0, y - 0.12, z, 0.11));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), at = (d: number, w: number, o = 0): Vec3 => [c * d - s * w, y - o, z + s * d + c * w];
    out.push(rod(at(0, 0), at(1.65, 0), 0.045, 0.035, "rgWood", 5), ...face("rgSail", [at(0.34, 0.03, 0.02), at(1.62, 0.03, 0.02), at(1.62, 0.42, 0.02), at(0.34, 0.42, 0.02)], 0.03), ...face("rgSail", [at(0.34, 0.42, 0.03), at(1.62, 0.42, 0.03), at(1.62, 0.03, 0.03), at(0.34, 0.03, 0.03)], 0.02),
      ...range(5).map((i) => rod(at(0.34 + i * 0.32, 0, 0.06), at(0.34 + i * 0.32, 0.44, 0.06), 0.018, 0.018, "rgWood", 4)), rod(at(0.34, 0.44, 0.06), at(1.62, 0.44, 0.06), 0.018, 0.018, "rgWood", 4));
  }
  out.push(...[[-1.2, -0.9], [-0.95, -1.15], [-1.18, -1.2], [1.2, 0.9]].flatMap(([a, b]) => sack(a, b)), cyl("rgStoneC", 0.3, 0.12, 1.05, -0.85, 0, 12), cyl("dark", 0.06, 0.02, 1.05, -0.85, 0.12, 8), cyl("rgStone", 0.26, 0.1, 1.2, -1.2, 0, 12), ...side(-1.38, 0.55, 1.5), ...side(1.38, -0.05, 1.2), ...drywall(-1.35, 0.6, 1.36));
  return out;
};

/** The great fold: dry-stone rings, the flock, a shelter of turf at the back. */
const greatFold = (rng: Rng): P => {
  const out: P = [...soil(3, 3, rng), ...drywall(-1.38, 1.38, 1.36, 0.4), ...side(-1.38, 0, 2.7, 0.4), ...side(1.38, 0, 2.7, 0.4), ...drywall(-1.38, -0.35, -1.36), ...drywall(0.35, 1.38, -1.36), ...side(0.3, -0.75, 1.1, 0.26)];
  for (const x of [-1.15, -0.2]) out.push(...[0.5, 1.2].map((y) => box("rgWood", 0.09, 0.09, y < 1 ? 0.52 : 0.72, x, y, 0)));
  for (let i = 0; i < 6; i++) out.push(...face(["rgTurf", "rgTurfB", "rgTurfC"][i % 3], [[-1.28 + i * 0.21, 1.34, 0.8], [-1.07 + i * 0.21, 1.34, 0.8], [-1.07 + i * 0.21, 0.36, 0.52], [-1.28 + i * 0.21, 0.36, 0.52]], 0.07));
  for (const [x, y, a] of [[-0.85, -0.25, 0.3], [-0.35, -0.8, 1.9], [-0.95, -0.95, -0.5], [-0.2, 0.05, 3.4], [0.75, -0.35, 2.4], [0.95, -0.95, 0.8], [0.8, 0.45, -1.4], [-0.6, 0.6, -1.6], [0.2, 0.75, 0.4]]) out.push(...sheep(x, y, a));
  out.push(...trough(0.8, 0.95, 0.8), ...haystack(0.45, 1.05, 0.2, 0.42), ...[-0.3, 0.3].map((x) => rod([x, -1.36, 0], [x, -1.36, 0.62], 0.05, 0.045, "rgWood", 6)));
  return out;
};

/** Three hay stacks, a rail of drying grass, the forks. */
const hay = (rng: Rng): P => [...soil(2, 2, rng), ...haystack(-0.42, 0.38, 0.4, 1.0), ...haystack(0.48, 0.42, 0.32, 0.75), ...haystack(0.44, -0.4, 0.27, 0.55),
  ...hung(-0.42, -0.6, 0.8, ["rgHay", "rgHayB", "rgHay", "rgHayB"], 0.56), rod([-0.02, -0.35, 0], [0.1, -0.2, 0.7], 0.018, 0.018, "rgWood", 4), ...[-0.05, 0.05].map((d) => rod([0.1, -0.2, 0.68], [0.12 + d, -0.17, 0.86], 0.012, 0.008, "iron", 4)),
  ...range(14).map(() => flat("rgHay", 0.05 + rng() * 0.08, 0.03 + rng() * 0.01, 0.006, 6, (rng() - 0.5) * 1.6, (rng() - 0.5) * 1.6))];

/** A loom under its turf lean-to, baskets of yarn. */
const looms = (rng: Rng): P => {
  const out: P = [...soil(2, 2, rng), ...drywall(-0.95, 0.95, 0.85, 0.5)];
  for (const x of [-0.8, 0.8]) out.push(box("rgWood", 0.09, 0.09, 0.95, x, 0.72, 0), box("rgWood", 0.09, 0.09, 0.78, x, 0.0, 0));
  for (let i = 0; i < 7; i++) out.push(...face(["rgSlate", "rgSlateB"][i % 2], [[-0.93 + i * 0.266, 0.9, 1.06], [-0.664 + i * 0.266, 0.9, 1.06], [-0.664 + i * 0.266, -0.1, 0.8], [-0.93 + i * 0.266, -0.1, 0.8]], 0.05));
  for (const x of [-0.42, 0.42]) {
    out.push(...[-0.3, 0.3].flatMap((d) => [box("rgWood", 0.055, 0.055, 0.68, x + d, -0.35, 0)]), box("rgWood", 0.68, 0.07, 0.06, x, -0.35, 0.66), box("rgWood", 0.68, 0.07, 0.06, x, -0.35, 0.12),
      ...range(8).map((i) => box("rgWool", 0.016, 0.012, 0.5, x - 0.23 + i * 0.066, -0.35, 0.17)), ...range(3).map((i) => box(x < 0 ? (i % 2 ? "rgWoolB" : "rgDye") : (i % 2 ? "rgWool" : "rgDyeB"), 0.56, 0.03, 0.075, x, -0.355, 0.17 + i * 0.08)));
  }
  out.push(...[[-0.65, -0.75, "rgDye"], [-0.3, -0.8, "rgWool"], [0.35, -0.75, "rgDyeB"], [0.7, -0.7, "rgHay"]].flatMap(([x, y, r]) => [cyl("rgWood", 0.11, 0.13, x as number, y as number, 0, 9, 0.14), ...range(3).map((i) => dot(r as string, (x as number) + (i - 1) * 0.07, y as number, 0.15 + (i === 1 ? 0.04 : 0), 0.07))]));
  return out;
};

/** The well: a stone ring under a small slate roof, its troughs. */
const well = (rng: Rng): P => [...soil(2, 2, rng), cyl("rgStone", 0.56, 0.05, -0.15, 0.1, 0, 14), cyl("rgStoneB", 0.4, 0.34, -0.15, 0.1, 0.04, 12), cyl("rgStoneC", 0.44, 0.07, -0.15, 0.1, 0.38, 12), cyl("dark", 0.31, 0.012, -0.15, 0.1, 0.45, 12), cyl("water", 0.26, 0.012, -0.15, 0.1, 0.455, 12),
  ...[-0.55, 0.25].map((x) => box("rgWood", 0.09, 0.09, 1.0, x, 0.1, 0.2)), ...cone(["rgSlate", "rgSlateB"], -0.15, 0.1, 1.2, 0.62, 0.5, 8, "rgStoneC"), rod([-0.55, 0.1, 0.92], [0.25, 0.1, 0.92], 0.035, 0.035, "rgWood", 6),
  rod([-0.15, 0.1, 0.9], [-0.15, 0.1, 0.66], 0.008, 0.008, "rgWool", 4), cyl("rgWood", 0.09, 0.14, -0.15, 0.1, 0.52, 8, 0.11),
  ...trough(0.35, -0.62, 0.8), ...moved(turned(trough(0, 0, 0.6), Math.PI / 2), 0.72, 0.2), ...sheep(0.35, -0.9, 1.57), ...sheep(-0.55, -0.68, 0.5), ...drywall(-0.95, 0.95, 0.86, 0.3)];

/** Racks of cheese in the open air, the press and the milk churns. */
const cheeses = (rng: Rng): P => [...soil(2, 2, rng), ...rack(-0.42, 0.5, 0.82), ...rack(0.48, 0.5, 0.72), ...rack(-0.62, -0.05, 0.56),
  box("rgStone", 0.42, 0.42, 0.12, 0.45, -0.3, 0), ...wheelOfCheese(0.45, -0.3, 0.12, 0.18), box("rgWood", 0.34, 0.34, 0.06, 0.45, -0.3, 0.21), rod([0.45, -0.3, 0.27], [0.45, -0.3, 0.62], 0.03, 0.03, "iron", 6), rod([0.27, -0.3, 0.58], [0.63, -0.3, 0.58], 0.022, 0.022, "rgWood", 5),
  ...[[-0.45, -0.62], [-0.2, -0.7], [-0.68, -0.68]].flatMap(([x, y]) => [cyl("rgStoneC", 0.1, 0.22, x, y, 0, 9, 0.085), cyl("iron", 0.06, 0.08, x, y, 0.22, 9), cyl("iron", 0.075, 0.025, x, y, 0.3, 9)]), ...wheelOfCheese(0.7, -0.72, 0, 0.15), ...wheelOfCheese(0.7, -0.72, 0.08, 0.13), ...wheelOfCheese(0.4, -0.78, 0, 0.14)];

/** The shearing pens: rails of split wood, a bench, fleeces and the stacked bales. */
const pens = (rng: Rng): P => {
  const out: P = [...soil(3, 2, rng)], rail = (x0: number, y0: number, x1: number, y1: number): P => [0.18, 0.36].map((z) => rod([x0, y0, z], [x1, y1, z], 0.024, 0.024, "rgWood", 4)).concat(range(4).map((i) => box("rgWood", 0.07, 0.07, 0.44, x0 + (x1 - x0) * i / 3, y0 + (y1 - y0) * i / 3, 0)));
  out.push(...rail(-1.4, 0.88, -0.1, 0.88), ...rail(-1.4, -0.1, -0.1, -0.1), ...rail(-1.4, -0.1, -1.4, 0.88), ...rail(-0.75, -0.1, -0.75, 0.88), ...sheep(-1.08, 0.25, 0.7), ...sheep(-1.1, 0.62, -0.4), ...sheep(-0.42, 0.4, 2.2));
  out.push(box("rgWood", 0.72, 0.36, 0.06, 0.2, -0.45, 0.18), ...[-0.3, 0.3].map((d) => box("rgWood", 0.08, 0.3, 0.18, 0.2 + d, -0.45, 0)), ...sheep(0.2, -0.45, 0.1).map((p) => ({ ...p, pos: [p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, (p.pos?.[2] ?? 0) + 0.2] as Vec3 } as Primitive)),
    dot("rgWool", 0.68, -0.62, 0.07, 0.22, 0.1), dot("rgWoolB", 0.85, -0.42, 0.05, 0.17, 0.08), ...bale(0.55, 0.55, 0, 1.25), ...bale(0.96, 0.55, 0, 1.25), ...bale(1.3, 0.3, 0, 1.1), ...bale(0.75, 0.55, 0.26, 1.25), ...bale(-0.8, -0.65, 0), ...trough(-1.1, -0.45, 0.45));
  return out;
};

/** The dye yard: vats on their fires, the long frames of wool and cloth. */
const dyeYard = (rng: Rng): P => [...soil(2, 2, rng), ...hung(-0.1, 0.72, 1.6, ["rgDye", "rgDyeB", "rgDye", "rgCheese", "rgDyeB"], 1.0), ...hung(0.2, 0.25, 1.3, ["rgWool", "rgDyeB", "rgWool", "rgDye"], 0.62),
  ...[[-0.55, -0.35, "rgDye"], [0.05, -0.55, "rgDyeB"], [0.62, -0.35, "rgCheese"]].flatMap(([x, y, r]) => [...range(5).map((i) => stone((x as number) + Math.cos(i * 1.26) * 0.24, (y as number) + Math.sin(i * 1.26) * 0.24, 0.05, 0.08, 0.08, 0.07, i)), cyl("iron", 0.18, 0.24, x as number, y as number, 0.1, 10, 0.24), cyl(r as string, 0.21, 0.02, x as number, y as number, 0.34, 10)]),
  rod([0.0, -0.55, 0.35], [0.22, -0.8, 0.72], 0.018, 0.018, "rgWood", 4), ...bale(-0.7, -0.75, 0, 0.9), ...sack(0.75, -0.75)];

/** The shepherds' fire: a ring of flat stones to sit on, the cauldron. */
const fire = (rng: Rng): P => [...soil(2, 2, rng), ...range(9).map((i) => { const a = i * 0.7; return stone(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.05, 0.08, 0.08, 0.065, i); }), flat("dark", 0.2, 0.03, 0.01, 10, 0, 0),
  cyl("flame", 0.12, 0.28, 0, 0, 0.04, 6, 0.005), cyl("flameB", 0.07, 0.2, 0.04, -0.03, 0.05, 5, 0.004), ...[0, 2.1, 4.2].map((a) => rod([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], [0, 0, 0.82], 0.022, 0.018, "rgWood", 4)), rod([0, 0, 0.8], [0, 0, 0.5], 0.008, 0.008, "iron", 4), cyl("iron", 0.09, 0.14, 0, 0, 0.36, 10, 0.13),
  ...range(6).flatMap((i) => { const a = i * Math.PI / 3 + 0.3, x = Math.cos(a) * 0.66, y = Math.sin(a) * 0.66; return [box(RG_STONES[i % 3], 0.3, 0.2, 0.14, x, y, 0, a + Math.PI / 2), ...i % 2 ? [dot("rgWool", x, y, 0.17, 0.12, 0.05)] : []]; }),
  ...haystack(-0.7, 0.72, 0.16, 0.36), ...wheelOfCheese(0.72, -0.66, 0, 0.12)];

/** The long troughs of the flock along the wall. */
const troughs = (rng: Rng): P => [...soil(3, 1, rng), ...drywall(-1.4, 1.4, 0.34, 0.3), ...trough(-0.8, 0.02, 0.9), ...trough(0.3, 0.02, 0.9), ...sheep(-0.95, -0.28, 1.57), ...sheep(-0.55, -0.26, 1.4), ...sheep(0.35, -0.28, 1.75), ...haystack(1.15, 0, 0.22, 0.46)];

export const RIDGE_DECOR: readonly Decor[] = [
  { id: "rgMill", name: "Le moulin de pierre", w: 3, h: 3, draw: mill },
  { id: "rgFold", name: "Le grand parc à moutons", w: 3, h: 3, draw: greatFold },
  { id: "rgPens", name: "Les couloirs de tonte", w: 3, h: 2, draw: pens },
  { id: "rgHay", name: "Les meules de foin", w: 2, h: 2, draw: hay },
  { id: "rgLooms", name: "Les métiers à tisser", w: 2, h: 2, draw: looms },
  { id: "rgWell", name: "Le puits et l’abreuvoir", w: 2, h: 2, draw: well },
  { id: "rgCheese", name: "Les claies à fromages", w: 2, h: 2, draw: cheeses },
  { id: "rgDye", name: "La cour de teinture", w: 2, h: 2, draw: dyeYard },
  { id: "rgFire", name: "Le feu des bergers", w: 2, h: 2, draw: fire },
  { id: "rgTroughs", name: "Les auges", w: 3, h: 1, draw: troughs },
];
