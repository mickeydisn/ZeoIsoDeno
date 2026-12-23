/**
 * The viaduct as Iso game 2 draws it (the 3D keeps its own): tall stone arches a boat passes under, a river
 * with its banks, and on top the engine and tender of the game (isoLife/trainFigures.ts) between two portals.
 * Beside them: lamps, a signal, a ladder, the keeper's house and the game's people. `stage` 1 to 3 is the
 * monument being built (Piles, Arches, Voie), 4 the finished one. 5 x 5 tiles. Pure.
 */
import { tradeAnims, type Trade } from "../../../asset/isoLife/people.ts";
import { type Poly, PX_LEVEL, PX_TILE, yaw } from "../../../asset/isoLife/solid.ts";
import { TRAINS } from "../../../asset/isoLife/trainFigures.ts";
import { hexColor, modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { box, cyl } from "../kits/hameauOutils.ts";
import { ISO_PERSON } from "./isoHeights.ts";
import type { ColoredFace, Vec3 } from "../types.ts";

/** A person of the iso game, in tiles. */
const PERSON = ISO_PERSON;
const DECK = 2.3;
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

// ---------- the river and the stones ----------

const ground = (): Primitive[] => [
  box("grass", 4.98, 4.98, 0.04, 0, 0, 0),
  box("water", 2.1, 4.98, 0.012, 0, 0, 0.04),
  ...[-1, 1].flatMap((s) => [box("sand", 0.2, 4.98, 0.03, s * 1.14, 0, 0.04), box("foam", 0.04, 4.98, 0.006, s * 1.01, 0, 0.052)]),
  // ripples
  ...[[-0.45, 1.9], [0.35, 1.2], [-0.2, -1.4], [0.5, -2.1], [0.15, 2.25]].map(([x, y]) => box("foam", 0.42, 0.04, 0.004, x, y, 0.053)),
];

const stoneAt = (x: number, y: number, r: number): Primitive[] => [
  cyl("rock", r, r * 0.8, x, y, 0.04, 6, r * 0.55),
  cyl("rock", r * 0.6, r * 0.55, x + r * 0.9, y - r * 0.5, 0.04, 5, r * 0.3),
];
const reeds = (x: number, y: number): Primitive[] =>
  [[0, 0, 0.42], [0.09, 0.05, 0.33], [-0.07, 0.08, 0.36], [0.03, -0.09, 0.28]].flatMap(([dx, dy, h]) => [
    box("reed", 0.035, 0.035, h, x + dx, y + dy, 0.04),
    box("reedTip", 0.055, 0.055, 0.1, x + dx, y + dy, 0.04 + h),
  ]);

const banks = (): Primitive[] => [
  ...stoneAt(-1.2, 1.55, 0.2), ...stoneAt(1.12, -1.35, 0.17), ...stoneAt(0.95, 2.1, 0.13),
  ...reeds(-1.0, 2.2), ...reeds(1.08, 1.45), ...reeds(-1.05, -1.3), ...reeds(1.0, -2.25),
  // two round bushes on the far bank
  cyl("leaf", 0.3, 0.3, -1.75, -0.95, 0.04, 7, 0.36), cyl("leaf", 0.36, 0.28, -1.75, -0.95, 0.34, 7, 0.14),
  cyl("leaf", 0.2, 0.2, 1.75, 1.95, 0.04, 7, 0.24), cyl("leaf", 0.24, 0.18, 1.75, 1.95, 0.24, 7, 0.08),
];

const PIERS = [-2.28, -1.27, 1.27, 2.28];

const piers = (top: number): Primitive[] =>
  PIERS.flatMap((x) => [
    box("stoneDark", 0.46, 1.32, 0.28, x, 0, 0.04),
    box("stone", 0.34, 1.14, top - 0.32, x, 0, 0.32),
    ...(top > 1.4 ? [box("stoneLight", 0.42, 1.22, 0.09, x, 0, 1.3)] : []),
  ]);

/** A stone arch between x0 and x1 springing at `z`: voussoirs on a half circle, the wall above them up to `top`. */
function arch(x0: number, x1: number, z: number, top: number): Primitive[] {
  const c = (x0 + x1) / 2, r = (x1 - x0) / 2, n = Math.max(7, Math.round(r * 13)), step = (x1 - x0) / n, out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n, x = x0 + step * (i + 0.5);
    out.push({ shape: "box", size: [(Math.PI * r) / n + 0.02, DECK_WIDE - 0.1, 0.15], role: i % 2 ? "stoneLight" : "stoneDark", pos: [c + Math.cos(a) * r, 0, z - 0.07 + Math.sin(a) * r], rot: [0, Math.PI / 2 - a, 0] });
    const low = Math.min(top - 0.02, z + Math.sqrt(Math.max(0, r * r - (x - c) ** 2)) + 0.05);
    out.push(box("stone", step + 0.004, DECK_WIDE - 0.18, top - low, x, 0, low));
  }
  return out;
}

/** Blocks standing a little proud of the piers and the wall, and moss: the stone reads as cut. */
function courses(top: number): Primitive[] {
  const out: Primitive[] = [], at = (k: number) => ["stoneLight", "stoneDark", "stone"][k % 3];
  for (const s of [-1, 1]) {
    PIERS.forEach((x, i) => {
      for (let z = 0.44, k = i; z < Math.min(top - 0.2, 1.2); z += 0.26, k++) out.push(box(at(k), 0.19, 0.04, 0.12, x + (k % 2 ? 0.06 : -0.06), s * 0.575, z));
      out.push(box("moss", 0.3, 0.05, 0.11, x + (i % 2 ? 0.05 : -0.05), s * 0.665, 0.3), box("moss", 0.16, 0.05, 0.08, x - 0.08, s * 0.665, 0.4));
    });
    if (top >= DECK) {
      // above the arches: the courses of the wall
      [[-2.3, 2.06], [-1.9, 2.08], [-1.27, 1.7], [-1.27, 1.98], [-0.85, 2.1], [0.9, 2.1], [1.27, 1.72], [1.27, 2.0], [1.9, 2.08], [2.3, 2.04]].forEach(([x, z], k) =>
        out.push(box(at(k), 0.24, 0.04, 0.13, x, s * (DECK_WIDE / 2 - 0.085), z))
      );
      out.push(box("moss", 0.34, 0.05, 0.09, -1.55, s * (DECK_WIDE / 2 - 0.08), DECK - 0.1), box("moss", 0.24, 0.05, 0.14, 1.3, s * (DECK_WIDE / 2 - 0.08), 1.36));
    }
  }
  return out;
}

/** A stone gate over the track at the end `x` of the deck: the train comes out of it, nothing hangs in the air. */
const portal = (x: number): Primitive[] => {
  const y = DECK_WIDE / 2 + 0.03, high = 2.1;
  return [
    ...[-1, 1].flatMap((s) => [
      box("stoneDark", 0.34, 0.3, 0.3, x, s * y, DECK + 0.14),
      box("stone", 0.28, 0.24, high, x, s * y, DECK + 0.14),
      box("stoneLight", 0.3, 0.26, 0.1, x, s * y, DECK + 1.3),
    ]),
    box("stone", 0.3, 2 * y + 0.24, 0.3, x, 0, DECK + high + 0.14),
    box("stoneDark", 0.32, 0.3, 0.34, x, 0, DECK + high + 0.12),
    box("stoneLight", 0.36, 2 * y + 0.34, 0.09, x, 0, DECK + high + 0.46),
  ];
};

const arches = (): Primitive[] => [...arch(-1.1, 1.1, 0.82, DECK), ...arch(-2.11, -1.44, 1.46, DECK), ...arch(1.44, 2.11, 1.46, DECK)];

// ---------- on the deck ----------

const RAIL = DECK + 0.14 + 0.07;

const deck = (): Primitive[] => [box("stoneDark", 5.04, DECK_WIDE + 0.06, 0.14, 0, 0, DECK)];

const track = (): Primitive[] => [
  ...Array.from({ length: 17 }, (_, i) => box("woodDark", 0.13, 0.9, 0.035, -2.4 + i * 0.3, 0, DECK + 0.14)),
  ...[-0.29, 0.29].map((y) => box("steel", 5.04, 0.055, 0.04, 0, y, DECK + 0.17)),
];

const parapet = (): Primitive[] =>
  [-1, 1].flatMap((s) => [
    box("stoneLight", 5.04, 0.09, 0.2, 0, s * (DECK_WIDE / 2 - 0.02), DECK + 0.14),
    ...[-1.27, 0, 1.27].map((x) => box("stoneDark", 0.16, 0.13, 0.34, x, s * (DECK_WIDE / 2 - 0.02), DECK + 0.14)),
  ]);

/** A lantern hung on the outer face of a gate's pillar. */
const lantern = (x: number, y: number): Primitive[] => [
  box("iron", 0.04, 0.14, 0.04, x, y + 0.05, DECK + 1.2),
  box("glass", 0.15, 0.13, 0.19, x, y - 0.01, DECK + 0.98),
  cyl("iron", 0.11, 0.07, x, y - 0.01, DECK + 1.17, 4, 0.02),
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
  ...Array.from({ length: 9 }, (_, i) => box("wood", 0.3, 0.05, 0.05, x, y, 0.3 + i * 0.28)),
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
    box("woodDark", 0.36, 0.05, PERSON * 1.15, x - 0.22, y + d / 2, 0.04),
    box("glass", 0.24, 0.05, 0.3, x + 0.27, y + d / 2, 0.66),
    box("glass", 0.05, 0.26, 0.3, x + w / 2, y, 0.66),
    box("rock", 0.18, 0.18, 0.52, x + 0.28, y - 0.18, h + 0.12),
  ];
};

/** A rowing boat on the river, someone aboard. */
const boat = (x: number, y: number): Primitive[] => [
  box("woodDark", 0.5, 1.0, 0.1, x, y, 0.05),
  ...[-0.29, 0.29].map((dx) => box("wood", 0.09, 1.06, 0.2, x + dx, y, 0.09)),
  box("wood", 0.5, 0.09, 0.2, x, y - 0.53, 0.09),
  box("wood", 0.36, 0.16, 0.18, x, y + 0.6, 0.11),
  box("wood", 0.16, 0.14, 0.16, x, y + 0.73, 0.12),
  box("sand", 0.48, 0.16, 0.05, x, y - 0.15, 0.2),
  { shape: "box", size: [1.2, 0.05, 0.04], role: "wood", pos: [x, y + 0.1, 0.34], rot: [0, 0.22, 0] },
];

/** Scaffolding planks and poles round a pier being built. */
const scaffold = (x: number, top: number): Primitive[] => [
  ...[-0.3, 0.3].flatMap((dx) => box("wood", 0.06, 0.06, top + 0.35, x + dx, -0.74, 0.04)),
  ...[0.55, 1.15].filter((z) => z < top + 0.3).map((z) => box("sand", 0.72, 0.22, 0.05, x, -0.74, z)),
];

/** The blocks waiting on the bank. */
const stock = (): Primitive[] => [[1.6, -1.5, 0], [1.98, -1.52, 0], [1.78, -1.5, 0.24], [1.66, -1.92, 0], [-1.65, -1.6, 0]].map(([x, y, z]) => box("stoneLight", 0.34, 0.3, 0.23, x, y, 0.04 + z));

// ---------- the train ----------

/** The livery of the engines stays green: its muted sage would be painted as the greys beside it. */
const greener = (f: ColoredFace): ColoredFace => {
  const [r, g, b] = f.color;
  return g > r * 1.08 && g > b * 1.15 ? { ...f, color: [r * 0.66, g * 0.98, b * 0.72] } : f;
};

/** The engine and its tender as the game draws them, whole on the deck, the engine towards +x. */
function train(): ColoredFace[] {
  const span = (polys: Poly[]) => polys.flatMap((f) => f.pts.map((p) => p[0] / PX_TILE));
  const engine = TRAINS.locomotive(0), tender = TRAINS.tender(), e = span(engine), t = span(tender);
  const front = Math.max(...e), back = Math.min(...e), gap = 0.04, length = front - back + gap + Math.max(...t) - Math.min(...t);
  return [
    ...figure(engine, [length / 2 - front, 0, RAIL], 0),
    ...figure(tender, [length / 2 - (front - back) - gap - Math.max(...t), 0, RAIL], 0),
  ].map(greener);
}

export type ViaductStage = 1 | 2 | 3 | 4;

/** The monuments whose sheet has a picture per stage being built (`stage_<model>_1..3`). */
export const STAGED_MODELS = ["viaduc"];

/** The faces of the viaduct at a stage, in the map's frame, its footprint starting on tile (0, 0). */
export function isoViaduct(stage: ViaductStage): ColoredFace[] {
  const shapes: Primitive[] = [...ground(), ...banks()], folk: ColoredFace[] = [];
  const worker = () => folk.push(...person("builder", false, [1.7, -2.2, 0.04], 100));
  if (stage === 1) shapes.push(...piers(1.3), ...courses(1.3), ...PIERS.flatMap((x) => scaffold(x, 1.3)), ...stock()), worker();
  if (stage === 2) shapes.push(...piers(DECK), ...arches(), ...courses(DECK), ...scaffold(PIERS[1], DECK - 0.4), ...scaffold(PIERS[2], DECK - 0.4), ...stock()), worker();
  if (stage >= 3) shapes.push(...piers(DECK), ...arches(), ...courses(DECK), ...deck(), ...track(), ...parapet(), ...portal(-2.42), ...portal(2.42));
  if (stage === 3) shapes.push(...stock(), ...ladder(2.0, -0.78)), worker();
  if (stage === 4) {
    shapes.push(
      ...[-2.42, 2.42].flatMap((x) => lantern(x, -DECK_WIDE / 2 - 0.19)),
      ...ladder(2.0, -0.78),
      ...house(-1.82, 1.75),
      ...boat(0.2, -1.6),
    );
    // one at the foot of the ladder, one before the door, one in the boat
    folk.push(...person("smith", false, [1.85, -1.2, 0.04], 110), ...person("farmer", true, [-1.75, -1.45, 0.04], 60), ...person("fisher", false, [0.2, -1.72, 0.2], 90));
  }
  const faces = [...paint(shapes, 3e6), ...folk, ...(stage === 4 ? train() : [])];
  // the middle of a 5 x 5 footprint is tile (2, 2)
  return faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] + 2, p[1] + 2, p[2]] as Vec3) }));
}
