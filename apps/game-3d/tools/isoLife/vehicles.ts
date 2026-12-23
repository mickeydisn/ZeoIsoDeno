/**
 * The vehicles of the 3D game as iso sheets: the looks of iso-game/3d/moverLooks.ts
 * (their placeable models) in 8 directions, the trains (their kits) in 16:
 * `veh_<look>` and `veh_<look>_half`, turned half a step clockwise.
 */
import { placeableFaces } from "@iso-game/3d/placeable.ts";
import { SMOKE_PART } from "@iso-engine/generator/voxelBuilding/kits/worksMoving.ts";
import { hexColor, modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { Primitive, Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";
import { WORKS_PALETTE } from "@iso-engine/generator/voxelBuilding/kits/worksPalette.ts";
import { electricBody } from "@iso-engine/generator/voxelBuilding/kits/trainElectric.ts";
import { driverAxle, DRIVER_R, DRIVERS, engineBody, LEADER_R, LEADERS, sideRod, tenderBody } from "@iso-engine/generator/voxelBuilding/kits/trainEngine.ts";
import { LIFT, wheelSet } from "@iso-engine/generator/voxelBuilding/kits/trainParts.ts";
import { bogieFrame, wagonBody, type WagonKind } from "@iso-engine/generator/voxelBuilding/kits/trainWagons.ts";
import { PX_LEVEL, PX_TILE, type Poly, yaw } from "../../../../libs/engine/generator/isoLife/solid.ts";
import { type Cell, HALF_TURN, headingOf } from "../../../../libs/engine/generator/isoLife/sheet.ts";
import type { Job } from "./job.ts";

/** A little more saturated than the 3D, as the iso sheets are. */
export function vivid(c: Vec3): number {
  const grey = (c[0] + c[1] + c[2]) / 3;
  const [r, g, b] = c.map((v) => Math.round(Math.max(0, Math.min(1, grey + (v - grey) * 1.2)) * 255));
  return (r << 16) | (g << 8) | b;
}

/** A placed model of the map (x east, y south, in tiles) facing +x, in sheet px. */
export function placedPolys(id: string, k = 1, o: { seed?: number; fill?: number } = {}): Poly[] {
  return placeableFaces(id, { x: 0, y: 0, r: 0, seed: o.seed ?? 1, fill: o.fill })
    // the flames and the drawn puffs: the page's own effects
    .filter((f) => f.material !== "fire" && f.part !== SMOKE_PART)
    .map((f) => ({ pts: f.pts.map((p): Vec3 => [p[0] * PX_TILE * k, -p[1] * PX_TILE * k, p[2] * PX_LEVEL * k]).reverse(), color: vivid(f.color) }));
}

/** A drawing of a kit (x across, y ahead) moved by `at`, facing +x. */
function kit(prims: Primitive[], at: Vec3 = [0, 0, 0], turned = false): Poly[] {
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

const engine = (): Poly[] => [
  ...kit(engineBody()),
  ...DRIVERS.flatMap((z) => kit(driverAxle(), [0, z, DRIVER_R - LIFT])),
  ...LEADERS.flatMap((z) => wheels(LEADER_R, z, "wRed", 4)),
  ...[-1, 1].flatMap((s) => kit(sideRod(s), [s * 0.335, -0.05, DRIVER_R - LIFT])),
];
const tender = (): Poly[] => [...kit(tenderBody()), ...[1, -1].flatMap((end) => [-0.15, 0.15].flatMap((z) => wheels(0.13, end * 0.45 + z)))];
const wagon = (kind: WagonKind): Poly[] => [...kit(wagonBody(kind, 0)), ...bogies()];
const electric = (rear: boolean): Poly[] => [...kit(electricBody(!rear), [0, 0, 0], rear), ...bogies()];

const TRAINS: Record<string, () => Poly[]> = {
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

/** The small ones drawn bigger, so they read beside a person. */
const BIGGER: Record<string, number> = { charrette: 1.6, robot_porteur: 1.7, avion: 1.6 };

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

function job(name: string, draw: () => Poly[], half: boolean): Job {
  const faces = draw(), label = `veh_${name}`;
  return {
    group: `life_${label}`,
    cell: fitCell(faces, half ? SIXTEEN : EIGHT),
    anims: () => [{ label, frames: 1, draw: () => faces }, ...(half ? [{ label: `${label}_half`, frames: 1, draw: () => faces }] : [])],
    turn: (l) => l.endsWith("_half") ? HALF_TURN : 0,
  };
}

export const vehicleJobs = (): Job[] => [
  ...ROAD_AND_WATER.map((id) => job(id, () => placedPolys(id, BIGGER[id] ?? 1), false)),
  ...Object.entries(TRAINS).map(([name, draw]) => job(name, draw, true)),
];
