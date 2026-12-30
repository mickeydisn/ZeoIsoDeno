/**
 * An outpost (a mission) as a scene the page can pack, like that of a dungeon: the drawing of the game
 * (voxelBuilding/places/outpostScene.ts) on a ground of its people, with its relief. Nobody fights there: one only walks. Pure.
 */
import { GROUND_SETS, groundAround, SET_FIRST } from "@iso-engine/game/land/groundSets.ts";
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { landOf } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { outpostGrowthOf, STEPS, untilShut } from "./growths.ts";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { type Outpost, outpostGrowth, REACH } from "@iso-engine/generator/building/grow/outposts/outpostGraph.ts";
import { type DungeonScene, type DungeonSceneTile, LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { outpostTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import { tone } from "@iso-engine/generator/voxelBuilding/model/tone.ts";

/** The trading places there are, by age; their names are those of the rules (iso-config/game-rules) and of the inventory. */
export const MISSIONS: Record<OutpostPeople, string> = {
  reed_fishers: "Les Pêcheurs des Roseaux", forest_folk: "Les Gens de la Forêt", high_miners: "Les Mineurs du Haut-Col", coast_salters: "Les Sauniers de la Côte",
  dune_nomads: "Les Nomades des Dunes", foundry_hills: "Les Fondeurs des collines", relay_station: "La Station du relais", hidden_lab: "Le Laboratoire caché",
};
export const PEOPLES = (Object.keys(OUTPOSTS) as OutpostPeople[]).sort((a, b) => OUTPOSTS[a].age - OUTPOSTS[b].age);

/** The scene of a tile, and the sides of it a fence runs along (+x 1, +y 2, -x 4, -y 8): only they stop, not the tile. */
export type OutpostStage = Omit<DungeonScene, "tiles"> & { tiles: (DungeonSceneTile & { walls?: number })[] };

/** The levels are told from the middle: raised so much, none is under 0. */
export const BASE = 20;
export const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The rock of a drop on a side of a tile, about its middle, from `z0` up to `z1`: bands, a dark lip on top. */
export function drop([dx, dy]: readonly [number, number], z0: number, z1: number, hex: string) {
  const [a, b] = dx < 0 ? [[-0.5, 0.5], [-0.5, -0.5]] : dx > 0 ? [[0.5, -0.5], [0.5, 0.5]] : dy < 0 ? [[-0.5, -0.5], [0.5, -0.5]] : [[0.5, 0.5], [-0.5, 0.5]];
  const out: DungeonSceneTile["faces"] = [];
  for (let top = z1, i = 0; top > z0 + 1e-6; i++) {
    const low = Math.max(z0, top - (i ? LEVEL_Z : 0.07));
    out.push({ pts: [[a[0], a[1], low], [b[0], b[1], low], [b[0], b[1], top], [a[0], a[1], top]], color: tone(hex, i ? i % 2 ? 0.74 : 0.68 : 0.56) });
    top = low;
  }
  return out;
}

/** The outpost on its ground, about the middle of its first step: what stays from a step to the next keeps its place and its drawing. */
export function outpostStage(o: Outpost, seed: number): OutpostStage {
  const { shades } = GROUND_SETS.find((s) => s.id === o.people)!, tiles = new Map<string, OutpostStage["tiles"][number]>();
  const levelAt = (x: number, y: number) => (o.level?.get(`${x},${y}`) ?? 0) + BASE;
  for (const [x, y, n] of groundAround(o.people, seed, o.ground)) {
    const level = levelAt(x, y), z = level * LEVEL_Z - 0.02;
    tiles.set(`${x},${y}`, { x, y, level, solid: null, faces: [{ pts: [[-0.5, -0.5, z], [0.5, -0.5, z], [0.5, 0.5, z], [-0.5, 0.5, z]], color: tone(shades[(n - SET_FIRST) % 3], 1) }] });
  }
  for (const { x, y, solid, walls, faces } of outpostTiles(o, seed, [0, 0], (x, y) => levelAt(x, y) * LEVEL_Z)) {
    const t = tiles.get(`${x},${y}`);
    if (!t) continue;
    t.solid = solid;
    if (walls) t.walls = walls;
    for (const f of faces) t.faces.push(f);
  }
  for (const t of tiles.values()) for (const side of AROUND) {
    const n = tiles.get(`${t.x + side[0]},${t.y + side[1]}`);
    if (n && n.level < t.level) t.faces.push(...drop(side, n.level * LEVEL_Z - 0.02, t.level * LEVEL_Z - 0.02, shades[1]));
  }
  const [gx, gy] = o.gate;
  return { tiles: [...tiles.values()].sort((a, b) => a.y - b.y || a.x - b.x), entrances: [{ x: gx, y: gy }, { x: gx + 1, y: gy }] };
}

export const outpostStep = (_people: OutpostPeople, size: DungeonSize): number => STEPS.outpost[size];
/** The outpost after each of its steps, up to its size. */
export const growOutpost = (people: OutpostPeople, seed: number, size: DungeonSize, relief: DungeonRelief): Generator<Outpost, void> =>
  untilShut(outpostGrowth(people, seed, outpostStep(people, size), landOf(people, seed, relief, REACH), outpostGrowthOf(people, seed)));
