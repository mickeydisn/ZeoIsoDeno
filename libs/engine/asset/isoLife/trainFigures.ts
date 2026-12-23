/**
 * The trains of Iso game 2 (scale.ts): the kits of the 3D grown as one, a car taking 3 tiles; its wheels
 * stay round, its stoker is a man like the others, and what grew big gets more of its small things: windows
 * split in two, rows of rivets, more straps and stakes. Figures face +x, their middle at 0, in sheet px,
 * with their colours: the game's sheets and whoever wants the same train (a viaduct's picture) draw these.
 * Pure.
 */
import { electricBody } from "../../generator/voxelBuilding/kits/trainElectric.ts";
import { driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, sideRod, tenderBody } from "../../generator/voxelBuilding/kits/trainEngine.ts";
import { LIFT, studs, wheelSet } from "../../generator/voxelBuilding/kits/trainParts.ts";
import { bogieFrame, cargoHeap, wagonBody, type WagonKind } from "../../generator/voxelBuilding/kits/trainWagons.ts";
import { box } from "../../generator/voxelBuilding/kits/hameauOutils.ts";
import type { Primitive, Vec3 } from "../voxelEnv/types.ts";
import { kit } from "./kitPolys.ts";
import { TRAIN, TRAIN_UP, TRAIN_WIDE } from "./scale.ts";
import { pitch, PX_LEVEL, PX_TILE, type Poly } from "./solid.ts";

export type Car = "locomotive" | "tender" | "wagon" | "wagon_log" | "wagon_tank" | "wagon_van" | "wagon_coach" | "electric" | "electric_rear";

/** How long each grows, so that it fills its slot: the engine 3 tiles, the tender 2.2, the others 2.9. */
const LONG: Record<Car, number> = {
  locomotive: TRAIN, tender: 1.36, wagon: 1.4, wagon_log: 1.4, wagon_tank: 1.4, wagon_van: 1.4, wagon_coach: 1.4, electric: 1.41, electric_rear: 1.41,
};
const HIGH = TRAIN * TRAIN_UP;
/** The engine's figure sits ahead of its middle in the kit. */
const ENGINE_AHEAD = 0.085;
/** Wheels grow the same both ways: the drivers as much as their spacing lets them, the small ones more. */
const DRIVE = { k: TRAIN, mid: -0.05 }, BOGIE = 1.6;
/** The leading wheels of the engine (tiles ahead of its middle in the kit). */
const LEADING = [0.76, 0.98];

const map = (faces: Poly[], to: (p: Vec3) => Vec3): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map(to) }));

/** What a car carries or is made of, apart from its wheels: grown as one. */
export const grown = (car: Car, faces: Poly[], ahead = 0): Poly[] => map(faces, (p) => [(p[0] - ahead * PX_TILE) * LONG[car], p[1] * TRAIN_WIDE, p[2] * HIGH]);

/** Round things: grown by `k` both ways round the point `from` of the line, which goes to `to` (tiles). */
const round = (faces: Poly[], k: number, from: number, to: number): Poly[] =>
  map(faces, (p) => [to * PX_TILE + (p[0] - from * PX_TILE) * k, p[1] * TRAIN_WIDE, p[2] * k]);

const wheels = (r: number, y: number, paint?: string, spokes?: number): Poly[] => kit(wheelSet(r, paint, spokes), [0, y, r - LIFT]);

/** Two bogies under a car, their middles `at` tiles from its own in the kit. */
const bogies = (car: Car, at = 0.55): Poly[] =>
  [1, -1].flatMap((end) => {
    const c = end * at, one = [...kit(bogieFrame(), [0, c, -LIFT]), ...[-0.16, 0.16].flatMap((z) => wheels(0.13, c + z))];
    return round(one, BOGIE, c, c * LONG[car]);
  });

const sides = (f: (s: number) => Primitive[]): Primitive[] => [...f(1), ...f(-1)];
/** A row of small rivets along the side `s`, `x` out from the middle, at the height `z`. */
const rivets = (s: number, x: number, z: number, half: number, n = 17): Primitive[] => studs([s * x, -half, z], [s * x, half, z], n, "wBrass", 0.007);

/** The small things a bigger car gets more of, in the kit's own units. */
const MORE: Record<WagonKind, () => Primitive[]> = {
  open: () => sides((s) => [...[-0.57, 0.57].map((y) => box("wIron", 0.02, 0.035, 0.3, s * 0.378, y, 0.41)), ...rivets(s, 0.39, 0.45, 0.8), ...rivets(s, 0.39, 0.7, 0.8)]),
  log: () => sides((s) => [...[-0.33, 0.33].flatMap((y) => [box("wRust", 0.035, 0.035, 0.52, s * 0.375, y, 0.41), box("wIronHi", 0.05, 0.05, 0.02, s * 0.375, y, 0.93)]), ...rivets(s, 0.372, 0.37, 0.82)]),
  tank: () => sides((s) => [...rivets(s, 0.262, 0.68, 0.66, 19), ...rivets(s, 0.232, 0.8, 0.66, 19)]),
  // small shuttered windows either side of the door
  van: () => sides((s) => [...[-0.66, -0.45, 0.45, 0.66].flatMap((y) => [box("wIron", 0.02, 0.14, 0.13, s * 0.338, y, 0.62), box("wGlass", 0.012, 0.1, 0.09, s * 0.348, y, 0.64)]), ...rivets(s, 0.345, 0.43, 0.82), ...rivets(s, 0.345, 0.85, 0.82)]),
  // each window in two by a mullion, a plank line under them
  coach: () => sides((s) => [...Array.from({ length: 6 }, (_, i) => box("wTar", 0.012, 0.018, 0.17, s * 0.322, -0.6 + i * 0.24, 0.635)), box("wTar", 0.008, 1.5, 0.008, s * 0.334, 0, 0.51), ...rivets(s, 0.338, 0.42, 0.72), ...rivets(s, 0.338, 0.86, 0.72)]),
};

/**
 * The engine's body; its stoker, up in the cab, grows the same every way (a man, not a post).
 */
function body(): Poly[] {
  const floor = 0.46 * PX_LEVEL, man = [-0.74 * PX_TILE, 0.13 * PX_TILE], k = TRAIN;
  const stoker = ({ pts }: Poly): boolean => {
    const [a, w, z] = [0, 1, 2].map((n) => pts.reduce((sum, p) => sum + p[n], 0) / pts.length);
    return a > -0.9 * PX_TILE && a < -0.45 * PX_TILE && w > -0.1 * PX_TILE && w < 0.3 * PX_TILE && z > floor + 0.4 && z < 1.02 * PX_LEVEL;
  };
  const all = kit(engineBody()), x = (man[0] - ENGINE_AHEAD * PX_TILE) * LONG.locomotive;
  return [
    ...grown("locomotive", all.filter((f) => !stoker(f)), ENGINE_AHEAD),
    ...map(all.filter(stoker), (p) => [x + (p[0] - man[0]) * k, man[1] * TRAIN_WIDE + (p[1] - man[1]) * k, floor * HIGH + (p[2] - floor) * k]),
  ];
}

/** A point of the engine's line in the kit, where it goes once grown. */
const ahead = (y: number): number => (y - ENGINE_AHEAD) * LONG.locomotive;

/** The engine, its drivers turned and its rods on their cranks at `frame` 0 to 3. */
const engine = (frame = 0): Poly[] => [
  ...body(),
  ...round(
    DRIVERS.flatMap((z) => map(kit(driverAxle(), [0, z, DRIVER_R - LIFT]), (p) => pitch(p, frame * 11.25, [z * PX_TILE, 0, DRIVER_R * PX_LEVEL]))),
    DRIVE.k,
    DRIVE.mid,
    ahead(DRIVE.mid),
  ),
  ...LEADING.flatMap((y) => round(wheels(LEADER_R, y, "wRed", 4), BOGIE, y, ahead(y))),
  ...round(
    [-1, 1].flatMap((s) => kit(sideRod(s), [s * 0.335, DRIVE.mid + 0.04 * Math.sin((frame * Math.PI) / 2), DRIVER_R - LIFT + 0.04 * Math.cos((frame * Math.PI) / 2)])),
    DRIVE.k,
    DRIVE.mid,
    ahead(DRIVE.mid),
  ),
];
const wagon = (car: Car, kind: WagonKind): Poly[] => [...grown(car, kit([...wagonBody(kind, 0), ...MORE[kind]()])), ...bogies(car)];
const electric = (car: Car, rear: boolean): Poly[] => [
  ...grown(car, kit([...electricBody(!rear), ...sides((s) => [...rivets(s, 0.345, 0.45, 0.7), ...rivets(s, 0.345, 1.0, 0.7)])], [0, 0, 0], rear)),
  ...bogies(car),
];

export const TRAINS: Record<Car, (frame?: number) => Poly[]> = {
  locomotive: engine,
  tender: () => [...grown("tender", kit(tenderBody())), ...bogies("tender", 0.45)],
  wagon: () => wagon("wagon", "open"),
  wagon_log: () => wagon("wagon_log", "log"),
  wagon_tank: () => wagon("wagon_tank", "tank"),
  wagon_van: () => wagon("wagon_van", "van"),
  wagon_coach: () => wagon("wagon_coach", "coach"),
  electric: () => electric("electric", false),
  electric_rear: () => electric("electric_rear", true),
};

/** A heap of `item` on an open wagon, or logs on a flat one, at `level` 1 to 4, to lay over the car's figure. */
export const cargo = (car: "wagon" | "wagon_log", item: string, level: number): Poly[] => grown(car, kit(cargoHeap(item, level)));
