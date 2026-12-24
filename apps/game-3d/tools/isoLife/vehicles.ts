/**
 * The vehicles of the 3D game as iso sheets: the looks of iso-game/3d/moverLooks.ts
 * (their placeable models) in 8 directions, the trains (trainFigures.ts) in 16:
 * `veh_<look>` and `veh_<look>_half`, turned half a step clockwise.
 */
import { footprintSize, placeableFaces, variantOf } from "@iso-game/3d/placeable.ts";
import { movingOf } from "@iso-engine/generator/voxelBuilding/kits/hameau.ts";
import { SMOKE_PART } from "@iso-engine/generator/voxelBuilding/kits/worksMoving.ts";
import type { Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";
import { PX_LEVEL, PX_TILE, type Poly, yaw } from "@iso-engine/asset/isoLife/solid.ts";
import { type Cell, HALF_TURN, headingOf } from "@iso-engine/asset/isoLife/sheet.ts";
import type { Job } from "./job.ts";
import { beast, beastScale } from "@iso-engine/asset/isoLife/animals.ts";
import { cargoPlane, porter } from "@iso-engine/asset/isoLife/machines.ts";
import { vivid } from "@iso-engine/generator/voxelBuilding/placeable/kitPolys.ts";
import { TRAINS } from "@iso-engine/generator/voxelBuilding/placeable/trainFigures.ts";
import { CARGO_SHIP, CART, PLANE, PORTER, STEAMER } from "@iso-engine/asset/isoLife/scale.ts";

export { TRAINS } from "@iso-engine/generator/voxelBuilding/placeable/trainFigures.ts";

export function toPolys(faces: ReturnType<typeof placeableFaces>, k = 1): Poly[] {
  return faces.map((f) => ({ pts: f.pts.map((p): Vec3 => [p[0] * PX_TILE * k, -p[1] * PX_TILE * k, p[2] * PX_LEVEL * k]).reverse(), color: vivid(f.color) }));
}

/** A placed model of the map (x east, y south, in tiles) facing +x, in sheet px. */
export function placedPolys(id: string, k = 1, o: { seed?: number; fill?: number } = {}): Poly[] {
  // the flames and the drawn puffs are the page's own effects
  return toPolys(placeableFaces(id, { x: 0, y: 0, r: 0, seed: o.seed ?? 1, fill: o.fill }).filter((f) => f.material !== "fire" && f.part !== SMOKE_PART), k);
}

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

/** The cart of the 3D without its little horse (the last 9 solids), pulled by the horse of the sheets. */
export function cart(frame: number): Poly[] {
  const faces = placeableFaces("charrette", { x: 0, y: 0, r: 0, seed: 1 }), last = Math.max(...faces.map((f) => f.solid ?? 0));
  const bed = faces.filter((f) => (f.solid ?? 0) <= last - 9 && f.material !== "fire");
  // drawn at the size of the first cart, then the whole of it shrinks
  const k = 0.92 / beastScale("horse"), horse = beast("horse", "walk", frame).map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * k + 44, p[1] * k, p[2] * k]) }));
  return smaller([...toPolys(bed, 1.6), ...horse], CART);
}

/** `k` times the size, from the ground under its middle. */
const smaller = (faces: Poly[], k: number): Poly[] => faces.map((f) => ({ ...f, pts: f.pts.map((p): Vec3 => [p[0] * k, p[1] * k, p[2] * k]) }));

/** Drawn by the iso game itself, frame by frame. */
const OWN: Record<string, [number, (frame: number) => Poly[]]> = {
  charrette: [6, cart], robot_porteur: [4, (f: number) => smaller(porter(f), PORTER)],
  avion: [3, (f: number) => smaller(cargoPlane(f), PLANE)], vapeur: [4, (f: number) => smaller(paddles(f), STEAMER)],
  cargo: [1, () => smaller(placedPolys("cargo"), CARGO_SHIP)],
};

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
  ...Object.entries(TRAINS).map(([name, draw]) => job(name, name === "locomotive" ? 4 : 1, draw, true)),
];
