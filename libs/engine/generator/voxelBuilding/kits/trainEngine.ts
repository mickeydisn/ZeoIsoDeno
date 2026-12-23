/**
 * The steam engine, drawn like the works (forgedPlants.ts): a riveted boiler with its bands and
 * domes, the smoke box and its door, a tall lipped chimney, an open cab with its stoker, and its tender.
 */
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { rod } from "./camp.ts";
import { block, pipe, streaks } from "./forgedParts.ts";
import { box, cyl, heap } from "./hameauOutils.ts";
import { along, buffers, cross, GAUGE, lantern, LIFT, numberPlate, studs, wheelAt } from "./trainParts.ts";

/** Where the drivers and the leading wheels turn (ahead of the middle of the car), and their sizes. */
export const DRIVERS = [-0.5, -0.05, 0.4], DRIVER_R = 0.215, LEADERS = [0.72, 0.92], LEADER_R = 0.11, CRANK = 0.07;
/** Where the smoke leaves, and where the steam of a start blows from (each side). */
export const CHIMNEY: Vec3 = [0, 0.72, 1.46], CYLINDER: Vec3 = [0.36, 0.72, 0.27];

/** An axle of drivers: the crank pins turn a quarter apart, as the coupling rods are moved. */
export const driverAxle = (): Primitive[] => [-1, 1].flatMap((s) => {
  const x = s * (GAUGE + 0.035), a = s < 0 ? 0 : -Math.PI / 2;
  return [...wheelAt(x, 0, LIFT, DRIVER_R, "wRed", 6), cross(x, x + s * 0.075, Math.cos(a) * CRANK, LIFT + Math.sin(a) * CRANK, 0.028, "wBrass", 6),
    box("wRed", 0.02, 0.1, 0.04, x + s * 0.03, 0, LIFT - 0.02)];
}).concat(cross(-GAUGE, GAUGE, 0, LIFT, 0.035, "wSoot", 6));

/** A coupling rod on the side `s`, round its own middle. */
export const sideRod = (s: number): Primitive[] => [box("wIronHi", 0.028, 1.0, 0.05, 0, 0, LIFT - 0.025),
  ...DRIVERS.map((y) => cross(-0.018, 0.022 * (s > 0 ? 1.4 : 1), y + 0.05, LIFT, 0.042, "wBrass", 8))];

const BZ = 0.76, BR = 0.255;

function frame(): Primitive[] {
  const out: Primitive[] = [box("wSoot", 0.34, 1.86, 0.2, 0, -0.02, 0.2)];
  // the walkway on each side of the boiler, its worn edge, its rivets and the red valance below
  for (const s of [-1, 1]) {
    out.push(box("wIron", 0.17, 1.42, 0.035, s * 0.305, 0.24, 0.455), box("wIronHi", 0.02, 1.42, 0.02, s * 0.385, 0.24, 0.48), box("wRed", 0.025, 1.4, 0.05, s * 0.375, 0.24, 0.41),
      ...studs([s * 0.392, -0.42, 0.435], [s * 0.392, 0.9, 0.435], 5, "wBrass", 0.012));
    // the splashers over the drivers
    for (const y of DRIVERS.slice(1)) out.push(...block("wSage", 0.11, 0.34, 0.045, s * 0.315, y, 0.485, "wPlateHi", 0.035));
    // the cylinder, its covers, the slide and the piston rod
    out.push(along(s * 0.34, 0.6, 0.86, 0.27, 0.095, "wPlate", 8), along(s * 0.34, 0.58, 0.62, 0.27, 0.115, "wIron", 8), along(s * 0.34, 0.84, 0.88, 0.27, 0.115, "wIron", 8),
      along(s * 0.34, 0.88, 0.91, 0.27, 0.05, "wBrassHi"), box("wIron", 0.07, 0.2, 0.13, s * 0.33, 0.72, 0.34), along(s * 0.345, 0.3, 0.6, 0.27, 0.02, "wIronHi", 6),
      box("wIron", 0.06, 0.34, 0.025, s * 0.33, 0.42, 0.325), rod([s * 0.34, 0.72, 0.44], [s * 0.22, 0.72, 0.62], 0.042, 0.042, "wCopper", 6));
    // the steps under the cab and under the front
    for (const y of [-0.82, 0.96]) out.push(box("wIron", 0.11, 0.14, 0.02, s * 0.35, y, 0.17), box("wIronHi", 0.012, 0.14, 0.02, s * 0.4, y, 0.3), box("wIronHi", 0.012, 0.012, 0.3, s * 0.4, y, 0.17));
  }
  return out;
}

function boilerAndSmokeBox(): Primitive[] {
  const out: Primitive[] = [along(0, -0.36, 0.56, BZ, BR, "wSage", 12), box("wSoot", 0.3, 0.9, 0.12, 0, 0.1, 0.42)];
  for (const y of [-0.3, -0.04, 0.24, 0.53]) out.push(along(0, y - 0.022, y + 0.022, BZ, BR * 1.06, "wBrass", 12));
  // rust and grime weeping down both flanks from under the bands
  for (const s of [-1, 1]) for (const [y, l] of [[-0.27, 0.2], [0.0, 0.13], [0.29, 0.24], [0.45, 0.1]]) out.push(rod([s * BR * 0.93, y, BZ + 0.1], [s * BR * 1.03, y + 0.01, BZ + 0.1 - l], 0.024, 0.008, "wRust", 4));
  // the smoke box: black, heavier than the barrel, with its round door, hinges and hand wheel
  out.push(along(0, 0.55, 0.9, BZ, BR * 1.09, "wSoot", 12), along(0, 0.56, 0.6, BZ, BR * 1.15, "wIron", 12), ...block("wIron", 0.4, 0.3, 0.2, 0, 0.73, 0.4, "wIronHi"),
    ...[along(0, 0.89, 0.915, BZ, BR * 1.02, "wIronHi", 12), along(0, 0.9, 0.945, BZ, BR * 0.82, "wSoot", 12), along(0, 0.94, 0.965, BZ, 0.04, "wBrassHi", 8)],
    box("wIronHi", 0.22, 0.012, 0.025, -0.04, 0.95, BZ + 0.08), box("wIronHi", 0.22, 0.012, 0.025, -0.04, 0.95, BZ - 0.1), box("wBrass", 0.11, 0.012, 0.018, 0, 0.975, BZ - 0.009), box("wBrass", 0.018, 0.012, 0.11, 0, 0.975, BZ - 0.055));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.push(box("wIronHi", 0.028, 0.022, 0.028, Math.cos(a) * BR * 0.92, 0.915, BZ + Math.sin(a) * BR * 0.92 - 0.014));
  }
  // the chimney: a flared foot, the black barrel, a brass lip and its dark mouth
  const [, cy, top] = CHIMNEY;
  out.push(cyl("wIron", 0.14, 0.07, 0, cy, 0.99, 12, 0.095), cyl("wSoot", 0.09, top - 1.1, 0, cy, 1.05, 12, 0.1), cyl("wSoot", 0.1, 0.09, 0, cy, top - 0.14, 12, 0.15),
    cyl("wBrass", 0.158, 0.035, 0, cy, top - 0.055, 12), cyl("wPit", 0.11, 0.012, 0, cy, top - 0.018, 12), cyl("wIronHi", 0.108, 0.02, 0, cy, 1.18, 12));
  // the sand dome, the great brass dome and the safety valve with its lever, then the whistle
  out.push(cyl("wIron", 0.12, 0.08, 0, 0.38, 0.97, 8), cyl("wSage", 0.11, 0.08, 0, 0.38, 1.04, 8), cyl("wIron", 0.11, 0.06, 0, 0.38, 1.12, 10, 0.05));
  out.push(cyl("wBrass", 0.165, 0.06, 0, 0.09, 0.97, 12, 0.14), cyl("wBrass", 0.14, 0.14, 0, 0.09, 1.02, 12), cyl("wBrassHi", 0.14, 0.09, 0, 0.09, 1.16, 12, 0.05), cyl("wBrassHi", 0.02, 0.05, 0, 0.09, 1.25, 6));
  out.push(cyl("wIron", 0.055, 0.14, 0, -0.18, 0.98, 8), cyl("wBrass", 0.045, 0.05, 0, -0.18, 1.11, 8, 0.065), along(0, -0.3, -0.14, 1.17, 0.012, "wIronHi", 5),
    rod([0.09, -0.31, 0.98], [0.09, -0.31, 1.22], 0.012, 0.012, "wCopper", 5), cyl("wBrassHi", 0.028, 0.07, 0.09, -0.31, 1.2, 8, 0.02));
  // the hand rails, the fat copper pipe and the steam pipe along the flanks
  for (const s of [-1, 1]) {
    out.push(along(s * 0.3, -0.36, 0.88, 0.92, 0.012, "wBrassHi", 5), ...[-0.32, 0.12, 0.54, 0.86].map((y) => rod([s * 0.24, y, 0.9], [s * 0.305, y, 0.922], 0.01, 0.01, "wIron", 4)),
      along(s * 0.27, -0.34, 0.46, 0.62, 0.032, "wCopper", 5), rod([s * 0.27, 0.46, 0.62], [s * 0.25, 0.6, 0.52], 0.032, 0.032, "wCopper", 5));
  }
  out.push(rod([-0.06, -0.3, 1.0], [-0.17, -0.02, 0.98], 0.026, 0.026, "wCopper", 5), rod([-0.17, -0.02, 0.98], [-0.2, 0.55, 0.93], 0.026, 0.026, "wCopper", 5));
  return out;
}

function front(): Primitive[] {
  const out: Primitive[] = [...buffers(1.0, 1, 0.38, 0.74)];
  // the cow catcher: slanting bars in a shallow V
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.11;
    out.push(rod([x * 0.75, 0.96, 0.3], [x, 1.09 - Math.abs(x) * 0.28, 0.05], 0.016, 0.016, "wIron", 4));
  }
  for (const s of [-1, 1]) out.push(rod([0, 1.1, 0.05], [s * 0.35, 1.0, 0.05], 0.025, 0.025, "wIronHi", 5));
  // the lamp on its bracket, on top of the smoke box
  out.push(box("wIron", 0.1, 0.14, 0.03, 0, 0.9, 0.99), ...lantern(0, 0.93, 1.01, 1.45));
  return out;
}

/** The cab: a floor, side sheets with windows, a short curved roof at the front so that the stoker shows. */
function cab(): Primitive[] {
  const out: Primitive[] = [box("wTimberB", 0.72, 0.52, 0.04, 0, -0.66, 0.42), box("wRed", 0.76, 0.04, 0.05, 0, -0.93, 0.4)];
  // the front plate with its two round windows
  out.push(box("wSage", 0.72, 0.045, 0.62, 0, -0.39, 0.46), ...studs([-0.33, -0.36, 1.06], [0.33, -0.36, 1.06], 5, "wBrass", 0.012));
  for (const s of [-1, 1]) {
    out.push(along(s * 0.25, -0.43, -0.362, 0.99, 0.075, "wBrass", 8), along(s * 0.25, -0.368, -0.352, 0.99, 0.055, "wGlass", 8));
    // the side sheet: low panel, two posts, a sill, the window left open
    out.push(box("wSage", 0.035, 0.46, 0.3, s * 0.36, -0.62, 0.46), box("wBrass", 0.045, 0.48, 0.025, s * 0.36, -0.62, 0.755),
      box("wSage", 0.035, 0.07, 0.34, s * 0.36, -0.42, 0.76), box("wSage", 0.035, 0.06, 0.34, s * 0.36, -0.69, 0.76), box("wSage", 0.035, 0.36, 0.05, s * 0.36, -0.54, 1.06),
      ...studs([s * 0.385, -0.82, 0.5], [s * 0.385, -0.42, 0.5], 4, "wBrass", 0.012), ...studs([s * 0.385, -0.82, 0.72], [s * 0.385, -0.42, 0.72], 4, "wBrass", 0.012),
      rod([s * 0.355, -0.87, 0.46], [s * 0.355, -0.87, 1.05], 0.014, 0.014, "wBrassHi", 5),
      ...numberPlate(s * 0.382, -0.62, 0.56, "231"));
  }
  // the roof: three slats of plate on a curve, ribbed, its edge rusty
  for (const [x, z, w] of [[0, 1.175, 0.36], [-0.28, 1.145, 0.24], [0.28, 1.145, 0.24]]) out.push(box(x ? "wPlateB" : "wPlate", w, 0.28, 0.045, x, -0.46, z - 0.02));
  out.push(box("wIron", 0.84, 0.035, 0.04, 0, -0.32, 1.13), box("wIron", 0.84, 0.035, 0.04, 0, -0.6, 1.13), ...[-0.2, 0.2].map((x) => box("wIronHi", 0.025, 0.28, 0.018, x, -0.46, 1.2)),
    box("wSoot", 0.12, 0.1, 0.03, 0, -0.46, 1.2), ...streaks(-0.34, 0.34, -0.368, 1.05, 4, 0.34, 7));
  // the firebox door, red and black, and the glow that spills from under the cab
  out.push(box("wIron", 0.34, 0.05, 0.3, 0, -0.43, 0.46), box("wGlow", 0.2, 0.02, 0.15, 0, -0.462, 0.51), box("wGlowHi", 0.11, 0.012, 0.07, 0, -0.474, 0.53), box("wSoot", 0.025, 0.02, 0.16, 0, -0.475, 0.505));
  for (const s of [-1, 1]) out.push(box("wSoot", 0.04, 0.3, 0.17, s * 0.19, -0.66, 0.22), box("wGlow", 0.012, 0.2, 0.06, s * 0.213, -0.66, 0.26), ...[-0.72, -0.66, -0.6].map((y) => box("wSoot", 0.016, 0.022, 0.08, s * 0.216, y, 0.25)));
  return [...out, ...stoker()];
}

/** The man at the fire, leaning with his shovel. */
function stoker(): Primitive[] {
  const x = -0.13, y = -0.8, z = 0.46;
  return [box("wSoot", 0.06, 0.07, 0.18, x - 0.05, y - 0.03, z), box("wSoot", 0.06, 0.07, 0.18, x + 0.05, y + 0.04, z),
    ...block("wRed", 0.19, 0.13, 0.22, x, y + 0.02, z + 0.17, "", 0.05), box("wTimber", 0.2, 0.14, 0.03, x, y + 0.02, z + 0.18),
    cyl("wEnd", 0.065, 0.09, x, y + 0.05, z + 0.39, 8), cyl("wSoot", 0.075, 0.045, x, y + 0.04, z + 0.46, 8, 0.05), box("wSoot", 0.08, 0.06, 0.012, x, y + 0.1, z + 0.46),
    ...[-1, 1].map((s) => rod([x + s * 0.11, y + 0.02, z + 0.35], [x + 0.06 + s * 0.04, y + 0.17, z + 0.23], 0.028, 0.022, "wRed", 5)),
    rod([x + 0.02, y + 0.08, z + 0.27], [x + 0.14, y + 0.27, z + 0.12], 0.012, 0.012, "wTimberHi", 5), box("wIronHi", 0.09, 0.09, 0.015, x + 0.16, y + 0.3, z + 0.1)];
}

export const engineBody = (): Primitive[] => [...frame(), ...boilerAndSmokeBox(), ...front(), ...cab()];

/** The tender: a riveted tank, coal heaped high, the water filler, the lamp at its back. 1.5 long. */
export function tenderBody(): Primitive[] {
  const rnd = subRng(5, "tender"), out: Primitive[] = [box("wSoot", 0.5, 1.36, 0.1, 0, 0, 0.26), box("wIron", 0.74, 1.42, 0.05, 0, 0, 0.36)];
  for (const s of [-1, 1]) {
    out.push(box("wSage", 0.04, 1.34, 0.36, s * 0.34, 0, 0.41), box("wBrass", 0.055, 1.36, 0.025, s * 0.34, 0, 0.765), box("wIron", 0.05, 1.34, 0.03, s * 0.343, 0, 0.42),
      ...[-0.44, 0, 0.44].map((y) => box("wIron", 0.05, 0.035, 0.36, s * 0.345, y, 0.41)), ...studs([s * 0.368, -0.6, 0.72], [s * 0.368, 0.6, 0.72], 4, "wBrass", 0.012),
      // the flare of the top edge
      box("wIron", 0.09, 1.3, 0.03, s * 0.375, 0, 0.79), box("wRed", 0.025, 1.4, 0.05, s * 0.365, 0, 0.33),
      ...numberPlate(s * 0.374, 0.22, 0.52, "231"));
    for (const [y, l] of [[-0.5, 0.2], [-0.19, 0.1], [0.53, 0.26]]) out.push(box("wRust", 0.006, 0.03, l, s * 0.362, y, 0.73 - l));
    // the axle boxes on their springs
    for (const y of [-0.45, 0.45]) out.push(box("wIron", 0.05, 0.3, 0.04, s * 0.33, y, 0.27), box("wIronHi", 0.035, 0.22, 0.02, s * 0.33, y, 0.31), box("wBrass", 0.05, 0.09, 0.09, s * 0.335, y, 0.14));
  }
  out.push(box("wSage", 0.72, 0.04, 0.36, 0, -0.66, 0.41), box("wSage", 0.72, 0.04, 0.16, 0, 0.66, 0.41), box("wIron", 0.64, 0.035, 0.42, 0, -0.34, 0.41));
  // the coal, heaped and spilling toward the cab
  out.push(box("wSoot", 0.64, 0.98, 0.2, 0, 0.16, 0.41), ...heap(["wSoot", "wPit", "wSoot", "wIron"], 0, 0.14, 0.27, 0.46, 18, 0.12, 0.3, rnd, 18, 0.28, 0).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.56] as Vec3 })));
  out.push(box("wTimber", 0.64, 0.035, 0.08, 0, 0.66, 0.57), rod([0.1, 0.5, 0.72], [-0.14, 0.02, 0.86], 0.013, 0.013, "wTimberHi", 5), box("wIronHi", 0.1, 0.11, 0.015, 0.12, 0.54, 0.71));
  // the water deck at the back: filler cap, tool box, rail and lamp
  out.push(box("wPlate", 0.64, 0.3, 0.06, 0, -0.5, 0.72), cyl("wIron", 0.1, 0.06, -0.14, -0.5, 0.78, 8), cyl("wBrassHi", 0.07, 0.025, -0.14, -0.5, 0.84, 8), ...block("wRed", 0.2, 0.14, 0.09, 0.17, -0.5, 0.78, "wBrass", 0.03),
    ...[-0.3, 0.3].map((x) => rod([x, -0.66, 0.77], [x, -0.66, 0.92], 0.012, 0.012, "wIronHi", 5)), cross(-0.3, 0.3, -0.66, 0.92, 0.012, "wIronHi", 5));
  out.push(...lantern(0, -0.69, 0.78), ...buffers(-0.7, -1, 0.38, 0.72), ...buffers(0.7, 1, 0.38, 0.5, "wIron"));
  return out;
}
