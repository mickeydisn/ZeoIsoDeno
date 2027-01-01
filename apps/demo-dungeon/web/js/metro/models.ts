/**
 * The buildings of the town, each as one small mesh: whole quarters of the game are grown as for the feasts and the
 * deliveries, then each of their houses is cut out, with what it is made of told apart: walls, lamps and lit panes, glass.
 * Pure; made in metroWorker.ts.
 */
import { polyNormal } from "@iso-engine/asset/voxelEnv/primitives.ts";
import { DEFAULT_LIGHT, shadeFace } from "@iso-engine/asset/voxelEnv/render.ts";
import { hexColor, modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import { quarterGraph, quarterRecipe } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { planParams, planTiles, tileFaces, tileSeed } from "@iso-engine/generator/voxelBuilding/generate.ts";
import { car, freight } from "@iso-engine/generator/voxelBuilding/kits/monorail/monorail.ts";
import { monorail } from "@iso-engine/generator/voxelBuilding/kits/monorail/monorailKit.ts";
import { turnPoint } from "@iso-engine/generator/voxelBuilding/model/edges.ts";
import type { LookConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import { FEAST_PLACES, type FeastId } from "../feast/places.ts";
import { feastStage, growFeast } from "../feast/stage.ts";
import { areaOf, type Drawings, type Kits } from "../fire/stage.ts";
import { HAUL_PLACES, type HaulId } from "../haul/places.ts";
import { growHaul, haulStage, type House } from "../haul/stage.ts";
import type { OutpostStage } from "../outpost.ts";
import type { Age } from "./score.ts";

type V = [number, number, number];
/** What a corner is of, in its fourth colour: a wall; from `lit` on, a pane or a lamp, and which; from `glass` on, a dark pane. */
export const OF = { wall: 0, lit: 8, glass: 128, groups: 100 } as const;
export interface Model {
  /** Its age; 0: a car. */
  age: Age | 0;
  /** Half its width, half its depth, its height, tiles. */
  w: number;
  d: number;
  h: number;
  position: Float32Array;
  color: Uint8Array;
  index: Uint32Array;
}
interface Face { pts: V[]; color: V; of: "wall" | "lit" | "glass" }
const LIT = /^(w?lit|glow|lamp|wGlow|wLamp|lantern)|Lit$/i, GLASS = /^(glass|pane|wine)/;
export const kindOf = (role: string): Face["of"] => LIT.test(role) ? "lit" : GLASS.test(role) ? "glass" : "wall";
/** A face smaller than this is not seen from a train, square tiles. */
const TINY = 0.004;
/** Triangles of a building at most; the houses of a quarter wider than this are left out. */
const MOST = 4200, WIDE = 6.2;

/** The faces as one mesh, about the middle of its foot; those one never sees from the line are left out: below, and behind. */
export function meshOf(faces: readonly Face[], age: Model["age"], tiny = TINY): Model {
  const position: number[] = [], color: number[] = [], index: number[] = [];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const f of faces) for (const [x, y, z] of f.pts) x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y), z0 = Math.min(z0, z), z1 = Math.max(z1, z);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  for (const f of faces) {
    const n = polyNormal(f.pts);
    if (n[2] < -0.5 || n[1] > Math.abs(n[0]) + 0.3 || areaOf(f.pts) < tiny) continue;
    const first = position.length / 3, [a] = f.pts;
    const id = f.of === "wall" ? 0 : (f.of === "lit" ? OF.lit : OF.glass) + Math.abs(Math.floor(a[0] * 2.3) * 7 + Math.floor(a[1] * 2.3) * 13 + Math.floor(a[2] * 1.6) * 29) % OF.groups;
    const rgb = f.of === "lit" ? f.color : shadeFace(f.color, n, DEFAULT_LIGHT);
    for (const [x, y, z] of f.pts) position.push(x - cx, y - cy, z - z0), color.push(...rgb.map((c) => Math.max(0, Math.min(255, Math.round(c * 255)))), id);
    for (let i = 1; i < f.pts.length - 1; i++) index.push(first, first + i, first + i + 1);
  }
  return { age, w: (x1 - x0) / 2, d: (y1 - y0) / 2, h: z1 - z0, position: new Float32Array(position), color: new Uint8Array(color), index: new Uint32Array(index) };
}

/** As drawingsOf (fire/stage.ts), but with all the faces, and what each is of. */
function drawn(from: string, kits: Kits): { layer: (name: string) => string; faces: (name: string, turn: number) => Face[] } {
  const graph = quarterGraph(from), recipe = quarterRecipe(from);
  const look = {
    version: 1, building: from, description: "", seed: recipe.seed3d ?? 1,
    layers: Object.fromEntries(Object.entries(recipe.layers).flatMap(([l, { kit3d }]) => kit3d ? [[l, kit3d]] : [])),
    tiles: Object.fromEntries(Object.entries(recipe.tiles ?? {}).flatMap(([n, { look3d }]) => look3d ? [[n, look3d]] : [])),
  } as LookConf;
  const cfg = { startTileOptions: graph.startTileOptions, listFaceKey: graph.listFaceKey } as unknown as Pick<BuildingConfig, "startTileOptions" | "listFaceKey">;
  const plans = new Map(planTiles(look, cfg, kits).plans.map((p) => [p.tile, p])), made = new Map<string, Face[]>();
  const layers = new Map([...graph.startTileOptions, ...graph.listFaceKey].map((t) => [t.name!, t.layer!]));
  return {
    layer: (name) => layers.get(name) ?? "",
    faces(name, turn) {
      const id = `${name} ${turn % 4}`, had = made.get(id), plan = plans.get(name);
      if (had || !plan) return had ?? [];
      const prims = BUILDING_ARCHETYPES.get(plan.kit.archetype)!.generate(planParams(plan), plan.shape, { seed: tileSeed(look, plan.tile, 0), storeys: plan.storeys, envModels: {} });
      const roles = modelFaces(prims).map((f) => f.role), all = tileFaces(look, plan, 0).map((f, i): Face => ({ pts: f.pts.map((p) => turnPoint(p, turn) as V), color: f.color as V, of: kindOf(roles[i]) }));
      made.set(id, all);
      return all;
    },
  };
}
type Drawn = ReturnType<typeof drawn>;

/** The houses of a grown quarter, cut out of it. */
function* cut(stage: OutpostStage & { houses: House[] }, of: Map<object, Face["of"]>, age: Age): Generator<Model> {
  const at = new Map(stage.tiles.map((t) => [`${t.x},${t.y}`, t]));
  for (const { cells } of stage.houses) {
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
    if (Math.max(...xs) - Math.min(...xs) >= WIDE || Math.max(...ys) - Math.min(...ys) >= WIDE) continue;
    const faces: Face[] = [];
    // (the first face of a tile is its ground)
    for (const c of cells) for (const f of at.get(`${c.x},${c.y}`)!.faces.slice(1)) faces.push({ pts: f.pts.map(([x, y, z]): V => [x + c.x, y + c.y, z]), color: f.color as V, of: of.get(f.color) ?? "wall" });
    let tiny = TINY, m = meshOf(faces, age, tiny);
    while (m.index.length / 3 > MOST) m = meshOf(faces, age, tiny *= 1.6);
    if (m.h > 1.4) yield m;
  }
}
/** The stages of the other games ask for their drawings so; which face is of what is found again by its colour, that they hand on as it is. */
function lent(all: Drawn[], of: Map<object, Face["of"]>): Drawings {
  return {
    layer: (name) => all.map((d) => d.layer(name)).find(Boolean) ?? "",
    faces(name, turn) {
      const faces = (all.find((d) => d.layer(name)) ?? all[0]).faces(name, turn);
      let top = 0;
      for (const f of faces) { of.set(f.color, f.of); for (const p of f.pts) top = Math.max(top, p[2]); }
      return { seen: faces, top };
    },
  };
}

/** How many of its workshops and of its homes an age shows. */
const WORKS = 4, HOMES = 5;
/** The tallest first: they are what one sees of a town. */
const tallest = (all: Model[], n: number) => all.sort((a, b) => b.h - a.h).slice(0, n);
/** The buildings of an age, in two lots: its workshops, soon made, then its homes. */
export function* townModels(age: Age, homes: Kits, works: Kits): Generator<Model[]> {
  const feast = `feast${age}` as FeastId, haul = `haul${age}` as HaulId, of = new Map<object, Face["of"]>();
  const work = lent([drawn(HAUL_PLACES[haul].craft, works), drawn(HAUL_PLACES[haul].store, works)], of);
  yield tallest([...cut(haulStage(haul, 3, growHaul(haul, 3, "small", "flat").at(-1)!, work), of, age)], WORKS);
  const home = lent([drawn(FEAST_PLACES[feast].from, homes)], of), own: Model[] = [];
  for (const seed of [3, 5, 8]) if (own.length < HOMES - 1) own.push(...cut(feastStage(feast, seed, growFeast(feast, seed, "small", "flat").at(-1)!, home), of, age));
  yield tallest(own, HOMES);
}

/** The cars of the monorail of the game, along y: the engine, its nose first, and the goods car. */
export function cars(): Model[] {
  const palette = { ...monorail.palette } as Record<string, string>;
  return [car(-1), freight(1)].map((prims) => meshOf(modelFaces(prims).map((f): Face => ({ pts: f.pts.map(([x, y, z]): V => [-y, x, z]), color: hexColor(palette[f.role.split("^")[0]] ?? "#9a9a9a"), of: kindOf(f.role) })), 0, 0.0012));
}
