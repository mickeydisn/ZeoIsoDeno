/**
 * The viaduct as Iso game 2 draws it (the 3D keeps its own): stone arches, the deck and its track, at the height of a rail
 * bridge 6 levels over its plot (game/water/viaduct.ts). The finished one is laid tile by tile (`viaductSpan`), so a real
 * boat passes under it, and a line drawn on goes on with the same arches; what stands at its foot is
 * apart (`VIADUCT_FEET`). `stage` 1 to 3 is the monument being built (Piles, Arches, Voie), 4 the whole one, for the
 * menus and the hand. 5 x 5 tiles. Pure.
 */
import { tradeAnims, type Trade } from "../../../../asset/isoLife/living/people.ts";
import { type Poly, PX_LEVEL, PX_TILE, yaw } from "../../../../asset/isoLife/solid.ts";
import { hexColor, modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box } from "../../kits/drawing/hameauOutils.ts";
import { ISO_PERSON } from "./heights.ts";
import type { ColoredFace, Vec3 } from "../../types.ts";

/** A person of the iso game, in tiles. */
const PERSON = ISO_PERSON;
/** Sheet px that a level of the land rises, and the top of a rail over its level. */
const LEVEL = 26, RAIL_UP = 2;
/** The deck of a bridge `n` levels up: its track lies 0.21 over it. */
const deckAt = (n: number): number => (LEVEL * n + RAIL_UP) / PX_LEVEL - 0.21;
/** The levels of the monument's own deck (`VIADUCT` in the rules of the iso game). */
export const VIADUCT_UP = 6;
const DECK = deckAt(VIADUCT_UP);
const DECK_WIDE = 1.4;

const COLOURS: Record<string, string> = {
  stone: "#b9ad95", stoneDark: "#948871", stoneLight: "#d2c7ae", water: "#214965", foam: "#86cbe6", grass: "#3d532a", leaf: "#4f9436", moss: "#5f8f33",
  sand: "#cdb47f", rock: "#8f877b", reed: "#9fb040", reedTip: "#8a5a32", wood: "#8a5a32", woodDark: "#5f3d24", iron: "#4a4644",
  steel: "#8d9298", red: "#c2402e", white: "#f1eadb", suit: "#e2782b", trousers: "#35507a", skin: "#e8b08a", roof: "#b4482f", wall: "#e3d3b0", glass: "#ffd27a",
};

const paint = (shapes: Primitive[], base: number): ColoredFace[] =>
  modelFaces(shapes).map((f) => {
    const role = f.role.split("^")[0];
    return { pts: f.pts, color: hexColor(COLOURS[role] ?? "#ff00ff"), solid: base + (f.solid ?? 0), material: role === "glass" ? "lit" : "plain" } as ColoredFace;
  });

// ---------- the stones ----------

const PIERS = [-2.3, -0.8, 0.8, 2.3];

const piers = (top: number): Primitive[] =>
  PIERS.flatMap((x) => [
    box("stoneDark", 0.46, 1.32, 0.28, x, 0, 0.04),
    box("stone", 0.34, 1.14, top - 0.32, x, 0, 0.32),
    ...(top > 1.2 ? [box("stoneLight", 0.42, 1.22, 0.09, x, 0, springOf(top) - 0.05)] : []),
  ]);

/** Half the middle arch, and what the arches leave of wall over them. */
const REACH = 0.63, WALL = 0.3;
/** Where the arches spring under a deck at `top`: a half circle, flatter when there is no room for one. */
const springOf = (top: number): number => Math.max(0.12, top - WALL - REACH);

/** A stone arch between x0 and x1 under a deck at `top`: its stones, the wall above them. */
function arch(x0: number, x1: number, top: number): Primitive[] {
  const c = (x0 + x1) / 2, r = (x1 - x0) / 2, z = springOf(top), high = top - WALL - z, n = Math.max(7, Math.round(r * 13)), step = (x1 - x0) / n, out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n, x = x0 + step * (i + 0.5);
    out.push({ shape: "box", size: [(Math.PI * r) / n + 0.02, DECK_WIDE - 0.1, 0.15], role: i % 2 ? "stoneLight" : "stoneDark", pos: [c + Math.cos(a) * r, 0, z - 0.07 + Math.sin(a) * high], rot: [0, Math.PI / 2 - a, 0] });
    const low = Math.min(top - 0.02, z + high * Math.sqrt(Math.max(0, 1 - ((x - c) / r) ** 2)) + 0.05);
    out.push(box("stone", step + 0.004, DECK_WIDE - 0.18, top - low, x, 0, low));
  }
  return out;
}

/** Blocks standing a little proud of the piers and the wall, and moss: the stone reads as cut. */
function courses(top: number): Primitive[] {
  const out: Primitive[] = [], at = (k: number) => ["stoneLight", "stoneDark", "stone"][k % 3];
  for (const s of [-1, 1]) {
    PIERS.forEach((x, i) => {
      for (let z = 0.44, k = i; z < Math.min(top - 0.2, springOf(top) - 0.1); z += 0.26, k++) out.push(box(at(k), 0.19, 0.04, 0.12, x + (k % 2 ? 0.06 : -0.06), s * 0.575, z));
      out.push(box("moss", 0.3, 0.05, 0.11, x + (i % 2 ? 0.05 : -0.05), s * 0.665, 0.3), box("moss", 0.16, 0.05, 0.08, x - 0.08, s * 0.665, 0.4));
    });
    if (top > 0.8) {
      // above the piers: the courses of the wall
      [[-2.3, 0.24], [-2.3, 0.6], [-0.8, 0.34], [-0.8, 0.64], [0.8, 0.3], [0.8, 0.62], [2.3, 0.26], [2.3, 0.6]].forEach(([x, down], k) =>
        out.push(box(at(k), 0.24, 0.04, 0.13, x, s * (DECK_WIDE / 2 - 0.085), top - down))
      );
      out.push(box("moss", 0.3, 0.05, 0.09, -0.85, s * (DECK_WIDE / 2 - 0.08), top - 0.1), box("moss", 0.22, 0.05, 0.14, 0.8, s * (DECK_WIDE / 2 - 0.08), top - 0.8));
    }
  }
  return out;
}

const arches = (top: number): Primitive[] => [...arch(-2.13, -0.97, top), ...arch(-0.63, 0.63, top), ...arch(0.97, 2.13, top)];
/** Half an arch at each end, towards the next five tiles. */
const beyond = (top: number): Primitive[] => [box("stone", 0.06, DECK_WIDE - 0.18, top - 0.32, -2.47, 0, 0.32), box("stone", 0.06, DECK_WIDE - 0.18, top - 0.32, 2.47, 0, 0.32)];

// ---------- on the deck ----------

const deck = (top: number, x = 0, long = 5.04): Primitive[] => [box("stoneDark", long, DECK_WIDE + 0.06, 0.14, x, 0, top)];

const track = (top: number, x = 0, long = 5.04): Primitive[] => [
  ...Array.from({ length: Math.round(long / 0.25) }, (_, i) => box("woodDark", 0.12, 0.9, 0.035, x - Math.floor(long / 2 * 4) / 4 + 0.125 + i * 0.25, 0, top + 0.14)).filter((p) => Math.abs(p.pos![0] - x) < long / 2),
  ...[-0.29, 0.29].map((y) => box("steel", long, 0.055, 0.04, x, y, top + 0.17)),
];

const parapet = (top: number, x = 0, long = 5.04): Primitive[] =>
  [-1, 1].flatMap((s) => [
    box("stoneLight", long, 0.09, 0.2, x, s * (DECK_WIDE / 2 - 0.02), top + 0.14),
    ...[-2, -1, 0, 1, 2].filter((p) => Math.abs(p - x) < long / 2).map((p) => box("stoneDark", 0.16, 0.13, 0.32, p, s * (DECK_WIDE / 2 - 0.02), top + 0.14)),
  ]);

/** The stop at an end where no rail goes on: two posts, a red and white beam, before the last sleeper. */
const stop = (top: number, x: number): Primitive[] => [
  ...[-0.3, 0.3].map((y) => box("wood", 0.12, 0.12, 0.42, x, y, top + 0.14)),
  ...[-0.4, -0.2, 0, 0.2, 0.4].map((y, i) => box(i % 2 ? "white" : "red", 0.1, 0.2, 0.17, x - Math.sign(x) * 0.1, y, top + 0.36)),
];

/** A figure of the iso sheets (sheet px, facing +x) as faces of the map, turned by `heading` and put at `at`. */
function figure(polys: Poly[], at: Vec3, heading = 0): ColoredFace[] {
  return polys.map((f) => ({
    pts: f.pts.map((p) => {
      const q = yaw(p, heading);
      return [at[0] + q[0] / PX_TILE, at[1] - q[1] / PX_TILE, at[2] + q[2] / PX_LEVEL] as Vec3;
    }).reverse(),
    color: [f.color >> 16 & 255, f.color >> 8 & 255, f.color & 255].map((v) => v / 255) as Vec3,
    material: "plain",
  }));
}

/** An inhabitant of the game standing at `at`, looking `heading` degrees. */
const person = (trade: Trade, female: boolean, at: Vec3, heading: number): ColoredFace[] => figure(tradeAnims(trade, female)[0].draw(0), at, heading);

const ladder = (x: number, y: number): Primitive[] => [
  ...[-0.17, 0.17].map((dx) => box("wood", 0.06, 0.06, DECK + 0.5, x + dx, y, 0.04)),
  ...Array.from({ length: Math.floor((DECK + 0.2) / 0.27) }, (_, i) => box("wood", 0.3, 0.05, 0.05, x, y, 0.3 + i * 0.27)),
];

/** The keeper's house: a door a person walks through, two windows, a red roof, a chimney. */
const house = (x: number, y: number): Primitive[] => {
  const w = 1.05, d = 0.9, h = PERSON * 1.35;
  const slope = (s: number): Primitive => ({ shape: "box", size: [w + 0.16, d * 0.66, 0.1], role: "roof", pos: [x, y + s * d * 0.24, h + 0.2], rot: [-s * 0.62, 0, 0] });
  return [
    box("stoneDark", w + 0.08, d + 0.08, 0.14, x, y, 0.04),
    box("wall", w, d, h, x, y, 0.04),
    box("wall", w - 0.02, d * 0.5, 0.22, x, y, h),
    slope(1), slope(-1),
    box("woodDark", 0.36, 0.05, PERSON * 1.15, x - 0.22, y - d / 2, 0.04),
    box("glass", 0.24, 0.05, 0.3, x + 0.27, y - d / 2, 0.66),
    box("glass", 0.05, 0.26, 0.3, x - w / 2, y, 0.66),
    box("rock", 0.18, 0.18, 0.52, x + 0.28, y - 0.18, h + 0.12),
  ];
};

/** Scaffolding planks and poles round a pier being built. */
const scaffold = (x: number, top: number): Primitive[] => [
  ...[-0.3, 0.3].flatMap((dx) => box("wood", 0.06, 0.06, top + 0.35, x + dx, -0.74, 0.04)),
  ...[0.55, 1.15].filter((z) => z < top + 0.3).map((z) => box("sand", 0.72, 0.22, 0.05, x, -0.74, z)),
];

/** The blocks waiting on the bank. */
const stock = (): Primitive[] => [[1.6, -1.5, 0], [1.98, -1.52, 0], [1.78, -1.5, 0.24], [1.66, -1.92, 0], [-1.65, -1.6, 0]].map(([x, y, z]) => box("stoneLight", 0.34, 0.3, 0.23, x, y, 0.04 + z));

export type ViaductStage = 1 | 2 | 3 | 4;

/** The monuments whose sheet has a picture per stage being built (`stage_<model>_1..3`). */
export const STAGED_MODELS = ["viaduc"];

/** The middle of a 5 x 5 footprint is tile (2, 2). */
const placed = (faces: ColoredFace[]): ColoredFace[] => faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] + 2, p[1] + 2, p[2]] as Vec3) }));

const middle = (faces: ColoredFace[]): Poly[] =>
  faces.map((f) => ({
    pts: f.pts.map((p) => [p[0] * PX_TILE, -p[1] * PX_TILE, p[2] * PX_LEVEL] as Vec3).reverse(),
    color: f.color.reduce((n, v) => n * 256 + Math.round(v * 255), 0),
  }));

/**
 * Tile `k` (0 to 4, along +x) of the five of the viaduct, `n` levels over the ground under it, facing +x, in sheet px:
 * the great viaduct is made of them, and so is the bridge that goes on from it, five by five.
 */
export function viaductSpan(k: number, n: number): Poly[] {
  const top = deckAt(n), x = k - 2, own = [...piers(top), ...arches(top), ...courses(top), ...beyond(top)].filter((p) => Math.min(4, Math.max(0, Math.round(p.pos![0] + 2))) === k);
  return middle(paint([...own, ...deck(top, x, 1.01), ...track(top, x, 1.01), ...parapet(top, x, 1.01)].map((p) => ({ ...p, pos: [p.pos![0] - x, p.pos![1], p.pos![2]] as Vec3 })), 3e6));
}

/** The stop of its end towards +x, on that tile. */
export const viaductStop = (): Poly[] => middle(paint(stop(DECK, 0.36), 3e6));

const at = (shapes: Primitive[], folk: ColoredFace[], x: number, y: number): Poly[] =>
  middle([...paint(shapes, 3e6), ...folk].map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] - x, p[1] - y, p[2]] as Vec3) })));

/** What stands at the foot of the finished viaduct, each on one tile of its plot (from its corner, at turn 0). */
export const VIADUCT_FEET: Record<string, { x: number; y: number; draw: () => Poly[] }> = {
  house: { x: 0, y: 0, draw: () => at(house(-1.92, -1.9), [], -2, -2) },
  keeper: { x: 1, y: 0, draw: () => at([], person("farmer", true, [-1.0, -2.0, 0], 270), -1, -2) },
  ladder: { x: 4, y: 1, draw: () => at(ladder(2.0, -0.78), person("smith", false, [1.85, -1.2, 0], 250), 2, -1) },
};

const PARTS = {
  arches: (): Primitive[] => [...piers(DECK), ...arches(DECK), ...courses(DECK)],
  deck: (): Primitive[] => [...deck(DECK), ...track(DECK), ...parapet(DECK)],
};

/** The faces of the viaduct at a stage, in the map's frame, its footprint starting on tile (0, 0). */
export function isoViaduct(stage: ViaductStage): ColoredFace[] {
  const shapes: Primitive[] = [], folk: ColoredFace[] = [];
  const worker = () => folk.push(...person("builder", false, [1.7, -2.2, 0], 100));
  const low = DECK * 0.62;
  if (stage === 1) shapes.push(...piers(low), ...courses(low), ...PIERS.flatMap((x) => scaffold(x, low)), ...stock()), worker();
  if (stage === 2) shapes.push(...PARTS.arches(), ...scaffold(PIERS[1], DECK - 0.4), ...scaffold(PIERS[2], DECK - 0.4), ...stock()), worker();
  if (stage >= 3) shapes.push(...PARTS.arches(), ...PARTS.deck(), ...stop(DECK, 2.36), ...stop(DECK, -2.36));
  if (stage === 3) shapes.push(...stock(), ...ladder(2.0, -0.78)), worker();
  if (stage === 4) {
    shapes.push(...ladder(2.0, -0.78), ...house(-1.92, -1.9));
    // one at the foot of the ladder, one before the keeper's door
    folk.push(...person("smith", false, [1.85, -1.2, 0], 250), ...person("farmer", true, [-1.0, -2.0, 0], 270));
  }
  return placed([...paint(shapes, 3e6), ...folk]);
}
