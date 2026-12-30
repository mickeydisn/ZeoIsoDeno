/**
 * The robot's world: the real map of the page (iso-config/generator-map/bois-vallee), read without a
 * browser. The square around the start is generated once (about 5 s) and answers the questions of the
 * rules the way the page does (gameView.ts, works.ts): plants, ore amounts, water, ground to build on.
 */
import { landConf } from "../../../../libs/engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "../../../../libs/engine/generator/map/conf.ts";
import { compileMap } from "../../../../libs/engine/generator/map/terrain/compile.ts";
import { generateRegion } from "../../../../libs/engine/generator/map/generate.ts";
import { oreAmountAt } from "../../../../libs/engine/generator/map/terrain/tiles.ts";
import { MAP_FILES } from "../../../../libs/engine/generator/map/types.ts";
import { MAP_CONFIG_DIR } from "../../../../libs/server/map/mapConfigs.ts";
import { tileKey } from "../../../../libs/engine/game/roads/field.ts";
import { growShape, growStamp } from "../../../../libs/engine/game/quarters/ground.ts";
import { harvestRuleFor } from "../../../../libs/engine/game/rules/lookup.ts";
import type { Plant, Sight } from "../../../../libs/engine/game/mayor/see/sight.ts";
import type { GameState, Point, Rules } from "../../../../libs/engine/game/types.ts";

export interface RobotWorld extends Sight {
  /** How many plants give `item` within `r` tiles (all of them, taken or not). */
  density(item: string, x: number, y: number, r: number): number;
}

const HALF = 288;
/** How far the land goes, the side of a piece made on demand beyond the square, and how the far deposits are looked for: one tile in `COARSE`, `SWEEP` tiles at once, those nearer than `APART` being one. */
const EDGE = 1536, PIECE = 96, COARSE = 4, SWEEP = 512, APART = 30;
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

export function realWorld(rules: Rules, half = HALF, name = "bois-vallee", code = ""): RobotWorld {
  const { conf: read } = parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(`${MAP_CONFIG_DIR}/${name}/${k}.json`)])));
  // a drawn land (lands.ts), when its code is given
  const conf = code ? landConf(read, code) : read;
  const map = compileMap(conf);
  // the sheet of a label, as the page's flora has it (VoxTree, VoxRock, VoxFlower)
  const kinds = conf.items.items.map((i) => {
    const label = i.key.split("#")[0].replace(/_(NE|NW|SE|SW)$/, "");
    const sheet = /^vox_(tree|cactus|log|stump)/.test(label) ? "VoxTree" : /^vox_(rock|stone|ore)/.test(label) ? "VoxRock" : "VoxFlower";
    const rule = harvestRuleFor(rules, sheet, label);
    return { sheet, label, item: rule?.gives?.id, also: rule?.also?.id };
  });
  const block = (x0: number, y0: number, size: number): Block => {
    const land = generateRegion(conf, { x: x0, y: y0, size, step: 1 }, undefined, map), plants = new Map<number, Plant>();
    land.item.forEach((i, k) => i >= 0 && plants.set(k, { x: k % size + x0, y: Math.floor(k / size) + y0, ...kinds[i] }));
    return { x0, y0, size, land, plants, ores: new Map() };
  };
  const near0 = block(-half, -half, half * 2), byItem = new Map<string, Plant[]>(), beyond = new Map<string, Block>();
  for (const p of near0.plants.values()) for (const id of [p.item, p.also]) if (id) (byItem.get(id) ?? byItem.set(id, []).get(id)!).push(p);
  /** The piece of land under a tile: those far from the start are made when somebody asks for them. */
  const under = (x: number, y: number): Block | undefined => {
    if (x >= -half && y >= -half && x < half && y < half) return near0;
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
  // the deposits far away: looked for once, one tile in `COARSE`, about two seconds
  let far: Map<string, Point[]> | undefined;
  const veins = (item: string): readonly Point[] => {
    if (!far) {
      far = new Map();
      for (let x0 = -EDGE; x0 < EDGE; x0 += SWEEP) {
        for (let y0 = -EDGE; y0 < EDGE; y0 += SWEEP) {
          const n = SWEEP / COARSE;
          generateRegion(conf, { x: x0, y: y0, size: n, step: COARSE }, undefined, map).item.forEach((i, k) => {
            const id = i >= 0 && kinds[i].label.startsWith("vox_ore_") ? kinds[i].item : undefined;
            if (!id) return;
            const t = { x: x0 + k % n * COARSE, y: y0 + Math.floor(k / n) * COARSE }, list = far!.get(id) ?? far!.set(id, []).get(id)!;
            if (under(t.x, t.y) !== near0 && !list.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < APART)) list.push(t);
          });
        }
      }
    }
    return far.get(item) ?? [];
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
      growLand: (s) => ({ water, under: natural, level: level(s) }),
      near,
      amount: ore,
      blocked: (cells) => cells.some((c) => water(c.x, c.y)) ? "water_here" : cells.some((c) => { const p = plant(c.x, c.y); return p && inTheWay(p); }) ? "plant_in_way" : null,
      water: (tiles) => tiles.filter((t) => water(t.x, t.y)),
    },
    around,
    density: (item, x, y, r) => around(x, y, r).filter((p) => p.item === item || p.also === item).length,
    water,
    of: (item) => byItem.get(item) ?? [],
    veins,
  };
}
