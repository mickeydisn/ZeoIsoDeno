/**
 * The same map code gives the same answers: the 3D queries (its chunks, its city worker,
 * its refusal of a place) against the land held in memory (land.ts), on ten lands, for every building of the rules.
 */
import { assertEquals } from "jsr:@std/assert@1";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { generateRegion } from "@iso-engine/generator/map/generate.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { landConf } from "@iso-engine/generator/map/lands.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants.ts";
import type { Point } from "@iso-engine/game/types.ts";
import { cellsOf, overlay } from "@iso-game/3d/cells.ts";
import { CHUNK } from "@iso-game/3d/chunkTypes.ts";
import { ChunkWorld } from "@iso-game/3d/chunks.ts";
import { addCity } from "@iso-game/3d/city.ts";
import { Flora } from "@iso-game/3d/flora.ts";
import { footprint, footprintSize, PLACEABLES } from "@iso-game/3d/placeable.ts";
import { BLOCKS, eraModel, HUTS } from "@iso-engine/game/eraLook.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

// the leaves of the 3D trees are painted on a canvas when their material is made: here it paints nothing
const brush: unknown = new Proxy(() => ({ data: [] }), { get: (_, k) => (k === "data" ? [] : brush), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => brush }) };

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));

const plants: PlantFiles = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const read = parseMapFiles(folder("iso-config/generator-map/bois-vallee"));
const base = read.conf;
const town = JSON.parse(Deno.readTextFileSync("iso-config/generator-city/bois-vallee.json")) as CityConf;
const CODES = ["vallee495", "V-4K7M2AB", "V-HJ28WQ", "V-9XZRT", "B-QRSTUVW", "B-55MNPAA", "I-2345678", "I-KLMNPQ", "M-ABCDEFG", "M-77QWERT"];

type Queries = {
  blocked(cells: Point[]): string | null;
  water(cells: Point[]): boolean;
  amount(x: number, y: number): number | undefined;
  near(x: number, y: number): string;
  navigable(x: number, y: number): boolean;
};

let shared: Flora | undefined;

/** The 3D side: its own chunk classes with the data its workers would send, and the buildings' own test. */
function threeD(code: string, reach: number): Queries {
  const conf = landConf(base, code);
  // deno-lint-ignore no-explicit-any
  const world = new ChunkWorld(new THREE.PerspectiveCamera()) as any;
  world.conf = conf;
  // the models are grown once for the ten lands
  world.flora = shared ??= new Flora(plants);
  world.flora.bind(conf);
  // the heights of the first window the game looks at
  let min = Infinity, max = -Infinity;
  for (const v of generateRegion(conf, { x: -256, y: -256, size: 128, step: 4 }).fields.lvl) min = Math.min(min, v), max = Math.max(max, v);
  world.min = min, world.max = max, world.mountains = 5;
  world.setUnit();
  const centre = generateRegion(conf, { x: -96, y: -96, size: 192, step: 1 });
  const info = addCity(conf, centre, [], town);
  world.centre = cellsOf(centre, info.building);
  const chunks = Math.ceil(reach / CHUNK) + 1;
  for (let cy = -chunks; cy < chunks; cy++) {
    for (let cx = -chunks; cx < chunks; cx++) {
      const data = cellsOf(generateRegion(conf, { x: cx * CHUNK, y: cy * CHUNK, size: CHUNK, step: 1 }));
      overlay(data, world.centre);
      world.byKey.set(`${cx * CHUNK},${cy * CHUNK}`, { x: cx * CHUNK, y: cy * CHUNK, data });
    }
  }
  return {
    blocked: (cells) => world.blocked(cells),
    water: (cells) => world.groundOf(cells)?.dry === false,
    amount: (x, y) => world.oreAt(x, y),
    near: (x, y) => {
      const p = world.plantAt(x, y, true);
      return p ? `${p.sheet}/${p.label}/${p.tree}` : "";
    },
    navigable: (x, y) => world.wetTile(x, y),
  };
}

function memory(land: GameLand): Queries {
  return {
    blocked: (cells) => land.view.blocked(cells),
    water: (cells) => cells.some((c) => land.view.water([c]).length > 0),
    amount: (x, y) => land.view.amount(x, y),
    near: (x, y) => {
      const p = land.plantAt(x, y, true);
      return p ? `${p.sheet}/${p.label}/${p.tree}` : "";
    },
    navigable: (x, y) => land.view.navigable([{ x, y }]).length > 0,
  };
}

const rules = checkRules(JSON.parse(await readGameText())).rules;
// the drawn model of each building, as the 3D game picks it (works.ts `modelOf`): its cells are the footprint
const models = rules.builds.map((b) => b.building === "campement_a" ? HUTS[0] : b.building === "immeuble_a" ? BLOCKS[0] : eraModel(b, 1)).filter((m) => PLACEABLES.some((p) => p.id === m));

Deno.test("ten lands: the land in memory refuses and accepts the same places as the 3D game", () => {
  assertEquals([read.problems, models.length > 20], [[], true]);
  const reach = 128, seen = new Map<string | null, number>();
  let places = 0;
  for (const code of CODES) {
    const a = threeD(code, reach), b = memory(new GameLand(landConf(base, code), plants, { town }));
    let seed = 7;
    const random = () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647;
    // and places right on the large rocks, too rare to be met by chance
    const rocks: Point[] = [];
    for (let y = 8 - reach; y < reach - 8; y++) for (let x = 8 - reach; x < reach - 8; x++) if (a.near(x, y).startsWith("VoxRock/") && !a.near(x, y).includes("vox_ore_")) rocks.push({ x, y });
    for (let i = 0; i < 1200; i++) {
      const model = models[i % models.length], { w, h } = footprintSize(model);
      // half of the places round the camp, where the game starts
      const span = i % 2 ? reach - 16 : 24;
      const at = i % 10 === 0 && rocks.length ? rocks[i / 10 % rocks.length] : { x: Math.floor(random() * span * 2) - span, y: Math.floor(random() * span * 2) - span };
      const cells = footprint(model, { x: at.x - (w >> 1), y: at.y - (h >> 1) }), why = a.blocked(cells);
      assertEquals(b.blocked(cells), why, `${code} ${model} at ${at.x},${at.y}`);
      assertEquals([b.water(cells), b.navigable(at.x, at.y), b.amount(at.x, at.y), b.near(at.x, at.y)], [a.water(cells), a.navigable(at.x, at.y), a.amount(at.x, at.y), a.near(at.x, at.y)], `${code} at ${at.x},${at.y}`);
      seen.set(why, (seen.get(why) ?? 0) + 1);
      places++;
    }
  }
  console.log(`${places} places, ${models.length} buildings:`, Object.fromEntries(seen));
  // every answer was met
  for (const why of [null, "water_here", "too_steep", "plant_in_way"]) assertEquals((seen.get(why) ?? 0) > 0, true, `no place answered ${why}`);
});
