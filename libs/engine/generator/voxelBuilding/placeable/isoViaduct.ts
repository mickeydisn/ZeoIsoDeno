/**
 * The viaduct as Iso game 2 draws it (the 3D keeps its own): tall stone arches a boat passes under, a river
 * with its banks, and on top the engine, tender and coach of the game's own train kits at their true sizes.
 * Beside them: lamps, a signal, a ladder, the keeper's house and people for the scale. `stage` 1 to 3 is the
 * monument being built (Piles, Arches, Voie), 4 the finished one. 5 x 5 tiles. Pure.
 */
import { hexColor, modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { box, cyl } from "../kits/hameauOutils.ts";
import { driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, LEADERS, sideRod, tenderBody } from "../kits/trainEngine.ts";
import { LIFT, wheelSet } from "../kits/trainParts.ts";
import { bogieFrame, wagonBody } from "../kits/trainWagons.ts";
import { WORKS_PALETTE } from "../kits/worksPalette.ts";
import { P } from "../kits/scaleTable.ts";
import type { ColoredFace, Vec3 } from "../types.ts";

/** The train of the author's scale: heights in P above the rail, width and length of a car in tiles. */
export const TRAIN_SIZE = { engine: 2.8 * P, coach: 2.3 * P, tender: 2 * P, width: 0.8, car: 2, tenderLength: 0.9 };

/** A person as the iso sheets draw them (about 93 px on the sheet, 78 px a tile of height). */
const PERSON = 1.18;
const DECK = 2.3;
const DECK_WIDE = 1.3;

const COLOURS: Record<string, string> = {
  stone: "#c3b79d", stoneDark: "#a4977f", stoneLight: "#d8cdb4", water: "#2b7fb4", foam: "#bfe6f2", grass: "#7aad45", leaf: "#4f9436",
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

const arches = (): Primitive[] => [...arch(-1.1, 1.1, 0.82, DECK), ...arch(-2.11, -1.44, 1.46, DECK), ...arch(1.44, 2.11, 1.46, DECK)];

// ---------- on the deck ----------

const RAIL = DECK + 0.14 + 0.07;

const deck = (): Primitive[] => [box("stoneDark", 5.04, DECK_WIDE + 0.06, 0.14, 0, 0, DECK)];

const track = (): Primitive[] => [
  ...Array.from({ length: 17 }, (_, i) => box("woodDark", 0.13, 0.82, 0.035, -2.4 + i * 0.3, 0, DECK + 0.14)),
  ...[-0.25, 0.25].map((y) => box("steel", 5.04, 0.055, 0.04, 0, y, DECK + 0.17)),
];

const parapet = (): Primitive[] =>
  [-1, 1].flatMap((s) => [
    box("stoneLight", 5.04, 0.09, 0.2, 0, s * (DECK_WIDE / 2 - 0.02), DECK + 0.14),
    ...[-2.42, -1.27, 0, 1.27, 2.42].map((x) => box("stoneDark", 0.16, 0.13, 0.34, x, s * (DECK_WIDE / 2 - 0.02), DECK + 0.14)),
  ]);

const lamp = (x: number, y: number, z: number): Primitive[] => [
  cyl("iron", 0.075, 0.1, x, y, z, 6),
  cyl("iron", 0.032, PERSON * 1.25, x, y, z, 6),
  box("glass", 0.27, 0.27, 0.3, x, y, z + PERSON * 1.25),
  cyl("iron", 0.17, 0.1, x, y, z + PERSON * 1.25 + 0.3, 4, 0.03),
];

/** A semaphore: its post, its red arm with a white band, its lamp. */
const signal = (x: number, y: number): Primitive[] => [
  cyl("stoneDark", 0.14, 0.14, x, y, 0.04, 6),
  cyl("iron", 0.045, DECK + 1.9, x, y, 0.04, 6),
  box("red", 0.66, 0.05, 0.2, x - 0.3, y, DECK + 1.55),
  box("white", 0.1, 0.07, 0.2, x - 0.45, y, DECK + 1.55),
  box("glass", 0.13, 0.13, 0.13, x, y, DECK + 1.28),
  cyl("iron", 0.08, 0.14, x, y, DECK + 1.9, 6, 0.01),
];

/** An inhabitant, `PERSON` high, standing at height `z`, facing +y. */
const person = (x: number, y: number, z: number, coat = "suit"): Primitive[] => [
  ...[-0.085, 0.085].map((dx) => box("trousers", 0.12, 0.14, PERSON * 0.36, x + dx, y, z)),
  box(coat, 0.34, 0.22, PERSON * 0.34, x, y, z + PERSON * 0.36),
  ...[-0.22, 0.22].map((dx) => box(coat, 0.09, 0.12, PERSON * 0.3, x + dx, y, z + PERSON * 0.39)),
  box("skin", 0.25, 0.23, PERSON * 0.23, x, y, z + PERSON * 0.71),
  box("woodDark", 0.29, 0.27, PERSON * 0.07, x, y, z + PERSON * 0.93),
];

const ladder = (x: number, y: number): Primitive[] => [
  ...[-0.17, 0.17].map((dx) => box("wood", 0.06, 0.06, DECK + 0.5, x + dx, y, 0.04)),
  ...Array.from({ length: 9 }, (_, i) => box("wood", 0.3, 0.05, 0.05, x, y, 0.3 + i * 0.28)),
];

/** The keeper's house: a door a person walks through, two windows, a red roof, a chimney. */
const house = (x: number, y: number): Primitive[] => {
  const w = 1.05, d = 0.9, h = PERSON * 1.3;
  const slope = (s: number): Primitive => ({ shape: "box", size: [w + 0.16, d * 0.66, 0.1], role: "roof", pos: [x, y + s * d * 0.24, h + 0.2], rot: [-s * 0.62, 0, 0] });
  return [
    box("stoneDark", w + 0.08, d + 0.08, 0.14, x, y, 0.04),
    box("wall", w, d, h, x, y, 0.04),
    box("wall", w - 0.02, d * 0.5, 0.22, x, y, h),
    slope(1), slope(-1),
    box("woodDark", 0.36, 0.05, PERSON * 1.08, x - 0.22, y + d / 2, 0.04),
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
  box("red", 0.3, 0.2, PERSON * 0.3, x, y - 0.15, 0.25),
  box("skin", 0.23, 0.21, PERSON * 0.21, x, y - 0.15, 0.25 + PERSON * 0.3),
  box("woodDark", 0.32, 0.3, 0.06, x, y - 0.15, 0.25 + PERSON * 0.51),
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

/** Faces of a kit (x across, y ahead) turned to run towards +x. */
function ahead(shapes: Primitive[], base: number): ColoredFace[] {
  return modelFaces(shapes).map((f) => {
    const c = hexColor(WORKS_PALETTE[f.role] ?? "#ff00ff"), grey = (c[0] + c[1] + c[2]) / 3;
    const color = c.map((v) => Math.max(0, Math.min(1, grey + (v - grey) * 1.2 + 0.03))) as Vec3;
    return { pts: f.pts.map((p) => [p[1], -p[0], p[2]] as Vec3), color, solid: base + (f.solid ?? 0), material: f.role === "wLamp" || f.role.startsWith("wGlow") ? "lit" : "plain" };
  });
}

/** One car, stretched to `length` and the width and `height` of the train, its middle at `x` on the rail. */
function fitted(faces: ColoredFace[], length: number, height: number, x: number): ColoredFace[] {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const f of faces) for (const p of f.pts) for (let k = 0; k < 3; k++) lo[k] = Math.min(lo[k], p[k]), hi[k] = Math.max(hi[k], p[k]);
  const kx = length / (hi[0] - lo[0]), ky = TRAIN_SIZE.width / (hi[1] - lo[1]), kz = height / hi[2];
  return faces.map((f) => ({ ...f, pts: f.pts.map((p) => [x + (p[0] - (lo[0] + hi[0]) / 2) * kx, p[1] * ky, RAIL + p[2] * kz] as Vec3) }));
}

const shifted = (shapes: Primitive[], y: number, z: number): Primitive[] => shapes.map((s) => ({ ...s, pos: [s.pos![0], s.pos![1] + y, s.pos![2] + z] }) as Primitive);
const wheels = (r: number, y: number, role?: string, spokes?: number): Primitive[] => shifted(wheelSet(r, role, spokes), y, r - LIFT);

/** The engine, tender and coach of the game: the same parts as its trains (apps/game-3d/tools/isoLife/vehicles.ts). */
function train(): ColoredFace[] {
  const engine = [
    ...engineBody(),
    ...DRIVERS.flatMap((y) => shifted(driverAxle(), y, DRIVER_R - LIFT)),
    ...LEADERS.flatMap((y) => wheels(LEADER_R, y, "wRed", 4)),
    ...[-1, 1].flatMap((s) => sideRod(s).map((q) => ({ ...q, pos: [q.pos![0] + s * 0.335, q.pos![1] - 0.05, q.pos![2] + DRIVER_R - LIFT + 0.04] }) as Primitive)),
  ];
  const tender = [...tenderBody(), ...[1, -1].flatMap((end) => [-0.15, 0.15].flatMap((y) => wheels(0.13, end * 0.45 + y)))];
  const coach = [...wagonBody("coach", 0), ...[1, -1].flatMap((end) => [...shifted(bogieFrame(), end * 0.55, -LIFT), ...[-0.15, 0.15].flatMap((y) => wheels(0.13, end * 0.55 + y))])];
  const gap = 0.05, lengths = [TRAIN_SIZE.car, TRAIN_SIZE.tenderLength, TRAIN_SIZE.car], front = (lengths.reduce((n, l) => n + l) + 2 * gap) / 2;
  return [
    ...fitted(ahead(engine, 4e6), lengths[0], TRAIN_SIZE.engine, front - lengths[0] / 2),
    ...fitted(ahead(tender, 5e6), lengths[1], TRAIN_SIZE.tender, front - lengths[0] - gap - lengths[1] / 2),
    ...fitted(ahead(coach, 6e6), lengths[2], TRAIN_SIZE.coach, -front + lengths[2] / 2),
  ];
}

export type ViaductStage = 1 | 2 | 3 | 4;

/** The monuments whose sheet has a picture per stage being built (`stage_<model>_1..3`). */
export const STAGED_MODELS = ["viaduc"];

/** The faces of the viaduct at a stage, in the map's frame, its footprint starting on tile (0, 0). */
export function isoViaduct(stage: ViaductStage): ColoredFace[] {
  const shapes: Primitive[] = [...ground(), ...banks()];
  if (stage === 1) shapes.push(...piers(1.3), ...PIERS.flatMap((x) => scaffold(x, 1.3)), ...stock(), ...person(1.7, -2.2, 0.04));
  if (stage === 2) shapes.push(...piers(DECK), ...arches(), ...scaffold(PIERS[1], DECK - 0.4), ...scaffold(PIERS[2], DECK - 0.4), ...stock(), ...person(1.7, -2.2, 0.04));
  if (stage >= 3) shapes.push(...piers(DECK), ...arches(), ...deck(), ...track(), ...parapet());
  if (stage === 3) shapes.push(...stock(), ...ladder(2.28, -0.74), ...person(1.7, -2.2, 0.04));
  if (stage === 4) {
    shapes.push(
      ...[-2.42, 2.42].flatMap((x) => lamp(x, DECK_WIDE / 2 - 0.02, DECK + 0.48)),
      ...signal(2.3, 1.05),
      ...ladder(2.28, -0.74),
      ...house(-1.82, 1.72),
      ...boat(0.2, -1.6),
      // one for the scale at the foot of the ladder, one at the door
      ...person(1.95, -1.25, 0.04),
      ...person(-1.85, -1.55, 0.04, "trousers"),
    );
  }
  const faces = [...paint(shapes, 3e6), ...(stage === 4 ? train() : [])];
  // the middle of a 5 x 5 footprint is tile (2, 2)
  return faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] + 2, p[1] + 2, p[2]] as Vec3) }));
}
