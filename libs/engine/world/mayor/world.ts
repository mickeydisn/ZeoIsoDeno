/**
 * The world of a mayor who has no page: the map of the game (its config, read by the caller) generated again. The square around the start is generated once (about 5 s) and answers the questions of the
 * rules the way the page does (gameView.ts, works.ts): plants, ore amounts, water, ground to build on.
 */
import { compileMap } from "../../generator/map/terrain/compile.ts";
import { generateRegion } from "../../generator/map/generate.ts";
import { oreAmountAt } from "../../generator/map/terrain/tiles.ts";
import type { MapConf } from "../../generator/map/types.ts";
import { tileKey } from "../../game/roads/field.ts";
import { growShape, growStamp } from "../../game/quarters/ground.ts";
import { EDGE } from "../../game/mayor/see/land.ts";
import { kindsOf, landReader } from "./landReader.ts";
import type { PatchedTile } from "../../generator/city/campPatch.ts";
import type { Plant, Sight } from "../../game/mayor/see/sight.ts";
import type { GameState, Rules } from "../../game/types.ts";

export interface RobotWorld extends Sight {
  /** How many plants give `item` within `r` tiles (all of them, taken or not). */
  density(item: string, x: number, y: number, r: number): number;
}

const HALF = 288;
/** The side of a piece made on demand beyond the square. */
const PIECE = 96;
interface Block {
  x0: number;
  y0: number;
  size: number;
  land: ReturnType<typeof generateRegion>;
  plants: Map<number, Plant>;
  ores: Map<number, number>;
}
/** Works.ts of the page: a plain rock is in the way of a building, an ore and a tree are not. */
const inTheWay = (p: Plant) => p.sheet === "VoxRock" && !p.label.startsWith("vox_ore_");

/** `patch`: what the camp of the start changed on the map (campPatch.ts), or the mayor sees trees the game has taken away. */
export function worldOf(rules: Rules, conf: MapConf, half = HALF, patch?: ReadonlyMap<string, PatchedTile>): RobotWorld {
  const map = compileMap(conf);
  const kinds = kindsOf(rules, conf);
  const block = (x0: number, y0: number, size: number): Block => {
    const land = generateRegion(conf, { x: x0, y: y0, size, step: 1 }, undefined, map), plants = new Map<number, Plant>();
    for (const [key, t] of patch ?? []) {
      const [x, y] = key.split(",").map(Number);
      if (x < x0 || y < y0 || x >= x0 + size || y >= y0 + size) continue;
      const k = (y - y0) * size + x - x0;
      land.item[k] = -1, land.fields.lvl[k] = t.lvl;
    }
    land.item.forEach((i, k) => i >= 0 && plants.set(k, { x: k % size + x0, y: Math.floor(k / size) + y0, ...kinds[i] }));
    return { x0, y0, size, land, plants, ores: new Map() };
  };
  const near0 = block(-half, -half, half * 2), byItem = new Map<string, Plant[]>(), beyond = new Map<string, Block>();
  for (const p of near0.plants.values()) for (const id of [p.item, p.also]) if (id) (byItem.get(id) ?? byItem.set(id, []).get(id)!).push(p);
  /** The piece of land under a tile: those far from the start are made when somebody asks for them. */
  const whole = (x: number, y: number) => x >= -half && y >= -half && x < half && y < half;
  const under = (x: number, y: number): Block | undefined => {
    if (whole(x, y)) return near0;
    if (Math.abs(x) > EDGE || Math.abs(y) > EDGE) return undefined;
    const bx = Math.floor(x / PIECE), by = Math.floor(y / PIECE), k = `${bx},${by}`;
    let b = beyond.get(k);
    if (!b) beyond.set(k, b = block(bx * PIECE, by * PIECE, PIECE));
    return b;
  };
  const at = (b: Block, x: number, y: number) => (y - b.y0) * b.size + x - b.x0;
  const plant = (x: number, y: number) => {
    const b = under(x, y);
    return b?.plants.get(at(b, x, y));
  };
  const water = (x: number, y: number) => {
    const b = under(x, y);
    if (!b) return true;
    const k = at(b, x, y);
    return Math.floor(b.land.fields.fLvl[k]) < conf.world.waterLvl || b.land.peakType[k] === 1;
  };
  const ore = (x: number, y: number) => {
    const b = under(x, y), k = b ? at(b, x, y) : 0;
    if (!b?.plants.get(k)?.label.startsWith("vox_ore_")) return undefined;
    let n = b.ores.get(k);
    if (n === undefined) b.ores.set(k, n = oreAmountAt(map, x, y));
    return n || undefined;
  };
  const around = (x: number, y: number, r: number) => {
    const out: Plant[] = [];
    for (let ty = Math.floor(y - r); ty <= Math.ceil(y + r); ty++) {
      for (let tx = Math.floor(x - r); tx <= Math.ceil(x + r); tx++) {
        const p = Math.hypot(tx - x, ty - y) <= r ? plant(tx, ty) : undefined;
        if (p) out.push(p);
      }
    }
    return out;
  };
  // the plants near a post are asked at each piece it takes: the list of a place is kept
  const kept = new Map<string, (Plant & { n?: number })[]>();
  const near = (x: number, y: number, r: number) => {
    const k = `${x},${y},${r}`;
    let list = kept.get(k);
    if (!list) {
      if (kept.size > 4000) kept.clear();
      kept.set(k, list = around(x, y, r).map((p) => ({ x: p.x, y: p.y, sheet: p.sheet, label: p.label, n: ore(p.x, p.y) })));
    }
    return list;
  };
  // the ground the quarters hold, as the land of the page does (generator/map/land.ts)
  const natural = (x: number, y: number) => {
    const b = under(x, y);
    return Math.round(b?.land.fields.lvl[at(b, x, y)] ?? 0);
  };
  // the slopes drawn about the quarters keep nothing: a quarter holds its own tiles, the rest is the map's
  let stamp = "", own: ReadonlyMap<string, number> = new Map();
  const level = (s: GameState) => {
    const now = growStamp(s.placed);
    if (now !== stamp) [stamp, own] = [now, growShape(s.placed).own];
    return (x: number, y: number) => own.get(tileKey(x, y)) ?? natural(x, y);
  };
  return {
    view: {
      growLand: (s) => ({ water, under: natural, level: level(s), ore: (x, y) => ore(x, y) !== undefined }),
      near,
      amount: ore,
      blocked: (cells) => cells.some((c) => water(c.x, c.y)) ? "water_here" : cells.some((c) => { const p = plant(c.x, c.y); return p && inTheWay(p); }) ? "plant_in_way" : null,
      water: (tiles) => tiles.filter((t) => water(t.x, t.y)),
    },
    around,
    density: (item, x, y, r) => around(x, y, r).filter((p) => p.item === item || p.also === item).length,
    water,
    of: (item) => byItem.get(item) ?? [],
    reader: landReader(rules, conf, patch),
  };
}

/** The same land without the plants of a ground that changes as the game goes on (`bare`: another set at each change): the villages that settle and grow. */
export function clearedOf<S extends Sight>(sight: S, bare: () => ReadonlySet<string>): S {
  const kept = new Map<string, readonly Plant[]>();
  let of: ReadonlySet<string> | undefined;
  const grows = (p: Plant) => !bare().has(tileKey(p.x, p.y));
  return {
    ...sight,
    around: (x, y, r) => sight.around(x, y, r).filter(grows),
    // (the same list as long as nothing changes: whoever keeps what it read of it compares them)
    of: (item) => {
      if (of !== bare()) of = bare(), kept.clear();
      let list = kept.get(item);
      if (!list) kept.set(item, list = of.size ? sight.of(item).filter(grows) : sight.of(item));
      return list;
    },
  };
}
