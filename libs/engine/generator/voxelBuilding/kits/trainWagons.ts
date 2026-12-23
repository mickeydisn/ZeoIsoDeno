/**
 * The wagons: each kind has its own outline, seen from above. A car is 1.9 long, on two bogies;
 * the body is drawn here, its cargo apart (cargoHeap) so that it can grow.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { log, rod } from "./camp.ts";
import { block } from "./forgedParts.ts";
import { box, cyl, heap, type Rng } from "./hameauOutils.ts";
import { along, buffers, cross, GAUGE, LIFT, numberPlate, studs } from "./trainParts.ts";

export type WagonKind = "open" | "log" | "tank" | "van" | "coach";

/** The wagon that carries an item. */
export function wagonFor(id: string): WagonKind {
  if (id === "wood") return "log";
  if (/oil|water|petrol|fuel|milk/.test(id)) return "tank";
  if (/coal|stone|ore|plank|clay|sand|gravel|iron|copper|steel|brick|slag/.test(id)) return "open";
  return /passenger|settler|people/.test(id) ? "coach" : "van";
}

/** The frame of a bogie with its axle boxes and springs, round (0, 0, LIFT). */
export function bogieFrame(): Primitive[] {
  const out: Primitive[] = [box("wSoot", 0.4, 0.09, 0.06, 0, 0, LIFT + 0.15)];
  for (const s of [-1, 1]) {
    out.push(box("wIron", 0.04, 0.44, 0.05, s * (GAUGE + 0.085), 0, LIFT + 0.14), box("wIronHi", 0.03, 0.15, 0.025, s * (GAUGE + 0.09), 0, LIFT + 0.19));
    for (const y of [-0.15, 0.15]) out.push(box("wRust", 0.04, 0.07, 0.07, s * (GAUGE + 0.09), y, LIFT + 0.095));
  }
  return out;
}

/** The iron frame every wagon stands on: sole bars, truss rods, buffers, a brake wheel. */
function underframe(paint: string): Primitive[] {
  const out: Primitive[] = [box("wSoot", 0.42, 1.72, 0.07, 0, 0, 0.3), box("wIron", 0.72, 1.78, 0.045, 0, 0, 0.355), ...buffers(0.93, 1, 0.37, 0.72, paint), ...buffers(-0.93, -1, 0.37, 0.72, paint)];
  for (const s of [-1, 1]) {
    out.push(box("wIronHi", 0.02, 1.78, 0.016, s * 0.355, 0, 0.4), rod([s * 0.27, -0.3, 0.3], [s * 0.27, 0.3, 0.3], 0.014, 0.014, "wIron", 3));
  }
  return out;
}

/** An open wagon: plank sides in an iron frame, straps, corner posts. `v`: its wear and its number. */
function open(v: number): Primitive[] {
  const rnd = subRng(31 + v, "open"), tones = ["wTimber", "wTimberB", "wTar"], base = tones[v % 3], out: Primitive[] = [...underframe(v % 3 === 1 ? "wOchre" : "wRed")];
  out.push(box("wTimberB", 0.64, 1.66, 0.025, 0, 0, 0.4));
  for (let r = 0; r < 3; r++) {
    const z = 0.405 + r * 0.097;
    for (const s of [-1, 1]) out.push(box(rnd() < 0.3 ? tones[(v + 1) % 3] : base, 0.045, 1.72, 0.085, s * 0.345, 0, z), box(rnd() < 0.3 ? tones[(v + 1) % 3] : base, 0.65, 0.045, 0.085, 0, s * 0.855, z));
  }
  for (const s of [-1, 1]) {
    for (const y of [-0.84, -0.3, 0.3, 0.84]) out.push(box("wIron", 0.03, 0.065, 0.34, s * 0.376, y, 0.39), ...studs([s * 0.394, y, 0.43], [s * 0.394, y, 0.69], 2, "wBrass", 0.012));
    out.push(box("wIron", 0.075, 1.77, 0.035, s * 0.35, 0, 0.695), box("wIron", 0.64, 0.075, 0.035, 0, s * 0.86, 0.695));
    for (const x of [-1, 1]) out.push(block("wIronHi", 0.1, 0.1, 0.045, x * 0.35, s * 0.86, 0.71, "", 0.03)[0]);
    // the drop door in the middle, with its hinges
    out.push(box(tones[(v + 2) % 3], 0.012, 0.5, 0.24, s * 0.37, 0, 0.43), box("wIronHi", 0.016, 0.05, 0.1, s * 0.378, -0.17, 0.58), box("wIronHi", 0.016, 0.05, 0.1, s * 0.378, 0.17, 0.58),
      box("wRust", 0.008, 0.03, 0.13, s * 0.372, -0.57 + v * 0.06, 0.45), box("wRust", 0.008, 0.02, 0.09, s * 0.372, 0.6 - v * 0.09, 0.55), ...numberPlate(s * 0.374, -0.56, 0.54, String(12 + v * 25)));
  }
  return out;
}

/** A flat car with its stakes and chains. */
function logCar(v: number): Primitive[] {
  const out: Primitive[] = [...underframe("wOchre")];
  for (let i = 0; i < 11; i++) out.push(box(i % 4 === v % 4 ? "wTimberB" : "wTimber", 0.7, 0.15, 0.035, 0, -0.8 + i * 0.16, 0.4));
  for (const y of [-0.66, 0, 0.66]) {
    out.push(box("wIron", 0.74, 0.11, 0.06, 0, y, 0.43));
    for (const s of [-1, 1]) out.push(rod([s * 0.34, y, 0.4], [s * 0.39, y, 0.93], 0.028, 0.022, "wRust", 6), cyl("wIronHi", 0.03, 0.03, s * 0.39, y, 0.93, 6));
  }
  for (const s of [-1, 1]) out.push(...numberPlate(s * 0.362, -0.33, 0.38, String(30 + v)));
  return out;
}

/** A tank on its saddles: bands, filler dome, ladder and walkway. */
function tank(v: number): Primitive[] {
  const body = ["wIron", "wRed", "wSage"][v % 3], z = 0.68, r = 0.255, out: Primitive[] = [...underframe("wOchre"), along(0, -0.72, 0.72, z, r, body, 12)];
  for (const s of [-1, 1]) out.push(along(0, s * 0.72, s * 0.8, z, r * 0.82, body, 12), along(0, s * 0.8, s * 0.835, z, r * 0.45, "wIronHi", 12), along(0, s * 0.69, s * 0.73, z, r * 1.06, "wIronHi", 12));
  for (const y of [-0.45, 0.45]) out.push(block("wIron", 0.6, 0.14, 0.14, 0, y, 0.39, "wIronHi")[0], along(0, y - 0.03, y + 0.03, z, r * 1.05, "wSoot", 12));
  out.push(cyl("wIron", 0.14, 0.11, 0, 0, z + r - 0.04, 12), cyl("wBrass", 0.11, 0.05, 0, 0, z + r + 0.07, 12, 0.06), cyl("wBrassHi", 0.025, 0.05, 0, 0, z + r + 0.11, 6),
    box("wIron", 0.09, 0.82, 0.016, 0.17, 0, z + r - 0.04), box("wIron", 0.09, 0.82, 0.016, -0.17, 0, z + r - 0.04));
  for (const s of [-1, 1]) {
    out.push(...[-0.035, 0.035].map((dy) => rod([s * 0.34, dy, 0.38], [s * 0.22, dy, z + r - 0.02], 0.01, 0.01, "wBrassHi", 4)), ...[0.2, 0.45, 0.7].map((t) => cross(s * (0.34 - 0.12 * t) - 0.01, s * (0.34 - 0.12 * t) + 0.01, 0, 0.38 + (z + r - 0.4) * t, 0.04, "wBrass", 4)),
      rod([s * 0.257, -0.22, z + 0.02], [s * 0.262, -0.21, z - 0.2], 0.028, 0.008, "wRust", 4), rod([s * 0.257, 0.27, z + 0.02], [s * 0.262, 0.28, z - 0.14], 0.022, 0.008, "wRust", 4),
      ...numberPlate(s * 0.262, 0.3, z - 0.03, String(40 + v)));
  }
  return out;
}

/** A covered van: plank walls, a sliding door, a curved roof of ribbed plates. */
function van(v: number): Primitive[] {
  const wall = ["wRed", "wTimberB", "wSage"][v % 3], out: Primitive[] = [...underframe("wIron"), box(wall, 0.66, 1.68, 0.46, 0, 0, 0.4)];
  for (const s of [-1, 1]) {
    for (let i = -8; i <= 8; i++) out.push(box("wSoot", 0.008, 0.008, 0.44, s * 0.332, i * 0.1, 0.41));
    for (const y of [-0.82, -0.3, 0.3, 0.82]) out.push(box("wIron", 0.025, 0.05, 0.48, s * 0.338, y, 0.39));
    out.push(box("wTimber", 0.02, 0.52, 0.4, s * 0.35, 0, 0.42), rod([s * 0.365, -0.23, 0.45], [s * 0.365, 0.23, 0.79], 0.012, 0.012, "wIron", 4), rod([s * 0.365, -0.23, 0.79], [s * 0.365, 0.23, 0.45], 0.012, 0.012, "wIron", 4),
      box("wIronHi", 0.025, 0.66, 0.025, s * 0.362, 0, 0.83), ...numberPlate(s * 0.344, -0.56, 0.6, String(57 + v)));
  }
  // the roof: five strips on a curve, ribs across, a walking board and a hatch
  for (const [x, z] of [[0, 0.93], [-0.14, 0.915], [0.14, 0.915], [-0.29, 0.875], [0.29, 0.875]]) out.push(box(x ? "wRustB" : "wRust", 0.155, 1.76, 0.04, x, 0, z - 0.02));
  for (const s of [-1, 1]) out.push(box("wIron", 0.06, 1.78, 0.035, s * 0.375, 0, 0.84), box("wPlate", 0.6, 0.04, 0.05, 0, s * 0.855, 0.85));
  for (const y of [-0.66, -0.22, 0.22, 0.66]) out.push(box("wPlateHi", 0.62, 0.028, 0.016, 0, y, 0.945), box("wIron", 0.62, 0.014, 0.012, 0, y + 0.022, 0.943));
  out.push(box("wTimberHi", 0.11, 1.64, 0.018, 0, 0, 0.957), ...block("wPlate", 0.2, 0.22, 0.04, 0.2, -0.44, 0.93, "wPlateHi", 0.02));
  return out;
}

/** A passenger coach: painted panels, a row of lit windows, a clerestory roof, end platforms. */
function coach(v: number): Primitive[] {
  const paint = v % 2 ? "wRed" : "wSage", out: Primitive[] = [...underframe("wIron"), box(paint, 0.66, 1.5, 0.22, 0, 0, 0.4), box("wIron", 0.62, 1.46, 0.2, 0, 0, 0.62), box(paint, 0.66, 1.5, 0.09, 0, 0, 0.82)];
  for (const s of [-1, 1]) {
    out.push(box("wBrassHi", 0.015, 1.5, 0.018, s * 0.333, 0, 0.6), box("wBrass", 0.012, 1.5, 0.012, s * 0.333, 0, 0.43));
    for (let i = 0; i < 6; i++) {
      const y = -0.6 + i * 0.24;
      out.push(box("wLamp", 0.012, 0.15, 0.17, s * 0.312, y, 0.635), box(paint, 0.04, 0.075, 0.2, s * 0.318, y + 0.12, 0.62), box("wTar", 0.01, 0.012, 0.17, s * 0.322, y, 0.635));
    }
    out.push(box(paint, 0.04, 0.08, 0.2, s * 0.318, -0.72, 0.62), ...numberPlate(s * 0.336, 0, 0.45, String(1 + v)));
    // the platform at each end, its rail and its door
    out.push(box("wTar", 0.2, 0.012, 0.42, 0, s * 0.756, 0.42), box("wLamp", 0.09, 0.008, 0.11, 0, s * 0.765, 0.66),
      ...[-0.31, -0.12, 0.12, 0.31].map((x) => rod([x, s * 0.87, 0.4], [x, s * 0.87, 0.62], 0.011, 0.011, "wBrass", 4)), cross(-0.31, -0.12, s * 0.87, 0.62, 0.012, "wBrassHi", 4), cross(0.12, 0.31, s * 0.87, 0.62, 0.012, "wBrassHi", 4));
  }
  for (const [x, z] of [[-0.24, 0.93], [0.24, 0.93]]) out.push(box(v % 2 ? "wRed" : "wSage", 0.24, 1.72, 0.045, x, 0, z - 0.02), box("wBrass", 0.022, 1.74, 0.02, x * 1.45, 0, z + 0.015));
  out.push(box("wIron", 0.24, 1.3, 0.1, 0, 0, 0.92), box("wEnd", 0.3, 1.36, 0.035, 0, 0, 1.01));
  for (const s of [-1, 1]) for (const y of [-0.45, -0.15, 0.15, 0.45]) out.push(box("wLamp", 0.008, 0.16, 0.035, s * 0.123, y, 0.955));
  for (const y of [-0.5, 0.05, 0.55]) out.push(cyl("wIron", 0.04, 0.06, 0, y, 1.04, 8), cyl("wIronHi", 0.055, 0.02, 0, y, 1.1, 8, 0.02));
  out.push(box("wLamp", 0.05, 0.02, 0.06, 0.26, -0.87, 0.66));
  return out;
}

export const wagonBody = (kind: WagonKind, v: number): Primitive[] => ({ open, log: logCar, tank, van, coach })[kind](v);

const ORE: Record<string, string[]> = {
  coal: ["wSoot", "wPit", "wSoot", "wIron"], stone: ["wStoneHi", "wStone", "wPlateHi"], iron_ore: ["wRust", "wRustB", "wStoneB"], copper_ore: ["wCopper", "wSage", "wStoneB"],
  clay: ["wBrick", "wBrickB", "wBrickHi"], sand: ["wDust", "wDust", "wEnd"], iron: ["wIronHi", "wIron"], copper: ["wCopper", "wBrass"], brick: ["wBrick", "wBrickHi"],
};
const raised = (prims: Primitive[], z: number): Primitive[] => prims.map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + z] as Vec3 }));

/** The cargo of a wagon at `level` 1 to 4: logs, stacked planks, or a heap in the colours of the item. */
export function cargoHeap(id: string, level: number): Primitive[] {
  const rnd: Rng = subRng(level, id), k = level / 4;
  if (id === "wood") {
    const out: Primitive[] = [], spots = [[-0.21, 0.53], [0, 0.53], [0.21, 0.53], [-0.11, 0.7], [0.11, 0.7], [0, 0.87]];
    for (const [x, z] of spots.slice(0, Math.ceil(k * 6))) for (const y of [-0.41, 0.41]) out.push(...log([x, y - 0.38 + rnd() * 0.04, z], [x, y + 0.37 + rnd() * 0.04, z], 0.1 + rnd() * 0.012, "log", "logCut"));
    // the chains over the stack
    if (level === 4) for (const y of [-0.45, 0.45]) out.push(rod([-0.36, y, 0.6], [-0.1, y, 0.99], 0.012, 0.012, "wIronHi", 4), rod([-0.1, y, 0.99], [0.1, y, 0.99], 0.012, 0.012, "wIronHi", 4), rod([0.1, y, 0.99], [0.36, y, 0.6], 0.012, 0.012, "wIronHi", 4));
    return out;
  }
  if (id === "plank") {
    const out: Primitive[] = [];
    for (let l = 0; l < level + 1; l++) for (let i = 0; i < 4; i++) for (const y of [-0.41, 0.41]) out.push(box(rnd() < 0.3 ? "plankPale" : "plank", 0.135, 0.76 - rnd() * 0.05, 0.055, -0.225 + i * 0.15, y + rnd() * 0.02, 0.43 + l * 0.065));
    for (const y of [-0.6, -0.22, 0.22, 0.6]) out.push(box("wSoot", 0.62, 0.03, 0.015, 0, y, 0.43 + (level + 1) * 0.065));
    return out;
  }
  const roles = ORE[id] ?? ["wDust", "wHide", "wTimber"], n = 10 + level * 6, z = 0.42 + k * 0.18;
  const bed = block(roles[1] ?? roles[0], 0.6, 1.58, z - 0.4, 0, 0, 0.4, "", 0.12);
  return [...bed, ...[-0.4, 0.4].flatMap((y) => raised(heap(roles, 0, y, 0.27, 0.43, n / 2, 0.125, k * 0.3, rnd, n / 2, 0.3, 0), z + 0.02))];
}
