/**
 * How far one walks, on a new land, for the first things taken by hand: from the place the game starts on
 * (dry point, then startSpot), round the water, to the plants that give enough of each. Reads nothing: the map
 * and the rules are given.
 */
import { startSpot } from "@iso-engine/game/land/startSpot.ts";
import { harvestRuleFor } from "@iso-engine/game/rules/lookup.ts";
import type { Point, Rules } from "@iso-engine/game/types.ts";
import { dryAt, dryPoint } from "@iso-engine/generator/map/lands/dryPoint.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import { landConf } from "@iso-engine/generator/map/lands/lands.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { itemAsset } from "@iso-engine/asset/assetLabel.ts";

/** Pieces the first quests ask for. */
export const FIRST_NEEDS = { stone: 15, wood: 15, fiber: 10 } as const;
export type Need = keyof typeof FIRST_NEEDS;

const HALF = 128;

/** Tiles walked to have gathered each need (loose rocks only for the stone: a seam is not counted). */
export function startWalk(base: MapConf, rules: Rules, code: string): Record<Need, number> {
  const conf = landConf(base, code);
  const spot = dryPoint({ x: 0, y: 0 }, (x, y) => dryAt(conf, x, y));
  const size = HALF * 2, x0 = Math.floor(spot.x) - HALF, y0 = Math.floor(spot.y) - HALF;
  const r = generateRegion(conf, { x: x0, y: y0, size, step: 1 });
  const at = (x: number, y: number) => x < x0 || y < y0 || x >= x0 + size || y >= y0 + size ? -1 : (Math.floor(y) - y0) * size + Math.floor(x) - x0;
  const wet = (i: number) => Math.floor(r.fields.fLvl[i]) < conf.world.waterLvl || r.peakType[i] === 1;
  const kinds = conf.items.items.map((it) => {
    const label = itemAsset(it.key);
    return { label, sheet: /^vox_(tree|cactus|log|stump)/.test(label) ? "VoxTree" : /^vox_(rock|stone|ore)/.test(label) ? "VoxRock" : "VoxFlower" };
  });
  const near = (x: number, y: number, d: number) => {
    const out = [];
    for (let ty = Math.floor(y - d); ty <= y + d; ty++) {
      for (let tx = Math.floor(x - d); tx <= x + d; tx++) {
        const i = at(tx, ty);
        if (i >= 0 && r.item[i] >= 0 && Math.hypot(tx - x, ty - y) <= d) out.push({ x: tx, y: ty, ...kinds[r.item[i]] });
      }
    }
    return out;
  };
  const water = (tiles: Point[]) => tiles.filter((t) => at(t.x, t.y) < 0 || wet(at(t.x, t.y)));
  const start = startSpot(spot, { near, water });

  // the walk on dry tiles, eight ways, nearest first (buckets of half a tile)
  const dist = new Float32Array(size * size).fill(Infinity), buckets: number[][] = [];
  const put = (i: number, d: number) => {
    if (d < dist[i]) dist[i] = d, (buckets[Math.floor(d * 2)] ??= []).push(i);
  };
  put(at(start.x, start.y), 0);
  for (let b = 0; b < buckets.length; b++) {
    for (const i of buckets[b] ?? []) {
      if (Math.floor(dist[i] * 2) !== b) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = i % size + dx, y = Math.floor(i / size) + dy, j = y * size + x;
          if ((dx || dy) && x >= 0 && y >= 0 && x < size && y < size && !wet(j)) put(j, dist[i] + (dx && dy ? 1.414 : 1));
        }
      }
    }
  }
  const found: Record<Need, [walk: number, n: number][]> = { stone: [], wood: [], fiber: [] };
  for (let i = 0; i < size * size; i++) {
    if (r.item[i] < 0 || dist[i] === Infinity) continue;
    const k = kinds[r.item[i]], gives = harvestRuleFor(rules, k.sheet, k.label)?.gives;
    if (!k.label.startsWith("vox_ore_") && gives && gives.id in found) found[gives.id as Need].push([dist[i], gives.n]);
  }
  const first = (id: Need) => {
    let n = 0;
    for (const [d, got] of found[id].sort((a, b) => a[0] - b[0])) if ((n += got) >= FIRST_NEEDS[id]) return d;
    return Infinity;
  };
  return { stone: first("stone"), wood: first("wood"), fiber: first("fiber") };
}
