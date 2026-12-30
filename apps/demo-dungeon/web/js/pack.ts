/**
 * A dungeon made ready for the page: its faces (voxelBuilding/places/dungeonScene.ts) as the arrays of one mesh, already
 * lit and without those the fixed camera never sees, and the grid one walks on. Pure; made in packWorker.ts.
 */
import { DEFAULT_LIGHT, shadeFace, TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import type { DungeonId, DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type GrowingDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { STEPS } from "./growths.ts";
import { type DungeonScene, dungeonScene, LEVEL_Z, sceneOf } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Outpost } from "@iso-engine/generator/building/grow/outposts/outpostGraph.ts";
import type { OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import type { GrowMaterial } from "@iso-engine/generator/building/growEffect/mod.ts";
import { type BoostSpot, dressDungeon } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { FOLK } from "./beasts/catalog.ts";
import { outpostStage, type OutpostStage } from "./outpost.ts";
import { type Change, planSites, type Puff } from "./sites.ts";
import type { Grid } from "./walk.ts";
import { FIRE_QUARTERS, type QuarterId, type Stuff } from "./fire/quarters.ts";
import type { QuarterStage } from "./fire/stage.ts";
import type { Book } from "./haul/book.ts";
import { HAUL_PLACES, type HaulId } from "./haul/places.ts";
import type { HaulStage } from "./haul/stage.ts";
import { FEAST_PLACES, type FeastId } from "./feast/places.ts";
import type { FeastStage } from "./feast/stage.ts";
import type { TownStage } from "./town/stage.ts";
import { type TownId, TOWNS } from "./town/towns.ts";
import { key } from "@iso-engine/game/roads/tileKeys.ts";

export interface Wanted {
  /** A dungeon, an outpost (a mission), a research quarter (a fire), workshops and stores (deliveries), homes (a feast), or a town to build. */
  id: DungeonId | OutpostPeople | QuarterId | HaulId | FeastId | TownId;
  seed: number;
  size: DungeonSize;
  relief: DungeonRelief;
}
export interface Packed {
  /** The dungeon; null: a place of another game. */
  id: DungeonId | null;
  seed: number;
  size: DungeonSize;
  /** x, y, z of each corner: tiles, z up. */
  position: Float32Array;
  /** r, g, b, and what it is (KINDS). */
  color: Uint8Array;
  /** The middle of its tile (of a house: how tall it is, twice), the height of its ground, and when it appears, or goes (seconds). */
  tile: Float32Array;
  index: Uint32Array;
  grid: Grid;
  boosts: BoostSpot[];
  /** Before a gate, outside: where the player starts, facing +y. */
  start: { x: number; y: number };
  /** The smoke of what is built. */
  puffs: Puff[];
  /** Seconds until all of it is built, and until the beasts, or the guards, are there too. */
  built: number;
  shown: number;
  /** The box of the whole. */
  box: { x0: number; x1: number; y0: number; y1: number };
  /** Of an outpost: whose it is, and the cells of the grid inside its fence. */
  mission?: { people: OutpostPeople; inside: number[] };
  /** Of a research quarter: what burns there. */
  fire?: Kindling;
  /** Of workshops and stores: what stands there, and what the workshops make. */
  haul?: Yard;
  /** Of homes: their tiles, and the streets, by the cells of the grid. */
  feast?: { id: FeastId; houses: { kind: string; cells: number[]; top: number }[]; ways: number[] };
  /** Of a town: the middles of the tiles that shine by night, and of those one strolls on. */
  town?: { id: TownId; lights: { x: number; y: number }[]; ways: { x: number; y: number }[];
    /** What there is to look at: its middle, how wide it is on the screen, how deep on the ground and how high, tiles. */
    frame: { x: number; y: number; wide: number; deep: number; tall: number } };
  /** Of a dungeon that grows: its step, and the last one asked for. */
  grows?: { step: number; wanted: number };
}
/** What burns in a quarter, by the cells of its grid. */
export interface Kindling {
  id: QuarterId;
  lots: { house: boolean; small: boolean; cells: { at: number; stuff: Stuff; unit: number; top: number }[] }[];
  grass: { at: number; stuff: Stuff }[];
}
/** The workshops and the stores of a map, by the cells of its grid; its streets; the middle of its way out, outside; the recipes. */
export interface Yard {
  id: HaulId;
  houses: { kind: string; cells: number[]; top: number }[];
  ways: number[];
  out: { x: number; y: number };
  book: Book;
}
export type PackedDungeon = Packed & { id: DungeonId };
type Tile = DungeonScene["tiles"][number];
/** What was there the step before: what stood on each tile, and the boosts. */
export interface Stood {
  over: Map<string, Over>;
  boosts: BoostSpot[];
}
/** What stands on a tile: its faces, and all of it in words, to tell whether it changed. */
interface Over {
  faces: Tile["faces"];
  level: number;
  solid: Tile["solid"];
  says: string;
}
/** What a corner belongs to, in its fourth colour: the ground; what goes; what pops up; the walls and the roof of a house. */
export const KINDS = { ground: 0, gone: 64, pop: 128, wall: 192, roof: 255 } as const;

type V = [number, number, number];
/** Tiles a second the ground appears at, from the gate on; one appearance; the beasts, after all is built. */
export const SPREAD = 45;
export const RISE = 0.7;
const BEASTS = 0.9;
/** A roof: what is over this share of a house, as in the game (growEffect/frames.ts). */
export const EAVES = 0.52;
const MATERIALS: Partial<Record<DungeonId | OutpostPeople, GrowMaterial>> = { barrows: "wood", camp: "timber", foundry: "brick", reed_fishers: "wood", forest_folk: "timber", coast_salters: "timber", dune_nomads: "timber", foundry_hills: "brick", relay_station: "wood" };
/** How high something stands at `t` (0 to 1) of its appearing: a little too high first. */
export const grown = (t: number): number => 1 - (1 - t) ** 2 * (1 - 1.9 * t);
/** How thick the edge of the ground is shown. */
const EDGE = 1.6;
/** A face reaching this high over its ground stands on it. */
const OVER = 0.05;
/** Seconds after the start of a house at which what was there goes: at its first cloud. */
const GOES = 0.07;

function normalOf(pts: V[]): V {
  let x = 0, y = 0, z = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]), y += (a[2] - b[2]) * (a[0] + b[0]), z += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const d = Math.hypot(x, y, z) || 1;
  return [x / d, y / d, z / d];
}

export function packDungeon({ id, seed, size, relief }: Omit<Wanted, "id"> & { id: DungeonId }): PackedDungeon {
  const scene = dungeonScene(id, seed, size, relief);
  return packScene(scene, dressDungeon(scene, id, seed, size, FOLK[id].arms), { id, seed, size }, MATERIALS[id]).packed;
}

/** A step of a dungeon that grows: only its new ground appears, then only what is built or taken away since the step before moves. */
export function packStep({ id, seed, step, layout }: GrowingDungeon, was?: Stood): { packed: PackedDungeon; stood: Stood } {
  const steps = STEPS.dungeon, size: DungeonSize = step >= steps.large ? "large" : step >= steps.medium ? "medium" : "small";
  const scene = sceneOf(layout, seed);
  return packScene(scene, dressDungeon(scene, id, seed, size, FOLK[id].arms, was?.boosts ?? []), { id, seed, size }, MATERIALS[id], was);
}
/** The same of an outpost: no beast, no boost. */
export function packOutpost(o: Outpost, seed: number, size: DungeonSize, was?: Stood): { packed: Packed; stood: Stood } {
  const { packed, stood } = packScene(outpostStage(o, seed), [], { id: null, seed, size }, MATERIALS[o.people], was), { grid: g } = packed;
  return { packed: { ...packed, mission: { people: o.people, inside: o.ground.map(([x, y]) => (y - g.y) * g.w + x - g.x) } }, stood };
}

/** The same of a research quarter: what burns in it is told with it. */
export function packQuarter(id: QuarterId, stage: QuarterStage, seed: number, size: DungeonSize, was?: Stood): { packed: Packed; stood: Stood } {
  const { packed, stood } = packScene(stage, [], { id: null, seed, size }, FIRE_QUARTERS[id].age < 3 ? "wood" : FIRE_QUARTERS[id].age < 5 ? "stone" : "brick", was), { grid: g } = packed;
  const at = (c: { x: number; y: number }) => (c.y - g.y) * g.w + c.x - g.x;
  const fire = { id, lots: stage.lots.map((l) => ({ ...l, cells: l.cells.map((c) => ({ at: at(c), stuff: c.stuff, unit: c.unit, top: c.top })) })), grass: stage.grass.map((c) => ({ at: at(c), stuff: c.stuff })) };
  // (its terraces are steep: one climbs two levels there)
  return { packed: { ...packed, grid: { ...g, climb: 2 }, fire }, stood };
}

/** The same of workshops and stores. */
export function packHaul(id: HaulId, stage: HaulStage, seed: number, size: DungeonSize, book: Book, was?: Stood): { packed: Packed; stood: Stood } {
  const { age } = HAUL_PLACES[id], { packed, stood } = packScene(stage, [], { id: null, seed, size }, age < 3 ? "wood" : age < 5 ? "stone" : "brick", was), { grid: g } = packed;
  const at = (c: { x: number; y: number }) => (c.y - g.y) * g.w + c.x - g.x, [a, b] = stage.out;
  const haul: Yard = { id, houses: stage.houses.map((h) => ({ kind: h.kind, top: h.top, cells: h.cells.map(at) })), ways: stage.ways.map(at), out: { x: (a.x + b.x + 1) / 2, y: a.y + 2.5 }, book };
  return { packed: { ...packed, grid: { ...g, climb: 2 }, haul }, stood };
}

/** The same of homes. */
export function packFeast(id: FeastId, stage: FeastStage, seed: number, size: DungeonSize, was?: Stood): { packed: Packed; stood: Stood } {
  const { age } = FEAST_PLACES[id], { packed, stood } = packScene(stage, [], { id: null, seed, size }, age < 3 ? "wood" : age < 5 ? "stone" : "brick", was), { grid: g } = packed;
  const at = (c: { x: number; y: number }) => (c.y - g.y) * g.w + c.x - g.x;
  return { packed: { ...packed, grid: { ...g, climb: 2 }, feast: { id, houses: stage.houses.map((h) => ({ ...h, cells: h.cells.map(at) })), ways: stage.ways.map(at) } }, stood };
}

/** Tiles seen about a town. */
const EDGES = 2;
/** The same of a town, as it stands. */
export function packTown(id: TownId, stage: TownStage, seed: number, size: DungeonSize, was?: Stood): { packed: Packed; stood: Stood } {
  const { age } = TOWNS[id], { packed, stood } = packScene(stage, [], { id: null, seed, size }, age < 3 ? "wood" : age < 5 ? "stone" : "brick", was);
  // it is looked at as far as it is built, not as far as its ground goes: across the screen, and up it
  const { lights, ways } = stage, seen = lights.length ? lights : ways, us = seen.map((l) => l.x - l.y), vs = seen.map((l) => l.x + l.y + 1), u = [Math.min(...us) - EDGES, Math.max(...us) + EDGES], v = [Math.min(...vs) - EDGES, Math.max(...vs) + EDGES];
  const frame = { x: (v[0] + v[1] + u[0] + u[1]) / 4, y: (v[0] + v[1] - u[0] - u[1]) / 4, wide: (u[1] - u[0]) * Math.SQRT1_2, deep: (v[1] - v[0]) * Math.SQRT1_2, tall: stage.tall };
  return { packed: { ...packed, town: { id, lights, ways, frame } }, stood };
}

const isOver = (t: Tile, f: Tile["faces"][number]) => Math.max(...f.pts.map((p) => p[2])) > t.level * LEVEL_Z + OVER;

function packScene<Id extends Packed["id"]>(scene: OutpostStage, boosts: BoostSpot[], { id, seed, size }: { id: Id; seed: number; size: DungeonSize }, material: GrowMaterial = "stone", was?: Stood): { packed: Packed & { id: Id }; stood: Stood } {
  const { tiles, entrances } = scene, at = new Map(tiles.map((t) => [key(t.x, t.y), t]));
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1, w = x1 - x0, h = y1 - y0;
  const grid: Grid = { x: x0, y: y0, w, h, level: new Int16Array(w * h).fill(-1), solid: new Uint8Array(w * h).fill(1) };
  for (const t of tiles) {
    const i = (t.y - y0) * w + t.x - x0;
    grid.level[i] = t.level, grid.solid[i] = t.solid && !(t.walls && t.solid === "fence") ? 1 : 0;
    if (t.walls) (grid.walls ??= new Uint8Array(w * h))[i] = t.walls;
  }
  // the first gate is the one on the side of y down (dungeonGraph.ts), two tiles along x
  const [a, b] = entrances, start = { x: (a.x + b.x + 1) / 2, y: a.y - 1.5 };

  // the ground first: from the gate on; at a step, only the tiles that were not there, from the middle on
  const fresh = tiles.filter((t) => !was?.over.has(key(t.x, t.y))), near = was ? Math.min(...fresh.map((t) => Math.hypot(t.x, t.y))) : 0;
  const far = (x: number, y: number) => was ? Math.hypot(x, y) - near : Math.hypot(x + 0.5 - start.x, y + 0.5 - start.y);
  const lies = (x: number, y: number) => was?.over.has(key(x, y)) ? -2 * RISE : far(x, y) / SPREAD;
  const ground = Math.max(0, ...fresh.map((t) => lies(t.x, t.y) + RISE));

  // then what stands on it and is not as it was
  const over = new Map(tiles.map((t): [string, Over] => {
    const faces = t.faces.filter((f) => isOver(t, f));
    return [key(t.x, t.y), { faces, level: t.level, solid: t.solid, says: faces.length ? `${t.level} ${t.solid} ${JSON.stringify(faces)}` : "" }];
  }));
  const changes = tiles.flatMap((t): Change[] => {
    const now = over.get(key(t.x, t.y))!, had = was?.over.get(key(t.x, t.y));
    // (the edge of a step or a kerb is of the ground: it changes without a word)
    if (now.says === (had?.says ?? "") || (!t.solid && had && !had.solid && had.faces.length && now.faces.length)) return [];
    return [{ x: t.x, y: t.y, z: t.level * LEVEL_Z, solid: now.faces.length ? t.solid : had!.solid, had: !!had?.faces.length, has: !!now.faces.length }];
  });
  const { sites, puffs, end: built } = planSites(changes, ground, (c) => far(c.x, c.y), seed, material);
  // a house goes up as one: its foot and how tall it is
  const houses = new Map<Change[], { foot: number; tall: number }>();
  for (const { house, body } of sites.values()) {
    if (!house || houses.has(body)) continue;
    const foot = Math.min(...body.map((c) => c.z));
    // (too many corners for one call of Math.max)
    let top = foot;
    for (const c of body) for (const f of over.get(key(c.x, c.y))!.faces) for (const p of f.pts) top = Math.max(top, p[2]);
    houses.set(body, { foot, tall: top - foot });
  }

  const position: number[] = [], color: number[] = [], tile: number[] = [], index: number[] = [];
  const add = (pts: V[], rgb: V, x: number, y: number, kind: number, [u, v, foot, when]: readonly number[]) => {
    const n = normalOf(pts);
    if (n[0] * TO_CAMERA[0] + n[1] * TO_CAMERA[1] + n[2] * TO_CAMERA[2] <= 1e-9) return;
    const lit = shadeFace(rgb, n, DEFAULT_LIGHT), first = position.length / 3;
    for (const p of pts) {
      position.push(p[0] + x + 0.5, p[1] + y + 0.5, p[2]);
      color.push(...lit.map((c) => Math.round(c * 255)), kind);
      tile.push(u, v, foot, when);
    }
    for (let i = 1; i < pts.length - 1; i++) index.push(first, first + i, first + i + 1);
  };
  for (const t of tiles) {
    const base = t.level * LEVEL_Z, own = [t.x + 0.5, t.y + 0.5, base], lie = [...own, lies(t.x, t.y)], site = sites.get(key(t.x, t.y));
    const house = site?.house ? houses.get(site.body) : undefined, up = house ? [house.tall, house.tall, house.foot, site!.at] : [...own, site ? site.at : -9];
    for (const f of t.faces) {
      if (!isOver(t, f)) add(f.pts as V[], f.color as V, t.x, t.y, KINDS.ground, lie);
      else add(f.pts as V[], f.color as V, t.x, t.y, !house ? KINDS.pop : Math.min(...f.pts.map((p) => p[2])) - house.foot > house.tall * EAVES - 0.02 ? KINDS.roof : KINDS.wall, up);
    }
    const old = site && was?.over.get(key(t.x, t.y));
    if (old) for (const f of old.faces) add(f.pts as V[], f.color as V, t.x, t.y, KINDS.gone, [t.x + 0.5, t.y + 0.5, old.level * LEVEL_Z, site.at + (site.house ? GOES : 0)]);
    // the edge of the ground, on the two sides seen
    const [r, g, b] = t.faces[0]?.color ?? [0.4, 0.4, 0.4], top = base - 0.02, dark = (k: number): V => [r * k, g * k, b * k];
    for (const [dx, k] of [[true, 0.62], [false, 0.7]] as const) {
      if (at.has(dx ? key(t.x - 1, t.y) : key(t.x, t.y - 1))) continue;
      const [p, q]: [number, number][] = dx ? [[-0.5, 0.5], [-0.5, -0.5]] : [[-0.5, -0.5], [0.5, -0.5]];
      add([[...p, top - EDGE], [...q, top - EDGE], [...q, top], [...p, top]], dark(k), t.x, t.y, KINDS.ground, lie);
    }
  }
  const packed = { id, seed, size, position: new Float32Array(position), color: new Uint8Array(color), tile: new Float32Array(tile), index: new Uint32Array(index), grid, boosts, start, puffs, built, shown: built + BEASTS, box: { x0, x1, y0, y1 } };
  return { packed, stood: { over, boosts } };
}
