/**
 * The great works that open an age, drawn stage by stage as the rules build them (`stages` of the monument): each stage
 * adds its part to the one before, and the last one is the finished monument, which the growing quarter lays tile by tile.
 * `hall` (age 2, 6 x 6) and `belfry` (age 3, 5 x 5): foundations, frame, finishing. `lighthouse` (age 5, 5 x 5): foundations, tower, lantern, keeper's
 * house, machinery, rails and winches. `antenna` (age 6, 6 x 6): a floor of the mast at each stage, then its crown. What is only there while
 * one builds (scaffolds, heaps) is apart. x east, y south (the front), z up, the origin in the middle. Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { ages } from "../ages45/ages.ts";
import { crate, stoneBlock } from "../drawing/ageTools.ts";
import { rock, rod } from "../camp/camp.ts";
import { round, slab } from "../quarters/electricTools.ts";
import { barrel, beam, box, cyl, gable, ladder, mirrored, moved, post, type Rng, stairs, trunk, turned } from "../drawing/hameauOutils.ts";
import type { BuildingArchetype } from "../kit.ts";
import { round as faces } from "../houses/houseTower.ts";
import { gableWall, type Model, PALETTE as STUDY, roofY, starN } from "../research/researchTools.ts";

type Draw = (rng: Rng) => Primitive[];
interface Monument {
  w: number;
  d: number;
  /** What each stage adds. */
  stages: readonly Draw[];
  /** What stands there only while that stage is built. */
  site: readonly Draw[];
}

const TAU = Math.PI * 2;
const PALETTE: Record<string, string> = {
  slate: "#5d6b7a", slateB: "#4f5c6a", brickA: "#a5543e", brickB: "#8d4533", lit: "#ffd98a", red: "#c0392b", white: "#ece8dc",
  quay: "#b9b4a6", quayB: "#a39d8f", mastRed: "#b8402f", mastWhite: "#e4e2da", wave: "#8fd2c8", concrete: "#b5b3ab", concreteB: "#9b998f",
  gravel: "#8d877a", teal: "#3f8f88", bannerR: "#a8432f", bannerO: "#cf9a45", yard: "#8a7050", yardB: "#7a6040",
};

/** A roof of two slopes, its ridge along x, and the gable walls under it. */
function slopes(x0: number, x1: number, y0: number, y1: number, z: number, h: number, wall: string): Primitive[] {
  const m = (y0 + y1) / 2, w = (y1 - y0) / 2 + 0.12, long = Math.hypot(w, h), lean = Math.atan2(h, w), mid = (x0 + x1) / 2;
  return [
    ...[-1, 1].map((s) => box(s > 0 ? "slate" : "slateB", x1 - x0 + 0.24, long + 0.04, 0.07, mid, m + (s * w) / 2, z + h / 2 - 0.03, 0, -s * lean)),
    ...Array.from({ length: 5 }, (_, k) => box(wall, x1 - x0 - 0.02, (y1 - y0) * (1 - k / 5), h / 5, mid, m, z + (k / 5) * h - 0.03)),
    box("slateB", x1 - x0 + 0.26, 0.12, 0.07, mid, m, z + h - 0.02),
  ];
}
/** Two rails along y on their sleepers. */
const track = (x: number, y0: number, y1: number, z: number): Primitive[] => [
  ...Array.from({ length: Math.floor((y1 - y0) / 0.31) }, (_, i) => box("woodDark", 0.72, 0.14, 0.05, x, y0 + 0.16 + i * 0.31, z)),
  ...[-1, 1].map((s) => box("steelHi", 0.06, y1 - y0, 0.07, x + s * 0.23, (y0 + y1) / 2, z + 0.05)),
];
const wheels = (x: number, ys: number[], z: number): Primitive[] => ys.flatMap((y) => [-1, 1].map((s) => rod([x + s * 0.2, y, z], [x + s * 0.27, y, z], 0.12, 0.12, "iron", 12)));

// ---------- the lighthouse ----------

const FOOT = 0.62, TOWER = 3.6, TOP = FOOT + TOWER;
const wide = (z: number): number => 0.98 - (0.36 * (z - FOOT)) / TOWER;
const tower = (p: Primitive[], z = 0): Primitive[] => moved(p, 0.55, -0.55, z);

function towerScaffold(top: number): Primitive[] {
  const r = 1.3, out: Primitive[] = [];
  for (const [x, y] of [[-r, 0.45], [-0.45, r], [-r, -0.58], [0.58, r]]) out.push(post(x, y, top, 0.045, "polePale"));
  for (let z = 1.3; z < top; z += 1.05) {
    out.push(box("plankPale", 0.34, 1.2, 0.05, -r, -0.07, z), box("plankPale", 1.2, 0.34, 0.05, 0.07, r, z));
    out.push(rod([-r, -0.6, z - 0.9], [-r, 0.48, z - 0.05], 0.025, 0.025, "pole", 5), rod([0.6, r, z - 0.9], [-0.48, r, z - 0.05], 0.025, 0.025, "pole", 5));
  }
  return tower(out, 0.2);
}

const lighthouse: Monument = {
  w: 5,
  d: 5,
  stages: [
    // the quay on the sea, its rocks, the round foot of the tower
    (rng) => {
      const out: Primitive[] = [slab("river", round([-2.45, 2.45, -2.45, 2.45], 0.5), 0, 0.05), slab("quayB", round([-2.3, 2.2, -2.2, 2.3], 0.45), 0.05, 0.16), slab("quay", round([-2.23, 2.13, -2.13, 2.23], 0.42), 0.16, 0.22)];
      for (let i = 0; i < 13; i++) {
        const t = i / 12, [x, y] = t < 0.5 ? [2.12, 2.0 - t * 8.2] : [2.07 - (t - 0.5) * 8.2, -2.12];
        out.push(rock(i % 3 ? "stone" : "stoneDark", x, y, 0.2, 0.3, 0.28, 0.2 + rng() * 0.16, rng, 0.2, 1));
      }
      return [...out, ...tower([cyl("cutB", 1.22, 0.2, 0, 0, 0.22, 20), cyl("cut", 1.12, 0.2, 0, 0, 0.42, 20, 1.08)])];
    },
    // the tower in red and white, its door, its windows up the stair, the gallery
    () => {
      const out: Primitive[] = [], n = 6, h = TOWER / n;
      for (let i = 0; i < n; i++) {
        const z = FOOT + i * h;
        out.push({ shape: "lathe", sides: 20, role: i % 2 ? "red" : "white", pos: [0, 0, 0], profile: [[wide(z), z], [wide(z + h), z + h], [0, z + h]] });
      }
      const y = wide(FOOT);
      out.push(box("cutB", 0.54, 0.16, 0.86, 0, y - 0.02, FOOT), box("woodDark", 0.38, 0.1, 0.7, 0, y + 0.05, FOOT), box("cutTop", 0.7, 0.4, 0.1, 0, 1.22, 0.42), box("cutTop", 0.8, 0.3, 0.12, 0, 1.32, 0.22));
      for (const [z, a] of [[1.75, 2.89], [2.65, 1.89], [3.45, 2.59], [2.2, 5.1], [3.2, 0.1]]) {
        const r = wide(z), c = Math.cos(a), s = Math.sin(a);
        out.push(box("cutTop", 0.1, 0.3, 0.42, c * r, s * r, z, a), box("glass", 0.12, 0.18, 0.3, c * (r + 0.015), s * (r + 0.015), z + 0.06, a));
      }
      out.push(cyl("cutB", 0.66, 0.14, 0, 0, TOP - 0.06, 20, 0.86), cyl("cutTop", 0.92, 0.09, 0, 0, TOP + 0.08, 20));
      const at = (i: number, z: number): Vec3 => [Math.cos((i / 14) * TAU) * 0.86, Math.sin((i / 14) * TAU) * 0.86, z];
      for (let i = 0; i < 14; i++) out.push(rod(at(i, TOP + 0.17), at(i, TOP + 0.47), 0.018, 0.018, "iron", 5), rod(at(i, TOP + 0.47), at(i + 1, TOP + 0.47), 0.022, 0.022, "iron", 5));
      return tower(out);
    },
    // the lantern: the lamp in its cage, a green cap, its beams
    (rng) => {
      const z = TOP + 0.17, out: Primitive[] = [cyl("brass", 0.5, 0.14, 0, 0, z, 16), cyl("lit", 0.17, 0.5, 0, 0, z + 0.14, 12), { shape: "blob", role: "flame", pos: [0, 0, z + 0.42], scale: [0.24, 0.24, 0.27], detail: 1, jitter: 0.05, seed: 12 }];
      for (let i = 0; i < 8; i++) {
        const x = Math.cos(((i + 0.5) / 8) * TAU) * 0.46, y = Math.sin(((i + 0.5) / 8) * TAU) * 0.46;
        out.push(rod([x, y, z + 0.12], [x, y, z + 0.86], 0.028, 0.028, "iron", 5));
      }
      out.push({ shape: "lathe", sides: 16, role: "verdigris", pos: [0, 0, z + 0.84], profile: [[0.66, 0], [0.6, 0.08], [0.42, 0.32], [0.16, 0.5], [0, 0.54]] });
      out.push(cyl("brass", 0.09, 0.12, 0, 0, z + 1.34, 8), rock("brass", 0, 0, z + 1.52, 0.09, 0.09, 0.09, rng, 0.02, 1), rod([0, 0, z + 1.55], [0, 0, z + 2.0], 0.018, 0.01, "iron", 5));
      for (const s of [-1, 1]) out.push(beam("lightBeam", [s * 0.5, s * 0.5, z + 0.42], [s * 1.15, s * 1.15, z + 0.42], 0.17));
      return tower(out);
    },
    // the keeper's house
    () => {
      const x0 = 0.45, x1 = 2.0, y0 = 0.98, y1 = 1.95, z = 0.22, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      return [
        box("cutB", x1 - x0 + 0.1, y1 - y0 + 0.1, 0.12, mx, my, z), box("white", x1 - x0, y1 - y0, 0.8, mx, my, z + 0.12), ...slopes(x0, x1, y0, y1, z + 0.92, 0.52, "white"),
        box("red", 0.3, 0.06, 0.58, 0.95, y1 + 0.01, z + 0.1), box("cutTop", 0.42, 0.2, 0.06, 0.95, y1 + 0.12, z),
        box("red", 0.4, 0.05, 0.34, 1.62, y1, z + 0.42), box("lit", 0.26, 0.07, 0.24, 1.62, y1 + 0.005, z + 0.47), box("lit", 0.07, 0.24, 0.24, x0 - 0.005, my, z + 0.47),
        box("brickA", 0.2, 0.2, 0.5, 1.6, 1.3, z + 1.15), box("brickB", 0.26, 0.26, 0.06, 1.6, 1.3, z + 1.65),
        ...moved(barrel(0.25, 1.75, 0.34, 0.13), 0, 0, z),
      ];
    },
    // the engine house: its great wheel, its stack, the steam to the tower
    (rng) => {
      const x0 = -2.0, x1 = -0.85, y0 = -1.95, y1 = -0.55, z = 0.22, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, w = x1 - x0, d = y1 - y0;
      const out: Primitive[] = [box("cutB", w + 0.1, d + 0.1, 0.14, mx, my, z), box("brickA", w, d, 0.95, mx, my, z + 0.14), box("cutTop", w + 0.06, d + 0.06, 0.07, mx, my, z + 0.72), box("slateB", w + 0.18, d + 0.18, 0.08, mx, my, z + 1.09), box("slate", w - 0.1, d - 0.1, 0.1, mx, my, z + 1.17)];
      const wx = x0 - 0.12, wz = z + 0.62, at = (i: number, r: number): Vec3 => [wx, my + Math.cos((i / 14) * TAU) * r, wz + Math.sin((i / 14) * TAU) * r];
      for (let i = 0; i < 14; i++) {
        const [, ty, tz] = at(i, 0.55);
        out.push(beam("steelBlue", at(i, 0.48), at(i + 1, 0.48), 0.09), box("brass", 0.1, 0.09, 0.09, wx, ty, tz - 0.045));
        if (i % 2) out.push(rod([wx, my, wz], at(i, 0.48), 0.025, 0.025, "steelHi", 5));
      }
      out.push(rod([wx - 0.1, my, wz], [wx + 0.1, my, wz], 0.09, 0.09, "brass", 10));
      out.push(cyl("brickB", 0.2, 1.5, -1.15, -1.6, z + 1.2, 12, 0.15), cyl("cutTop", 0.2, 0.1, -1.15, -1.6, z + 2.7, 12));
      for (let i = 0; i < 3; i++) out.push(rock("smokeB", -1.15 + i * 0.1, -1.6 - i * 0.12, z + 3.0 + i * 0.28, 0.16 + i * 0.05, 0.16 + i * 0.05, 0.14 + i * 0.04, rng, 0.15, 1));
      out.push(rod([-1.62, -1.5, z + 1.42], [-1.62, -0.75, z + 1.42], 0.2, 0.2, "copper", 12), ...[-1.35, -0.95].map((y) => rod([-1.62, y - 0.03, z + 1.42], [-1.62, y + 0.03, z + 1.42], 0.215, 0.215, "brass", 12)));
      return [...out, rod([-0.85, -0.85, 1.0], [-0.3, -0.72, 1.0], 0.07, 0.07, "copper", 8), rod([-0.62, -0.8, 1.0], [-0.55, -0.785, 1.0], 0.11, 0.11, "brass", 8), box("woodDark", 0.4, 0.05, 0.62, -1.1, y1 + 0.02, z + 0.12)];
    },
    // the rails and their wagon, the winch, the crane
    () => {
      const x = -1.35, z = 0.22, cx = -0.42, cy = 1.75;
      return [
        ...track(x, -0.35, 2.3, z), ...wheels(x, [0.95, 1.4], z + 0.23), box("steelBlue", 0.62, 0.86, 0.1, x, 1.18, z + 0.3), ...crate(x, 1.0, z + 0.4, 0.34), ...crate(x - 0.02, 1.38, z + 0.4, 0.3, 0.2),
        ...[-1, 1].map((s) => box("woodDark", 0.08, 0.3, 0.4, x + s * 0.36, -0.32, z)), rod([x - 0.32, -0.32, z + 0.34], [x + 0.32, -0.32, z + 0.34], 0.14, 0.14, "rope", 12), rod([x, -0.2, z + 0.38], [x, 0.75, z + 0.35], 0.016, 0.016, "iron", 4),
        cyl("cutB", 0.24, 0.14, cx, cy, z, 10), rod([cx, cy, z + 0.1], [cx, cy, z + 1.85], 0.075, 0.07, "woodCut", 6), beam("woodCut", [cx, cy, z + 1.0], [x + 0.02, 1.72, z + 2.0], 0.09), rod([cx, cy, z + 1.8], [x + 0.02, 1.72, z + 2.0], 0.018, 0.018, "iron", 4),
        rod([x + 0.02, 1.72, z + 1.98], [x + 0.02, 1.72, z + 1.3], 0.014, 0.014, "iron", 4), ...crate(x + 0.02, 1.72, z + 1.0, 0.28, 0.4), rod([cx - 0.14, cy, z + 0.55], [cx + 0.14, cy, z + 0.55], 0.11, 0.11, "rope", 10),
      ];
    },
  ],
  site: [
    () => [...mirrored([...stoneBlock(1.0, 2.0, -1.7, -1.2, 0.3, 0.22), ...stoneBlock(1.2, 1.8, -1.65, -1.25, 0.25, 0.52, "cutTop")], "x"), ...crate(-1.7, 0.2, 0.22, 0.4, 0.3), ...crate(1.4, 1.6, 0.22, 0.4), ...crate(0.85, 1.7, 0.22, 0.32, 0.4), ...towerScaffold(1.5)],
    () => [...stoneBlock(-2.0, -1.0, -1.7, -1.2, 0.3, 0.22), ...crate(-1.7, 0.2, 0.22, 0.4, 0.3), ...crate(1.4, 1.6, 0.22, 0.4), ...towerScaffold(4.3)],
    () => [...crate(-1.7, 0.2, 0.22, 0.4, 0.3), ...crate(1.4, 1.6, 0.22, 0.36)],
    () => [...stoneBlock(-1.9, -1.0, -1.7, -1.2, 0.3, 0.22, "brickA"), ...crate(-1.7, 0.2, 0.22, 0.4, 0.3)],
    () => [...[0.9, 1.1].map((y) => box("woodDark", 0.9, 0.12, 0.06, -1.3, y, 0.22)), ...[-0.6, -0.72].map((x) => box("steelHi", 0.07, 1.3, 0.07, x, 1.3, 0.22))],
    () => [...crate(-0.45, 0.95, 0.22, 0.34, 0.3)],
  ],
};

// ---------- the great hall ----------

/** The hall of the house of knowledge: the dark planks, silver shakes, indigo and gold of its quarter (research, age 2), larger. */
const FLOOR = 0.42, EAVE = 1.72, BACK = -0.75;
const NAVE = { half: 1.3, len: 2.45, rise: 1.6 }, WING = { half: 1.08, end: 1.75, rise: 1.32 };
const ROOF = (half: number, rise: number) => ({ half, z: EAVE, rise, eave: 0.2, tiles: ["shake", "shakeB", "shakeC", "shakeB"], line: "shakeD", ridge: "indigoD", board: "indigo", courses: 8 });
/** The colours of the quarter, kept apart from those of the other monuments. */
const inHall = (ps: Primitive[]): Primitive[] => ps.map((p) => ({ ...p, role: `h_${p.role}` }) as Primitive);
const south = (p: Primitive[], y: number): Primitive[] => moved(p, 0, y);
const east = (p: Primitive[], x: number, y: number, s: number): Primitive[] => moved(turned(p, (-s * TAU) / 4), x, y);

/** Carved horns that cross over a gable facing +y, gold at the tips. */
const horns = (z: number): Primitive[] => [-1, 1].flatMap((s) => [beam("indigo", [s * 0.02, 0, z - 0.1], [s * 0.34, 0.02, z + 0.4], 0.09), cyl("gold", 0.07, 0.1, s * 0.36, 0.02, z + 0.39, 7, 0.025)]);
/** A wall facing +y at y = 0, `w` wide: planks upright on stones, posts, the belt of carved signs, lit windows at `at`. */
function wall(w: number, at: number[]): Primitive[] {
  const n = Math.round(w / 0.15), h = EAVE - FLOOR, out: Primitive[] = [];
  for (let i = 0; i < n; i++) out.push(box(["wood2", "wood2B", "wood2C"][(i * 2) % 3], w / n - 0.012, 0.04, h, -w / 2 + ((i + 0.5) * w) / n, 0, FLOOR));
  const posts = Math.max(1, Math.round(w / 0.75));
  for (let i = 0; i <= posts; i++) out.push(box("wood2D", 0.12, 0.11, h, -w / 2 + (i * w) / posts, 0.02, FLOOR));
  out.push(box("wood2D", w, 0.1, 0.11, 0, 0.03, EAVE - 0.11), box("indigo", w, 0.06, 0.15, 0, 0.04, FLOOR + 0.12));
  for (let x = -w / 2 + 0.18; x < w / 2; x += 0.24) out.push(box("gold", 0.06, 0.02, 0.06, x, 0.075, FLOOR + 0.165, 0, 0, TAU / 8));
  for (const x of at) out.push(box("plank2", 0.42, 0.08, 0.62, x, 0.04, FLOOR + 0.42), box("lit", 0.3, 0.09, 0.5, x, 0.045, FLOOR + 0.48), box("wood2D", 0.035, 0.1, 0.5, x, 0.048, FLOOR + 0.48), box("wood2D", 0.3, 0.1, 0.035, x, 0.048, FLOOR + 0.72), box("indigo", 0.5, 0.14, 0.05, x, 0.06, FLOOR + 1.04));
  return out;
}
/** The end of a roof facing +y at y = 0: the triangle of planks, its braces, the round board of the sky, the horns. */
function end(half: number, rise: number, board: number): Primitive[] {
  const z = EAVE + rise * 0.4;
  return [...turned([gableWall("wood2B", half, EAVE, rise, -0.02, 0.08)], Math.PI), box("wood2D", half * 2, 0.08, 0.11, 0, 0.04, EAVE - 0.02), box("wood2D", 0.11, 0.08, rise - 0.12, 0, 0.04, EAVE),
    ...[-1, 1].map((s) => beam("wood2D", [s * half * 0.82, 0.04, EAVE + 0.1], [s * 0.08, 0.04, EAVE + rise * 0.72], 0.08)),
    rod([0, 0.03, z], [0, 0.13, z], board, board, "gold", 18), rod([0, 0.06, z], [0, 0.15, z], board - 0.05, board - 0.05, "indigo", 18), ...starN(0, 0.165, z, board * 0.72), ...moved(horns(EAVE + rise + 0.02), 0, 0.24)];
}
/** The lantern over the crossing: a drum of eight sides lit all round, its skirt of shakes, the dome of indigo ribbed with gold, the star. */
function lantern(): Primitive[] {
  const { ring, each, apothem } = faces(8), z = EAVE + NAVE.rise - 0.55, top = z + 1.25, R = 0.7;
  const dome: [number, number][] = [[R + 0.06, top + 0.12], [R, top + 0.26], [R * 0.88, top + 0.58], [R * 0.64, top + 0.83], [R * 0.34, top + 0.99], [0.02, top + 1.04]];
  return moved([
    ...ring([[R + 0.02, z], [R, top]], (i) => i % 2 ? "wood2B" : "wood2"), ...each(() => [box("plank2", 0.3, 0.06, 0.46, 0, -apothem(R) - 0.01, z + 0.68), box("lit", 0.21, 0.07, 0.36, 0, -apothem(R) - 0.014, z + 0.73)]),
    ...ring([[R + 0.26, z + 0.42], [R + 0.02, z + 0.62]], (i) => i % 2 ? "shake" : "shakeB"), ...ring([[R + 0.04, top - 0.06], [R + 0.16, top + 0.02], [R + 0.16, top + 0.12], [0.02, top + 0.13]], (_, k) => k === 1 ? "indigo" : "plank2"),
    ...ring(dome, (i) => i % 2 ? "indigo" : "indigoB"), ...Array.from({ length: 8 }, (_, i) => dome.slice(1).map(([r1, z1], k) => { const [r0, z0] = dome[k], a = TAU / 4 + Math.PI / 8 + (i * TAU) / 8; return rod([Math.cos(a) * r0, Math.sin(a) * r0, z0], [Math.cos(a) * r1, Math.sin(a) * r1, z1], 0.03, 0.03, "gold", 5); })).flat(),
    cyl("gold", 0.09, 0.42, 0, 0, top + 1.0, 8, 0.02), ...starN(0, 0, top + 1.6, 0.26),
  ], 0, BACK);
}
const lamp = (x: number, y: number): Primitive[] => moved([cyl("stone1", 0.18, 0.1, 0, 0, 0, 8), box("wood2C", 0.11, 0.11, 1.35, 0, 0, 0), box("indigo", 0.15, 0.15, 0.12, 0, 0, 0.75), box("gold", 0.16, 0.16, 0.035, 0, 0, 0.72), box("dark", 0.24, 0.24, 0.04, 0, 0, 1.33), box("glow", 0.18, 0.18, 0.22, 0, 0, 1.37), box("dark", 0.26, 0.26, 0.05, 0, 0, 1.59), cyl("gold", 0.05, 0.12, 0, 0, 1.63, 6, 0.01)], x, y);
const tub = (x: number, y: number, rng: Rng): Primitive[] => [cyl("clay", 0.2, 0.28, x, y, 0.05, 10, 0.27), cyl("indigo", 0.26, 0.05, x, y, 0.2, 10), rock("leaf", x, y, 0.47, 0.24, 0.24, 0.24, rng, 0.2, 1), ...[0, 1, 2, 3].map((i) => rock(i % 2 ? "lav" : "yellow", x + Math.cos(i * 1.6) * 0.16, y + Math.sin(i * 1.6) * 0.16, 0.62, 0.065, 0.065, 0.065, rng, 0.1, 0))];
const WY = BACK + NAVE.half, NY = BACK - NAVE.half;
/** The posts of the frame: along the nave and the wing. */
const POSTS: [number, number][] = [...[-2.45, -1.65, 1.65, 2.45].flatMap((x): [number, number][] => [[x, NY], [x, WY]]), [-0.55, NY], [0.55, NY], ...[-1, 1].flatMap((s): [number, number][] => [[s * WING.half, WY], [s * WING.half, 1.15], [s * WING.half, WING.end]])];

const hall: Monument = {
  w: 6,
  d: 6,
  stages: [
    // the yard, the base of stone, its floor of planks and its steps
    (rng) => [
      slab("yardB", round([-2.9, 2.9, -2.9, 2.9], 0.7), 0, 0.03), slab("yard", round([-2.8, 2.8, -2.8, 2.8], 0.65), 0.03, 0.05),
      ...inHall([
        box("stone1B", NAVE.len * 2 + 0.3, NAVE.half * 2 + 0.3, 0.3, 0, BACK, 0.03), box("stone1", NAVE.len * 2 + 0.16, NAVE.half * 2 + 0.16, 0.06, 0, BACK, 0.31), box("plank2", NAVE.len * 2, NAVE.half * 2, 0.06, 0, BACK, 0.36),
        box("stone1B", WING.half * 2 + 0.3, WING.end - WY + 0.15, 0.3, 0, (WY + WING.end + 0.15) / 2, 0.03), box("stone1", WING.half * 2 + 0.16, WING.end - WY + 0.08, 0.06, 0, (WY + WING.end + 0.08) / 2, 0.31), box("plank2", WING.half * 2, WING.end - WY, 0.06, 0, (WY + WING.end) / 2, 0.36),
        ...Array.from({ length: 4 }, (_, i) => box(i % 2 ? "stone1" : "stone1C", 1.7 - i * 0.14, 0.19, 0.36 - i * 0.09, 0, WING.end + 0.22 + i * 0.18, 0.04)),
        ...POSTS.map(([x, y]) => cyl("stone1C", 0.14, 0.08, x, y, FLOOR - 0.02, 8)),
        ...Array.from({ length: 14 }, (_, i) => rock(i % 2 ? "stone1C" : "stone1B", -2.45 + i * 0.377, NY - 0.2, 0.12, 0.17, 0.14, 0.13, rng, 0.2, 0)),
      ]),
    ],
    // the frame: posts, plates, the steep trusses, the ridges, the frame of the lantern
    () => {
      const truss = (half: number, rise: number): Primitive[] => [...[-1, 1].map((s) => beam("wood2B", [s * (half + 0.02), 0, EAVE - 0.14], [0, 0, EAVE + rise - 0.14], 0.11)), beam("wood2C", [-half, 0, EAVE], [half, 0, EAVE], 0.11), beam("wood2C", [0, 0, EAVE], [0, 0, EAVE + rise - 0.16], 0.09)];
      const z = EAVE + NAVE.rise;
      return inHall([
        ...POSTS.flatMap(([x, y]) => [rod([x, y, FLOOR], [x, y, EAVE], 0.09, 0.08, "wood2C", 8)]),
        ...[NY, WY].map((y) => beam("wood2D", [-NAVE.len, y, EAVE - 0.12], [NAVE.len, y, EAVE - 0.12], 0.1)), ...[-WING.half, WING.half].map((x) => beam("wood2D", [x, WY, EAVE - 0.12], [x, WING.end, EAVE - 0.12], 0.1)),
        ...[-2.45, -1.65, -0.85, 0.85, 1.65, 2.45].flatMap((x) => moved(turned(truss(NAVE.half, NAVE.rise), TAU / 4), x, BACK)), ...[0.7, 1.2, WING.end].flatMap((y) => south(truss(WING.half, WING.rise), y)),
        beam("wood2D", [-NAVE.len, BACK, z - 0.16], [NAVE.len, BACK, z - 0.16], 0.1), beam("wood2D", [0, BACK, EAVE + WING.rise - 0.16], [0, WING.end, EAVE + WING.rise - 0.16], 0.1),
        ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [rod([i * 0.4, BACK + j * 0.4, FLOOR], [i * 0.4, BACK + j * 0.4, z + 0.66], 0.09, 0.08, "wood2D", 8)])),
        ...[z + 0.24, z + 0.66].flatMap((h) => [-1, 1].flatMap((s) => [beam("wood2B", [-0.45, BACK + s * 0.4, h], [0.45, BACK + s * 0.4, h], 0.08), beam("wood2B", [s * 0.4, BACK - 0.45, h], [s * 0.4, BACK + 0.45, h], 0.08)])),
      ]);
    },
    // the walls, the roofs of silver shakes, the carved ends, the lantern and its dome, the lamps
    (rng) => {
      const nave = moved(turned(roofY(ROOF(NAVE.half, NAVE.rise), -NAVE.len - 0.2, NAVE.len + 0.2, true, true), TAU / 4), 0, BACK);
      const wing = roofY(ROOF(WING.half, WING.rise), BACK, WING.end + 0.22, false, true);
      const front = NAVE.len - WING.half, mid = WING.half + front / 2, deep = WING.end - WY;
      const door = [box("plank2", 1.02, 0.1, 1.14, 0, 0.05, FLOOR), box("indigoD", 0.84, 0.13, 1.03, 0, 0.055, FLOOR), box("wood2D", 0.035, 0.15, 1.03, 0, 0.058, FLOOR),
        ...[0.25, 0.72].map((h) => box("gold", 0.84, 0.14, 0.04, 0, 0.056, FLOOR + h)), ...[-0.13, 0.13].map((x) => box("gold", 0.07, 0.17, 0.07, x, 0.06, FLOOR + 0.48))];
      const banner = (x: number): Primitive[] => [box("indigo", 0.26, 0.05, 0.86, x, 0.09, FLOOR + 0.36), box("gold", 0.3, 0.07, 0.05, x, 0.09, FLOOR + 1.2), ...starN(x, 0.13, FLOOR + 0.84, 0.1)];
      return inHall([
        box("dark", NAVE.len * 2 - 0.1, NAVE.half * 2 - 0.1, EAVE - FLOOR, 0, BACK, FLOOR), box("dark", WING.half * 2 - 0.1, deep, EAVE - FLOOR, 0, WY + deep / 2 - 0.05, FLOOR),
        ...[-1, 1].flatMap((s) => moved(wall(front, [-0.34, 0.34]), s * mid, WY)), ...moved(turned(wall(NAVE.len * 2, [-1.8, -0.9, 0, 0.9, 1.8]), Math.PI), 0, NY),
        ...[-1, 1].flatMap((s) => [...east(wall(NAVE.half * 2, [-0.55, 0.55]), s * NAVE.len, BACK, s), ...east(end(NAVE.half, NAVE.rise, 0.3), s * NAVE.len, BACK, s), ...east(wall(deep, [0]), s * WING.half, WY + deep / 2, s)]),
        ...south([...wall(WING.half * 2, []), ...door, ...banner(-0.76), ...banner(0.76), ...end(WING.half, WING.rise, 0.42)], WING.end),
        ...nave, ...wing, ...lantern(),
        ...lamp(-1.3, 2.35), ...lamp(1.3, 2.35), ...[-2.2, 2.2].flatMap((x) => tub(x, 1.15, rng)), ...[-1.75, 1.75].flatMap((x) => tub(x, 1.55, rng)),
      ]);
    },
  ],
  site: [
    () => [
      ...[[-2.55, 1.2], [-1.6, 2.5], [2.55, 1.2], [1.6, 2.5]].map(([x, y]) => post(x, y, 0.7, 0.04, "polePale")), rod([-1.6, 2.5, 0.6], [1.6, 2.5, 0.6], 0.012, 0.012, "rope", 4),
      ...stoneBlock(1.5, 2.5, 1.5, 2.0, 0.3, 0.05), ...stoneBlock(1.7, 2.3, 1.55, 1.95, 0.25, 0.35, "cutTop"), ...Array.from({ length: 5 }, (_, i) => trunk([-2.4 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 1.1, i > 2 ? 0.36 : 0.16], [-2.4 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 2.3, i > 2 ? 0.36 : 0.16], 0.11, "log", "logCut", 7, 2)).flat(),
    ],
    () => [
      ...ladder([-2.3, 1.7, 0.05], [-1.7, 0.6, EAVE + 0.1], 0.34, 8), ...Array.from({ length: 5 }, (_, i) => box(i % 2 ? "plankPale" : "plank", 0.26, 1.3, 0.05, 1.7 + (i % 3) * 0.28, 1.75, 0.05 + Math.floor(i / 3) * 0.06)),
    ],
    () => [...ladder([-2.3, 1.7, 0.05], [-1.7, 0.6, EAVE + 0.1], 0.34, 8), ...inHall(Array.from({ length: 6 }, (_, i) => box(i % 2 ? "shake" : "shakeB", 0.26, 0.8, 0.05, 1.9 + (i % 2) * 0.28, 2.3, 0.05 + Math.floor(i / 2) * 0.06)))],
  ],
};

// ---------- the belfry ----------

const BY = -0.45, SHAFT = 2.95, BELL = SHAFT + 0.24, LOFT = BELL + 1.72, SPIRE = 1.95;
const onTower = (p: Primitive[]): Primitive[] => moved(p, -0.35, BY);
/** The same thing on the four sides of the tower. */
const sides4 = (p: Primitive[]): Primitive[] => [0, 1, 2, 3].flatMap((q) => turned(p, (q * Math.PI) / 2));
/** The guard house against the east side. */
const G = { x0: 0.75, x1: 2.05, y0: -1.25, y1: 0.45 }, GX = (G.x0 + G.x1) / 2, GY = (G.y0 + G.y1) / 2, GW = G.x1 - G.x0, GD = G.y1 - G.y0, GZ = 1.42;
/** Half the width of the spire at the part `t` of its height: it flares at the foot. */
const spireAt = (t: number): number => t < 0.16 ? 1.24 - t * 1.6 : 0.984 * (1 - (t - 0.16) / 0.84);

const belfry: Monument = {
  w: 5,
  d: 5,
  stages: [
    // the paved square, the footing of the tower and its first courses, the footing of the guard house
    (rng) => {
      const out: Primitive[] = [slab("stoneDark", round([-2.46, 2.46, -2.46, 2.46], 0.4), 0, 0.08), slab("mortarStone", round([-2.38, 2.38, -2.38, 2.38], 0.36), 0.08, 0.13)];
      for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (Math.abs(i - 4) + Math.abs(j - 4) < 8) out.push(box(["pave", "cutB", "cut", "pave"][Math.floor(rng() * 4)], 0.46, 0.46, 0.03, -2 + i * 0.5, -2 + j * 0.5, 0.12));
      out.push(...onTower([box("stoneDark", 2.5, 2.5, 0.16, 0, 0, 0.14), box("cutB", 2.3, 2.3, 0.2, 0, 0, 0.3), box("cut", 2.0, 2.0, 0.42, 0, 0, 0.5), ...sides4([box("cutB", 0.42, 0.42, 0.62, 0.98, 0.98, 0.3)])]));
      return [...out, ...moved(stairs("cut", "cutTop", 0, 1.25, 0.9, 2, 0.13, 0.22), -0.35, BY, 0.14), box("stoneDark", GW + 0.14, GD + 0.14, 0.26, GX, GY, 0.14)];
    },
    // the shaft of stone, the oak of the bell chamber, the rafters of the spire, the frame of the guard house
    () => {
      const out: Primitive[] = [box("cut", 2.0, 2.0, SHAFT - 0.9, 0, 0, 0.9), ...[1.15, 1.82].map((z) => box("cutTop", 2.08, 2.08, 0.08, 0, 0, z))];
      // buttresses in two steps, long and short stones up the corners
      out.push(...sides4([box("cutB", 0.36, 0.36, 0.9, 0.98, 0.98, 0.92), { shape: "frustum", r0: 0.25, r1: 0.08, h: 0.24, sides: 4, role: "cutTop", pos: [0.98, 0.98, 1.82], rot: [0, 0, Math.PI / 4] } as Primitive, ...Array.from({ length: 4 }, (_, i) => box("cutTop", i % 2 ? 0.34 : 0.22, i % 2 ? 0.22 : 0.34, 0.16, i % 2 ? 0.86 : 0.92, i % 2 ? 0.92 : 0.86, 2.16 + i * 0.2))]));
      // the great door, the slits of the stair
      out.push(box("cutTop", 0.92, 0.12, 1.02, 0, 1.02, 0.42), box("dark", 0.7, 0.14, 0.86, 0, 1.025, 0.42), ...sides4([box("cutTop", 0.28, 0.06, 0.52, 0, -1.0, 1.4), box("dark", 0.12, 0.08, 0.38, 0, -1.0, 1.47)]).slice(2));
      // the floor of the bells on its brackets, posts, braces, plates
      out.push(...sides4([-0.75, -0.25, 0.25, 0.75].map((x) => box("beamB", 0.12, 0.3, 0.16, x, 1.08, SHAFT - 0.12))), box("beam", 2.5, 2.5, 0.12, 0, 0, SHAFT + 0.04), box("plankB", 2.36, 2.36, 0.08, 0, 0, SHAFT + 0.16));
      out.push(...sides4([box("beam", 0.2, 0.2, LOFT - BELL - 0.12, 1.04, 1.04, BELL), box("beam", 2.3, 0.16, 0.16, 0, 1.06, LOFT - 0.16), ...[-1, 1].map((s) => beam("beamB", [s * 1.0, 1.05, LOFT - 0.5], [s * 0.6, 1.05, LOFT - 0.1], 0.1)), box("beamB", 1.95, 0.09, 0.09, 0, 1.06, BELL + 0.36)]));
      out.push(...[-0.18, 0.18].map((y) => box("beam", 2.1, 0.12, 0.14, 0, y, LOFT - 0.14)));
      // the rafters
      const at = (t: number): [number, number] => [spireAt(t), LOFT + t * SPIRE];
      const [r0, z0] = at(0), [r1, z1] = at(0.16);
      out.push(...sides4([beam("woodNew", [r0, r0, z0], [r1, r1, z1], 0.11), beam("woodNew", [r1, r1, z1], [0, 0, LOFT + SPIRE], 0.11), ...[-0.45, 0.45].flatMap((x) => [beam("woodNewB", [x * 1.4, r0, z0], [x, r1, z1], 0.07), beam("woodNewB", [x, r1, z1], [x * 0.45, r1 * 0.45, LOFT + SPIRE * 0.622], 0.07)]), ...[0.02, 0.16, 0.4, 0.64].map((t) => box("woodNewB", spireAt(t) * 2, 0.08, 0.08, 0, spireAt(t), LOFT + t * SPIRE - 0.04))]));
      // the guard house: its posts, plates, trusses
      const house: Primitive[] = [];
      for (const x of [G.x0 + 0.06, GX, G.x1 - 0.06]) for (const y of [G.y0 + 0.06, G.y1 - 0.06]) house.push(box("beam", 0.12, 0.12, GZ - 0.4, x, y, 0.4));
      house.push(...[G.y0 + 0.06, G.y1 - 0.06].map((y) => box("beam", GW, 0.12, 0.12, GX, y, GZ - 0.1)), ...[G.x0 + 0.06, G.x1 - 0.06].map((x) => box("beam", 0.12, GD, 0.12, x, GY, GZ - 0.1)));
      for (const y of [G.y0 + 0.02, GY, G.y1 - 0.02]) house.push(...[-1, 1].map((s) => beam("woodNew", [GX + s * (GW / 2 - 0.02), y, GZ], [GX, y, GZ + 0.62], 0.08)));
      return [...onTower(out), ...house, box("woodNew", 0.09, GD, 0.09, GX, GY, GZ + 0.56)];
    },
    // the tiles, the bell, the clock, the plaster, the banners, the life of the square
    (rng) => {
      const out: Primitive[] = [], R2 = Math.SQRT2;
      // the spire in courses of tiles, its ridges, its dormers, the ball and the cock
      const n = 9;
      for (let i = 0; i < n; i++) {
        const t = i / n, u = (i + 1) / n, lip = 0.09;
        out.push({ shape: "lathe", sides: 4, phase: Math.PI / 4, role: i % 2 ? "tileB" : "tile", pos: [0, 0, LOFT], profile: [[(spireAt(t) + lip) * R2, t * SPIRE - 0.02], [(spireAt(t) + lip) * R2, t * SPIRE + 0.05], [(spireAt(u) + 0.05) * R2, u * SPIRE + 0.05], [0, u * SPIRE + 0.06]] });
      }
      out.push(...sides4([beam("tileRidge", [1.3, 1.3, LOFT + 0.05], [0.62 + 0.42, 0.62 + 0.42, LOFT + 0.36], 0.1), beam("tileRidge", [1.04, 1.04, LOFT + 0.36], [0.05, 0.05, LOFT + SPIRE + 0.06], 0.1)]));
      out.push(...sides4([box("plaster", 0.34, 0.5, 0.34, 0, 0.72, LOFT + 0.42), box("beam", 0.4, 0.05, 0.05, 0, 0.98, LOFT + 0.4), box("lit", 0.18, 0.04, 0.2, 0, 0.965, LOFT + 0.5), ...[-1, 1].map((s) => box("tileB", 0.32, 0.66, 0.05, s * 0.13, 0.74, LOFT + 0.8, 0, 0, s * 0.75))]));
      const top = LOFT + SPIRE;
      out.push(cyl("copperDark", 0.12, 0.12, 0, 0, top - 0.02, 8), rock("brass", 0, 0, top + 0.2, 0.13, 0.13, 0.13, rng, 0, 1), rod([0, 0, top + 0.25], [0, 0, top + 0.85], 0.025, 0.015, "iron", 5), box("brass", 0.4, 0.035, 0.12, 0.05, 0, top + 0.6), box("brass", 0.12, 0.035, 0.24, -0.16, 0, top + 0.6), box("bannerR", 0.1, 0.04, 0.09, 0.24, 0, top + 0.7));
      // the great bell of copper, its yoke, its clapper
      const b = BELL + 0.34;
      out.push({ shape: "lathe", sides: 18, role: "copper", pos: [0, 0, b], profile: [[0.62, 0], [0.55, 0.1], [0.45, 0.36], [0.39, 0.66], [0.25, 0.82], [0, 0.88]] }, cyl("brass", 0.635, 0.06, 0, 0, b - 0.02, 18), cyl("copperDark", 0.465, 0.05, 0, 0, b + 0.36, 18), box("beam", 0.5, 0.36, 0.36, 0, 0, b + 0.86), rock("iron", 0, 0, b - 0.02, 0.1, 0.1, 0.1, rng, 0, 1));
      // the parapet of the bells: plaster between its posts
      out.push(...sides4([box("plaster", 1.9, 0.08, 0.32, 0, 1.04, BELL + 0.02), ...[-0.62, 0, 0.62].map((x) => box("beam", 0.09, 0.12, 0.34, x, 1.05, BELL + 0.02))]));
      // a clock on each side, blue and gold
      const up: Vec3 = [Math.PI / 2, 0, 0], z = 2.36, face = (role: string, r: number, y: number): Primitive => ({ shape: "frustum", r0: r, r1: r, h: 0.06, sides: 20, role, pos: [0, y, z], rot: up });
      out.push(...sides4([face("cutTop", 0.47, 1.08), face("brass", 0.41, 1.1), face("glazeBlue", 0.35, 1.12), ...Array.from({ length: 12 }, (_, i) => box("brass", i % 3 ? 0.03 : 0.05, 0.03, i % 3 ? 0.03 : 0.07, Math.sin((i / 12) * TAU) * 0.28, 1.125, z - 0.025 + Math.cos((i / 12) * TAU) * 0.28)), beam("paintCream", [0, 1.14, z], [0, 1.14, z + 0.24], 0.04), beam("paintCream", [0, 1.14, z], [0.15, 1.14, z + 0.09], 0.045)]));
      // the leaves of the door, their iron, two long banners, two lamps
      out.push(box("woodCut", 0.6, 0.05, 0.8, 0, 1.09, 0.42), box("woodDark", 0.03, 0.06, 0.8, 0, 1.095, 0.42), ...[0.58, 0.95].map((h) => box("iron", 0.58, 0.07, 0.05, 0, 1.09, h)));
      for (const s of [-1, 1]) out.push(box("beam", 0.4, 0.08, 0.06, s * 0.66, 1.08, 1.84), box(s > 0 ? "bannerO" : "bannerR", 0.3, 0.04, 0.8, s * 0.68, 1.09, 1.06), box("paintCream", 0.31, 0.05, 0.07, s * 0.68, 1.095, 1.24), box("paintCream", 0.12, 0.05, 0.12, s * 0.68, 1.095, 1.5), box("brass", 0.32, 0.05, 0.05, s * 0.68, 1.095, 1.06), box("lit", 0.12, 0.12, 0.16, s * 0.54, 1.12, 0.86 - 0.1));
      // the guard house: plaster between the oak, windows, a roof of tiles with its chimney
      const house: Primitive[] = [box("plaster", GW - 0.08, GD - 0.08, GZ - 0.4, GX, GY, 0.4), ...[G.y0, G.y1 - 0.06].map((y): Primitive => ({ shape: "hull", role: "plasterB", planes: [[0, -1, 0, -y], [0, 1, 0, y + 0.06], [0, 0, -1, -GZ], [1.05, 0, 1, GZ + 0.68 + 1.05 * GX], [-1.05, 0, 1, GZ + 0.68 - 1.05 * GX]] }))];
      house.push(...moved(turned(gable("tile", "tileB", "tileB", 0, 0, GZ - 0.02, GD + 0.3, GW + 0.3, 0.82, 6, 0.06, 0.8), Math.PI / 2), GX, GY));
      house.push(box("beam", GW, 0.06, 0.09, GX, G.y1, 0.88), ...[-1, 1].map((s) => beam("beam", [GX + s * 0.56, G.y1, 0.46], [GX + s * 0.18, G.y1, 0.88], 0.07)), box("beam", 0.06, GD, 0.09, G.x1, GY, 0.78));
      house.push(...[-0.32, 0.32].flatMap((d) => [box("beam", 0.36, 0.05, 0.34, GX + d, G.y1 + 0.005, 0.98), box("lit", 0.26, 0.07, 0.24, GX + d, G.y1 + 0.005, 1.03)]), ...[-0.42, 0.42].flatMap((d) => [box("beam", 0.05, 0.38, 0.4, G.x1 + 0.005, GY + d, 0.86), box("lit", 0.07, 0.28, 0.3, G.x1 + 0.005, GY + d, 0.91), ...[-1, 1].map((s) => box("shutter", 0.04, 0.12, 0.38, G.x1 + 0.02, GY + d + s * 0.25, 0.87))]));
      house.push(box("chim", 0.26, 0.26, 1.15, G.x1 - 0.35, G.y0 + 0.4, GZ), box("chimTop", 0.34, 0.34, 0.08, G.x1 - 0.35, G.y0 + 0.4, GZ + 1.15));
      // the square: a stall under its striped cloth, a bench, casks, flowers
      const sx = 1.4, sy = 1.6;
      house.push(...[[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.32], [0.5, 0.32]].map(([x, y]) => rod([sx + x, sy + y, 0.14], [sx + x, sy + y, y > 0 ? 0.86 : 1.05], 0.03, 0.03, "polePale", 5)), box("plank", 1.0, 0.44, 0.3, sx, sy + 0.05, 0.15), box("plankPale", 1.1, 0.5, 0.05, sx, sy + 0.05, 0.45), ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? "paintCream" : "bannerR", 0.2, 0.92, 0.04, sx - 0.5 + i * 0.2, sy + 0.02, 0.94, 0, -0.28)));
      for (let i = 0; i < 9; i++) house.push(rock(["fruitRed", "cabbage", "fruitOrange"][Math.floor(i / 3)], sx - 0.4 + i * 0.1, sy + 0.02 + (i % 3) * 0.1, 0.55, 0.075, 0.075, 0.07, rng, 0.1, 0));
      house.push(...barrel(-1.95, 0.4, 0.4, 0.17), ...barrel(-1.95, 0.8, 0.36, 0.15), box("plank", 0.8, 0.24, 0.06, -1.55, 1.85, 0.36), ...[-0.3, 0.3].map((d) => box("cutB", 0.12, 0.2, 0.22, -1.55 + d, 1.85, 0.14)));
      house.push(box("cutTop", 0.56, 0.36, 0.2, 0.38, 1.05, 0.14), ...Array.from({ length: 7 }, (_, i) => rock(["flowerR", "cabbage", "flowerY", "cabbageB"][i % 4], 0.18 + (i % 4) * 0.13, 0.96 + Math.floor(i / 4) * 0.16, 0.4, 0.09, 0.09, 0.09, rng, 0.1, 0)));
      return [...onTower(out), ...house];
    },
  ],
  site: [
    () => [
      ...stoneBlock(-2.1, -1.3, 1.1, 1.6, 0.3, 0.14), ...stoneBlock(-2.0, -1.45, 1.15, 1.55, 0.25, 0.44, "cutTop"), ...Array.from({ length: 5 }, (_, i) => trunk([1.0 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 1.0, i > 2 ? 0.45 : 0.25], [1.0 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), 2.15, i > 2 ? 0.45 : 0.25], 0.11, "log", "logCut", 7, 2)).flat(),
      // the shaft begins, course by course, between the first poles
      ...onTower([box("cut", 2.0, 0.3, 0.3, 0, -0.85, 0.9), box("cut", 0.3, 1.5, 0.3, -0.85, -0.1, 0.9), box("cutTop", 0.3, 0.7, 0.25, -0.85, -0.5, 1.2), ...[[-1.4, -0.9], [-1.4, 0.9], [-0.9, 1.4], [0.9, 1.4]].map(([x, y]) => post(x, y, 2.1, 0.045, "polePale")), box("plankPale", 0.3, 2.0, 0.05, -1.4, 0, 1.25)]),
    ],
    () => {
      const out: Primitive[] = [], r = 1.42;
      for (const [x, y] of [[-r, -0.95], [-r, 0.95], [-0.95, r], [0.95, r]]) out.push(post(x, y, SHAFT + 1.0, 0.045, "polePale"));
      for (let z = 1.25; z < SHAFT + 1; z += 1.1) out.push(box("plankPale", 0.32, 2.2, 0.05, -r, 0, z), box("plankPale", 2.2, 0.32, 0.05, 0, r, z), rod([-r, -0.95, z - 1.0], [-r, 0.95, z], 0.025, 0.025, "pole", 5), rod([0.95, r, z - 1.0], [-0.95, r, z], 0.025, 0.025, "pole", 5));
      return [...onTower(out), ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? "plankPale" : "plank", 0.26, 1.2, 0.05, 1.05 + (i % 3) * 0.29, 1.6, 0.15 + Math.floor(i / 3) * 0.06)), ...stoneBlock(-2.1, -1.4, 1.6, 2.05, 0.3, 0.14)];
    },
    () => [...onTower([...ladder([-1.75, 0.3, 0.14], [-1.3, 0.3, SHAFT], 0.34, 12)]), ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? "tile" : "tileB", 0.4, 0.26, 0.07, 0.35 + (i % 2) * 0.42, 1.9, 0.15 + Math.floor(i / 2) * 0.07))],
  ],
};

// ---------- the antenna ----------

/** The middle of the great mast, and the heights of its two decks, of its head and of the point of its needle. */
const MX = 0.25, MY = -0.45, SPRING = 0.72, DECK1 = 3.2, DECK2 = 6.3, HEAD = 9.6, ORB = 10.55, TIP = 13.2;
/** The half width of the mast at `z`: wide at the foot, drawn in as it rises. */
const half = (z: number): number => 0.17 + 1.85 * Math.exp(-z / 3.3);
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const legs = (z: number): Vec3[] => CORNERS.map(([x, y]) => [MX + x * half(z), MY + y * half(z), z]);
const PIER = half(SPRING);
const around = (n: number, r: number, z: number): Vec3[] => Array.from({ length: n + 1 }, (_, i) => [MX + Math.cos((i / n) * TAU) * r, MY + Math.sin((i / n) * TAU) * r, z]);
const ring = (role: string, r: number, z: number, w: number, n = 28, gaps = 0): Primitive[] => {
  const at = around(n, r, z);
  return at.slice(0, n).flatMap((p, i) => gaps && i % gaps >= gaps - 2 ? [] : [beam(role, p, at[i + 1], w)]);
};
/** A lattice tower from `z0` to `z1` in `n` panels, its legs curved, its colour changing every `band` panels. */
function lattice(z0: number, z1: number, n: number, r: number, roles: string[], band = 2): Primitive[] {
  const out: Primitive[] = [], h = (z1 - z0) / n;
  for (let k = 0; k < n; k++) {
    const a = legs(z0 + k * h), b = legs(z0 + (k + 1) * h), role = roles[Math.floor(k / band) % roles.length];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      out.push(rod(a[i], b[i], r, r * 0.95, role, 8), rod(a[i], b[j], r * 0.36, r * 0.36, role, 5), rod(a[j], b[i], r * 0.36, r * 0.36, role, 5), rod(b[i], b[j], r * 0.42, r * 0.42, role, 5));
    }
  }
  return out;
}
/** A deck round the mast at `z`: its floor, its rail of brass, its lamps. */
function deck(z: number): Primitive[] {
  const s = half(z) + 0.36, rail = z + 0.34;
  const at: Vec3[] = CORNERS.map(([x, y]) => [MX + x * s, MY + y * s, rail]);
  return [
    box("copperDark", 2 * s - 0.1, 2 * s - 0.1, 0.1, MX, MY, z - 0.14), box("white", 2 * s + 0.08, 2 * s + 0.08, 0.13, MX, MY, z - 0.04),
    ...at.flatMap((p, i) => {
      const q = at[(i + 1) % 4], mid: Vec3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, rail];
      return [beam("brass", p, q, 0.06), ...[p, mid].map((c) => rod([c[0], c[1], z + 0.08], [c[0], c[1], rail], 0.022, 0.022, "brass", 5)), cyl("lit", 0.08, 0.13, p[0], p[1], rail, 8)];
    }),
  ];
}
/** The great arch between two legs of the foot, on each of the four sides. */
function arches(): Primitive[] {
  const out: Primitive[] = [], N = 14;
  for (let side = 0; side < 4; side++) {
    const pt = (i: number, lift: number): Vec3 => {
      const t = i / N, z = 0.95 + Math.sin(t * Math.PI) * 1.65 + lift, s = half(z), u = (2 * t - 1) * s;
      return [[MX + u, MY - s, z], [MX + s, MY + u, z], [MX - u, MY + s, z], [MX - s, MY - u, z]][side] as Vec3;
    };
    for (let i = 0; i < N; i++) out.push(beam("white", pt(i, 0), pt(i + 1, 0), 0.13), beam("brass", pt(i, 0.2), pt(i + 1, 0.2), 0.06));
    for (let i = 2; i < N; i += 2) out.push(rod(pt(i, 0), pt(i, 0.2), 0.02, 0.02, "white", 5));
  }
  return out;
}
/** A dish turned by `a` about z, its face up by a part. */
const dish = (x: number, y: number, z: number, r: number, a: number): Primitive[] =>
  moved(turned([
    { shape: "lathe", sides: 18, role: "mastWhite", pos: [0, 0, 0], rot: [-1.0, 0, 0], profile: [[0.02, 0], [r * 0.6, r * 0.12], [r, r * 0.36]] }, { shape: "lathe", sides: 18, role: "concreteB", pos: [0, -0.03, -0.02], rot: [-1.0, 0, 0], profile: [[r * 0.98, r * 0.33], [r * 0.6, r * 0.08], [0.02, -0.03]] },
    rod([0, 0, 0], [0, r * 0.72, r * 0.47], 0.025, 0.025, "iron", 5), rock("brass", 0, r * 0.74, r * 0.48, 0.09, 0.09, 0.09, () => 0.5, 0, 1),
  ], a), x, y, z);
/** A ball of light. */
const globe = (z: number, r: number): Primitive => ({ shape: "lathe", sides: 18, role: "lit", pos: [MX, MY, z], profile: Array.from({ length: 9 }, (_, i) => [Math.max(0.02, Math.sin((i / 8) * Math.PI) * r), -Math.cos((i / 8) * Math.PI) * r]) });

/** What waits by the foot of the mast while one builds. */
const pile = (): Primitive[] => [...crate(2.3, 2.0, 0.06, 0.42, 0.2), ...crate(1.85, 2.3, 0.06, 0.34, 0.5), ...Array.from({ length: 4 }, (_, i) => box("mastRed", 1.5, 0.11, 0.11, -1.0 + Math.floor(i / 2) * 0.05, 2.2 + (i % 2) * 0.16, 0.06 + Math.floor(i / 2) * 0.11))];
/** The crane at the top of what is built, its girder hanging beside the mast. */
const crane = (z: number): Primitive[] => {
  const x = MX + half(z) + 0.55, y = MY + half(z) + 0.55;
  return [beam("polePale", [MX, MY, z], [MX, MY, z + 1.1], 0.09), beam("polePale", [MX, MY, z + 1.05], [x, y, z + 1.2], 0.08), rod([x, y, z + 1.18], [x, y, z - 0.6], 0.014, 0.014, "rope", 4), box("mastWhite", 0.5, 0.1, 0.1, x, y, z - 0.68)];
};

const antenna: Monument = {
  w: 6,
  d: 6,
  stages: [
    // the first floor: the terrace, the piers, the house of the machines under its dome, the legs and their arches, a deck
    () => {
      const out: Primitive[] = [
        slab("gravel", round([-2.95, 2.95, -2.95, 2.95], 0.6), 0, 0.06), slab("concreteB", round([-1.95, 2.85, -2.65, 1.75], 0.3), 0.06, 0.2), slab("concrete", round([-1.82, 2.72, -2.52, 1.62], 0.24), 0.2, 0.3),
        ...[0, 1, 2].map((i) => box("concrete", 1.5 + i * 0.16, 0.17, 0.08, MX, 1.82 + i * 0.16, 0.2 - i * 0.07)),
      ];
      for (const [x, y] of CORNERS) {
        const px = MX + x * PIER, py = MY + y * PIER;
        out.push(box("brickA", 0.74, 0.74, 0.3, px, py, 0.3), box("copper", 0.78, 0.78, 0.07, px, py, 0.5), box("brickA", 0.56, 0.56, 0.12, px, py, 0.57), box("white", 0.64, 0.64, 0.09, px, py, 0.68));
      }
      out.push(cyl("brickA", 0.84, 0.72, MX, MY, 0.3, 8), cyl("white", 0.92, 0.1, MX, MY, 1.02, 8), { shape: "lathe", sides: 16, role: "copper", pos: [MX, MY, 1.12], profile: [[0.8, 0], [0.72, 0.28], [0.5, 0.5], [0.24, 0.62], [0.02, 0.66]] }, cyl("brass", 0.1, 0.22, MX, MY, 1.76, 8));
      for (let i = 0; i < 8; i++) if (i !== 2) out.push(...moved(turned([box("lit", 0.2, 0.05, 0.36, 0, 0.8, 0.5)], (i * Math.PI) / 4), MX, MY, 0));
      out.push(box("teal", 0.36, 0.08, 0.5, MX, MY + 0.8, 0.3), ...lattice(SPRING, DECK1, 4, 0.125, ["mastRed"]), ...arches(), ...deck(DECK1));
      return out;
    },
    // the second floor: the white mast from the first deck to the second
    () => [...lattice(DECK1, DECK2, 5, 0.09, ["mastWhite"]), ...deck(DECK2)],
    // the third floor: the needle of red and white, its head
    () => [...lattice(DECK2, HEAD, 6, 0.062, ["mastRed", "mastWhite"]), box("white", 2 * half(HEAD) + 0.3, 2 * half(HEAD) + 0.3, 0.12, MX, MY, HEAD)],
    // the signal: the ball of light in its rings, two dishes high up, the banners, the lamps of the square, the waves
    () => {
      const out: Primitive[] = [
        cyl("brass", 0.17, 0.3, MX, MY, HEAD + 0.12, 10), globe(ORB, 0.52), ...ring("brass", 0.72, ORB, 0.09), ...ring("copper", 0.6, ORB + 0.36, 0.05), ...ring("copper", 0.6, ORB - 0.36, 0.05),
        ...[0, 1, 2, 3].map((i) => rod([MX, MY, HEAD + 0.3], [MX + Math.cos((i * TAU) / 4) * 0.72, MY + Math.sin((i * TAU) / 4) * 0.72, ORB], 0.035, 0.035, "brass", 6)),
        rod([MX, MY, ORB + 0.45], [MX, MY, TIP], 0.085, 0.025, "brass", 8), ...ring("brass", 0.26, ORB + 1.05, 0.05, 12), ...ring("brass", 0.17, ORB + 1.55, 0.04, 12), cyl("red", 0.09, 0.16, MX, MY, TIP, 8),
        ...ring("wave", 1.3, ORB + 0.3, 0.07, 32, 8), ...ring("wave", 1.95, ORB + 0.62, 0.065, 40, 8),
        ...dish(MX - 0.45, MY + 0.55, DECK2 + 0.45, 0.4, Math.PI / 4), ...dish(MX + 0.6, MY + 0.45, DECK2 + 0.42, 0.33, -Math.PI / 4),
      ];
      for (const x of [-0.55, 0.55]) {
        const y = MY + half(DECK1) + 0.42, z = DECK1 - 0.62;
        out.push(box("bannerR", 0.3, 0.04, 0.95, MX + x, y, z - 0.35), box("bannerO", 0.3, 0.05, 0.09, MX + x, y + 0.005, z + 0.2), box("brass", 0.4, 0.06, 0.05, MX + x, y, z + 0.6));
      }
      for (const [lx, ly] of [[-1.0, 2.2], [1.5, 2.2], [-2.4, 0.9], [-2.4, -1.8], [2.75, -2.5]]) out.push(rod([lx, ly, 0.06], [lx, ly, 0.95], 0.04, 0.03, "iron", 6), cyl("lit", 0.09, 0.15, lx, ly, 0.95, 8), cyl("brass", 0.12, 0.05, lx, ly, 1.1, 8));
      return out;
    },
  ],
  site: [() => [...pile(), ...crane(DECK1)], () => [...pile(), ...crane(DECK2)], () => [...pile(), ...crane(HEAD)], () => pile()],
};

export const MONUMENTS: Readonly<Record<string, Monument>> = { hall, belfry, lighthouse, antenna };

/** Stage `n` (from 1) of a monument, all that is done before it with it; `site`: with what stands there while it is built. */
export function monumentStage(kind: string, n: number, site = false): Primitive[] {
  const m = MONUMENTS[kind], at = Math.max(1, Math.min(m.stages.length, n));
  const all = [...m.stages.slice(0, at).flatMap((draw, i) => draw(subRng(7, `${kind} ${i}`))), ...(site ? m.site[at - 1](subRng(7, `${kind} site`)) : [])];
  return all.map((p) => ({ ...p, role: `monument.${p.role}` }) as Primitive);
}

/** The finished monuments, as models cut in tiles for the quarter they stand in. */
export const MONUMENT_MODELS: Record<string, Model> = Object.fromEntries(Object.entries(MONUMENTS).map(([kind, { w, d, stages }]) => [kind, { w, d, parts: { a: () => monumentStage(kind, stages.length) } }]));

const named = <T>(of: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(of).map(([role, v]) => [`monument.${role}`, v]));
export const MONUMENTS_PALETTE: Record<string, string> = named({ ...ages.palette as Record<string, string>, ...PALETTE, ...Object.fromEntries(Object.entries(STUDY).map(([role, v]) => [`h_${role}`, v])) });
export const MONUMENTS_MATERIALS: NonNullable<BuildingArchetype["materials"]> = named({ ...ages.materials, lit: "lit", h_lit: "lit", h_glow: "lit", glass: "glass", flame: "fire", fire: "fire" });
