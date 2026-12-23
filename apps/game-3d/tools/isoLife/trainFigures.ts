/**
 * The trains of the iso game, beside a person of 86 sheet px (P): the kits of the
 * 3D grown to their place on the screen, the engine 2.8 P at its chimney, a
 * closed car 2.3 P, the side of an open wagon 1.6 P. Their length on the tiles
 * (2 a car) stays the rules'. Figures face +x, in sheet px: the game's sheets and
 * whoever wants the same train (a viaduct's picture) draw these.
 */
import { electricBody } from "@iso-engine/generator/voxelBuilding/kits/trainElectric.ts";
import { driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, sideRod, tenderBody } from "@iso-engine/generator/voxelBuilding/kits/trainEngine.ts";
import { LIFT, wheelSet } from "@iso-engine/generator/voxelBuilding/kits/trainParts.ts";
import { bogieFrame, cargoHeap, wagonBody, type WagonKind } from "@iso-engine/generator/voxelBuilding/kits/trainWagons.ts";
import { pitch, PX_LEVEL, PX_TILE, type Poly } from "@iso-engine/asset/isoLife/solid.ts";
import type { Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";
import { kit } from "./kitPolys.ts";

/** Wider than the kits, so that the body takes 0.8 of a tile; the rails of the sheets follow (track.ts). */
const WIDE = 1.05;
/** The engine's drivers, their rods and the middle of its driving wheels. */
const DRIVE = { k: 1.15, mid: -0.05 }, LEADING = [0.78, 1.02];

/** How a car grows: its under frame (below `frame` levels) with its wheels, then the body above, taller still. */
interface Grow {
  frame: number;
  wheel: number;
  body: number;
  long?: number;
  /** Above this level nothing is stretched (a pantograph). */
  top?: number;
}

export type Car = "locomotive" | "tender" | "wagon" | "wagon_log" | "wagon_tank" | "wagon_van" | "wagon_coach" | "electric" | "electric_rear";

const WAGON: Grow = { frame: 0.4, wheel: 1.3, body: 3.8 };
export const GROW: Record<Car, Grow> = {
  locomotive: { frame: 0.45, wheel: DRIVE.k, body: 2.55 },
  tender: { frame: 0.4, wheel: 1.3, body: 2.8, long: 1.22 },
  wagon: WAGON,
  wagon_log: { ...WAGON, body: 2.45 },
  wagon_tank: { ...WAGON, body: 2.75 },
  wagon_van: { ...WAGON, body: 3.5 },
  wagon_coach: { ...WAGON, body: 2.8 },
  electric: { ...WAGON, body: 2.4, top: 1.28 },
  electric_rear: { ...WAGON, body: 2.4, top: 1.28 },
};

const map = (faces: Poly[], to: (p: Vec3) => Vec3): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map(to) }));

/** The height `z` (sheet px) of a point of a kit once its car is grown. */
const height = (g: Grow, z: number): number => {
  const frame = g.frame * PX_LEVEL, top = (g.top ?? Infinity) * PX_LEVEL;
  return z <= frame ? z * g.wheel : frame * g.wheel + (Math.min(z, top) - frame) * g.body + Math.max(0, z - top);
};

/** The body of a car: stretched up (and along for the short tender), so that nothing round is on it below its frame. */
const grown = (car: Car, faces: Poly[]): Poly[] =>
  map(faces, (p) => [p[0] * (GROW[car].long ?? 1), p[1] * WIDE, height(GROW[car], p[2])]);

/** Wheels grow the same both ways, round the point `from` of the line, moved to `to` (tiles ahead of the middle). */
const round = (faces: Poly[], k: number, from: number, to = from): Poly[] =>
  map(faces, (p) => [to * PX_TILE + (p[0] - from * PX_TILE) * k, p[1] * WIDE, p[2] * k]);

const wheels = (r: number, y: number, paint?: string, spokes?: number): Poly[] => kit(wheelSet(r, paint, spokes), [0, y, r - LIFT]);

/** Two bogies under a car, their middles `at` tiles from its own. */
const bogies = (car: Car, at = 0.55): Poly[] =>
  [1, -1].flatMap((end) => {
    const c = end * 0.55, one = [...kit(bogieFrame(), [0, c, -LIFT]), ...[-0.16, 0.16].flatMap((z) => wheels(0.13, c + z))];
    return round(one, GROW[car].wheel, c, end * at);
  });

/** The engine's body; its stoker, up in the cab, grows the same every way (he is a man, not a post). */
function body(): Poly[] {
  const floor = 0.46 * PX_LEVEL, deck = height(GROW.locomotive, floor), man = { at: [-0.74 * PX_TILE, 0.13 * PX_TILE], k: 1.9 };
  const stoker = ({ pts }: Poly): boolean => {
    const [a, w, z] = [0, 1, 2].map((n) => pts.reduce((sum, p) => sum + p[n], 0) / pts.length);
    return a > -0.9 * PX_TILE && a < -0.45 * PX_TILE && w > -0.1 * PX_TILE && w < 0.3 * PX_TILE && z > floor + 0.4 && z < 1.02 * PX_LEVEL;
  };
  const all = kit(engineBody());
  return [
    ...grown("locomotive", all.filter((f) => !stoker(f))),
    ...map(all.filter(stoker), (p) => [man.at[0] + (p[0] - man.at[0]) * man.k, man.at[1] + (p[1] - man.at[1]) * man.k, deck + (p[2] - floor) * man.k]),
  ];
}

/** The engine, its drivers turned and its rods on their cranks at `frame` 0 to 3. */
const engine = (frame = 0): Poly[] => [
  ...body(),
  ...round(DRIVERS.flatMap((z) => map(kit(driverAxle(), [0, z, DRIVER_R - LIFT]), (p) => pitch(p, frame * 11.25, [z * PX_TILE, 0, DRIVER_R * PX_LEVEL]))), DRIVE.k, DRIVE.mid),
  ...LEADING.flatMap((y) => round(wheels(LEADER_R, y, "wRed", 4), DRIVE.k, y)),
  ...round(
    [-1, 1].flatMap((s) => kit(sideRod(s), [s * 0.335, DRIVE.mid + 0.04 * Math.sin((frame * Math.PI) / 2), DRIVER_R - LIFT + 0.04 * Math.cos((frame * Math.PI) / 2)])),
    DRIVE.k,
    DRIVE.mid,
  ),
];
const wagon = (car: Car, kind: WagonKind): Poly[] => [...grown(car, kit(wagonBody(kind, 0))), ...bogies(car)];
const electric = (car: Car, rear: boolean): Poly[] => [...grown(car, kit(electricBody(!rear), [0, 0, 0], rear)), ...bogies(car)];

export const TRAINS: Record<Car, (frame?: number) => Poly[]> = {
  locomotive: engine,
  tender: () => [...grown("tender", kit(tenderBody())), ...bogies("tender", 0.56)],
  wagon: () => wagon("wagon", "open"),
  wagon_log: () => wagon("wagon_log", "log"),
  wagon_tank: () => wagon("wagon_tank", "tank"),
  wagon_van: () => wagon("wagon_van", "van"),
  wagon_coach: () => wagon("wagon_coach", "coach"),
  electric: () => electric("electric", false),
  electric_rear: () => electric("electric_rear", true),
};

/** Where a heap lies in the deep open wagon (sheet px), from its floor in the kit; it rises over the sides. */
export const heaped = (faces: Poly[]): Poly[] => map(faces, (p) => [p[0], p[1] * WIDE, 112 + (p[2] - 0.4 * PX_LEVEL) * 1.8]);

/** A heap of `item` on an open wagon, or logs on a flat one, at `level` 1 to 4, to lay over the car's figure. */
export function cargo(car: "wagon" | "wagon_log", item: string, level: number): Poly[] {
  const faces = kit(cargoHeap(item, level));
  if (car === "wagon") return heaped(faces);
  // logs stay round: they grow the same across and up, from the deck
  const g = GROW[car], deck = height(g, 0.4 * PX_LEVEL);
  return map(faces, (p) => [p[0], p[1] * 1.5, deck + (p[2] - 0.4 * PX_LEVEL) * 1.5]);
}
