/**
 * The outposts as the game shows them, in place of the old village buildings: their tiles for siting and walls
 * (`outpostParts`), and their pictures, drawn from outpostScene.ts when first shown, no sheet on disk. A tile's picture
 * is named `outpost:<people>:<seed>:<size>:<x>,<y>_<DIR>`, so the view turns it as any sheet label. Pure.
 */
import { projectModel, renderMesh } from "../../asset/voxelEnv/render.ts";
import { facesToMesh } from "../../asset/voxelEnv/stylize.ts";
import { DIR_TURNS, TILE_ISO } from "../../iso/tileForm.ts";
import type { VillageBuilding } from "../../game/worldTypes.ts";
import { groundAround } from "../../game/groundSets.ts";
import { COATS } from "../../game/terraform.ts";
import type { Raster } from "../../raster/raster.ts";
import { OUTPOST_MAX, OUTPOST_MIN, outpostLayout } from "../building/grow/families/outpostGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "../building/grow/families/outpostKinds.ts";
import type { LayoutTile } from "../building/villageLayout.ts";
import { outpostOrigin, outpostScene, type OutpostSceneTile } from "./outpostScene.ts";
import type { ColoredFace } from "./types.ts";

export const OUTPOST_SHEET = "outpost:";
const SIZES: Record<string, number> = { small: 10, medium: 11, large: 12 };

export const hasOutpost = (people: string): people is OutpostPeople => people in OUTPOSTS;

/** The size of an outpost, from the size of the trading building it takes the place of. */
export const outpostSize = (size: VillageBuilding["size"]): number =>
  Math.min(OUTPOST_MAX, Math.max(OUTPOST_MIN, SIZES[String(size)] ?? (Number(size) || SIZES.small)));

const scenes = new Map<string, Map<string, OutpostSceneTile>>();
function sceneOf(people: string, seed: number, size: number): Map<string, OutpostSceneTile> {
  const id = `${people}:${seed}:${size}`;
  let scene = scenes.get(id);
  if (!scene) scenes.set(id, scene = new Map(outpostScene(people, seed, size).tiles.map((t) => [`${t.x},${t.y}`, t])));
  return scene;
}

/**
 * The outpost of a people in the place of its village buildings, or null when it has none. One part for each house with
 * what is built against it (a lamp each), the main house alone and in the "trade" role; a last part for the open tiles.
 */
export function outpostParts(people: string, specs: readonly VillageBuilding[]): { spec: VillageBuilding; layout: LayoutTile[] }[] | null {
  const trade = specs.find((s) => s.role === "trade") ?? specs[0];
  if (!trade || !hasOutpost(people)) return null;
  const size = outpostSize(trade.size), o = outpostLayout(people, trade.seed, size), [ox, oy] = outpostOrigin(o);
  const houses = o.houses.map((h) => h.cells.map(([x, y]) => [x - ox, y - oy]));
  const near = (t: OutpostSceneTile, cells: number[][]) => Math.min(...cells.map(([x, y]) => Math.abs(x - t.x) + Math.abs(y - t.y)));
  const layouts: LayoutTile[][] = [...houses.map((): LayoutTile[] => []), []];
  for (const t of sceneOf(people, trade.seed, size).values()) {
    let part = houses.findIndex((cells) => !near(t, cells));
    // what is built against a house: with the nearest one but the main house, where only its own tiles trade
    if (part < 0 && t.solid === "house" && houses.length > 1) part = houses.slice(1).reduce((best, cells, i) => near(t, cells) < near(t, houses[best]) ? i + 1 : best, 1);
    if (part < 0) part = houses.length;
    const key = `${OUTPOST_SHEET}${people}:${trade.seed}:${size}:${t.x},${t.y}_NE`;
    layouts[part].push({ x: t.x, y: t.y, solid: t.solid, walls: t.walls, items: t.faces.length ? [{ key, up: 0, ox: 0, oy: 0, full: true, floor: t.solid !== "house" }] : [] });
  }
  return layouts.map((layout, i) => ({ spec: { ...trade, dx: 0, dy: 0, role: i ? "house" : "trade" }, layout }));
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
export function outpostPicture(people: string, seed: number, size: number): { raster: Raster; w: number; h: number } {
  const tiles = [...sceneOf(people, seed, size).values()];
  const faces = tiles.flatMap((t) => t.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): [number, number, number] => [x + t.x, y + t.y, z]) })));
  const span = (of: number[]) => Math.max(...of) - Math.min(...of) + 1;
  // the ground of the game, in the fence and round it: the tiles have no soil of their own
  for (const [x, y, coat] of groundAround(people, seed, tiles.map((t) => [t.x, t.y] as const))) {
    const hex = COATS[coat - 1].color, color = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
    faces.push({ pts: [[x - 0.5, y - 0.5, -0.02], [x + 0.5, y - 0.5, -0.02], [x + 0.5, y + 0.5, -0.02], [x - 0.5, y + 0.5, -0.02]], color });
  }
  return { raster: draw(faces, 0, 2).raster, w: span(tiles.map((t) => t.x)), h: span(tiles.map((t) => t.y)) };
}
