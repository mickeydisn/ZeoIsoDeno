/**
 * The seven dungeons grown as one city, in one picture (a showpiece, not game code); the layout is
 * building/grow/dungeons/cityGraph.ts. It stands on the real relief of a mountain land of the world generator (LAND, AT below),
 * in terraces; checked by flood fill (steps of one level at most) before it is drawn.
 *   deno run -A --no-check --config deno.json apps/game-iso2/essai/dungeonCity.ts [out.png] [seed] [width]
 */
import { subRng } from "../../../libs/engine/asset/voxelEnv/params.ts";
import { projectModel, renderMesh } from "../../../libs/engine/asset/voxelEnv/render.ts";
import { facesToMesh, modelFaces } from "../../../libs/engine/asset/voxelEnv/stylize.ts";
import { checkCity, CITY_FENCED, CITY_IDS, cityLayout, gradeCity } from "../../../libs/engine/generator/building/grow/dungeons/cityGraph.ts";
import { type Cell, cell, type DungeonLayout, key, SIDES } from "../../../libs/engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { wholeFaces } from "../../../libs/engine/generator/voxelBuilding/dungeonScene.ts";
import { DUNGEON_PALETTE, DUNGEON_STYLES } from "../../../libs/engine/generator/voxelBuilding/kits/dungeons.ts";
import type { ColoredFace } from "../../../libs/engine/generator/voxelBuilding/types.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { generateRegion } from "../../../libs/engine/generator/map/generate.ts";
import { landConf } from "../../../libs/engine/generator/map/lands.ts";
import { encodePng } from "../../../libs/engine/raster/png.ts";
import { Raster } from "../../../libs/engine/raster/raster.ts";

type V = [number, number, number];

const out = Deno.args[0] ?? new URL("../../quarter-inventory/web/donjons-cite.png", import.meta.url).pathname;
const seed = Number(Deno.args[1] ?? 3), width = Number(Deno.args[2] ?? 2760);

/** The land the city stands on, the tile of its map under the middle of level 1, and the map levels of one step. */
const LAND = "M-ABCDEFG", AT: Cell = [62, 70], PER_STEP = 2.9;
/** The height of one step. */
const STEP = 1.05;

const folder = new URL("../../../iso-config/generator-map/bois-vallee/", import.meta.url).pathname;
const conf = landConf(parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((n) => [n, Deno.readTextFileSync(`${folder}${n}.json`)]))).conf, LAND);
const SPAN = 384, lvl = generateRegion(conf, { x: AT[0] - SPAN / 2, y: AT[1] - SPAN / 2, size: SPAN, step: 1 }).fields.lvl;
/** The steps of the ground at a tile of the city: the map about it, its grain smoothed out. */
const natural = (x: number, y: number) => {
  let sum = 0;
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) sum += lvl[(y + dy + SPAN / 2) * SPAN + x + dx + SPAN / 2];
  return sum / 25 / PER_STEP;
};

// thrown again until the flood fill is content
const thrown = (salt?: string) => {
  const c = cityLayout(seed, salt);
  gradeCity(c, natural);
  return c;
};
let city = thrown(), check = checkCity(city);
for (let n = 1; check.errors.length && n < 12; n++) {
  console.log("throw again:", check.errors.slice(0, 4).join("; "));
  city = thrown(`city ${n}`), check = checkCity(city);
}
if (check.errors.length) {
  console.error("FAIL", check.errors);
  Deno.exit(1);
}
console.log("OK: all districts, buildings and plazas reached from the way in; levels only lead to the next");
console.log("fenced:", CITY_FENCED.map((f, i) => `${i + 1}-${i + 2} ${f ? "gate" : "merged"} (${check.crossings.get(`${i + 1}-${i + 2}`)} steps)`).join(", "));

// far enough for every tile to be above 0 (the scene picks colours by the tile)
const SHIFT = 400, move = ([x, y]: Cell): Cell => [x + SHIFT, y + SHIFT], moved = (k: string) => key(move(cell(k)));
const owner = new Map([...city.owner].map(([k, i]) => [moved(k), i]));
const walls = new Map([...city.walls].map(([k, i]) => [moved(k), i]));
for (const k of city.fences) walls.set(moved(k), owner.get(moved(k))!);
const solid = new Set([...city.things.flatMap(({ t }) => t.solid), ...city.decor.flatMap((d) => d.cells)].map((c) => key(move(c))));

// where two levels merge, their grounds run into each other in squares of three
const paint = new Map(owner), rng = subRng(seed, "city mix");
const rolls = new Map<string, number>();
for (const [k, a] of owner) {
  const [x, y] = cell(k), sq = key([Math.floor(x / 3), Math.floor(y / 3)]);
  if (!rolls.has(sq)) rolls.set(sq, rng());
  for (let d = 1; d <= 10; d++) {
    const b = [[d, 0], [-d, 0], [0, d], [0, -d]].map(([dx, dy]) => owner.get(key([x + dx, y + dy]))).find((b) => b !== undefined && b !== a && Math.abs(b - a) === 1 && !CITY_FENCED[Math.min(a, b)]);
    if (b === undefined) continue;
    if (rolls.get(sq)! < 0.55 * (1 - d / 12)) paint.set(k, b);
    break;
  }
}

// the level of every tile: the city's, and about it the ground itself
const level = new Map([...city.level!].map(([k, v]) => [moved(k), v]));
const inside = (k: string) => owner.has(k) || walls.has(k);
const [ex, ey] = move(city.entrance[0]);
const R = 14, land = new Map<string, { z: number; d: number; i: number; from: number; front: boolean }>();
for (const [k, i] of walls) {
  const [x, y] = cell(k);
  if (owner.has(k) && !city.walls.has(key([x - SHIFT, y - SHIFT]))) continue;
  for (let cx = x - R; cx <= x + R; cx++) for (let cy = y - R; cy <= y + R; cy++) {
    const ck = key([cx, cy]), d = Math.hypot(cx - x, cy - y);
    if (inside(ck) || d > R) continue;
    const old = land.get(ck);
    if (!old || d < old.d) land.set(ck, { z: 0, i, d, from: level.get(k)!, front: cx + cy < x + y });
  }
}
for (const [k, l] of land) {
  const [x, y] = cell(k), t = Math.min(1, (l.d - 1) / 7), bumps = Math.sin(x * 0.5 + Math.sin(y * 0.31) * 2) + Math.cos(y * 0.43 - x * 0.2);
  const way = y <= ey && x >= ex - 4 && x <= ex + 5;
  // before the city the mountain falls away, behind it it climbs on
  const own = natural(x - SHIFT, y - SHIFT) + (way ? 0 : (l.front ? -l.d * 0.3 : l.d * 0.85) + bumps * 0.6 * t);
  l.z = Math.round(l.from * (1 - t) + (l.front ? Math.min(own, l.from) : own) * t);
}
const zOf = (k: string) => level.get(k) ?? land.get(k)?.z;
const all = [...level.values(), ...[...land.values()].map((l) => l.z)];
const low = all.reduce((a, b) => Math.min(a, b)), high = all.reduce((a, b) => Math.max(a, b));
console.log(`ground: land ${LAND} about tile ${AT}, ${[...level.values()].reduce((a, b) => Math.max(a, b)) - [...level.values()].reduce((a, b) => Math.min(a, b))} steps from the lowest of the city to its highest`);

const tone = (hex: string, k: number): V => [1, 3, 5].map((i) => Math.min(1, (parseInt(hex.slice(i, i + 2), 16) / 255) * k)) as V;
/** Higher ground is lighter, so that the terraces read from afar. */
const light = (z: number) => 0.62 + 0.62 * (z - low) / (high - low);
const faces: ColoredFace[] = [];
/** These faces, raised to `z` steps; `ground`: each to the level of the tile under its middle, and shaded. */
const add = (list: ColoredFace[], z?: number) => {
  for (const f of list) {
    let at = z;
    if (at === undefined) {
      const x = f.pts.reduce((n, p) => n + p[0], 0) / f.pts.length, y = f.pts.reduce((n, p) => n + p[1], 0) / f.pts.length;
      at = zOf(key([Math.floor(x), Math.floor(y)])) ?? low;
    }
    const k = light(at);
    faces.push({ color: f.color.map((c) => Math.min(1, c * k)) as V, pts: f.pts.map(([a, b, c]): V => [a, b, c + at * STEP]) });
  }
};

const wallTiles = [...walls.keys()].map(cell);
const courtSet = city.courts.map(move), decorSet = city.decor.map((d) => ({ kind: d.kind, cells: d.cells.map(move) })), yardSet = city.yards.map(move), pathSet = [...city.paths, ...city.ring].map(move);
CITY_IDS.forEach((id, i) => {
  const mine = (c: Cell) => paint.get(key(c)) === i;
  const things = city.things.filter(({ d }) => d === i).map(({ t }) => ({ ...t, x: t.x + SHIFT, y: t.y + SHIFT, solid: t.solid.map(move), parts: t.parts?.map((p) => ({ ...p, x: p.x + SHIFT, y: p.y + SHIFT })) }));
  const wall = wallTiles.filter((c) => walls.get(key(c)) === i);
  const ground = [...[...owner.keys()].map(cell).filter(mine), ...wall.filter((c) => !owner.has(key(c)))];
  // the walls take the ground of their own district
  const layout: DungeonLayout = {
    id, w: 2 * SHIFT, h: 2 * SHIFT, ground, wall, things: [], ring: [], entrances: [], gates: [], level: [],
    yards: yardSet.filter((c) => mine(c) && !solid.has(key(c))),
    paths: pathSet.filter((c) => mine(c) && !walls.has(key(c))),
    courts: courtSet.filter(mine),
    decor: decorSet.map((d) => ({ kind: d.kind, cells: d.cells.filter(mine) })),
  };
  add(wholeFaces(layout, seed, wallTiles));
  // each building whole, on its footing
  for (const t of things) add(wholeFaces({ ...layout, ground: [], wall: [], yards: [], courts: [], decor: [], paths: [], things: [t] }, seed), level.get(key(t.solid[0]))!);
});

/** A gate of a district's kind over the point (x, y), turned by `a`. */
function gate(i: number, x: number, y: number, a: number) {
  const rng = subRng(seed, `city gate ${i} ${x},${y}`), c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  add(modelFaces(DUNGEON_STYLES[CITY_IDS[i]].gate(rng)).map((f) => ({
    color: tone(DUNGEON_PALETTE[f.role] ?? "#ff00ff", 0.95),
    pts: f.pts.map(([px, py, pz]): V => [(px * c - py * s) * 1.4 + x, (px * s + py * c) * 1.4 + y, pz * 1.4]),
  })), zOf(key([Math.floor(x), Math.floor(y)])) ?? zOf(key([Math.floor(x - 0.5), Math.floor(y - 0.5)])));
}
for (const g of city.gates) gate(g.to, g.x + SHIFT, g.y + SHIFT, g.alongX ? 0 : -Math.PI / 2);
gate(0, ex + 1, ey + 0.5, 0);

// the land about, of the rock of the district it touches; then every drop, a step one walks as stairs
const rock = subRng(seed, "city land");
for (const [k, l] of land) {
  const [x, y] = cell(k), cliff = DUNGEON_STYLES[CITY_IDS[l.i]].cliff;
  add([{ pts: [[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]], color: tone(DUNGEON_PALETTE[cliff[0]], 0.72 + rock() * 0.1) }], l.z);
}
const walk = (k: string) => owner.has(k) && !walls.has(k) && !solid.has(k);
for (const k of new Set([...level.keys(), ...land.keys()])) {
  const [x, y] = cell(k), z = zOf(k)!, i = land.get(k)?.i ?? walls.get(k) ?? owner.get(k)!, style = DUNGEON_STYLES[CITY_IDS[i]];
  for (const [dx, dy] of SIDES) {
    const n = key([x + dx, y + dy]), under = zOf(n) ?? low - 4;
    if (under >= z) continue;
    const stair = walk(k) && walk(n) && z - under === 1;
    const [a, b]: Cell[] = dx < 0 ? [[0, 1], [0, 0]] : dx > 0 ? [[1, 0], [1, 1]] : dy < 0 ? [[0, 0], [1, 0]] : [[1, 1], [0, 1]];
    const at = (p: Cell, h: number): V => [x + p[0], y + p[1], h * STEP];
    // a dark lip, then bands of rock
    for (let top = z, n2 = 0; top > under + 1e-6; n2++) {
      const down = Math.max(under, top - (n2 ? 0.5 : 0.18));
      faces.push({ pts: [at(a, down), at(b, down), at(b, top), at(a, top)], color: stair ? tone(DUNGEON_PALETTE[style.path[0]], (n2 ? 0.7 : 1.15) * light(z)) : tone(DUNGEON_PALETTE[style.cliff[n2 ? 1 + (n2 % 2) : 0]] ?? DUNGEON_PALETTE[style.cliff[1]], (n2 ? 0.8 : 0.5) * light(z) * (0.9 + rock() * 0.2)) });
      top = down;
    }
    if (stair) {
      // half a tread on the low side
      const x0 = x + dx + (dx > 0 ? 0 : dx < 0 ? 0.6 : 0), x1 = x + dx + (dx > 0 ? 0.4 : 1), y0 = y + dy + (dy < 0 ? 0.6 : 0), y1 = y + dy + (dy > 0 ? 0.4 : 1), h = (z - 0.5) * STEP;
      faces.push({ pts: [[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], color: tone(DUNGEON_PALETTE[style.path[1]], light(z)) });
    }
  }
}

const bounds = (list: ColoredFace[]) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of list) {
    for (const p of f.pts) {
      const [x, y] = projectModel(p, 0);
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
  }
  return { x0, x1, y0, y1 };
};
const k = (width - 24) / (bounds(faces).x1 - bounds(faces).x0);
const scaled = faces.map((f) => ({ pts: f.pts.map(([a, b, c]): V => [a * k, b * k, c * k]), color: f.color }));
const B = bounds(scaled);
const mesh = facesToMesh(scaled.map((f) => ({ pts: f.pts, role: "" })), (_f, i) => scaled[i].color);
const picture = renderMesh(mesh, { supersample: 2 }, { w: Math.ceil(B.x1 - B.x0) + 24, h: Math.ceil(B.y1 - B.y0) + 24, dx: 12 - B.x0, dy: 12 - B.y0 });
const sheet = new Raster(picture.width, picture.height);
for (let i = 0; i < picture.width * picture.height; i++) {
  const a = picture.data[i * 4 + 3] / 255;
  [30, 32, 40].forEach((bg, c) => sheet.data[i * 4 + c] = Math.round(picture.data[i * 4 + c] * a + bg * (1 - a)));
  sheet.data[i * 4 + 3] = 255;
}
const png = await encodePng(sheet);
Deno.writeFileSync(out, png);
console.log(out, sheet.width, sheet.height, `${(png.length / 1e6).toFixed(1)} MB`);
