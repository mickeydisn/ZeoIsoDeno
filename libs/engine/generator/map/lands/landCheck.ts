/**
 * Is a land fair to start on? Seen from where one can walk from the start: wood, stone, fibre and food near,
 * the veins at about the distances of the first map (vallee495), a river in sight, a flat place for the town
 * and water wide enough for a fishing boat. Pure: reads a generated region.
 */
import type { MapConf, MapRegion } from "../types.ts";

/** The square looked at, around the middle of the world, and one sample every `STEP` tiles (quick enough to draw again). */
export const CHECK = { x: -256, y: -256, size: 256, step: 2 };

/** What is looked for, by the name of the items of the map. */
const WANTED = {
  wood: /^(?:vox_)?tree_(?!bush|fern|reed)/,
  stone: /^(?:vox_)?(stone|rock|ore_stone)/,
  fibre: /^(?:vox_)?(flower|plant_bush|tree_bush|tree_fern|tree_reed)/,
  food: /^(?:vox_)?mushroom/,
  clay: /^(?:vox_)?ore_clay/,
  coal: /^(?:vox_)?ore_coal/,
  copper: /^(?:vox_)?ore_copper/,
  iron: /^(?:vox_)?ore_iron/,
};
export type Wanted = keyof typeof WANTED;

/** Farthest (tiles) a thing may be: 1.6 times its distance on vallee495 (mushrooms 108, clay 127, coal 41, copper 210, iron 121). */
export const FARTHEST: Record<Wanted | "river", number> = { wood: 40, stone: 60, fibre: 40, food: 175, clay: 205, coal: 66, copper: 340, iron: 195, river: 60 };
/** Nearest a vein may be (0.6 times vallee495): the steps of the story stay in their order. */
export const NEAREST: Partial<Record<Wanted, number>> = { clay: 75, coal: 24, copper: 125, iron: 72 };
/** The flat place: its side, how far it may be, and the height between its lowest and highest tile. */
const FLAT = { side: 30, far: 100, rise: 14 };
/** The first villages and ruins lie about here (tiles): that many of 24 such places must be walked to. */
const ROOM = { near: 90, far: 118, least: 20 };
/** The camp: a square of this side (tiles) by the start, dry and flat, with few trees and rocks on it. */
const CAMP = { side: 10, far: 14, busy: 4 };
/** A grove for the first wood post: that many trees seen within `radius` tiles of one point, not far from the start. */
const GROVE = { radius: 4, trees: 5, far: 45 };
/** A fishing boat needs a water this big (tiles). */
const BOAT = 600;
/** The most one climbs from a sample to the next (two tiles away). */
const CLIMB = 4.5;

export interface LandCheck {
  ok: boolean;
  /** The start: the dry tile nearest the middle, as the camp takes it. */
  start: { x: number; y: number };
  /** Distance (tiles) of the nearest of each thing reached on foot; Infinity: none. */
  near: Record<Wanted | "river", number>;
  flat: boolean;
  boat: boolean;
  /** What is missing, for the tools. */
  missing: string[];
}

export function checkLand(conf: MapConf, r: MapRegion): LandCheck {
  const { size, step } = r, n = size * size;
  const wet = new Uint8Array(n);
  for (let i = 0; i < n; i++) wet[i] = Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1 ? 1 : 0;
  const x = (i: number) => r.x + (i % size) * step, y = (i: number) => r.y + Math.floor(i / size) * step;
  const sides = (i: number) => [i % size ? i - 1 : -1, i % size < size - 1 ? i + 1 : -1, i - size, i + size < n ? i + size : -1].filter((j) => j >= 0);

  let first = -1, best = Infinity;
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(x(i), y(i));
    if (!wet[i] && d < best) first = i, best = d;
  }
  const start = { x: first < 0 ? 0 : x(first), y: first < 0 ? 0 : y(first) };
  const far = (i: number) => Math.hypot(x(i) - start.x, y(i) - start.y);

  // the smoothed height, as the ground is drawn: one sample in two is rough by itself
  const lvl = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, count = 0;
    for (const dy of [-size, 0, size]) {
      for (const dx of [-1, 0, 1]) {
        const v = r.fields.lvl[i + dy + dx];
        if (v !== undefined) sum += v, count++;
      }
    }
    lvl[i] = sum / count;
  }

  // on foot: the dry samples reached from the start
  const reached = new Uint8Array(n);
  const todo = first < 0 ? [] : [first];
  if (first >= 0) reached[first] = 1;
  while (todo.length) {
    const i = todo.pop()!;
    for (const j of sides(i)) {
      if (reached[j] || wet[j] || Math.abs(lvl[j] - lvl[i]) > CLIMB) continue;
      reached[j] = 1;
      todo.push(j);
    }
  }

  const sorts = conf.items.items.map((it) => (Object.keys(WANTED) as Wanted[]).find((k) => WANTED[k].test(it.key)));
  const near = Object.fromEntries(Object.keys(FARTHEST).map((k) => [k, Infinity])) as LandCheck["near"];
  for (let i = 0; i < n; i++) {
    // a river is seen from the bank: the sample beside it is reached
    if (r.peakType[i] === 1 && far(i) < near.river && sides(i).some((j) => reached[j])) near.river = far(i);
    const sort = reached[i] && r.item[i] >= 0 ? sorts[r.item[i]] : undefined;
    if (sort && far(i) < near[sort]) near[sort] = far(i);
  }

  const flat = hasFlat(r.size, step, lvl, reached, far);
  const busy = (i: number) => r.item[i] >= 0 && (sorts[r.item[i]] === "wood" || sorts[r.item[i]] === "stone");
  const boat = hasWater(wet, sides, far, BOAT / (step * step));
  const missing = (Object.keys(FARTHEST) as (Wanted | "river")[]).filter((k) => near[k] > FARTHEST[k] || near[k] < (NEAREST[k as Wanted] ?? 0)) as string[];
  if (!flat) missing.push("flat");
  if (!boat) missing.push("boat");
  if (!hasCamp(r.size, step, lvl, reached, far, busy)) missing.push("camp");
  if (!hasGrove(r.size, step, reached, far, (i) => r.item[i] >= 0 && sorts[r.item[i]] === "wood")) missing.push("grove");
  if (room(r.size, step, reached, first) < ROOM.least) missing.push("room");
  return { ok: !missing.length, start, near, flat, boat, missing };
}

/** How many of 24 places all around the start, at the distances of the first villages, are on reached ground. */
function room(size: number, step: number, reached: Uint8Array, start: number): number {
  let found = 0;
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, d = (i % 2 ? ROOM.near : ROOM.far) / step;
    const x = (start % size) + Math.round(Math.cos(a) * d), y = Math.floor(start / size) + Math.round(Math.sin(a) * d);
    let near = false;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) near ||= !!reached[(y + dy) * size + x + dx];
    if (near) found++;
  }
  return found;
}

/** A square of `FLAT.side` tiles, all reached on foot and nearly level, not far from the start. */
function hasFlat(size: number, step: number, lvl: Float32Array, reached: Uint8Array, far: (i: number) => number): boolean {
  const side = Math.ceil(FLAT.side / step), jump = 4;
  for (let top = 0; top + side <= size; top += jump) {
    for (let left = 0; left + side <= size; left += jump) {
      if (far((top + side / 2 | 0) * size + (left + side / 2 | 0)) > FLAT.far) continue;
      let low = Infinity, high = -Infinity, all = true;
      for (let j = top; all && j < top + side; j++) {
        for (let i = left; all && i < left + side; i++) {
          const k = j * size + i;
          low = Math.min(low, lvl[k]);
          high = Math.max(high, lvl[k]);
          all = !!reached[k] && high - low <= FLAT.rise;
        }
      }
      if (all) return true;
    }
  }
  return false;
}

/** Room to build the first camp right where the player wakes up (a narrow beach between forest and water has none). */
export function hasCamp(size: number, step: number, lvl: Float32Array, reached: Uint8Array, far: (i: number) => number, busy: (i: number) => boolean): boolean {
  const side = Math.ceil(CAMP.side / step);
  for (let top = 0; top + side <= size; top++) {
    for (let left = 0; left + side <= size; left++) {
      if (far((top + side / 2 | 0) * size + (left + side / 2 | 0)) > CAMP.far) continue;
      let low = Infinity, high = -Infinity, taken = 0, free = true;
      for (let j = top; free && j < top + side; j++) {
        for (let i = left; free && i < left + side; i++) {
          const k = j * size + i;
          low = Math.min(low, lvl[k]);
          high = Math.max(high, lvl[k]);
          if (busy(k)) taken++;
          free = !!reached[k] && high - low <= FLAT.rise && taken <= CAMP.busy;
        }
      }
      if (free) return true;
    }
  }
  return false;
}

/** Trees standing together: the first wood post asks for several around it, and the player cuts a few before. */
export function hasGrove(size: number, step: number, reached: Uint8Array, far: (i: number) => number, tree: (i: number) => boolean): boolean {
  const r = Math.floor(GROVE.radius / step);
  for (let y = r; y < size - r; y++) {
    for (let x = r; x < size - r; x++) {
      const i = y * size + x;
      if (!reached[i] || far(i) > GROVE.far) continue;
      let trees = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) trees += tree(i + dy * size + dx) ? 1 : 0;
      if (trees >= GROVE.trees) return true;
    }
  }
  return false;
}

/** Is there a water of at least `least` samples? */
function hasWater(wet: Uint8Array, sides: (i: number) => number[], far: (i: number) => number, least: number): boolean {
  const seen = new Uint8Array(wet.length);
  for (let i = 0; i < wet.length; i++) {
    if (!wet[i] || seen[i] || far(i) > 220) continue;
    let count = 0;
    const todo = [i];
    seen[i] = 1;
    while (todo.length && count < least) {
      count++;
      for (const j of sides(todo.pop()!)) if (wet[j] && !seen[j]) seen[j] = 1, todo.push(j);
    }
    if (count >= least) return true;
  }
  return false;
}
