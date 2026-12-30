/** What the steps of a growth share (grow.ts): the config compiled once, the kept tiles and the grid they are put back on. Pure. */
import type { GrowAsk } from "../../../game/growing/types.ts";
import { pickVariantIndex } from "../assets/pick.ts";
import { tileLayer } from "../config/model.ts";
import { LayerGraph } from "../config/layerGraph.ts";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, ClosePhase, TileDef } from "../types.ts";
import { GenContext } from "../generate/context.ts";
import { ALL_X, expandRotations } from "../generate/faces.ts";
import { Frontier } from "../generate/frontier.ts";
import { type Cell, Grid } from "../generate/grid.ts";
import { Solver } from "../generate/solver.ts";
import { shapesOf, SIGN } from "./blocks.ts";
import { type TileConf, Tileset } from "../generate/tileset.ts";

/** Draws tried for a unit (and for the start tile) before giving up. */
export const UNIT_TRIES = 6;

/** Layers whose run may stop on open ground, when the building cannot be closed otherwise: yards and fences, never walls. */
const OPEN_ENDS = ["FP", "F"];
/** A close turns a corner this much more often than the graph says: walls end soon, the building stays compact. */
const CORNER_PULL = 20;

export interface Rules {
  cfg: BuildingConfig;
  tileset: Tileset;
  graph: LayerGraph;
  defs: Map<string, TileDef>;
  starts: TileConf[];
  close: ClosePhase;
}

export interface Kit extends Rules {
  /** To close: corners first. */
  strict: Rules;
  /** To close, yards allowed to stop on open ground: a fence still closes. */
  looseYard: Rules;
  /** To close, yards and fences allowed to stop on open ground (also what growth is checked against). */
  loose: Rules;
  /** The layers that grow as blocks (blocks.ts): the kept tile, the shapes, the signed corner. */
  blocks: Map<string, { cell: string; shapes: ReturnType<typeof shapesOf>; signs: ReturnType<typeof shapesOf> }>;
  /** The parts that are no blocks (a garden): one tile a step. */
  singles: string[];
  /** Units a block part holds at most: the next one starts a new block. */
  units?: number;
  /** A new building starts with a court and a gate, its home behind: the layer of that home. */
  home?: string;
  /** Free cells between two blocks: the yard is laid out in slots (yard.ts). */
  gap?: number;
  /** The tile of the paths, when the parts stand apart. */
  lane?: string;
}

const kits = new WeakMap<BuildingConfig, Kit | null>();

/** The config compiled once. Null: no start tile or no close phase. */
export function kitOf(config: BuildingConfig): Kit | null {
  let kit = kits.get(config);
  if (kit !== undefined) return kit;
  const cfg = normalizeConfig(structuredClone(config));
  const laneTile = [...cfg.listFaceKey].find((t) => tileLayer(t) === LANE);
  if (laneTile) {
    const part = (label: string) => isHouse(label.split("_")[0]) ? label.split("_")[0] : "";
    cfg.faceLinks = cfg.faceLinks.filter(([a, b]) => !part(a) || !part(b) || part(a) === part(b));
  }
  const close = cfg.phases.find((p): p is ClosePhase => p.kind === "close");
  const starts = expandRotations(cfg.startTileOptions);
  kit = null;
  if (close && starts.length) {
    const defs = new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t]));
    const rulesOf = (c: BuildingConfig): Rules => {
      const tileset = new Tileset(c, [ALL_X, ...starts.map((s) => s.face)]);
      return { cfg: c, tileset, graph: new LayerGraph(c), defs, starts: starts.map((s) => tileset.withFaceId(s)), close };
    };
    const pulled = { ...cfg, listFaceKey: cfg.listFaceKey.map((t) => t.name?.endsWith("Corner") ? { ...t, weight: t.weight * CORNER_PULL } : t) };
    const open = (layers: string[]) => rulesOf({ ...pulled, faceLinks: [...cfg.faceLinks, ...layers.flatMap((l): [string, string][] => [["X", `${l}_r`], ["X", `${l}_l`]])] });
    const layered = (l: string) => cfg.listFaceKey.filter((t) => tileLayer(t) === l);
    const blocks: Kit["blocks"] = new Map();
    for (const t of cfg.listFaceKey) {
      const layer = tileLayer(t).replace(new RegExp(`${SIGN}$`), "");
      if (!tileLayer(t).endsWith(SIGN) || blocks.has(layer)) continue;
      const own = layered(layer), lone = own.find((t) => t.face.every((f) => f?.includes("_out")));
      if (lone) blocks.set(layer, { cell: lone.name!, shapes: shapesOf(own.filter((t) => t !== lone)), signs: shapesOf(layered(layer + SIGN)) });
    }
    const singles = [...new Set(cfg.listFaceKey.map((t) => tileLayer(t)))].filter((l) => isHouse(l) && l !== "H" && !blocks.has(l));
    kit = { blocks, singles, lane: laneTile?.name, home: cfg.yardStart ? tileLayer(cfg.startTileOptions[0]) : undefined, units: cfg.blockUnits, gap: laneTile ? cfg.blockGap : undefined, ...rulesOf(cfg), strict: rulesOf(pulled), looseYard: open([OPEN_ENDS[0]]), loose: open(OPEN_ENDS) };
  }
  kits.set(config, kit);
  return kit;
}

/** A tile kept or drawn: its place, its tile and its turn. */
export interface Tile {
  x: number;
  y: number;
  name: string;
  turn: number;
}

export const mix = (...n: number[]) => n.reduce((h, v) => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 13), 0x2545f491) | 0;

/** The ground of a call: what may not be used. */
export interface Ground {
  isBlocked: (x: number, y: number) => boolean;
  walls: [number, number][];
  /** A road beside (x, y) or across its corner: no house wall there when it can be helped. Absent: no road. */
  verge?: (x: number, y: number) => boolean;
  /** Where the first home may go. */
  behind?: (x: number, y: number) => boolean;
}

export function groundOf(ask: GrowAsk): Ground {
  const blocked = new Set(ask.blocked), r = ask.reach;
  const isBlocked = (x: number, y: number) => Math.abs(x) > r || Math.abs(y) > r || blocked.has(`${x},${y}`);
  const walls: [number, number][] = [];
  for (let x = -r - 1; x <= r + 1; x++) for (let y = -r - 1; y <= r + 1; y++) if (isBlocked(x, y)) walls.push([x, y]);
  return { isBlocked, walls };
}

/** `walls`: the blocked places and those just out of reach, put down first so that no tile opens onto one. */
export function context(kit: Rules, ground: Ground, random: () => number): GenContext {
  const { cfg, tileset, graph } = kit;
  const grid = new Grid(tileset, ground.isBlocked, { x: 0, y: 0 }, tileset.idOf(ALL_X)!);
  for (const [x, y] of ground.walls) if (x || y) grid.create(x, y);
  return new GenContext(cfg, tileset, grid, new Solver(tileset, grid), new Frontier(), graph, random);
}

/** The grid as it was after `tiles` grew: each one placed again. A tile the config no longer has is left out. */
export function restore(kit: Rules, tiles: readonly Tile[], ground: Ground, random: () => number): GenContext {
  const ctx = context(kit, ground, random);
  for (const t of tiles) {
    const def = kit.defs.get(t.name);
    if (!def) continue;
    const conf = expandRotations([def])[t.turn & 3];
    const faceId = kit.tileset.idOf(conf.face);
    if (faceId === undefined) continue;
    const cell = ctx.grid.get(t.x, t.y) ?? ctx.grid.create(t.x, t.y);
    if (!cell.configured) ctx.place(cell, [{ ...conf, faceId }], null, "Start", { phase: 0, step: 0 });
  }
  return ctx;
}

/** A placed tile that shows something: not an empty (X) one, not a blocked place. */
export const real = (c: Cell) => c.configured && !c.blocked && !!c.conf?.t && tileLayer(c.conf.t) !== "X";
export const tileOf = (c: Cell): Tile => ({ x: c.x, y: c.y, name: c.conf!.t!.name!, turn: c.conf!.r });
export const at = (t: { x: number; y: number }) => `${t.x},${t.y}`;

export type Unit = GrowAsk["units"][number];

export const layerOfTile = (kit: Kit, t: Tile) => tileLayer(kit.defs.get(t.name)!);
/** The layers placed one chosen cell at a time (the court, the houses round it); the others grow as the graph draws them. */
/** Every layer but the court, the fence and the open ground is a part of the house: rooms, wings, workshops. */
export const isHouse = (layer = "") => !["", "FP", "F", "X", "0", "worker", "path"].includes(layer) && !layer.endsWith(SIGN);
/**
 * A graph with a tile on this layer keeps its parts apart: two parts of different layers never touch (their links are
 * left out), and the close lays a path between them and from each block to the court.
 */
const LANE = "path";
/** A worker is one tile: an order places exactly one, against the building or its yard; the close never adds one. */
export const WORKER = "worker";
export const YARD = "FP";
export const YARD_TILE = "YardIn";
/** The tile that only decorates: the trees round a building. */
export const PROP = "Prop";

export const AROUND: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The places within `r` tiles of one of `tiles` that none of them holds. */
export function near(tiles: readonly Tile[], r: number): [number, number][] {
  const had = new Set(tiles.map(at)), out = new Map<string, [number, number]>();
  for (const t of tiles) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        const k = `${t.x + dx},${t.y + dy}`;
        if (!had.has(k)) out.set(k, [t.x + dx, t.y + dy]);
      }
    }
  }
  return [...out.values()];
}

/** A tile shows something of its own: the variant its place picks has a picture. */
export const shows = (kit: Kit, name: string, x: number, y: number, seed: number) => {
  const def = kit.defs.get(name)!;
  return !!def.variants?.[pickVariantIndex(def, { seed, x, y })]?.assets.some((a) => a.key);
};
