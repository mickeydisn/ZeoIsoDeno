/**
 * The land drawn: blocks kept as small pictures, made a few at each frame, only where the view looks.
 * Near, a second picture per block shows each plant.
 */
import { drawPlant } from "../../../../libs/web/gameUi/map/followPlates.ts";
import { itemKind } from "../world/itemKinds.ts";
import { BLOCK, type Plant, type Terrain } from "../world/terrain.ts";
import { type Camera, type Size, toScreen, toWorld } from "./camera.ts";

/** From this zoom each plant has its own shape; px of a tile in those pictures. */
const PLANTS_FROM = 6, PLANT_PX = 10;
const KEPT = 500, KEPT_NEAR = 90;
/** Ms a frame may spend making blocks. */
const BUDGET = 14;

export const stepFor = (ppt: number): number => ppt >= 1 ? 1 : ppt >= 0.3 ? 4 : 16;

function keep(cache: Map<string, HTMLCanvasElement>, key: string, canvas: HTMLCanvasElement, most: number): void {
  cache.set(key, canvas);
  if (cache.size > most) cache.delete(cache.keys().next().value!);
}

const newCanvas = (side: number) => Object.assign(document.createElement("canvas"), { width: side, height: side });

function drawNature(g: CanvasRenderingContext2D, p: Plant, x: number, y: number): void {
  if (p.sheet) return drawPlant(g, p, x, y, false);
  // an item of Iso game has no sheet: a dot in the colour of its family
  g.fillStyle = itemKind(p.label).color;
  g.beginPath();
  g.arc(x, y, itemKind(p.label).name === "Tree" ? 0.42 : 0.28, 0, 2 * Math.PI);
  g.fill();
}

export class TerrainCache {
  private ground = new Map<string, HTMLCanvasElement>();
  private near = new Map<string, HTMLCanvasElement>();

  constructor(private readonly terrain: Terrain) {}

  private block(bx: number, by: number, step: number, plants: boolean): HTMLCanvasElement {
    const canvas = newCanvas(BLOCK), g = canvas.getContext("2d")!, img = g.createImageData(BLOCK, BLOCK);
    const x0 = bx * BLOCK * step, y0 = by * BLOCK * step, data = this.terrain.ground(x0, y0, step);
    for (let j = 0, i = 0; j < BLOCK; j++) {
      for (let k = 0; k < BLOCK; k++, i++) {
        // forests read darker than meadows from far
        const woods = plants && step <= 4 && !data.water[i] && this.terrain.plantAt(x0 + k * step, y0 + j * step) ? 0.82 : 1;
        img.data.set([data.rgb[i * 3] * woods, data.rgb[i * 3 + 1] * woods, data.rgb[i * 3 + 2] * woods, 255], i * 4);
      }
    }
    g.putImageData(img, 0, 0);
    return canvas;
  }

  private plants(bx: number, by: number): HTMLCanvasElement {
    const canvas = newCanvas(BLOCK * PLANT_PX), g = canvas.getContext("2d")!;
    g.scale(PLANT_PX, PLANT_PX);
    for (let j = 0; j < BLOCK; j++) {
      for (let k = 0; k < BLOCK; k++) {
        const p = this.terrain.plantAt(bx * BLOCK + k, by * BLOCK + j);
        if (p) drawNature(g, p, k + 0.5, j + 0.5);
      }
    }
    return canvas;
  }

  /** Draws the land under the view. True: some blocks are still to make, draw again. */
  draw(g: CanvasRenderingContext2D, camera: Camera, size: Size, showPlants: boolean): boolean {
    const step = stepFor(camera.ppt), side = BLOCK * step, start = performance.now();
    const a = toWorld(camera, size, 0, 0), b = toWorld(camera, size, size.w, size.h);
    const todo: { bx: number; by: number; d: number }[] = [];
    for (let bx = Math.floor(a.x / side); bx * side < b.x; bx++) {
      for (let by = Math.floor(a.y / side); by * side < b.y; by++) todo.push({ bx, by, d: Math.hypot((bx + 0.5) * side - camera.x, (by + 0.5) * side - camera.y) });
    }
    let missing = false, made = 0;
    const late = () => made > 0 && performance.now() - start > BUDGET;
    g.imageSmoothingEnabled = false;
    for (const { bx, by } of todo.sort((p, q) => p.d - q.d)) {
      const key = `${step}:${bx},${by}:${showPlants}`;
      let picture = this.ground.get(key);
      if (!picture && !late()) keep(this.ground, key, picture = this.block(bx, by, step, showPlants), KEPT), made++;
      // whole px, so that no line shows between two blocks
      const p = toScreen(camera, size, bx * side, by * side), q = toScreen(camera, size, (bx + 1) * side, (by + 1) * side);
      const x = Math.floor(p.x), y = Math.floor(p.y), w = Math.ceil(q.x) - x, h = Math.ceil(q.y) - y;
      if (!picture) {
        missing = true;
        continue;
      }
      g.drawImage(picture, x, y, w, h);
      if (!showPlants || camera.ppt < PLANTS_FROM) continue;
      let near = this.near.get(`${bx},${by}`);
      if (!near && !late()) keep(this.near, `${bx},${by}`, near = this.plants(bx, by), KEPT_NEAR), made++;
      if (near) g.drawImage(near, x, y, w, h);
      else missing = true;
    }
    return missing;
  }
}
