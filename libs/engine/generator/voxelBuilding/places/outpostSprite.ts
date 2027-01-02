/**
 * The outposts as the game shows them: their tiles for siting and walls
 * (`outpostParts`), and their pictures, drawn from outpostScene.ts when first shown, no sheet on disk. A tile's picture
 * is named `outpost:<people>:<seed>:<step>:<x>,<y>_<DIR>`, so the view turns it as any sheet label. Pure.
 */
import { projectModel, renderMesh } from "../../../asset/voxelEnv/render.ts";
import { facesToMesh } from "../../../asset/voxelEnv/stylize.ts";
import { DIR_TURNS, TILE_ISO } from "../../../iso/tileForm.ts";
import type { OutpostSpec } from "../../../game/types/world.ts";
import { groundAround } from "../../../game/land/groundSets.ts";
import { COATS } from "../../../game/land/terraform.ts";
import type { Raster } from "../../../raster/raster.ts";
import { type Outpost, outpostGrowth } from "../../building/grow/outposts/outpostGraph.ts";
import { VILLAGE_OUTPOSTS, type VillagePeople } from "../../building/grow/outposts/outpostConfig.ts";
import type { LayoutTile } from "../../building/villageLayout.ts";
import { outpostOrigin, type OutpostSceneTile, outpostTiles } from "./outpostScene.ts";
import type { ColoredFace } from "../types.ts";

export const OUTPOST_SHEET = "outpost:";

export const hasOutpost = (people: string): people is VillagePeople => people in VILLAGE_OUTPOSTS;

/** The step an outpost has grown to, from the size the rules give it. */
export const outpostStep = (people: VillagePeople, size: OutpostSpec["size"]): number => VILLAGE_OUTPOSTS[people].growth.sizes[size];

const grown = new Map<string, { steps: Generator<Outpost<VillagePeople>, void>; done: Outpost<VillagePeople>[] }>();
/** The layout after a step: the steps are grown once, each on the one before. */
function layoutOf(people: VillagePeople, seed: number, step: number): Outpost<VillagePeople> {
  const id = `${people}:${seed}`;
  let g = grown.get(id);
  if (!g) grown.set(id, g = { steps: outpostGrowth(people, seed, Infinity), done: [] });
  while (g.done.length <= step) {
    let next;
    try {
      next = g.steps.next();
    } catch (e) {
      grown.delete(id);
      throw e;
    }
    if (next.done) break;
    g.done.push(next.value);
  }
  return g.done[Math.min(step, g.done.length - 1)];
}

/** Every size is told from the middle of the small one: what stays from a step to the next keeps its place. */
const originOf = (people: VillagePeople, seed: number) => outpostOrigin(layoutOf(people, seed, outpostStep(people, "small")));

const scenes = new Map<string, Map<string, OutpostSceneTile>>();
function sceneOf(people: string, seed: number, step: number): Map<string, OutpostSceneTile> {
  const id = `${people}:${seed}:${step}`;
  let scene = scenes.get(id);
  if (!scene) {
    const who = people as VillagePeople, tiles = outpostTiles(layoutOf(who, seed, step), seed, originOf(who, seed));
    scenes.set(id, scene = new Map(tiles.map((t) => [`${t.x},${t.y}`, t])));
  }
  return scene;
}

/**
 * The outpost of a people for siting (map/lands/villageSite.ts). One part for each house with what is built near it (a lamp
 * each), the trading house first and alone; a last part for the open tiles, all the ground inside the fence among them.
 * The trading house is that of the small step at every size.
 */
export function outpostParts(people: string, { seed, size }: OutpostSpec): LayoutTile[][] {
  if (!hasOutpost(people)) throw new Error(`no outpost of ${people}`);
  const step = outpostStep(people, size), o = layoutOf(people, seed, step), [ox, oy] = originOf(people, seed);
  const first = layoutOf(people, seed, outpostStep(people, "small")).houses[0].tiles[0];
  const trading = (h: Outpost<VillagePeople>["houses"][number]) => h.tiles.some((t) => t.x === first.x && t.y === first.y) ? 0 : 1;
  const houses = [...o.houses].sort((a, b) => trading(a) - trading(b)).map((h) => h.tiles.map(({ x, y }) => [x - ox, y - oy]));
  const near = (t: OutpostSceneTile, cells: number[][]) => Math.min(...cells.map(([x, y]) => Math.abs(x - t.x) + Math.abs(y - t.y)));
  const layouts: LayoutTile[][] = [...houses.map((): LayoutTile[] => []), []];
  for (const t of sceneOf(people, seed, step).values()) {
    let part = houses.findIndex((cells) => !near(t, cells));
    // what is built against a house: with the nearest one but the main house, where only its own tiles trade
    if (part < 0 && t.solid === "house" && houses.length > 1) part = houses.slice(1).reduce((best, cells, i) => near(t, cells) < near(t, houses[best]) ? i + 1 : best, 1);
    if (part < 0) part = houses.length;
    const key = `${OUTPOST_SHEET}${people}:${seed}:${step}:${t.x},${t.y}_NE`;
    layouts[part].push({ x: t.x, y: t.y, solid: t.solid, walls: t.walls, items: t.faces.length ? [{ key, up: 0, ox: 0, oy: 0, full: true, floor: t.solid !== "house" }] : [] });
  }
  const scene = sceneOf(people, seed, step);
  for (const [x, y] of o.ground) {
    if (!scene.has(`${x - ox},${y - oy}`)) layouts[houses.length].push({ x: x - ox, y: y - oy, solid: null, items: [] });
  }
  return layouts;
}

/** The parts at the small, medium and large sizes; it stops before a size that cannot be grown. */
export function outpostSizes(people: string, seed: number): LayoutTile[][][] {
  const out: LayoutTile[][][] = [];
  for (const size of ["small", "medium", "large"] as const) {
    try {
      out.push(outpostParts(people, { seed, size }));
    } catch (e) {
      if (!out.length) throw e;
      break;
    }
  }
  return out;
}

export interface OutpostCell {
  raster: Raster;
  /** The middle of the tile in the picture (`CellShape.centre`). */
  centre: [number, number];
}

/** Faces about the middle of a tile, seen with `turns`, in a picture that holds them; its sides divide by 2, 4 and 6. */
function draw(faces: ColoredFace[], turns: number, supersample: number): OutpostCell {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of faces) {
    for (const p of f.pts) {
      const [x, y] = projectModel(p, turns);
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
  }
  const dx = 1 - Math.floor(x0), dy = 1 - Math.floor(y0), side = (v: number) => Math.ceil(v / 12) * 12;
  const mesh = facesToMesh(faces.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => faces[i].color);
  const raster = renderMesh(mesh, { turns, supersample }, { w: side(Math.ceil(x1) + dx + 1), h: side(Math.ceil(y1) + dy + 1), dx, dy });
  // the front corner of the tile is half a tile under its middle
  return { raster, centre: [TILE_ISO.anchorX + dx, TILE_ISO.anchorY + dy - TILE_ISO.stepY] };
}

/** The picture of one tile by its whole name; null: no such tile. */
export function outpostCell(name: string): OutpostCell | null {
  const m = /^outpost:([a-z_]+):(\d+):(\d+):(-?\d+,-?\d+)_(NE|NW|SW|SE)/.exec(name);
  if (!m || !hasOutpost(m[1])) return null;
  const tile = sceneOf(m[1], Number(m[2]), Number(m[3])).get(m[4]);
  return tile?.faces.length ? draw(tile.faces, DIR_TURNS[m[5]], 2) : null;
}

/** The whole outpost in one picture, at the size of the sheets, and its width and depth in tiles. */
export function outpostPicture(people: string, seed: number, step: number): { raster: Raster; w: number; h: number } {
  const tiles = [...sceneOf(people, seed, step).values()];
  const faces = tiles.flatMap((t) => t.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): [number, number, number] => [x + t.x, y + t.y, z]) })));
  const span = (of: number[]) => Math.max(...of) - Math.min(...of) + 1;
  // the ground of the game, in the fence and round it: the tiles have no soil of their own
  for (const [x, y, coat] of groundAround(people, seed, tiles.map((t) => [t.x, t.y] as const))) {
    const hex = COATS[coat - 1].color, color = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    faces.push({ pts: [[x - 0.5, y - 0.5, -0.02], [x + 0.5, y - 0.5, -0.02], [x + 0.5, y + 0.5, -0.02], [x - 0.5, y + 0.5, -0.02]], color });
  }
  return { raster: draw(faces, 0, 2).raster, w: span(tiles.map((t) => t.x)), h: span(tiles.map((t) => t.y)) };
}
