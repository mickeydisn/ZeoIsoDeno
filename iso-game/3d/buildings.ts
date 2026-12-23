/**
 * The city's buildings as real buildings: each one a layout of a building config
 * of iso-config/building-config (one that has a Voxel Building look), grown
 * on the map from the tile the city chose, around what is already there (roads,
 * other buildings, water, steep ground: blocked, the building closes against
 * them), then drawn with their look (`buildingMeshes`) for the page.
 * Pure (no DOM): runs in the worker.
 */
import { generateWithRetries, withSteps } from "@iso-engine/generator/building/place.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { cellsFaces, type LayoutCell, layoutCells } from "@iso-engine/generator/voxelBuilding/building.ts";
import { facesMesh } from "@iso-engine/generator/voxelBuilding/generate.ts";
import { materialId } from "@iso-engine/generator/voxelBuilding/materials.ts";
import type { ColoredFace, KitConf, LookConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import type { BuildingMaker, MapCityWorld } from "@iso-engine/generator/city/mapWorld.ts";
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import type { Tile } from "@iso-engine/map/tile.ts";

/** A building the city may build: a look and its building config. */
export interface BuildingPick {
  look: string;
  building: BuildingConfig;
}

/** A building grown on the map: its look, the seed of its variants and colours, its cells (map tiles). */
export interface PlacedBuilding {
  /** The city's building number (the `building` layer holds id + 1). */
  id: number;
  look: string;
  seed: number;
  cells: LayoutCell[];
}

/** How much larger than its tiles a camp of huts is drawn. */
const CAMP_SCALE = 1.6;
/** Most level difference with the start tile a building cell may have. */
const MAX_STEP = 2;
/** Tries of the generator per building (other seeds: other start rotations). */
const ATTEMPTS = 3;

/** Marks a tile as covered by a building (what the city's preview buildings do); `rgb`: its ground's colour. */
function cover(world: MapCityWorld, t: Tile, id: number, lvl: number, rgb?: [number, number, number]): void {
  t.building = { toJsonInfo: () => ({ possibleFace: [], isFaceConfigured: false, isFaceConfiguredType: "", computePosibleFace: [], score: 0, building: null }) };
  world.noteBuild(t, id + 1);
  t.lvl = lvl;
  if (rgb) t.color = [...rgb];
}

/** How often a building comes: 1 / (its smallest size)², so cottages are common and citadels (about 1 s to grow) rare. */
export const pickWeight = (b: BuildingConfig): number => 1 / Math.max(1, b.sizes?.[0]?.grow ?? 50) ** 2;

/**
 * A city building maker that grows real buildings, chosen among `picks` by the
 * building number and `seed` (weighted by `pickWeight`), at their smallest size. Past `budgetMs` in all
 * (or when a building does not grow), `fallback` builds it. Grown buildings are
 * pushed to `placed`.
 */
export function realBuildings(
  picks: BuildingPick[],
  opts: { seed: number; waterLvl: number; budgetMs: number; fallback: BuildingMaker; placed: PlacedBuilding[]; /** The start tile's quarter turn wanted at a tile. */ turn?: (x: number, y: number) => number | undefined },
): BuildingMaker {
  let spent = 0;
  const sums: number[] = [];
  for (const p of picks) sums.push((sums[sums.length - 1] ?? 0) + pickWeight(p.building));
  const total = sums[sums.length - 1] ?? 0;
  return (world, x, y, id, type) => {
    const start = world.getTile(x, y);
    // nothing stands in a river
    if (start.peakType === "river") return 0;
    if (!picks.length || spent > opts.budgetMs || !start.isLoaded || start.building) return opts.fallback(world, x, y, id, type);
    const t0 = performance.now();
    const roll = (((Math.imul(id + 1, 2654435761) ^ opts.seed) >>> 0) / 0x100000000) * total;
    const pick = picks[Math.max(0, sums.findIndex((s) => roll < s))];
    const lvl = start.lvl;
    const turn = opts.turn?.(x, y);
    const isBlocked = (cx: number, cy: number) => {
      const t = world.getTile(cx, cy);
      return !t.isLoaded || !!t.building || t.isFrise || t.isBlock || t.peakType === "river" || t.lvl < opts.waterLvl || Math.abs(t.lvl - lvl) > MAX_STEP;
    };
    const grow = pick.building.sizes?.[0]?.grow;
    const cfg = grow ? withSteps(pick.building, grow) : pick.building;
    const seed = (opts.seed + Math.imul(id, 7919)) >>> 0;
    let cells: LayoutCell[] = [];
    try {
      const { result, seed: used } = generateWithRetries(cfg, { isBlocked, start: { x, y }, startTile: turn === undefined ? null : { index: 0, rotation: turn } }, seed, ATTEMPTS);
      if (result.ok) {
        cells = layoutCells(result);
        // squeezed between two others, some grow a fence and no house
        const house = new Set(pick.building.listFaceKey.filter((t) => t.layer?.startsWith("H")).map((t) => t.name));
        const starts = new Set((pick.building.startTileOptions ?? []).map((t) => t.name));
        if (house.size && !cells.some((c) => house.has(c.tile) || starts.has(c.tile))) cells = [];
        if (cells.length) opts.placed.push({ id, look: pick.look, seed: used, cells });
      }
    } catch {
      cells = [];
    }
    spent += performance.now() - t0;
    if (!cells.length) return opts.fallback(world, x, y, id, type);
    const rgb = new Map(pick.building.listFaceKey.map((d) => [d.name, d.rgb]));
    for (const c of cells) cover(world, world.getTile(c.x, c.y), id, lvl, rgb.get(c.tile));
    return cells.length;
  };
}

/** What the worker needs to grow and draw the real buildings (@iso-engine/generator/building/assemble/library.ts). */
export interface VoxelData {
  looks: Record<string, LookConf>;
  kits: Record<string, KitConf>;
  envModels: Record<string, ModelConf>;
  /** The buildings by name (the looks' layouts). */
  buildings: Record<string, BuildingConfig>;
  /** The city of the City Config Editor to grow (its roads, its building types); null: the default one, with every look. */
  town?: CityConf | null;
}

/** The buildings the city may build: every look whose building config is there and, with a town, in its list of types. */
export const picksOf = (d: VoxelData): BuildingPick[] =>
  Object.entries(d.looks).filter(([, l]) => d.buildings[l.building] && (!d.town || d.town.mainBuilding.buildList.includes(l.building))).map(([look, l]) => ({ look, building: d.buildings[l.building] }));

/**
 * One real building drawn: a mesh in the page's frame (y up; x, z = map tiles),
 * its floor at y = 0 (the page lifts it to the top of `lvl`).
 */
export interface BuildingMesh {
  id: number;
  look: string;
  lvl: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Four numbers per vertex: its material (`materialId`), a random number of its face (0 to 1), where the face looks (its angle, how much up), for the pattern. */
  fx: Float32Array;
  index: Uint32Array;
  /** Its fires (x, height, z, size): the page draws real flames there. */
  fires: number[];
  /**
   * Parts that turn when the building works (placeable with `split`): each is a mesh of its own, its vertices counted from `pivot`
   * (page frame), turning about `axis` at `speed` radians per second.
   */
  moving?: MovingMesh[];
  /** Chimneys (placeable with `split`): x, height, z, size. The page smokes them while the building works. */
  smoke?: number[];
}

export interface MovingMesh {
  pivot: [number, number, number];
  axis: [number, number, number];
  speed: number;
  /** A glow: not turned, only hidden while the building stops. */
  lamp?: boolean;
  /** Given: the part rocks by this angle (radians) instead of going round. */
  swing?: number;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  fx: Float32Array;
  index: Uint32Array;
}

/** Walls are drawn this much higher than the look's (the roof keeps its own shape, lifted on them). */
export const WALL_STRETCH = 1.2;

/**
 * Stretches the walls of a page mesh (y up) by `k`, not its roof: under the
 * eaves heights are multiplied, above them only lifted. The eaves are the
 * lowest point of the sloped faces that reach the top of the building (the
 * roof; a porch roof lower down does not count); with a flat roof, the top.
 */
export function stretchWalls(pos: Float32Array, nor: Float32Array, index: Uint32Array, k: number): void {
  let top = 0;
  for (let i = 1; i < pos.length; i += 3) top = Math.max(top, pos[i]);
  let eaves = top;
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const up = nor[a + 1];
    if (up < 0.2 || up > 0.95) continue;
    const hi = Math.max(pos[a + 1], pos[b + 1], pos[c + 1]);
    if (hi < top * 0.9) continue;
    eaves = Math.min(eaves, pos[a + 1], pos[b + 1], pos[c + 1]);
  }
  for (let i = 1; i < pos.length; i += 3) pos[i] = pos[i] <= eaves ? pos[i] * k : pos[i] + eaves * (k - 1);
}

/** Where the faces made of fire are: one fire per heap of them (x, height, z, size). */
function firesOf(faces: ColoredFace[]): number[] {
  const heaps: { x: number; z: number; low: number; top: number }[] = [];
  for (const f of faces) {
    if (f.material !== "fire") continue;
    for (const [x, z, y] of f.pts) {
      const h = heaps.find((q) => Math.hypot(q.x - x, q.z - z) < 0.45);
      if (h) h.low = Math.min(h.low, y), h.top = Math.max(h.top, y);
      else heaps.push({ x, z, low: y, top: y });
    }
  }
  return heaps.flatMap((h) => [h.x, h.low, h.z, (h.top - h.low) * 1.5]);
}

/** Rounds the light on the hides: a corner shared by several faces of hide takes their mean normal (not over a sharp fold). */
function softHides(pos: Float32Array, nor: Float32Array, fx: Float32Array): void {
  const hide = materialId("hide"), sums = new Map<string, number[]>();
  const key = (i: number) => `${pos[i * 3].toFixed(2)},${pos[i * 3 + 1].toFixed(2)},${pos[i * 3 + 2].toFixed(2)}`;
  const n = pos.length / 3;
  for (let i = 0; i < n; i++) {
    if (fx[i * 4] !== hide) continue;
    const k = key(i), s = sums.get(k) ?? [0, 0, 0];
    for (let q = 0; q < 3; q++) s[q] += nor[i * 3 + q];
    sums.set(k, s);
  }
  for (let i = 0; i < n; i++) {
    if (fx[i * 4] !== hide) continue;
    const s = sums.get(key(i))!, l = Math.hypot(...s);
    if (l < 1e-6 || (s[0] * nor[i * 3] + s[1] * nor[i * 3 + 1] + s[2] * nor[i * 3 + 2]) / l < 0.75) continue;
    for (let q = 0; q < 3; q++) nor[i * 3 + q] = s[q] / l;
  }
}

/** The meshes of the placed buildings; `lvlAt` gives a tile's level (they are flattened to it). */
export function buildingMeshes(placed: PlacedBuilding[], d: VoxelData, lvlAt: (x: number, y: number) => number): BuildingMesh[] {
  const out: BuildingMesh[] = [];
  for (const p of placed) {
    const look = d.looks[p.look], b = look && d.buildings[look.building];
    if (!b) continue;
    const { faces: all } = cellsFaces(look, b, d.kits, p.cells, { seed: p.seed, envModels: d.envModels });
    // the kit's still flames make place for real ones
    const faces = all.filter((f) => f.material !== "fire"), fires = firesOf(all);
    if (!faces.length) continue;
    const m = facesMesh(faces);
    // facesMesh gives each face its own vertices, in the faces' order
    const fx = new Float32Array((m.positions.length / 3) * 4);
    let v = 0;
    faces.forEach((f, i) => {
      const id = materialId(f.material), roll = ((Math.imul(i + 1, 2654435761) ^ p.seed) >>> 0) / 0x100000000;
      for (let k = 0; k < f.pts.length; k++, v++) {
        // page frame: x, z up, y
        const n = m.normals.subarray(v * 3, v * 3 + 3);
        fx.set([id, roll, Math.atan2(n[1], n[0]), n[2]], v * 4);
      }
    });
    // map (x E, y S, z up) -> page (x, z up as y, y as z): a mirror, so the triangles turn the other way
    const pos = new Float32Array(m.positions.length), nor = new Float32Array(m.normals.length);
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] = m.positions[i], pos[i + 1] = m.positions[i + 2], pos[i + 2] = m.positions[i + 1];
      nor[i] = m.normals[i], nor[i + 1] = m.normals[i + 2], nor[i + 2] = m.normals[i + 1];
    }
    const index = new Uint32Array(m.index.length);
    for (let i = 0; i < index.length; i += 3) index[i] = m.index[i], index[i + 1] = m.index[i + 2], index[i + 2] = m.index[i + 1];
    const round = Object.values(look.layers).some((l) => d.kits[l.kit]?.archetype === "hut");
    if (round) softHides(pos, nor, fx);
    else stretchWalls(pos, nor, index, WALL_STRETCH);
    if (round) {
      // seen from above, a camp must be found at a glance: larger than its tiles, round its middle
      const mx = p.cells.reduce((t, c) => t + c.x, 0) / p.cells.length, mz = p.cells.reduce((t, c) => t + c.y, 0) / p.cells.length;
      const grow = (a: ArrayLike<number> & { [i: number]: number }, step: number) => {
        for (let i = 0; i < a.length; i += step) {
          a[i] = mx + (a[i] - mx) * CAMP_SCALE, a[i + 1] *= CAMP_SCALE, a[i + 2] = mz + (a[i + 2] - mz) * CAMP_SCALE;
          if (step === 4) a[i + 3] *= CAMP_SCALE;
        }
      };
      grow(pos, 3), grow(fires, 4);
    }
    out.push({ id: p.id, look: p.look, fx, fires, lvl: lvlAt(p.cells[0].x, p.cells[0].y), positions: pos, normals: nor, colors: m.colors, index });
  }
  return out;
}
