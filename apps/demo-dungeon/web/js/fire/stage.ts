/**
 * A research quarter grown for the page and made into a scene as that of an outpost: the engine of the quarters lays it
 * step by step as quarters.ts says, the kits of the game draw it, and each tile that burns is told with what it is of. Pure:
 * the kits are given, read by the server.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { polyNormal } from "@iso-engine/asset/voxelEnv/primitives.ts";
import { TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import { GROUND_SETS, groundAround, SET_FIRST } from "@iso-engine/game/land/groundSets.ts";
import type { GrowAnswer, GrowAsk, GrowCell } from "@iso-engine/game/growing/types.ts";
import { landIndex } from "@iso-engine/game/quarters/heights.ts";
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { landOf } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { quarterGraph, quarterRecipe } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";
import type { Family } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { researchGrow } from "@iso-engine/generator/building/grow/research.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { turnPoint } from "@iso-engine/generator/voxelBuilding/model/edges.ts";
import { planTiles, tileFaces } from "@iso-engine/generator/voxelBuilding/generate.ts";
import type { ColoredFace, KitConf, LookConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import { tone } from "@iso-engine/generator/voxelBuilding/model/tone.ts";
import { STEPS, stepsOf, varied } from "../growths.ts";
import { AROUND, BASE, drop, type OutpostStage } from "../outpost.ts";
import { FIRE_QUARTERS, FLAG, MANNERS, type QuarterId, REACH, type Stuff, SWAY } from "./quarters.ts";
import { drawnApart } from "./widen.ts";
import type { Floor } from "../decks/floors.ts";
/** The buildings of a world are more than before: more lines may be widened. */
const ROOM = { room: 4, most: 10 };
import { key } from "@iso-engine/game/roads/tileKeys.ts";

export type Kits = Record<string, KitConf>;
type Made = Extract<GrowAnswer, { ok: true }>;

/** What a quarter of this page grows: its own steps, up to the `last` one. */
export interface Growth {
  id: string;
  age: number;
  family: Family;
  steps: readonly { units: string; toward?: number }[];
  last: number;
}
export interface Grown { made: Made; land: number[] }
/** The quarter after each of its steps, up to its size, its buildings drawn apart. What finds no room is left out. */
export function growQuarter(id: QuarterId, seed: number, size: DungeonSize, relief: DungeonRelief): Grown[] {
  const { from, steps } = FIRE_QUARTERS[id], { family, age } = QUARTERS[from];
  return growSite({ id, age, family, steps: mixedSteps(id, family, stepsOf(id, steps, seed, false), seed), last: STEPS.fire[size] }, seed, relief);
}
/** Kinds of the rules of its age that a place does not write: two or three of them come on top, by the seed. */
export function extras(id: string, { kinds, courts }: Family, steps: readonly { units: string }[], seed: number): string[] {
  const used = new Set(steps.flatMap((s) => s.units.split(" "))), yards = new Set<string>(Object.values(courts));
  const age = Math.max(...[...used].filter((u) => !yards.has(u)).map((u) => kinds[u]?.age ?? 0));
  const left = Object.keys(kinds).filter((k) => !used.has(k) && !yards.has(k) && kinds[k].age === age && !["side", "thing"].includes(kinds[k].how ?? "") && !kinds[k].only && kinds[k].w * kinds[k].d <= 16);
  const rng = subRng(seed, `extras ${id}`), out: string[] = [];
  for (let n = 2 + Math.floor(rng() * 2); n && left.length; n--) out.push(...left.splice(Math.floor(rng() * left.length), 1));
  return out;
}
/** The steps of a quarter with its buildings more or less often, and some it does not write. */
export function mixedSteps<T extends { units: string }>(id: string, family: Family, steps: T[], seed: number, more = true): T[] {
  const units = varied(id, steps.map((s) => s.units.split(" ")), seed, more ? extras(id, family, steps, seed) : []);
  return steps.map((s, i) => ({ ...s, units: units[i].join(" ") }));
}
export function growSite(growth: Growth, seed: number, relief: DungeonRelief): Grown[] {
  const all = [...grows(growth, seed, relief)], { kinds } = growth.family, things = Object.keys(kinds).filter((k) => kinds[k].how === "thing").map(cap);
  return drawnApart(all.map((g) => g.made), (name) => things.some((t) => name.startsWith(t)), ROOM).map(({ made }, i) => ({ made, land: all[i].land }));
}
function* grows({ id, age, family: own, steps, last }: Growth, seed: number, relief: DungeonRelief): Generator<Grown, void> {
  const family: Family = { ...own, manners: MANNERS };
  const land = landOf(id, seed, relief, REACH), ask: GrowAsk = { config: "", seed, reach: REACH, blocked: [], units: [], land };
  const start = researchGrow(age, ask, family);
  if (!start.ok) throw new Error(`${id} ${seed}: no start`);
  let made: Made = start;
  const done: { kind: string; n: number }[] = [], turn = subRng(seed, `fire ${id} flags`);
  for (let s = 0; s <= last; s++) {
    const { units, toward } = steps[s], a = ((toward ?? 0) + (turn() * 2 - 1) * SWAY) * Math.PI / 180;
    const flag: [number, number] = [Math.round(Math.cos(a) * FLAG), Math.round(Math.sin(a) * FLAG)];
    for (const target of units.split(" ")) {
      const next = researchGrow(age, { ...ask, units: [{ target, bias: "reach", targetFirst: true, steps: 1 }], from: { names: made.names, grown: made.grown, closed: made.closed, relief: made.relief, done }, ...(toward === undefined ? {} : { flag }) }, family);
      if (next.ok && next.steps.length) made = next, done.push({ kind: target, n: 1 });
    }
    yield { made, land };
  }
}

/** The drawing of each tile of a quarter by its name, and its layer: its kind, or what it is of the ground. */
export interface Drawings {
  layer: (name: string) => string;
  faces: (name: string, turn: number) => { seen: ColoredFace[]; top: number };
}
export const drawings = (id: QuarterId, kits: Kits): Drawings => drawingsOf(FIRE_QUARTERS[id].from, kits);
/** The same of any quarter of the game; faces under `tiny` square tiles are left out. */
export function drawingsOf(from: string, kits: Kits, tiny = TINY): Drawings {
  const graph = quarterGraph(from), recipe = quarterRecipe(from);
  const look: LookConf = {
    version: 1, building: from, description: "", seed: recipe.seed3d ?? 1,
    layers: Object.fromEntries(Object.entries(recipe.layers).flatMap(([l, { kit3d }]) => kit3d ? [[l, kit3d]] : [])),
    tiles: Object.fromEntries(Object.entries(recipe.tiles ?? {}).flatMap(([n, { look3d }]) => look3d ? [[n, look3d]] : [])),
  } as LookConf;
  const cfg = { startTileOptions: graph.startTileOptions, listFaceKey: graph.listFaceKey } as unknown as Pick<BuildingConfig, "startTileOptions" | "listFaceKey">;
  const plans = new Map(planTiles(look, cfg, kits).plans.map((p) => [p.tile, p])), made = new Map<string, { seen: ColoredFace[]; top: number }>();
  // (a tile is drawn once, then turned)
  const flat = new Map<string, ColoredFace[]>(), flatOf = (name: string, plan: Parameters<typeof tileFaces>[1]) => flat.get(name) ?? (flat.set(name, tileFaces(look, plan, 0)), flat.get(name)!);
  const layers = new Map([...graph.startTileOptions, ...graph.listFaceKey].map((t) => [t.name!, t.layer!]));
  return {
    layer: (name) => layers.get(name) ?? "",
    // turned as it stands, without what the camera never sees: these drawings are fine
    faces(name, turn) {
      const id = `${name} ${turn % 4}`, had = made.get(id), plan = plans.get(name);
      if (had) return had;
      const all = plan ? flatOf(name, plan).map((f): ColoredFace => ({ pts: f.pts.map((p) => turnPoint(p, turn)), color: f.color })) : [];
      const own = { seen: all.filter((f) => polyNormal(f.pts).reduce((s, n, i) => s + n * TO_CAMERA[i], 0) > 1e-9 && areaOf(f.pts) > tiny), top: topOf(all) };
      made.set(id, own);
      return own;
    },
  };
}

/** What stands together: a house of several kinds, a thing, a tree. */
export interface Lot {
  /** Its tiles, about the middle, what each is of, and which unit of the lot it is part of. */
  cells: { x: number; y: number; stuff: Stuff; unit: number; top: number }[];
  /** A building: it counts for what is saved, and people may live there. */
  house: boolean;
  /** So small that an axe brings it down. */
  small: boolean;
}
export interface QuarterStage extends OutpostStage {
  lots: Lot[];
  /** Open tiles that burn: the dry grass, the plants. */
  grass: { x: number; y: number; stuff: Stuff }[];
}

/** A face smaller than this is less than a point of the screen, square tiles. */
const TINY = 0.0003;
/** The same for the places that are large and seen from farther: half as much to draw. */
export const LIGHT = 0.0015;
export function areaOf(pts: ColoredFace["pts"]): number {
  let x = 0, y = 0, z = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]), y += (a[2] - b[2]) * (a[0] + b[0]), z += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return Math.hypot(x, y, z) / 2;
}
/** Under this height a tile of a court is walked over, tiles. */
const STEP = 0.24;
const topOf = (faces: readonly ColoredFace[]) => { let top = 0; for (const f of faces) for (const p of f.pts) top = Math.max(top, p[2]); return top; };

type Tiles = Map<string, OutpostStage["tiles"][number]>;
/** A tile something stands on, and of which kind. */
export interface Stand { x: number; y: number; kind: string; level: number; top: number }
/** Over this, what the kits draw of a street or a court is no ground: it stays on a floor of its own, tiles. */
const LOW = 0.1;
/** A grown quarter on its ground: its tiles by place, what stands on them, the streets, the grass and the plants. `floor`: its ground, its streets and its courts are drawn by that. */
export function laySite(ground: string, { courts: own }: Family, seed: number, { made, land }: Grown, draw: Drawings, reach = REACH, beyond: readonly [number, number][] = [], floor?: Floor): { tiles: Tiles; stand: Stand[]; loose: { x: number; y: number; kind: string }[]; ways: Set<string> } {
  const courts = new Set(Object.values(own));
  // the last one of a tile is what is seen there: a piece of the rocket has the pad in its drawing
  const cells = new Map<string, { cell: GrowCell; level: number }>();
  [...made.grown, ...made.closed].forEach((cell, i) => cells.set(key(cell[0], cell[1]), { cell, level: (made.relief?.[i] ?? 0) + BASE }));
  const spots = [...cells.values()].map(({ cell: [x, y] }): [number, number] => [x, y]);
  const { shades } = GROUND_SETS.find((s) => s.id === ground)!, tiles: Tiles = new Map();
  // past the quarter the land, as near to its level as so many steps allow
  const levelAt = (x: number, y: number): number => {
    const own = cells.get(key(x, y));
    if (own) return own.level;
    let far = Infinity, level = BASE;
    for (const { cell, level: l } of cells.values()) {
      const d = Math.max(Math.abs(cell[0] - x), Math.abs(cell[1] - y));
      if (d < far) far = d, level = l;
    }
    const wild = Math.max(Math.abs(x), Math.abs(y)) <= reach ? land[landIndex(reach, x, y)] + BASE : level;
    return Math.max(level - far + 1, Math.min(level + far - 1, wild));
  };
  for (const [x, y, n] of groundAround(ground, seed, beyond.length ? [...spots, ...beyond] : spots)) {
    const level = levelAt(x, y), z = level * LEVEL_Z - 0.02;
    if (floor) tiles.set(key(x, y), { x, y, level, solid: null, faces: floor.ground({ x, y, z: z + 0.02, seed, stain: (n - SET_FIRST) % 3, open: [] }) });
    else tiles.set(key(x, y), { x, y, level, solid: null, faces: [{ pts: [[-0.5, -0.5, z], [0.5, -0.5, z], [0.5, 0.5, z], [-0.5, 0.5, z]], color: tone(shades[(n - SET_FIRST) % 3], 1) }] });
  }
  const stand: Stand[] = [], loose: { x: number; y: number; kind: string }[] = [], ways = new Set<string>();
  const sortAt = (x: number, y: number) => { const c = cells.get(key(x, y)), kind = c && draw.layer(made.names[c.cell[2]]); return !kind ? "" : kind === "path" ? "way" : courts.has(kind) ? "yard" : ""; };
  for (const [k, { cell: [x, y, n, turn], level }] of cells) {
    const t = tiles.get(k)!, name = made.names[n], kind = draw.layer(name), { seen: own, top } = draw.faces(name, turn), z = level * LEVEL_Z;
    const laid = floor && sortAt(x, y);
    // (the ground of the kit gives way to the floor; what stands on it stays)
    if (laid) t.faces = floor[laid]({ x, y, z, seed, stain: 0, open: [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => sortAt(x + dx, y + dy) !== laid) });
    for (const f of own) if (!laid || f.pts.some((p) => p[2] > LOW)) t.faces.push({ pts: f.pts.map(([a, b, c]): [number, number, number] => [a, b, c + z]), color: f.color });
    if (kind === "path") { ways.add(k); continue; }
    if (kind === "grass" || kind.startsWith("plants")) { loose.push({ x, y, kind }); continue; }
    if (kind.startsWith("gallery") || (courts.has(kind) && top < STEP)) continue;
    t.solid = "house";
    stand.push({ x, y, kind, level, top });
  }
  for (const t of tiles.values()) for (const side of AROUND) {
    const n = tiles.get(key(t.x + side[0], t.y + side[1]));
    if (n && n.level < t.level) t.faces.push(...drop(side, n.level * LEVEL_Z - 0.02, t.level * LEVEL_Z - 0.02, floor?.cliff ?? shades[1]));
  }
  return { tiles, stand, loose, ways };
}

export function quarterStage(id: QuarterId, seed: number, grown: Grown, draw: Drawings): QuarterStage {
  const conf = FIRE_QUARTERS[id], { family } = QUARTERS[conf.from], { tiles, stand, loose, ways } = laySite(conf.ground, family, seed, grown, draw);
  const grass = loose.flatMap(({ x, y, kind }): QuarterStage["grass"] => kind !== "grass" ? [{ x, y, stuff: "plant" }] : conf.dry ? [{ x, y, stuff: "grass" }] : []);
  const burns = new Map<string, Stand & { stuff: Stuff; hall: boolean }>();
  for (const s of stand) {
    const { kind } = s, stuff = kind === "grove" ? "plant" : /^(core\d|H$)/.test(kind) ? null : conf.stuff[kind] === undefined ? "wood" : conf.stuff[kind];
    if (stuff) burns.set(key(s.x, s.y), { ...s, stuff, hall: family.kinds[kind]?.how === "hall" });
  }
  // what hangs together: the halls whatever their kinds, else tiles of one kind
  const lots: Lot[] = [], seen = new Set<string>();
  for (const [k, first] of burns) {
    if (seen.has(k)) continue;
    const body = [first], unit = new Map<string, number>();
    seen.add(k);
    for (const c of body) for (const [dx, dy] of AROUND) {
      const to = key(c.x + dx, c.y + dy), n = burns.get(to);
      if (n && !seen.has(to) && (c.hall ? n.hall : n.kind === c.kind || (c.stuff === "fuel" && n.stuff === "fuel"))) seen.add(to), body.push(n);
    }
    let units = 0;
    for (const c of body) {
      if (unit.has(key(c.x, c.y))) continue;
      const same = [c];
      unit.set(key(c.x, c.y), units);
      for (const s of same) for (const n of body) if (n.stuff === c.stuff && Math.abs(n.x - s.x) + Math.abs(n.y - s.y) === 1 && !unit.has(key(n.x, n.y))) unit.set(key(n.x, n.y), units), same.push(n);
      units++;
    }
    lots.push({ cells: body.map((c) => ({ x: c.x, y: c.y, stuff: c.stuff, unit: unit.get(key(c.x, c.y))!, top: c.top })), house: body.length > 3, small: body.length === 1 });
  }
  return { tiles: inOrder(tiles), entrances: gateOf(ways, tiles), lots, grass };
}

export const inOrder = (tiles: Tiles): OutpostStage["tiles"] => [...tiles.values()].sort((a, b) => a.y - b.y || a.x - b.x);

/** The way in: two tiles of a street side by side, the farthest toward the player, open ground before them. */
function gateOf(ways: ReadonlySet<string>, tiles: Tiles): { x: number; y: number }[] {
  let best: { x: number; y: number; cost: number } | null = null;
  const free = (x: number, y: number, level: number) => { const t = tiles.get(key(x, y)); return !!t && !t.solid && Math.abs(t.level - level) <= 1; };
  for (const k of ways) {
    const [x, y] = k.split(",").map(Number), t = tiles.get(k)!, wide = ways.has(key(x + 1, y));
    if (![0, 1].every((i) => [0, -1, -2].every((j) => free(x + i, y + j, t.level)))) continue;
    const cost = y + Math.abs(x) * 0.2 + (wide ? 0 : 4);
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  if (!best) throw new Error("a quarter without a way in");
  return [{ x: best.x, y: best.y }, { x: best.x + 1, y: best.y }];
}
