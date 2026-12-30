/**
 * The land of a game held in memory, with no picture: made from the map config of the land code
 * (lands.ts `landConf`), one chunk at a time when asked, and read at once. `view` answers the five
 * questions of the rules (`WorldView`) as the 3D game answers them; the rest is what a game view asks
 * about a tile. Pure.
 */
import { CHUNK_SIZE } from "../../core/const.ts";
import { gradeLandOf, gradeLine } from "../../game/land/grade.ts";
import { monoTaken } from "../../game/mono/look.ts";
import { type CanalLand, planCanal, planFill } from "../../game/water/canal.ts";
import { planGround } from "../../game/land/terraform.ts";
import { growRange, growStamp } from "../../game/growing/growing.ts";
import { growAt, growGround, grownLevels, growShape, type GrowShape, shapeChanges, shapePrint } from "../../game/quarters/ground.ts";
import { Seen } from "../../game/saves/seen.ts";
import { gradePlot, gradeTown, type TownGrade } from "../../game/land/plot.ts";
import { townHomes, townPeople, townRank } from "../../game/towns/townLife.ts";
import { type SizeOf, townPlan } from "../../game/towns/townPlan.ts";
import type { Town } from "../../game/types/world.ts";
import type { GameState, Point, WorldView } from "../../game/types.ts";
import { campPatch, type PatchedTile } from "../city/campPatch.ts";
import type { CityConf } from "../city/conf.ts";
import { compileMap, type CompiledMap } from "./terrain/compile.ts";
import { generateRegion } from "./generate.ts";
import { oreAmountAt } from "./terrain/tiles.ts";
import { type Corner, groundOfCells, isWetSample, refusal, type Relief, smoothTop, topOf, unitOf } from "./ground.ts";
import { hasTrunk, isOre, type PlantFiles, type PlantKind, plantKinds, trunkRadius } from "./plants/plants.ts";
import type { MapConf, MapRegion } from "./types.ts";
import { type VillagePlan, type VillageSite, villageSite } from "./lands/villageSite.ts";
import type { GradeLand } from "../../game/land/gradeTypes.ts";

/** The 3D game measures the heights of the world over this window before it draws: side in tiles and samples per side. */
const WINDOW = 512, SAMPLES = 128;

export interface LandPlant extends Point {
  sheet: string;
  label: string;
  tree: boolean;
}

export interface LandOptions {
  /** The city config of the map; its camp is laid at the centre. */
  town?: CityConf | null;
  /** Display factor of the mountains, from the render config. */
  mountains?: number;
  /** Paths and rails level the ground (game version 2, game/land/grade.ts). Off: they follow it as it is. */
  earthworks?: boolean;
  /** Tiles of each building of a town plan, by build id (from the rules' looks); unset: 2 x 2. */
  townSize?: SizeOf;
}

const key = (x: number, y: number) => `${x},${y}`;
/** What a town's plan depends on. */
const townKey = (t: Town) => `${t.x},${t.y}:${t.biome}:${townRank(t)}:${townHomes(t)}:${Math.max(townHomes(t), Math.ceil(townPeople(t) / 2))}`;

/** People and houses of a village at each of its looks. */
const STAGES = [[4, 5], [20, 10], [40, 14], [80, 20]];
/** A village as it is founded, to try a site with. */
const SITE: Town = { id: 0, name: "", biome: "forest", x: 0, y: 0, level: 1, stock: [], grows: [], acc: 0 };
/** One number for chunk (cx, cy), quicker to look up than a text. */
const chunkKey = (cx: number, cy: number) => (cx + 32768) * 65536 + cy + 32768;

/** A plant or a rock of the map, taken by the game or not; `n`: the pieces of an ore. */
export interface FoundPlant extends Point {
  sheet: string;
  label: string;
  n?: number;
}

/** A chunk of the land and the corner heights already worked out in it. */
interface Held {
  region: MapRegion;
  corners: Float32Array;
  /** The round (see `trim`) it was last read in. */
  seen: number;
  /** What the map grew in it, row by row (`plantsNear`); made when first asked. */
  rows?: FoundPlant[][];
}

export class GameLand {
  readonly relief: Relief;
  private cm: CompiledMap;
  private kinds: (PlantKind | null)[];
  private patch: Map<string, PatchedTile>;
  private chunks = new Map<number, Held>();
  private round = 0;
  private ores = new Map<string, number>();
  private taken = new Set<string>();
  /** The levels moved (the state's `earth`) and, by moved tile, the level of the map. */
  private earth: Record<string, number> = {};
  private natural = new Map<string, number>();
  /** The state's earth as last applied, apart from the towns' terraces. */
  private moved: Record<string, number> | undefined;
  private towns = new Map<string, Record<string, number>>();
  private townKeys = "";
  townSize: SizeOf = () => ({ w: 2, h: 2 });
  private earthworks = false;
  /** The canals of the state as last applied: their tiles are water. */
  private dug: Record<string, number> | undefined;
  /** The neighbour villages whose buildings stand (villageSite.ts), and their tiles taken together. */
  readonly villages = new Map<string, VillageSite>();
  private village = { earth: new Map<string, number>(), flat: new Map<string, number>(), kept: new Set<string>(), solid: new Set<string>() };
  private villageRev = 0;
  /** The flat ground under the grown buildings and round them (game/growing/growing.ts), and their own tiles. */
  private grownGround = new Map<string, number>();
  private grownTiles = new Set<string>();
  private grownFor = "";
  /** What the last `sync` read, to work out only what has changed since. */
  private synced = false;
  private seenEarth = new Seen<number>();
  private seenPaths = new Seen<GameState["paths"][string]>();
  private shape?: GrowShape;
  private shapedFor?: number;
  private terraced: Record<string, number> = {};
  private shownRev = 0;

  constructor(readonly conf: MapConf, files: PlantFiles, opts: LandOptions = {}) {
    this.cm = compileMap(conf);
    this.kinds = plantKinds(conf, files);
    this.patch = opts.town?.camp ? campPatch(conf, opts.town.camp) : new Map();
    const { lvl } = generateRegion(conf, { x: -WINDOW / 2, y: -WINDOW / 2, size: SAMPLES, step: WINDOW / SAMPLES }, undefined, this.cm).fields;
    let min = Infinity, max = -Infinity;
    for (const v of lvl) min = Math.min(min, v), max = Math.max(max, v);
    if (opts.townSize) this.townSize = opts.townSize;
    if (opts.earthworks) {
      this.earthworks = true;
      // a line runs over a town's streets and houses at their level, and moves none of them
      this.view.grade = (kind, tiles, s, o) => {
        const town = this.townTiles(s);
        return gradeLine(kind, tiles, { ...this.gradeLand(s), kept: (x, y) => town.has(key(x, y)) || this.village.kept.has(key(x, y)) || !!s.mono && monoTaken(s).has(key(x, y)) }, o);
      };
      // a ground tool moves neither a town, a canal bank, nor what the rules keep besides
      this.view.ground = (tool, tiles, s, level, keep) => {
        const town = this.townTiles(s), land = this.gradeLand(s);
        return planGround(tool, tiles, { ...land, water: (x, y) => this.wetOnMap(x, y) || s.canals?.[key(x, y)] !== undefined, range: (x, y) => growRange(s.placed, x, y), kept: (x, y) => town.has(key(x, y)) || !!land.kept?.(x, y) || s.banks?.[key(x, y)] !== undefined || !!keep?.(x, y) }, level);
      };
      this.view.growLand = (s) => {
        const town = this.townTiles(s), own = grownLevels(s.placed);
        // the slopes drawn about the quarters keep nothing: another one may come on them
        return { level: (x, y) => own.get(key(x, y)) ?? this.underAt(s, x, y), under: (x, y) => this.underAt(s, x, y), shown: (x, y) => this.earth[key(x, y)] ?? this.underAt(s, x, y), water: (x, y) => this.wetOnMap(x, y), kept: (x, y) => town.has(key(x, y)) || this.village.kept.has(key(x, y)), ore: (x, y) => this.oreAt(x, y) !== undefined };
      };
      this.view.plot = (cells, s, r) => {
        const plot = gradePlot(cells, this.gradeLand(s), { r });
        // nothing is built on a village's ground
        return cells.some((c) => this.village.kept.has(key(c.x, c.y))) ? { ...plot, change: [], walls: [], refused: "grade_fixed" } : plot;
      };
      this.view.canal = (tiles, s, on) => on ? planCanal(tiles, s, this.canalLand(s)) : planFill(tiles, s, (at) => this.canalLand(at));
      this.view.town = (site, s) => [...this.villages.values()].some((v) => Math.hypot(v.at.x - site.x, v.at.y - site.y) < 40) ? "grade_town" : this.siteRefused(site, s);
      this.view.tradeAt = (id) => this.villages.get(id)?.trade ?? null;
    }
    this.relief = { min, unit: unitOf(min, max), mountLvl: conf.world.mountLvl, mountains: opts.mountains ?? 5, grain: 1 };
  }

  // ---------- chunks ----------

  /** The chunk of tile (x, y) and the index of the tile in it, made when first asked. */
  private at(x: number, y: number): [Held, number] {
    const cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
    return [this.held(cx, cy), (y - cy * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE];
  }

  /** Chunk (cx, cy): the region of its 32 × 32 tiles, the camp laid on it. */
  chunk(cx: number, cy: number): MapRegion {
    return this.held(cx, cy).region;
  }

  /** Is chunk (cx, cy) there? It counts as read. */
  keep(cx: number, cy: number): boolean {
    const held = this.chunks.get(chunkKey(cx, cy));
    if (held) held.seen = this.round;
    return !!held;
  }

  /**
   * Starts a new round. Over `max` chunks, those not read in the last `spare` rounds are dropped, the oldest first: a
   * chunk is only the map (and the earth moved, laid again when it is made again). Never call it while reading.
   */
  trim(max: number, spare = 3): void {
    this.round++;
    const over = this.chunks.size - max;
    if (over <= 0) return;
    const old = [...this.chunks].filter(([, c]) => this.round - c.seen > spare).sort((a, b) => a[1].seen - b[1].seen).slice(0, over);
    if (!old.length) return;
    for (const [k] of old) this.chunks.delete(k);
    for (const k of this.ores.keys()) {
      const [x, y] = k.split(",").map(Number);
      if (!this.chunks.has(chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE)))) this.ores.delete(k);
    }
  }

  private held(cx: number, cy: number): Held {
    let held = this.chunks.get(chunkKey(cx, cy));
    if (held) {
      // written only when it changes: a plain write here slows every read of the land
      if (held.seen !== this.round) held.seen = this.round;
      return held;
    }
    const x = cx * CHUNK_SIZE, y = cy * CHUNK_SIZE;
    const region = generateRegion(this.conf, { x, y, size: CHUNK_SIZE, step: 1 }, undefined, this.cm);
    if (this.patch.size) {
      for (let i = 0; i < CHUNK_SIZE * CHUNK_SIZE; i++) {
        const t = this.patch.get(key(x + i % CHUNK_SIZE, y + Math.floor(i / CHUNK_SIZE)));
        if (!t) continue;
        region.fields.lvl[i] = t.lvl;
        region.rgb.set(t.rgb, i * 3);
        region.item[i] = -1;
      }
    }
    this.chunks.set(chunkKey(cx, cy), held = { region, corners: new Float32Array(CHUNK_SIZE * CHUNK_SIZE).fill(NaN), seen: this.round });
    for (const [tx, ty, to] of this.earthOf(cx, cy)) this.level(tx, ty, to);
    return held;
  }

  // ---------- the ground moved ----------

  /** Writes a level on a tile of a chunk already made (null: the level of the map again). */
  private level(x: number, y: number, level: number | null): void {
    const k = key(x, y), [held, i] = this.at(x, y), lvl = held.region.fields.lvl;
    if (!this.natural.has(k)) this.natural.set(k, lvl[i]);
    lvl[i] = level ?? this.natural.get(k)!;
    if (level === null) this.natural.delete(k);
    // the corners around are worked out again, on the chunks beside too
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const near = this.chunks.get(chunkKey(Math.floor((x + dx) / CHUNK_SIZE), Math.floor((y + dy) / CHUNK_SIZE)));
        if (near) near.corners[(((y + dy) % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE) * CHUNK_SIZE + ((x + dx) % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE] = NaN;
      }
    }
  }

  /**
   * Makes the land that of this state (after an action, a save loaded, an undo): `earth` of the state is
   * applied, with the terraces of its towns; what it no longer holds goes back to the map. Returns the
   * tiles that changed, to draw again.
   */
  sync(s: { earth?: Record<string, number>; towns?: Town[]; canals?: Record<string, number>; paths?: GameState["paths"]; placed?: GameState["placed"] }): Point[] {
    const towns = this.earthworks ? s.towns ?? [] : [];
    const keys = towns.map(townKey).join(";");
    const grownNow = this.earthworks ? growStamp(s.placed ?? []) : "";
    if (s.earth === this.moved && keys === this.townKeys && s.canals === this.dug && this.villageRev === this.shownRev && grownNow === this.grownFor) return [];
    // the towns, the canals or the villages changed: all the tiles again; else only about what did
    const all = !this.synced || keys !== this.townKeys || s.canals !== this.dug || this.villageRev !== this.shownRev;
    this.grownFor = grownNow;
    this.shownRev = this.villageRev;
    const canals = this.dug ?? {}, now = s.canals ?? {};
    const flooded = s.canals === this.dug ? [] : [...new Set([...Object.keys(canals), ...Object.keys(now)])].filter((k) => (k in canals) !== (k in now));
    // the plan of a town goes round the water: worked out again, as a game read again would
    if (flooded.length) this.towns.clear();
    this.dug = s.canals;
    this.moved = s.earth, this.townKeys = keys;
    this.synced = true;
    const moved = [...this.seenEarth.changes(s.earth), ...this.seenPaths.changes(s.paths)];
    const placed = grownNow ? s.placed! : [];
    const print = shapePrint(placed);
    if (print !== this.shapedFor) {
      this.shapedFor = print;
      const old = this.shape;
      this.shape = growShape(placed);
      if (!all) for (const k of shapeChanges(old!, this.shape!)) moved.push(k);
      this.grownTiles = new Set(placed.flatMap((p) => p.grow?.grown.length ? p.cells.map((c) => key(c.x, c.y)) : []));
    }
    if (all) {
      this.terraced = {};
      for (const t of towns) Object.assign(this.terraced, this.terraces(t));
    }
    // a tile without the grown buildings: what stands in a village stands flat, whatever was there before it
    const flat = (k: string) => (s.paths?.[k] ? undefined : this.village.flat.get(k)) ?? s.earth?.[k] ?? this.village.earth.get(k) ?? this.terraced[k];
    const under = (x: number, y: number) => flat(key(x, y)) ?? Math.round(this.naturalAt(x, y));
    const free = (x: number, y: number) => !s.paths?.[key(x, y)] && !this.wetOnMap(x, y) && !this.village.kept.has(key(x, y));
    const out: Point[] = [];
    const write = (k: string, to: number | undefined) => {
      if (this.earth[k] === to) return;
      const [x, y] = k.split(",").map(Number);
      if (to === undefined) delete this.earth[k];
      else this.earth[k] = to;
      this.chunkEarth(x, y, k, to);
      this.level(x, y, to ?? null);
      out.push({ x, y });
    };
    if (all) {
      const next: Record<string, number> = { ...this.terraced };
      for (const [k, v] of this.village.earth) next[k] = v;
      Object.assign(next, s.earth);
      for (const [k, v] of this.village.flat) if (!s.paths?.[k]) next[k] = v;
      this.grownGround = growGround(placed, under, free, this.shape);
      for (const [k, v] of this.grownGround) next[k] = v;
      Object.assign(next, s.canals);
      for (const k of Object.keys(this.earth)) if (next[k] === undefined) write(k, undefined);
      for (const k in next) write(k, next[k]);
      // a tile already at the level of its water
      const done = flooded.length ? new Set(out.map((t) => key(t.x, t.y))) : undefined;
      for (const k of flooded) if (!done!.has(k)) out.push({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) });
    } else {
      for (const k of new Set(moved)) {
        const grown = growAt(this.shape!, k, under, free);
        if (grown === undefined) this.grownGround.delete(k);
        else this.grownGround.set(k, grown);
        write(k, s.canals?.[k] ?? grown ?? flat(k));
      }
    }
    return out;
  }

  /** The tiles dug into canals: water for every question, on ground that is dry on the map. */
  canals(): Point[] {
    return Object.keys(this.dug ?? {}).map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }));
  }

  /** The level the game gave this tile, or undefined: the map's own. */
  movedAt(x: number, y: number): number | undefined {
    return this.earth[key(x, y)];
  }

  /** One tile of `works`, or undefined: not moved. */
  workAt(x: number, y: number): { from: number; to: number } | undefined {
    const k = key(x, y), to = this.earth[k];
    if (to === undefined) return;
    this.lvlAt(x, y); // makes the chunk, which keeps the level of the map
    return { from: Math.round(this.natural.get(k) ?? to), to };
  }

  /** Every tile the game has moved (paths, buildings, towns): its level on the map, and its level now. */
  works(): Map<string, { from: number; to: number }> {
    return new Map(Object.keys(this.earth).map((k) => {
      const [x, y] = k.split(",").map(Number);
      return [k, this.workAt(x, y)!];
    }));
  }

  /** The level of a tile without the grown buildings: a village's ground, the earth moved, a town's terraces, else the map. */
  private underAt(s: Pick<GameState, "paths" | "earth" | "canals" | "towns">, x: number, y: number): number {
    const k = key(x, y);
    return s.canals?.[k] ?? (s.paths[k] ? undefined : this.village.flat.get(k)) ?? s.earth?.[k] ?? this.village.earth.get(k) ?? Math.round(this.towns.size ? this.townLevel(s, x, y) : this.naturalAt(x, y));
  }

  /** The terraces of a town as it is now: worked out from its plan and the map alone, so nothing is saved. */
  private terraces(t: Town): Record<string, number> {
    const k = townKey(t);
    let earth = this.towns.get(k);
    if (!earth) this.towns.set(k, earth = Object.fromEntries(this.townGrade(t, { paths: {}, placed: [] }).change.map((c) => [key(c.x, c.y), c.to])));
    return earth;
  }

  /** The plots and terraces of a town on this land (plot.ts). */
  townGrade(t: Town, s: Pick<GameState, "paths" | "placed" | "earth" | "ramps">): TownGrade {
    const ground = gradeLandOf(s, { level: (x, y) => this.natural.get(key(x, y)) ?? this.lvlAt(x, y), water: (x, y) => this.wetTile(x, y) });
    return gradeTown(townPlan(t, this.townSize, (x, y) => this.wetTile(x, y)), ground);
  }

  /** A village is founded only where it can stand at every size it will grow to. */
  siteRefused(site: Point, s: Pick<GameState, "paths" | "placed" | "earth" | "ramps">): string | null {
    for (const [people, homes] of STAGES) {
      const refused = this.townGrade({ ...SITE, x: site.x, y: site.y, people, homes }, s).refused;
      if (refused) return refused;
    }
    return null;
  }

  /** The nearest place to `at` where a village can stand, looked for in the same order every time, or null. */
  townSite(at: Point, s: Pick<GameState, "paths" | "placed" | "earth" | "ramps">, reach = 64): Point | null {
    for (let r = 0; r <= reach; r += 8) {
      for (let dy = -r; dy <= r; dy += 8) {
        for (let dx = -r; dx <= r; dx += 8) {
          const site = { x: at.x + dx, y: at.y + dy };
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !this.wetTile(site.x, site.y) && !this.siteRefused(site, s)) return site;
        }
      }
    }
    return null;
  }

  /** The land as the grading reads it, for this state. */
  gradeLand(s: Pick<GameState, "paths" | "placed" | "earth" | "ramps" | "towns" | "decks" | "canals"> & { bridges?: GameState["bridges"] }): GradeLand {
    const land = gradeLandOf(s, {
      // under the state's earth: the terrace of a town, else the map
      level: (x, y) => this.grownGround.get(key(x, y)) ?? this.village.earth.get(key(x, y)) ?? (this.towns.size ? this.townLevel(s, x, y) : this.naturalAt(x, y)),
      // the canals are those of `s`, not of the land shown
      water: (x, y) => this.wetOnMap(x, y),
    });
    // no line crosses a village's walls, and no earthwork moves its ground
    const built = land.built;
    const ends = land.bank!;
    // the level the player sees, in the order `sync` lays it: a village's walls, then the grown buildings' ground,
    // over the earth moved
    const level = (x: number, y: number) => {
      const k = key(x, y), over = s.paths[k] ? undefined : this.village.flat.get(k) ?? this.grownGround.get(k);
      return s.canals?.[k] ?? over ?? land.level(x, y);
    };
    return { ...land, level, built: (x, y) => built(x, y) || (this.village.solid.has(key(x, y)) && !s.paths[key(x, y)]), kept: (x, y) => this.village.kept.has(key(x, y)) || ends(x, y) || !!land.kept?.(x, y) };
  }

  // ---------- the neighbour villages ----------

  /** Where a village would stand in this game, or null. */
  siteVillage(plan: VillagePlan, s: Pick<GameState, "paths" | "placed" | "towns" | "canals">): VillageSite | null {
    const solid = new Set([...s.placed.flatMap((p) => p.cells.map((c) => key(c.x, c.y))), ...Object.keys(s.canals ?? {}), ...this.townTiles(s)]);
    for (const v of this.villages.values()) if (v.id !== plan.id) for (const k of v.plot) solid.add(k);
    return villageSite(plan, { level: (x, y) => Math.round(this.naturalAt(x, y)), water: (x, y) => this.wetOnMap(x, y) }, { solid, paths: new Set(Object.keys(s.paths)) });
  }

  /** Is this tile on a village's ground? */
  inVillage(x: number, y: number): boolean {
    return this.village.kept.has(key(x, y));
  }

  /** These villages stand from now on (seen on the next `sync`). */
  setVillages(sites: VillageSite[]): void {
    this.villages.clear();
    const now = { earth: new Map<string, number>(), flat: new Map<string, number>(), kept: new Set<string>(), solid: new Set<string>() };
    for (const v of sites) {
      this.villages.set(v.id, v);
      for (const [k, level] of Object.entries(v.earth)) now.earth.set(k, level), now.kept.add(k);
      for (const k of v.plot) now.kept.add(k);
      for (const t of v.tiles) {
        now.flat.set(key(t.x, t.y), v.level);
        if (t.solid) now.solid.add(key(t.x, t.y));
      }
    }
    this.village = now;
    this.villageRev++;
  }

  /** The tiles of the houses and streets of the towns. */
  /** The moved tiles by chunk, and by tile in it: what a chunk made again is laid with. */
  private chunked = new Map<number, Map<string, [number, number, number]>>();
  private chunkEarth(x: number, y: number, k: string, to: number | undefined): void {
    const chunk = chunkKey(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE));
    let tiles = this.chunked.get(chunk);
    if (to === undefined) tiles?.delete(k);
    else {
      if (!tiles) this.chunked.set(chunk, tiles = new Map());
      tiles.set(k, [x, y, to]);
    }
  }
  private earthOf(cx: number, cy: number): Iterable<[number, number, number]> {
    return this.chunked.get(chunkKey(cx, cy))?.values() ?? [];
  }

  private townSet: { for: string; tiles: Set<string> } = { for: "", tiles: new Set() };
  /** The tiles of the towns' streets and houses. Kept: the brush of a ground tool asks at every move. */
  private townTiles(s: { towns?: Town[] }): Set<string> {
    if (!s.towns?.length) return new Set();
    const now = `${s.towns.map(townKey).join(";")} ${JSON.stringify(this.townSize)} ${Object.keys(this.dug ?? {}).length}`;
    if (now === this.townSet.for) return this.townSet.tiles;
    const tiles = new Set(s.towns.flatMap((t) => {
      const plan = townPlan(t, this.townSize, (x, y) => this.wetTile(x, y));
      return [...Object.keys(plan.paving), ...plan.things.flatMap((h) => Array.from({ length: h.w * h.h }, (_, i) => key(h.x + i % h.w, h.y + Math.floor(i / h.w))))];
    }));
    this.townSet = { for: now, tiles };
    return tiles;
  }

  /** What a canal asks of the land besides (game/water/canal.ts). */
  private canalLand(s: Pick<GameState, "paths" | "placed" | "earth" | "ramps" | "towns" | "decks" | "canals">): CanalLand {
    const homes = this.townTiles(s);
    return {
      ...this.gradeLand(s),
      town: (x, y) => homes.has(key(x, y)),
      rock: (x, y) => this.plantAt(x, y)?.sheet === "VoxRock",
    };
  }

  private townLevel(s: { towns?: Town[] }, x: number, y: number): number {
    for (const t of s.towns ?? []) {
      const v = this.terraces(t)[key(x, y)];
      if (v !== undefined) return v;
    }
    return this.naturalAt(x, y);
  }

  // ---------- a tile ----------

  /** The level of the map itself at (x, y), before any earthwork. */
  naturalAt(x: number, y: number): number {
    return this.natural.get(key(x, y)) ?? this.lvlAt(x, y);
  }

  /** Level of sample (x, y), in map levels. */
  lvlAt(x: number, y: number): number {
    const [c, i] = this.at(x, y);
    return c.region.fields.lvl[i];
  }

  /** Height (3D units) of corner (x, y) of the tiles, and whether it is dry. */
  corner(x: number, y: number): Corner {
    const [c, i] = this.at(x, y);
    let h = c.corners[i];
    if (Number.isNaN(h)) c.corners[i] = h = smoothTop((a, b) => topOf(this.lvlAt(a, b), this.relief), x, y);
    return { y: h, dry: !isWetSample(c.region.fields.fLvl[i], c.region.peakType[i], this.conf.world.waterLvl) };
  }

  /**
   * Height, slope (3D units) and dryness of these tiles. The 3D land slopes from corner to corner: a tile with one corner
   * in the water is wet. A land in blocks (`earthworks`) is drawn tile by tile: the tile itself says it.
   */
  groundOf(cells: Point[]): { y: number; slope: number; dry: boolean } {
    const ground = groundOfCells(cells, (x, y) => this.corner(x, y))!;
    return this.earthworks ? { ...ground, dry: cells.every((c) => !this.wetTile(c.x, c.y)) } : ground;
  }

  /** Map colour (0-255) of sample (x, y). */
  colorAt(x: number, y: number): [number, number, number] {
    const [c, i] = this.at(x, y);
    const rgb = c.region.rgb;
    return [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  }

  /** Is the sample of tile (x, y) itself water (what a boat sails on)? */
  wetTile(x: number, y: number): boolean {
    return (this.dug !== undefined && key(x, y) in this.dug) || this.wetOnMap(x, y);
  }

  private wetOnMap(x: number, y: number): boolean {
    const [c, i] = this.at(x, y);
    return isWetSample(c.region.fields.fLvl[i], c.region.peakType[i], this.conf.world.waterLvl);
  }

  /** The name of the biome of tile (x, y) (biomes.json). */
  biomeName(x: number, y: number): string {
    const [c, i] = this.at(x, y);
    return this.conf.biomes.biomes[c.region.biome[i]]?.name ?? "";
  }

  /** The plant or rock of tile (x, y), or null. One the game took is null unless `withTaken`. */
  plantAt(x: number, y: number, withTaken = false): LandPlant | null {
    if ((!withTaken && this.taken.has(key(x, y))) || this.village.kept.has(key(x, y)) || (!withTaken && this.grownTiles.has(key(x, y)))) return null;
    const [c, i] = this.at(x, y);
    const kind = this.kinds[c.region.item[i]];
    return kind ? { x, y, sheet: kind.sheet, label: kind.label, tree: kind.tree } : null;
  }

  /** Those within `radius` of a point, taken by the game or not, row by row. Asked many times a second: each chunk keeps its own. */
  plantsNear(x: number, y: number, radius: number): FoundPlant[] {
    const out: FoundPlant[] = [], { kept } = this.village, floor = (n: number) => Math.floor(n / CHUNK_SIZE);
    const x0 = Math.floor(x - radius), x1 = Math.ceil(x + radius);
    for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
      for (let cx = floor(x0), cy = floor(ty); cx <= floor(x1); cx++) {
        for (const p of this.rowsOf(cx, cy)[ty - cy * CHUNK_SIZE]) if (Math.hypot(p.x - x, ty - y) <= radius && !(kept.size && kept.has(key(p.x, ty)))) out.push(p);
      }
    }
    return out;
  }

  private rowsOf(cx: number, cy: number): FoundPlant[][] {
    const held = this.held(cx, cy);
    return held.rows ??= Array.from({ length: CHUNK_SIZE }, (_, j) => {
      const row: FoundPlant[] = [];
      for (let i = 0; i < CHUNK_SIZE; i++) {
        const kind = this.kinds[held.region.item[j * CHUNK_SIZE + i]], x = cx * CHUNK_SIZE + i, y = cy * CHUNK_SIZE + j;
        if (kind) row.push({ x, y, sheet: kind.sheet, label: kind.label, n: isOre(kind.label) ? this.oreAt(x, y) : undefined });
      }
      return row;
    });
  }

  /** The pieces in an ore tile (undefined: the tile has none). */
  oreAt(x: number, y: number): number | undefined {
    const k = key(x, y);
    let n = this.ores.get(k);
    if (n === undefined) this.ores.set(k, n = oreAmountAt(this.cm, x, y));
    return n || undefined;
  }

  /** The trunks around (x, y), as discs nobody walks through. */
  trunksNear(x: number, y: number, radius: number): { x: number; y: number; r: number }[] {
    const out: { x: number; y: number; r: number }[] = [];
    for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
      for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
        const p = this.plantAt(tx, ty);
        if (p && hasTrunk(p)) out.push({ x: tx, y: ty, r: trunkRadius(p.label) });
      }
    }
    return out;
  }

  /** The plants of these tiles are gone until `showTiles`. */
  hideTiles(tiles: Point[]): void {
    for (const t of tiles) this.taken.add(key(t.x, t.y));
  }

  showTiles(tiles: Point[]): void {
    for (const t of tiles) this.taken.delete(key(t.x, t.y));
  }

  // ---------- the rules ----------

  /** Why the ground refuses a building, as a text code of the rules, or null. */
  blocked(cells: Point[]): string | null {
    if (cells.some((c) => this.village.solid.has(key(c.x, c.y)))) return "ground_taken";
    const ground = this.groundOf(cells);
    // a page that grades its land judges the slope by the plot (view.plot)
    return refusal(this.earthworks ? { ...ground, slope: 0 } : ground, cells, (x, y) => {
      const p = this.plantAt(x, y);
      return !!p && p.sheet === "VoxRock" && !isOre(p.label);
    });
  }

  readonly view: Required<Omit<WorldView, "grade" | "plot" | "town" | "canal" | "cold" | "ground" | "tradeAt" | "growLand" | "map">> & Pick<WorldView, "grade" | "plot" | "town" | "canal" | "cold" | "ground" | "tradeAt" | "growLand"> = {
    near: (x, y, radius) => this.plantsNear(x, y, radius),
    amount: (x, y) => this.oreAt(x, y),
    blocked: (cells) => this.blocked(cells),
    water: (tiles) => tiles.filter((t) => !this.groundOf([t]).dry),
    navigable: (tiles) => tiles.filter((t) => this.wetTile(t.x, t.y)),
  };
}
