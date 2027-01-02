/**
 * The numbers of the map that follows the player: how the land is turned, what a zoom shows, the frame of the screen,
 * the arrows on the edge, the colours. Pure.
 *
 * The map is turned like the iso view: up on the map is up on the screen (+x and +y together), its right is +x and -y.
 * It is not flattened, so a step is as long in every direction.
 */
import { type Rgb, TONES } from "@iso-engine/asset/isoLife/land/ground.ts";
import type { GameState, Placed, Point } from "@iso-engine/game/types.ts";
import { turnPoint } from "@iso-engine/iso/turn.ts";

/** Quarter turns of the view, for a page that turns it (Iso game 2): the maps turn like the screen. */
export const mapTurn = { turn: 0 };

/** Tiles of a side of a plate: the chunks of the land. */
export const PLATE = 32;
const HALF = Math.SQRT1_2;

/** A move on the land, in tiles -> on the map, in px (`k` px a tile). */
export const toMap = (dx: number, dy: number, k: number): Point => {
  const [x, y] = turnPoint(mapTurn.turn, dx, dy);
  return { x: (x - y) * HALF * k, y: -(x + y) * HALF * k };
};

/** And back. */
export const fromMap = (mx: number, my: number, k: number): Point => {
  const [x, y] = turnPoint(-mapTurn.turn, (mx - my) * HALF / k, -(mx + my) * HALF / k);
  return { x, y };
};

/** The three zooms: tiles across the map; null: all the land known. */
export const ZOOMS: readonly (number | null)[] = [70, 150, null];
export const zoomOf = (kept: string | null): number => {
  const n = Number(kept ?? 0);
  return Number.isInteger(n) && n >= 0 && n < ZOOMS.length ? n : 0;
};
export const nextZoom = (zoom: number, nearer: boolean): number => Math.max(0, Math.min(ZOOMS.length - 1, zoom + (nearer ? -1 : 1)));

/** A square of the land seen, by its corner and its side. */
export interface Area extends Point {
  side: number;
}
/** The middle of all the areas on the turned map, and the px a tile takes to show them in a window of w x h. */
export function fit(areas: Area[], w: number, h: number): { x: number; y: number; k: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const a of areas) {
    for (const [dx, dy] of [[0, 0], [a.side, 0], [0, a.side], [a.side, a.side]]) {
      const p = toMap(a.x + dx, a.y + dy, 1);
      x0 = Math.min(x0, p.x), x1 = Math.max(x1, p.x), y0 = Math.min(y0, p.y), y1 = Math.max(y1, p.y);
    }
  }
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { ...fromMap(mx, my, 1), k: Math.min(w / (x1 - x0), h / (y1 - y0)) };
}

/** The view that frames areas in a window of w x h: centred on their box, a margin round them, never closer than `most` px a tile. */
export function frameOn(areas: Area[], w: number, h: number, most: number, margin = 16): { x: number; y: number; k: number } {
  const all = fit(areas, w - 2 * margin, h - 2 * margin);
  return { ...all, k: Math.min(most, all.k) };
}

/** The areas that hold together with the one of `at`: what lies apart does not widen the frame. All of the same side. */
export function around(areas: Area[], at: Point): Area[] {
  const left = new Map(areas.map((a) => [`${a.x},${a.y}`, a]));
  const first = areas.find((a) => at.x >= a.x && at.x < a.x + a.side && at.y >= a.y && at.y < a.y + a.side);
  if (!first) return areas;
  const out = [first];
  left.delete(`${first.x},${first.y}`);
  for (const a of out) {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const key = `${a.x + i * a.side},${a.y + j * a.side}`, next = left.get(key);
        if (next) left.delete(key), out.push(next);
      }
    }
  }
  return out;
}

/** The tiles of the largest group of buildings (`side` tiles or less between them): a post far away is left out. */
export function mainGroup(tiles: Point[], side = 64): Area[] {
  const bins = new Map<string, Area & { tiles: Area[] }>();
  for (const { x, y } of tiles) {
    const bx = Math.floor(x / side) * side, by = Math.floor(y / side) * side, key = `${bx},${by}`;
    const bin = bins.get(key) ?? bins.set(key, { x: bx, y: by, side, tiles: [] }).get(key)!;
    bin.tiles.push({ x, y, side: 1 });
  }
  let left = [...bins.values()], best: Area[] = [];
  while (left.length) {
    const group = new Set(around(left, left[0])), all = [...group].flatMap((a) => (a as typeof left[number]).tiles);
    if (all.length > best.length) best = all;
    left = left.filter((a) => !group.has(a));
  }
  return best;
}

/**
 * The points of the land under points of the screen, from the camera alone: it is asked where three points of one tile
 * are, so any straight view works. Flat ground at the height of that tile. Null: the camera shows nothing yet.
 */
export function groundUnder(at: Point, screenOf: (p: Point) => Point): ((s: Point) => Point) | null {
  const x = Math.floor(at.x) + 0.1, y = Math.floor(at.y) + 0.1, far = 0.8;
  const o = screenOf({ x, y }), a = screenOf({ x: x + far, y }), b = screenOf({ x, y: y + far });
  const ax = (a.x - o.x) / far, ay = (a.y - o.y) / far, bx = (b.x - o.x) / far, by = (b.y - o.y) / far, det = ax * by - ay * bx;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return null;
  return (s) => {
    const dx = s.x - o.x, dy = s.y - o.y;
    return { x: x + (dx * by - dy * bx) / det, y: y + (ax * dy - ay * dx) / det };
  };
}

/** Where a far thing is told, on the edge of a window of w x h (`p` from its middle); null: it is in sight. */
export function onEdge(p: Point, w: number, h: number, margin: number): (Point & { angle: number }) | null {
  const x = w / 2 - margin, y = h / 2 - margin, over = Math.max(Math.abs(p.x) / x, Math.abs(p.y) / y);
  return over <= 1 ? null : { x: p.x / over, y: p.y / over, angle: Math.atan2(p.y, p.x) };
}

// ---------- the colours ----------

const LAND = { grass: TONES.grass[0], sand: TONES.sand[0], dirt: TONES.dirt[0], snow: TONES.snow[0], stone: TONES.stone[0], water: TONES.water[0] };
/** The share of the colour of the map kept in the one drawn: two forests stay a little apart. */
const OWN = 0.18;

/** The land drawn for a colour of the map: the five of the iso ground, and the water. */
export function landOf([r, g, b]: readonly number[], wet: boolean): keyof typeof LAND {
  const low = Math.min(r, g, b), spread = Math.max(r, g, b) - low;
  if (wet) return "water";
  if (low >= 150 && spread < 45) return "snow";
  if (r > 195 && b < 175) return "sand";
  if (spread <= 16 || r - g > 35) return "stone";
  return r - g > 12 ? "dirt" : "grass";
}

/** The colour of a tile. `rise`: levels above its neighbours on the left of the screen, which the light comes from. */
export function groundColor(map: readonly number[], wet: boolean, rise: number): Rgb {
  const base = LAND[landOf(map, wet)], light = wet ? 1 : Math.max(0.72, Math.min(1.2, 1 + rise * 0.07)), own = wet ? 0 : OWN;
  return [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round((base[i] * (1 - own) + map[i] * own * 1.25) * light)))) as Rgb;
}

/** The families of buildings, each its colour. */
export const FAMILY: Record<string, string> = { home: "#e8623d", gather: "#f2b134", make: "#5f8fe8", move: "#a36bd6", town: "#3fc1b0", camp: "#f7f1dc" };
const ORES: [string, string][] = [["iron", "#d9784a"], ["coal", "#26262b"], ["clay", "#c9603f"], ["copper", "#3fb98a"], ["oil", "#5a3f8c"], ["stone", "#e3e6ea"]];
export const oreColor = (label: string): string => ORES.find(([name]) => label.includes(name))?.[1] ?? "#f5d442";

// ---------- what changed ----------

export const plateKey = (x: number, y: number): string => `${Math.floor(x / PLATE)},${Math.floor(y / PLATE)}`;

const mix = (sum: number, text: string, more = 0): number => {
  let h = 17 + more;
  for (let i = 0; i < text.length; i++) h = Math.imul(h, 31) + text.charCodeAt(i) | 0;
  return sum + h | 0;
};

/** A number for each plate the player changed: it moves when its plants, its paths or its buildings do. */
export function marksOf(s: Pick<GameState, "harvested" | "paths" | "placed" | "bridges">): Map<string, number> {
  const out = new Map<string, number>(), add = (key: string, text: string, more = 0) => out.set(key, mix(out.get(key) ?? 0, text, more));
  const plate = (tile: string) => {
    const comma = tile.indexOf(",");
    return plateKey(+tile.slice(0, comma), +tile.slice(comma + 1));
  };
  for (const tile in s.harvested) add(plate(tile), tile);
  for (const tile in s.paths) add(plate(tile), `${tile}${s.paths[tile]}`, 1);
  for (const p of s.placed) for (const c of p.cells) add(plateKey(c.x, c.y), `${p.id}:${c.x},${c.y}`, p.built ? 2 : 3);
  return out;
}

/** The square round a building. */
export function footprint(p: Pick<Placed, "cells">): { x: number; y: number; w: number; h: number } {
  const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}
