/**
 * The robot's world: the real map of the page (iso-config/generator-map/bois-vallee), read without a
 * browser. The square around the start is generated once (about 5 s) and answers the questions of the
 * rules the way the page does (gameView.ts, works.ts): plants, ore amounts, water, ground to build on.
 */
import { landConf } from "../../../../libs/engine/generator/map/lands.ts";
import { parseMapFiles } from "../../../../libs/engine/generator/map/conf.ts";
import { compileMap, generateRegion, oreAmountAt } from "../../../../libs/engine/generator/map/generate.ts";
import { MAP_FILES } from "../../../../libs/engine/generator/map/types.ts";
import { MAP_CONFIG_DIR } from "../../../../libs/server/map/mapConfigs.ts";
import { tileKey } from "../../../../libs/engine/game/field.ts";
import { growShape, growStamp } from "../../../../libs/engine/game/quarterGround.ts";
import { harvestRuleFor } from "../../../../libs/engine/game/rules.ts";
import type { Plant, Sight } from "../../../../libs/engine/game/mayor/sight.ts";
import type { GameState, Rules } from "../../../../libs/engine/game/types.ts";

export interface RobotWorld extends Sight {
  /** How many plants give `item` within `r` tiles (all of them, taken or not). */
  density(item: string, x: number, y: number, r: number): number;
}

const HALF = 288;
/** Works.ts of the page: a plain rock is in the way of a building, an ore and a tree are not. */
const inTheWay = (p: Plant) => p.sheet === "VoxRock" && !p.label.startsWith("vox_ore_");

export function realWorld(rules: Rules, half = HALF, name = "bois-vallee", code = ""): RobotWorld {
  const { conf: read } = parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(`${MAP_CONFIG_DIR}/${name}/${k}.json`)])));
  // a drawn land (lands.ts), when its code is given
  const conf = code ? landConf(read, code) : read;
  const map = compileMap(conf), size = half * 2;
  const land = generateRegion(conf, { x: -half, y: -half, size, step: 1 }, undefined, map);
  const at = (x: number, y: number) => (x < -half || y < -half || x >= half || y >= half ? -1 : (y + half) * size + x + half);
  // the sheet of a label, as the page's flora has it (VoxTree, VoxRock, VoxFlower)
  const kinds = conf.items.items.map((i) => {
    const label = i.key.split("#")[0].replace(/_(NE|NW|SE|SW)$/, "");
    const sheet = /^vox_(tree|cactus|log|stump)/.test(label) ? "VoxTree" : /^vox_(rock|stone|ore)/.test(label) ? "VoxRock" : "VoxFlower";
    const rule = harvestRuleFor(rules, sheet, label);
    return { sheet, label, item: rule?.gives?.id, also: rule?.also?.id };
  });
  const plants = new Map<number, Plant>(), byItem = new Map<string, Plant[]>(), ores = new Map<number, number>();
  land.item.forEach((i, k) => {
    if (i < 0) return;
    const p = { x: k % size - half, y: Math.floor(k / size) - half, ...kinds[i] };
    plants.set(k, p);
    for (const id of [p.item, p.also]) if (id) (byItem.get(id) ?? byItem.set(id, []).get(id)!).push(p);
  });
  const water = (x: number, y: number) => {
    const k = at(x, y);
    return k < 0 || Math.floor(land.fields.fLvl[k]) < conf.world.waterLvl || land.peakType[k] === 1;
  };
  const ore = (x: number, y: number) => {
    const k = at(x, y);
    if (!plants.get(k)?.label.startsWith("vox_ore_")) return undefined;
    let n = ores.get(k);
    if (n === undefined) ores.set(k, n = oreAmountAt(map, x, y));
    return n || undefined;
  };
  const around = (x: number, y: number, r: number) => {
    const out: Plant[] = [];
    for (let ty = Math.floor(y - r); ty <= Math.ceil(y + r); ty++) {
      for (let tx = Math.floor(x - r); tx <= Math.ceil(x + r); tx++) {
        const p = Math.hypot(tx - x, ty - y) <= r ? plants.get(at(tx, ty)) : undefined;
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
  const natural = (x: number, y: number) => Math.round(land.fields.lvl[at(x, y)] ?? 0);
  // the slopes drawn about the quarters keep nothing: a quarter holds its own tiles, the rest is the map's
  let stamp = "", own: ReadonlyMap<string, number> = new Map();
  const level = (s: GameState) => {
    const now = growStamp(s.placed);
    if (now !== stamp) [stamp, own] = [now, growShape(s.placed).own];
    return (x: number, y: number) => own.get(tileKey(x, y)) ?? natural(x, y);
  };
  return {
    view: {
      growLand: (s) => ({ water, under: natural, level: level(s) }),
      near,
      amount: ore,
      blocked: (cells) => cells.some((c) => water(c.x, c.y)) ? "water_here" : cells.some((c) => { const p = plants.get(at(c.x, c.y)); return p && inTheWay(p); }) ? "plant_in_way" : null,
      water: (tiles) => tiles.filter((t) => water(t.x, t.y)),
    },
    around,
    density: (item, x, y, r) => around(x, y, r).filter((p) => p.item === item || p.also === item).length,
    water,
    of: (item) => byItem.get(item) ?? [],
  };
}
