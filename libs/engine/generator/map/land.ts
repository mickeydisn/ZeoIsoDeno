/**
 * The land of a game held in memory, with no picture: made from the map config of the land code
 * (lands.ts `landConf`), one chunk at a time when asked, and read at once. `view` answers the five
 * questions of the rules (`WorldView`) as the 3D game answers them; the rest is what a game view asks
 * about a tile. Pure.
 */
import { CHUNK_SIZE } from "../../core/const.ts";
import { type GradeLand, gradeLandOf, gradeLine } from "../../game/grade.ts";
import type { GameState, Point, WorldView } from "../../game/types.ts";
import { campPatch, type PatchedTile } from "../city/campPatch.ts";
import type { CityConf } from "../city/conf.ts";
import { compileMap, type CompiledMap, generateRegion, oreAmountAt } from "./generate.ts";
import { type Corner, groundOfCells, isWetSample, refusal, type Relief, smoothTop, topOf, unitOf } from "./ground.ts";
import { hasTrunk, isOre, type PlantFiles, type PlantKind, plantKinds, trunkRadius } from "./plants.ts";
import type { MapConf, MapRegion } from "./types.ts";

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
  /** Paths and rails level the ground (game version 2, game/grade.ts). Off: they follow it as it is. */
  earthworks?: boolean;
}

const key = (x: number, y: number) => `${x},${y}`;
/** One number for chunk (cx, cy), quicker to look up than a text. */
const chunkKey = (cx: number, cy: number) => (cx + 32768) * 65536 + cy + 32768;

/** A chunk of the land and the corner heights already worked out in it. */
interface Held {
  region: MapRegion;
  corners: Float32Array;
}

export class GameLand {
  readonly relief: Relief;
  private cm: CompiledMap;
  private kinds: (PlantKind | null)[];
  private patch: Map<string, PatchedTile>;
  private chunks = new Map<number, Held>();
  private ores = new Map<string, number>();
  private taken = new Set<string>();
  /** The levels moved (the state's `earth`) and, by moved tile, the level of the map. */
  private earth: Record<string, number> = {};
  private natural = new Map<string, number>();

  constructor(readonly conf: MapConf, files: PlantFiles, opts: LandOptions = {}) {
    this.cm = compileMap(conf);
    this.kinds = plantKinds(conf, files);
    this.patch = opts.town?.camp ? campPatch(conf, opts.town.camp) : new Map();
    const { lvl } = generateRegion(conf, { x: -WINDOW / 2, y: -WINDOW / 2, size: SAMPLES, step: WINDOW / SAMPLES }, undefined, this.cm).fields;
    let min = Infinity, max = -Infinity;
    for (const v of lvl) min = Math.min(min, v), max = Math.max(max, v);
    if (opts.earthworks) this.view.grade = (kind, tiles, s) => gradeLine(kind, tiles, this.gradeLand(s));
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

  private held(cx: number, cy: number): Held {
    let held = this.chunks.get(chunkKey(cx, cy));
    if (held) return held;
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
    this.chunks.set(chunkKey(cx, cy), held = { region, corners: new Float32Array(CHUNK_SIZE * CHUNK_SIZE).fill(NaN) });
    for (const k of Object.keys(this.earth)) {
      const [tx, ty] = k.split(",").map(Number);
      if (Math.floor(tx / CHUNK_SIZE) === cx && Math.floor(ty / CHUNK_SIZE) === cy) this.level(tx, ty, this.earth[k]);
    }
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
   * applied, what it no longer holds goes back to the map. Returns the tiles that changed, to draw again.
   */
  sync(s: { earth?: Record<string, number> }): Point[] {
    const next = s.earth ?? {};
    if (next === this.earth) return [];
    const before = this.earth, out: Point[] = [];
    this.earth = next;
    for (const k of new Set([...Object.keys(before), ...Object.keys(next)])) {
      if (before[k] === next[k]) continue;
      const [x, y] = k.split(",").map(Number);
      this.level(x, y, next[k] ?? null);
      out.push({ x, y });
    }
    return out;
  }

  /** The land as the grading reads it, for this state. */
  gradeLand(s: GameState): GradeLand {
    return gradeLandOf(s, {
      level: (x, y) => this.naturalAt(x, y),
      water: (x, y) => this.wetTile(x, y),
    });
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

  /** Height, slope (3D units) and dryness of these tiles. */
  groundOf(cells: Point[]): { y: number; slope: number; dry: boolean } {
    return groundOfCells(cells, (x, y) => this.corner(x, y))!;
  }

  /** Map colour (0-255) of sample (x, y). */
  colorAt(x: number, y: number): [number, number, number] {
    const [c, i] = this.at(x, y);
    const rgb = c.region.rgb;
    return [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
  }

  /** Is the sample of tile (x, y) itself water (what a boat sails on)? */
  wetTile(x: number, y: number): boolean {
    const [c, i] = this.at(x, y);
    return isWetSample(c.region.fields.fLvl[i], c.region.peakType[i], this.conf.world.waterLvl);
  }

  /** The plant or rock of tile (x, y), or null. One the game took is null unless `withTaken`. */
  plantAt(x: number, y: number, withTaken = false): LandPlant | null {
    if (!withTaken && this.taken.has(key(x, y))) return null;
    const [c, i] = this.at(x, y);
    const kind = this.kinds[c.region.item[i]];
    return kind ? { x, y, sheet: kind.sheet, label: kind.label, tree: kind.tree } : null;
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
    return refusal(this.groundOf(cells), cells, (x, y) => {
      const p = this.plantAt(x, y);
      return !!p && p.sheet === "VoxRock" && !isOre(p.label);
    });
  }

  readonly view: Required<Omit<WorldView, "grade" | "cold">> & Pick<WorldView, "grade" | "cold"> = {
    near: (x, y, radius) => {
      const out: ReturnType<NonNullable<WorldView["near"]>> = [];
      for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
        for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
          if (Math.hypot(tx - x, ty - y) > radius) continue;
          const p = this.plantAt(tx, ty, true);
          if (p) out.push({ x: tx, y: ty, sheet: p.sheet, label: p.label, n: isOre(p.label) ? this.oreAt(tx, ty) : undefined });
        }
      }
      return out;
    },
    amount: (x, y) => this.oreAt(x, y),
    blocked: (cells) => this.blocked(cells),
    water: (tiles) => tiles.filter((t) => !this.groundOf([t]).dry),
    navigable: (tiles) => tiles.filter((t) => this.wetTile(t.x, t.y)),
  };
}
