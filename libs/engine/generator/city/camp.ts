/**
 * The first age's camp, in place of the city: huts in a ring round a fire,
 * their doors towards it, on trodden earth, thin trails going out. Asked by
 * `camp` in a generator-city config; with no hut it is a bare clearing. Pure.
 */
import type { CampConf } from "./conf.ts";
import type { MapCityWorld } from "./mapWorld.ts";
import type { LayoutCell } from "../voxelBuilding/model/building.ts";

/** A piece the camp puts down: a hut grown from its look, or one tile of the camp (the fire, the rack). */
export interface CampPiece {
  /** The city's building number (the `building` layer holds id + 1). */
  id: number;
  look: string;
  seed: number;
  cells: LayoutCell[];
}

/** The map's colour of a road: the ground shader makes it trodden earth, its edges rounded. */
const EARTH: [number, number, number] = [64, 64, 64];
/** How far the trails go from the fire, and how many. */
const TRAIL_LENGTH = 26, TRAILS = 4;

export interface Camp {
  roads: number;
  buildings: number;
}

/** The quarter turn that sends a hut's door (north at rest) towards (dx, dy). */
const facing = (dx: number, dy: number): number => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;

/**
 * Lays a camp round tile (x, y). `build(x, y, id, turn)` grows a hut and gives
 * its number of tiles; `wet` tells water, where nothing goes.
 */
export function layCamp(
  world: MapCityWorld,
  x: number,
  y: number,
  conf: CampConf,
  seed: number,
  wet: (x: number, y: number) => boolean,
  build: (x: number, y: number, id: number, turn: number) => number,
  placed: CampPiece[],
): Camp {
  let h = seed | 0;
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0;
    return ((h ^ (h >>> 13)) >>> 0) / 0x100000000;
  };
  // flat ground under the camp, that joins the land around over a few tiles; a clearing with an uneven rim
  const flat = conf.radius + 5, edge = 7, lvl = world.getTile(x, y).lvl;
  for (let dy = -flat - edge; dy <= flat + edge; dy++) {
    for (let dx = -flat - edge; dx <= flat + edge; dx++) {
      if (wet(x + dx, y + dy)) continue;
      const a = Math.atan2(dy, dx), rim = Math.hypot(dx, dy) - flat - Math.sin(a * 2 + seed) * 2 - Math.sin(a * 5 + seed * 3) * 1.2;
      const t = world.getTile(x + dx, y + dy), k = Math.max(0, rim / edge);
      if (k >= 1) continue;
      // the last trees stand scattered
      if (k < 0.35 + 0.65 * rand() * rand()) t.color = [...t.color] as [number, number, number];
      const to = Math.round(lvl + (t.lvl - lvl) * k * k * (3 - 2 * k));
      if (to !== t.lvl) t.lvl = to;
    }
  }
  // no hut asked: the start of a game, where nothing is built yet (no fire, no trail, no trodden earth)
  if (!conf.huts) return { roads: 0, buildings: 0 };
  const paint = (px: number, py: number, rgb: [number, number, number]) => {
    if (!wet(px, py)) world.getTile(px, py).color = [...rgb];
  };
  // the place, its rim uneven
  const place = conf.radius + 1.5;
  for (let dy = -conf.radius - 4; dy <= conf.radius + 4; dy++) {
    for (let dx = -conf.radius - 4; dx <= conf.radius + 4; dx++) {
      const a = Math.atan2(dy, dx);
      if (Math.hypot(dx, dy) < place + Math.sin(a * 3 + seed) * 1.1 + Math.sin(a * 5 + 2) * 0.8 + Math.sin(a * 9 + 4) * 0.4) paint(x + dx, y + dy, EARTH);
    }
  }
  // the fire, and what one sits or works on round it: tiles of the camp's own building
  placed.push({ id: 0, look: "hutte_a", seed, cells: [{ x, y, tile: "CampFire", r: 0 }] });
  [["CampSticks", 2, 0], ["CampSlab", -2, 1], ["CampBones", 0, -2], ["CampRack", 1, 3]].forEach(([tile, dx, dy], i) => {
    placed.push({ id: 0, look: "hutte_a", seed: seed + i, cells: [{ x: x + (dx as number), y: y + (dy as number), tile: tile as string, r: i % 4 }] });
  });
  let buildings = 0, roads = 0;
  const first = rand() * Math.PI * 2;
  // the trails first, between two huts: a hut never closes them
  for (let i = 0; i < TRAILS; i++) {
    const slot = Math.round(i * conf.huts / TRAILS) + 0.5;
    let a = first + slot * Math.PI * 2 / conf.huts, px = x + Math.cos(a) * place, py = y + Math.sin(a) * place;
    for (let d = place; d < TRAIL_LENGTH; d++) {
      if (d > conf.radius + 3) a += (rand() - 0.5) * 0.5;
      const nx = px + Math.cos(a), ny = py + Math.sin(a);
      // steps of one tile that touch by a side, so the trail has no gap
      paint(Math.round(px), Math.round(py), EARTH), paint(Math.round(nx), Math.round(py), EARTH);
      px = nx, py = ny;
      if (wet(Math.round(px), Math.round(py))) break;
    }
    roads++;
  }
  for (let i = 0; i < conf.huts; i++) {
    const a = first + i * Math.PI * 2 / conf.huts, r = conf.radius + (rand() - 0.5) * 1.2;
    const hx = Math.round(x + Math.cos(a) * r), hy = Math.round(y + Math.sin(a) * r);
    if (wet(hx, hy)) continue;
    // its door to the fire, or another way when it does not grow like that
    const turn = facing(x - hx, y - hy);
    if (![0, 1, 3, 2].some((q) => build(hx, hy, i + 1 + q * conf.huts, (turn + q) % 4))) continue;
    buildings++;
    for (const c of placed[placed.length - 1].cells) paint(c.x, c.y, EARTH);
  }
  return { roads, buildings };
}
