/**
 * The vehicles of the 3D game as iso sheets: the looks of iso-game/3d/moverLooks.ts
 * (their placeable models) in 8 directions, the trains (their kits) in 16:
 * `veh_<look>` and `veh_<look>_half`, turned half a step clockwise.
 */
import { footprintSize, placeableFaces, variantOf } from "@iso-game/3d/placeable.ts";
import { movingOf } from "@iso-engine/generator/voxelBuilding/kits/hameau.ts";
import { SMOKE_PART } from "@iso-engine/generator/voxelBuilding/kits/worksMoving.ts";
import { hexColor, modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { Primitive, Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";
import { WORKS_PALETTE } from "@iso-engine/generator/voxelBuilding/kits/worksPalette.ts";
import { electricBody } from "@iso-engine/generator/voxelBuilding/kits/trainElectric.ts";
import { driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, LEADERS, sideRod, tenderBody } from "@iso-engine/generator/voxelBuilding/kits/trainEngine.ts";
import { LIFT, wheelSet } from "@iso-engine/generator/voxelBuilding/kits/trainParts.ts";
import { bogieFrame, wagonBody, type WagonKind } from "@iso-engine/generator/voxelBuilding/kits/trainWagons.ts";
import { PX_LEVEL, pitch, PX_TILE, type Poly, yaw } from "@iso-engine/asset/isoLife/solid.ts";
import { type Cell, HALF_TURN, headingOf } from "@iso-engine/asset/isoLife/sheet.ts";
import type { Job } from "./job.ts";
import { beast } from "@iso-engine/asset/isoLife/animals.ts";
import { cargoPlane, porter } from "@iso-engine/asset/isoLife/machines.ts";

/** A little more saturated than the 3D, as the iso sheets are. */
export function vivid(c: Vec3): number {
  const grey = (c[0] + c[1] + c[2]) / 3;
  const [r, g, b] = c.map((v) => Math.round(Math.max(0, Math.min(1, grey + (v - grey) * 1.2)) * 255));
  return (r << 16) | (g << 8) | b;
}

/** A placed model of the map (x east, y south, in tiles) facing +x, in sheet px. */
export function placedPolys(id: string, k = 1, o: { seed?: number; fill?: number } = {}): Poly[] {
  // the flames and the drawn puffs are the page's own effects
  return toPolys(placeableFaces(id, { x: 0, y: 0, r: 0, seed: o.seed ?? 1, fill: o.fill }).filter((f) => f.material !== "fire" && f.part !== SMOKE_PART), k);
}

export function toPolys(faces: ReturnType<typeof placeableFaces>, k = 1): Poly[] {
  return faces.map((f) => ({ pts: f.pts.map((p): Vec3 => [p[0] * PX_TILE * k, -p[1] * PX_TILE * k, p[2] * PX_LEVEL * k]).reverse(), color: vivid(f.color) }));
}

/** A drawing of a kit (x across, y ahead) moved by `at`, facing +x. */
export function kit(prims: Primitive[], at: Vec3 = [0, 0, 0], turned = false): Poly[] {
  return modelFaces(prims).map((f) => ({
    pts: f.pts.map((p): Vec3 => {
      const s = turned ? -1 : 1, x = p[0] * s + at[0], y = p[1] * s + at[1];
      return [y * PX_TILE, -x * PX_TILE, (p[2] + at[2]) * PX_LEVEL];
    }),
    color: vivid(hexColor(WORKS_PALETTE[f.role] ?? "#ff00ff")),
  }));
}

const wheels = (r: number, y: number, paint?: string, spokes?: number): Poly[] => kit(wheelSet(r, paint, spokes), [0, y, r - LIFT]);
const bogies = (): Poly[] => [1, -1].flatMap((end) => [...kit(bogieFrame(), [0, end * 0.55, -LIFT]), ...[-0.15, 0.15].flatMap((z) => wheels(0.13, end * 0.55 + z))]);

/** The engine, its drivers turned and its rods on their cranks at `frame` 0 to 3. */
const engine = (frame = 0): Poly[] => [
  ...kit(engineBody()),
  ...DRIVERS.flatMap((z) => kit(driverAxle(), [0, z, DRIVER_R - LIFT]).map((f) => ({ ...f, pts: f.pts.map((p) => pitch(p, frame * 11.25, [z * PX_TILE, 0, DRIVER_R * PX_LEVEL])) }))),
  ...LEADERS.flatMap((z) => wheels(LEADER_R, z, "wRed", 4)),
  ...[-1, 1].flatMap((s) => kit(sideRod(s), [s * 0.335, -0.05 + 0.04 * Math.sin((frame * Math.PI) / 2), DRIVER_R - LIFT + 0.04 * Math.cos((frame * Math.PI) / 2)])),
];
const tender = (): Poly[] => [...kit(tenderBody()), ...[1, -1].flatMap((end) => [-0.15, 0.15].flatMap((z) => wheels(0.13, end * 0.45 + z)))];
const wagon = (kind: WagonKind): Poly[] => [...kit(wagonBody(kind, 0)), ...bogies()];
const electric = (rear: boolean): Poly[] => [...kit(electricBody(!rear), [0, 0, 0], rear), ...bogies()];

export const TRAINS: Record<string, (frame?: number) => Poly[]> = {
  locomotive: engine,
  tender,
  wagon: () => wagon("open"),
  wagon_log: () => wagon("log"),
  wagon_tank: () => wagon("tank"),
  wagon_van: () => wagon("van"),
  wagon_coach: () => wagon("coach"),
  electric: () => electric(false),
  electric_rear: () => electric(true),
};

/** The looks of moverLooks.ts that are not trains. */
export const ROAD_AND_WATER = ["charrette", "robot_porteur", "avion", "radeau", "pirogue", "barque_peche", "voilier", "peniche", "vapeur", "cargo"];

/** The steamer, its two paddle wheels turned an eighth of a blade step a frame. */
function paddles(frame: number): Poly[] {
  const faces = placeableFaces("vapeur", { x: 0, y: 0, r: 0, seed: 1 }), { w } = footprintSize("vapeur");
  const moving = movingOf("vapeur", variantOf(1, "vapeur"))!.parts, a = (frame * Math.PI) / 16, c = Math.cos(a), s = Math.sin(a);
  return toPolys(faces.filter((f) => f.material !== "fire" && f.part !== SMOKE_PART).map((f) => {
    const q = moving.find((m) => m.part === f.part);
    if (!q) return f;
    const px = q.pivot[0] + (w - 1) / 2, pz = q.pivot[2];
    return { ...f, pts: f.pts.map((p): Vec3 => [px + (p[0] - px) * c + (p[2] - pz) * s, p[1], pz - (p[0] - px) * s + (p[2] - pz) * c]) };
  }));
}

/** The trains keep their length and gauge (they sit on the tiles) and stand taller beside a person. */
const TRAIN_HIGH = 1.35;
export const tall = (faces: Poly[]): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0], p[1], p[2] * TRAIN_HIGH]) }));

/** The cart of the 3D without its little horse (the last 9 solids), pulled by the horse of the sheets. */
export function cart(frame: number): Poly[] {
  const faces = placeableFaces("charrette", { x: 0, y: 0, r: 0, seed: 1 }), last = Math.max(...faces.map((f) => f.solid ?? 0));
  const bed = faces.filter((f) => (f.solid ?? 0) <= last - 9 && f.material !== "fire");
  const horse = beast("horse", "walk", frame).map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * 0.92 + 44, p[1] * 0.92, p[2] * 0.92]) }));
  return [...toPolys(bed, 1.6), ...horse];
}

/** Drawn by the iso game itself, frame by frame. */
const OWN: Record<string, [number, (frame: number) => Poly[]]> = { charrette: [6, cart], robot_porteur: [4, porter], avion: [3, cargoPlane], vapeur: [4, paddles] };

/** The smallest cell that holds the faces in every direction. */
export function fitCell(faces: Poly[], turns: number[]): Cell {
  let side = 0, up = 0, down = 0;
  for (const t of turns) {
    for (const f of faces) {
      for (const p of f.pts) {
        const [x, y, z] = yaw(p, t);
        const sx = (x - y) * (64 / PX_TILE), sy = -(x + y) * (32 / PX_TILE) - z;
        side = Math.max(side, Math.abs(sx)), up = Math.max(up, -sy), down = Math.max(down, sy);
      }
    }
  }
  const even = (v: number) => Math.ceil(v / 8) * 8;
  const cy = Math.ceil(up) + 4;
  return { w: even(side * 2 + 6), h: even(cy + down + 4), cy };
}

const EIGHT = Array.from({ length: 8 }, (_, r) => headingOf(r));
const SIXTEEN = [...EIGHT, ...EIGHT.map((h) => h + HALF_TURN)];

export function job(name: string, frames: number, draw: (frame: number) => Poly[], half: boolean): Job {
  const faces = Array.from({ length: frames }, (_, f) => draw(f)), label = `veh_${name}`, at = (f: number) => faces[f];
  return {
    group: `life_${label}`,
    cell: fitCell(faces.flat(), half ? SIXTEEN : EIGHT),
    anims: () => [{ label, frames, draw: at }, ...(half ? [{ label: `${label}_half`, frames, draw: at }] : [])],
    turn: (l) => l.endsWith("_half") ? HALF_TURN : 0,
  };
}

export const vehicleJobs = (): Job[] => [
  ...ROAD_AND_WATER.map((id) => {
    const own = OWN[id], still = () => placedPolys(id);
    return job(id, own?.[0] ?? 1, own?.[1] ?? still, false);
  }),
  ...Object.entries(TRAINS).map(([name, draw]) => job(name, name === "locomotive" ? 4 : 1, (f) => tall(draw(f)), true)),
];
