/**
 * Growing buildings (game/growTypes.ts): what was grown is kept, what closes it is thrown away.
 *
 *   for each unit: a fresh grid gets the grown tiles back through the solver -> one grow phase -> the new tiles are kept
 *                  only if a copy of the building can still be closed (else another draw)
 *   then: the config's close phase on a copy -> `closed`, the tiles to draw ON TOP of `grown`
 *
 * A grown tile is never changed, not even by a repair of the close, so `closed` only adds tiles. Empty (X) tiles
 * are never kept: an empty place stays free for the next growth. The draws depend on the seed and the number of
 * the unit only: two orders give the same building as one. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growTypes.ts";
import { createRng } from "../../../core/rng.ts";
import { pickVariantIndex } from "../assets/pick.ts";
import { tileLayer } from "../config/model.ts";
import { LayerGraph } from "../config/layerGraph.ts";
import { normalizeConfig } from "../config/normalize.ts";
import type { BuildingConfig, ClosePhase, GrowPhase, TileDef } from "../types.ts";
import { runClosePhase } from "../generate/closePhase.ts";
import { GenContext } from "../generate/context.ts";
import { ALL_X, expandRotations } from "../generate/faces.ts";
import { Frontier } from "../generate/frontier.ts";
import { type Cell, Grid } from "../generate/grid.ts";
import { runGrowPhase } from "../generate/growPhase.ts";
import { Solver } from "../generate/solver.ts";
import { denseGrow } from "./dense.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "./wayPieces.ts";
import { researchGrow } from "./research.ts";
import { familyOf } from "./siteFamilies.ts";
import { shrink } from "./shrink.ts";
import { blockMoves, blocksOf, drawBlocks, shapesOf, SIGN, type Spot } from "./blocks.ts";
import { type TileConf, Tileset } from "../generate/tileset.ts";
import { type Yard, yardBlocks, yardCourt, yardFence, yardFill, yardFree, yardGroves, yardKeeps, yardPaths, yardWorker } from "./yard.ts";

/** Draws tried for a unit (and for the start tile) before giving up. */
const UNIT_TRIES = 6;
/** Close seeds tried for the shown building; the best one wins. */
const CLOSE_TRIES = 7;
/** Layers whose run may stop on open ground, when the building cannot be closed otherwise: yards and fences, never walls. */
const OPEN_ENDS = ["FP", "F"];
/** A close turns a corner this much more often than the graph says: walls end soon, the building stays compact. */
const CORNER_PULL = 20;

interface Rules {
  cfg: BuildingConfig;
  tileset: Tileset;
  graph: LayerGraph;
  defs: Map<string, TileDef>;
  starts: TileConf[];
  close: ClosePhase;
}

interface Kit extends Rules {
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
function kitOf(config: BuildingConfig): Kit | null {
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
    const tileset = new Tileset(cfg, [ALL_X, ...starts.map((c) => c.face)]);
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
interface Tile {
  x: number;
  y: number;
  name: string;
  turn: number;
}

const mix = (...n: number[]) => n.reduce((h, v) => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 13), 0x2545f491) | 0;

/** The ground of a call: what may not be used. */
interface Ground {
  isBlocked: (x: number, y: number) => boolean;
  walls: [number, number][];
  /** A road beside (x, y) or across its corner: no house wall there when it can be helped. Absent: no road. */
  verge?: (x: number, y: number) => boolean;
  /** Where the first home may go. */
  behind?: (x: number, y: number) => boolean;
}

function groundOf(ask: GrowAsk): Ground {
  const blocked = new Set(ask.blocked), r = ask.reach;
  const isBlocked = (x: number, y: number) => Math.abs(x) > r || Math.abs(y) > r || blocked.has(`${x},${y}`);
  const walls: [number, number][] = [];
  for (let x = -r - 1; x <= r + 1; x++) for (let y = -r - 1; y <= r + 1; y++) if (isBlocked(x, y)) walls.push([x, y]);
  return { isBlocked, walls };
}

/** `walls`: the blocked places and those just out of reach, put down first so that no tile opens onto one. */
function context(kit: Rules, ground: Ground, random: () => number): GenContext {
  const { cfg, tileset, graph } = kit;
  const grid = new Grid(tileset, ground.isBlocked, { x: 0, y: 0 }, tileset.idOf(ALL_X)!);
  for (const [x, y] of ground.walls) if (x || y) grid.create(x, y);
  return new GenContext(cfg, tileset, grid, new Solver(tileset, grid), new Frontier(), graph, random);
}

/** The grid as it was after `tiles` grew: each one placed again. A tile the config no longer has is left out. */
function restore(kit: Rules, tiles: readonly Tile[], ground: Ground, random: () => number): GenContext {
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
const real = (c: Cell) => c.configured && !c.blocked && !!c.conf?.t && tileLayer(c.conf.t) !== "X";
const tileOf = (c: Cell): Tile => ({ x: c.x, y: c.y, name: c.conf!.t!.name!, turn: c.conf!.r });
const at = (t: { x: number; y: number }) => `${t.x},${t.y}`;

interface Closed {
  tiles: Tile[];
  unresolved: number;
}

/** Closes a copy of the grown tiles: the new tiles only. `drawnAfter`: the layers the close never lays itself. */
function closeOnce(kit: Rules, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  const blockLayers = new Set([...kit.defs.values()].map((d) => tileLayer(d)).filter((l) => l.endsWith(SIGN)).flatMap((l) => [l, l.slice(0, -SIGN.length)]));
  const drawnAfter = (layer: string) => blockLayers.has(layer);
  const ctx = restore(kit, grown, ground, createRng(seed));
  // "Start" tiles are never removed by a repair: what was grown stays as it is.
  runClosePhase(ctx, kit.close, 0);
  const had = new Set(grown.map(at));
  const tiles = [...ctx.grid.cells.values()].filter((c) => real(c) && !had.has(at(c)) && tileLayer(c.conf!.t!) !== WORKER && !drawnAfter(tileLayer(c.conf!.t!))).map(tileOf);
  return { tiles, unresolved: ctx.frontier.size };
}

/** The best of a few closes: whole walls and fences first, open ends only when nothing else closes. */
function closeBest(kit: Kit, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  let best: Closed | null = null, bestBy = 0;
  const byRoad = (c: Closed) => ground.verge ? c.tiles.filter((t) => isHouse(layerOfTile(kit, t)) && ground.verge!(t.x, t.y)).length : 0;
  for (let i = 0; i < CLOSE_TRIES; i++) {
    // strict draws first; if none was whole, open yard ends, then open fence ends too
    const c = closeOnce(i < 3 || !best!.unresolved ? kit.strict : i < 5 ? kit.looseYard : kit.loose, grown, ground, mix(seed, grown.length, i));
    const by = byRoad(c);
    if (!best || c.unresolved < best.unresolved || (c.unresolved === best.unresolved && (by - bestBy || c.tiles.length - best.tiles.length) < 0)) best = c, bestBy = by;
    if (i >= 3 && !best.unresolved && !bestBy) break;
  }
  return best!;
}

const closable = (kit: Kit, grown: readonly Tile[], ground: Ground, seed: number) =>
  [0, 1].some((i) => !closeOnce(kit.loose, grown, ground, mix(seed, grown.length, i)).unresolved);

type Unit = GrowAsk["units"][number];

const layerOfTile = (kit: Kit, t: Tile) => tileLayer(kit.defs.get(t.name)!);
/** The layers placed one chosen cell at a time (the court, the houses round it); the others grow as the graph draws them. */
/** Every layer but the court, the fence and the open ground is a part of the house: rooms, wings, workshops. */
const isHouse = (layer = "") => !["", "FP", "F", "X", "0", "worker", "path"].includes(layer) && !layer.endsWith(SIGN);
/**
 * A graph with a tile on this layer keeps its parts apart: two parts of different layers never touch (their links are
 * left out), and the close lays a path between them and from each block to the court.
 */
const LANE = "path";
/** A worker is one tile: an order places exactly one, against the building or its yard; the close never adds one. */
const WORKER = "worker";
const YARD = "FP";
const YARD_TILE = "YardIn";
/** The tile that only decorates: the trees round a building. */
const PROP = "Prop";
/** The three-storey layers: they stand at the back, away from the camera. */
const TOWERS = ["H3", "H4"];
/** One free tile in this many beside the shown building carries a tree. */
const TREE_IN = 3;
/** Rooms side by side before the next house starts a tile further. */
const BLOCK = 4;
const AROUND: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The places within `r` tiles of one of `tiles` that none of them holds. */
function near(tiles: readonly Tile[], r: number): [number, number][] {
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

/**
 * How good a place is for the next tile. A yard packs itself against the yard there is, toward the camera (-x, -y);
 * houses line its sides and its back, and never fill it in. `fresh`: the place shows nothing yet, and this order
 * has not been seen so far.
 */
function worth(kit: Kit, tiles: readonly Tile[], layers: Map<string, string>, x: number, y: number, target: string, fresh: boolean): number {
  let yard4 = 0, yard8 = 0, house4 = 0;
  AROUND.forEach(([dx, dy], i) => {
    const l = layers.get(`${x + dx},${y + dy}`);
    if (!l) return;
    if (l === YARD) yard8++, i < 4 && yard4++;
    else if (i < 4 && isHouse(l)) house4++;
  });
  const seen = fresh ? 12 : 0;
  if (target === WORKER) return 3 * Math.min(yard4, 2) + yard8 + house4 - 0.5 * Math.hypot(x, y) + seen;
  if (target === YARD) {
    const yard = tiles.filter((t) => layers.get(at(t)) === YARD);
    // the middle of the court (of a new one: in front of the first door)
    const cx = yard.length ? yard.reduce((a, t) => a + t.x, 0) / yard.length : -2;
    const cy = yard.length ? yard.reduce((a, t) => a + t.y, 0) / yard.length : -2;
    return 4 * yard4 + 2 * (yard8 - yard4) + Math.min(house4, 1) - 1.2 * Math.hypot(x - cx, y - cy) + seen;
  }
  const court = yard4 >= 3 ? -10 : yard4 ? 6 : yard8 ? 2 : 0;
  // small houses with gaps between them, and none that stands before the court
  const big = Math.max(0, blockSize(layers, x, y) - BLOCK);
  let hides = 0;
  for (let n = 1; n <= 3; n++) {
    for (const k of [`${x + n},${y}`, `${x},${y + n}`, `${x + n},${y + n}`]) if (layers.get(k) === YARD) hides++;
  }
  // round the court, its back and its sides first: not strung out away from it
  // where parts stand apart, a path between them is no distance
  const away = yard8 || house4 || (kit.lane && near([{ x, y, name: "", turn: 0 }], 2).some(([a, b]) => layers.has(`${a},${b}`))) ? 0 : 4;
  const back = TOWERS.includes(target) ? 0.8 * Math.max(-3, Math.min(x + y, 3)) : 0;
  return back + court + 3 * Math.min(house4, 1) - 5 * big - away - Math.min(0.7 * hides, 4) - 0.3 * Math.hypot(x, y) + seen;
}

/** The tiles of the house block a room at (x, y) would belong to. */
function blockSize(layers: Map<string, string>, x: number, y: number): number {
  const block = new Set([`${x},${y}`]);
  for (const k of block) {
    const [a, b] = k.split(",").map(Number);
    for (const [dx, dy] of AROUND.slice(0, 4)) {
      const n = `${a + dx},${b + dy}`;
      if (isHouse(layers.get(n)) && block.size <= 2 * BLOCK) block.add(n);
    }
  }
  return block.size;
}

/** A tile shows something of its own: the variant its place picks has a picture. */
const shows = (kit: Kit, name: string, x: number, y: number, seed: number) => {
  const def = kit.defs.get(name)!;
  return !!def.variants?.[pickVariantIndex(def, { seed, x, y })]?.assets.some((a) => a.key);
};

/** One draw of a unit, a chosen cell at a time. */
function placeUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, shown: Set<string> | null, looks: number): Tile[] {
  const random = createRng(seed);
  const ctx = restore(kit.loose, grown, ground, random);
  const layers = new Map(grown.filter((t) => kit.defs.has(t.name)).map((t) => [at(t), layerOfTile(kit, t)]));
  const faces = kit.loose.tileset.facesOfLayer(unit.target);
  const tiles = [...grown], added: Tile[] = [];
  let seen = !shown;
  const steps = unit.target === WORKER ? 1 : unit.steps;
  // a house keeps off the road, and opens no side toward it; only when there is no other place does it touch
  const clear = (x: number, y: number, face: readonly (string | null)[]) =>
    !ground.verge!(x, y) && AROUND.slice(0, 4).every(([dx, dy]) => {
      const side = dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3;
      return !face[side] || face[side]!.includes("_out") || !ground.verge!(x + dx, y + dy) || layers.has(`${x + dx},${y + dy}`);
    });
  // a part whose lone tiles may touch grows side by side
  const pairs = kit.loose.cfg.faceLinks.some(([a, b]) => a === `${unit.target}_out` && b === a);
  const beside = (x: number, y: number) => pairs && added.length > 0 && AROUND.slice(0, 4).some(([dx, dy]) => added.at(-1)!.x === x + dx && added.at(-1)!.y === y + dy);
  for (let step = 0; step < steps; step++) {
    const yard = unit.target === YARD && [...layers.values()].includes(YARD);
    // a court is one piece; where it is walled in, another one is opened
    const open = near(tiles, unit.target === YARD ? 2 : 3)
      .filter(([x, y]) => !ground.isBlocked(x, y) && !ctx.grid.get(x, y)?.configured)
      .filter(([x, y]) => unit.target !== WORKER || AROUND.slice(0, 4).some(([dx, dy]) => layers.has(`${x + dx},${y + dy}`)))
      // nor on the only way between two blocks
      .filter(([x, y]) => unit.target !== WORKER || !kit.lane || new Set(AROUND.map(([dx, dy]) => layers.get(`${x + dx},${y + dy}`)).filter(isHouse)).size < 2)
      .filter(([x, y]) => !ground.behind || ground.behind(x, y))
      // the court takes the road side first
      .map(([x, y]) => ({ x, y, v: worth(kit, tiles, layers, x, y, unit.target, !seen && !shown!.has(`${x},${y}`)) + (beside(x, y) ? 40 : 0) + random() * (unit.target === YARD ? 1.5 : 4) + (unit.target === YARD && ground.verge?.(x, y) ? 8 : 0) }))
      .sort((a, b) => b.v - a.v);
    const byCourt = (p: { x: number; y: number }) => AROUND.slice(0, 4).some(([dx, dy]) => layers.get(`${p.x + dx},${p.y + dy}`) === YARD);
    const places = yard ? [...open.filter(byCourt), ...open.filter((p) => !byCourt(p))] : open;
    let placed: Tile | null = null;
    const keep = !!ground.verge && isHouse(unit.target);
    for (const [p, off] of [...keep ? places.map((p) => [p, true] as const) : [], ...places.map((p) => [p, false] as const)]) {
      const cell = ctx.grid.get(p.x, p.y) ?? ctx.grid.create(p.x, p.y);
      let confs = kit.loose.tileset.confsOf(ctx.solver.compatible(cell).clone().and(faces)).filter((c) => c.t && tileLayer(c.t) === unit.target);
      if (unit.target === YARD) confs = confs.filter((c) => c.t!.name === YARD_TILE);
      // a part of the building is seen: not a tile that draws nothing
      else confs = confs.filter((c) => shows(kit, c.t!.name!, p.x, p.y, looks));
      if (off) confs = confs.filter((c) => clear(p.x, p.y, c.face));
      if (confs.length && ctx.place(cell, confs, null, "Open-Target", { phase: 0, step })) {
        placed = tileOf(cell);
        break;
      }
    }
    if (!placed) break;
    seen ||= !shown!.has(at(placed));
    layers.set(at(placed), unit.target);
    tiles.push(placed);
    added.push(placed);
  }
  return added;
}

/** One draw of a unit as the graph grows: fences. */
function walkUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number): Tile[] {
  const phase: GrowPhase = { kind: "grow", count: 1, target: unit.target, bias: unit.bias, targetFirst: unit.targetFirst };
  const ctx = restore(kit.loose, grown, ground, createRng(seed));
  const added: Tile[] = [];
  const seen = new Set(grown.map(at));
  // one step at a time: an empty tile does not count
  for (let step = 0; step < unit.steps * 4 && added.length < unit.steps; step++) {
    if (!runGrowPhase(ctx, phase, 0).placed) {
      if (!ctx.frontier.size) break;
      continue;
    }
    for (const c of ctx.grid.cells.values()) {
      if (real(c) && !seen.has(at(c))) {
        seen.add(at(c));
        added.push(tileOf(c));
      }
    }
  }
  return added;
}

/** The tiles one unit of a block part adds: 2x2 to start, two more beside (blocks.ts). */
function growBlock(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, n: number, shown: Set<string> | null, yard: Yard | null): Tile[] {
  const random = createRng(mix(seed, n, 0));
  const layers = new Map(grown.filter((t) => kit.defs.has(t.name)).map((t) => [at(t), layerOfTile(kit, t)]));
  const own = new Set([...layers].filter(([, l]) => l === unit.target).map(([k]) => k));
  const taken = new Set(grown.map(at));
  const court = grown.filter((t) => layers.get(at(t)) === YARD);
  const middle = court.length ? { x: court.reduce((a, t) => a + t.x, 0) / court.length, y: court.reduce((a, t) => a + t.y, 0) / court.length } : { x: 0, y: 0 };
  const free = (x: number, y: number, block: ReadonlySet<string> | null) =>
    yard ? yardFree(yard, grown, x, y, block) : !ground.isBlocked(x, y) && !taken.has(`${x},${y}`) && AROUND.slice(0, 4).every(([dx, dy]) => {
      const l = layers.get(`${x + dx},${y + dy}`);
      return !isHouse(l) || l === unit.target;
    });
  const worth = (added: Spot[], block: ReadonlySet<string> | null) => {
    const cells = [...(block ?? [])].map((k) => k.split(",").map(Number)).concat(added.map((c) => [c.x, c.y]));
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    // full rectangles, not long ones; growing toward the back keeps the signed corner where it is
    const shape = 10 * cells.length / (w * h) - 2 * Math.max(0, Math.max(w, h) - 4) - 0.5 * Math.abs(w - h);
    const back = block ? (Math.min(...added.map((c) => c.x)) >= Math.min(...[...block].map((k) => +k.split(",")[0])) ? 2 : 0) + (Math.min(...added.map((c) => c.y)) >= Math.min(...[...block].map((k) => +k.split(",")[1])) ? 2 : 0) : 0;
    const cx = xs.reduce((a, v) => a + v, 0) / xs.length, cy = ys.reduce((a, v) => a + v, 0) / ys.length;
    const hides = added.filter((c) => [1, 2, 3].some((i) => layers.get(`${c.x + i},${c.y + i}`) === YARD)).length;
    const seen = shown && added.some((c) => !shown.has(`${c.x},${c.y}`)) ? 4 : 0;
    return (block ? shape + back : 0) - 0.8 * Math.hypot(cx - middle.x, cy - middle.y) - hides + 0.2 * (cx + cy) + seen + random() * 1.5;
  };
  const cell = kit.blocks.get(unit.target)!.cell;
  const most = kit.units ? 4 + 2 * (kit.units - 1) : undefined;
  const tiles = (move: Spot[]) => move.map((c) => ({ x: c.x, y: c.y, name: cell, turn: 0 }));
  // `steps`: so many times the tiles one growth gives (2x2 to start, then two)
  const added: Tile[] = [], mine = new Set(own);
  const roomFor = most && 4 + unit.steps * (most - 4) + 4 * (unit.steps - 1);
  /** The next move: beside a block of the part; only the first one of an order may start a new block. */
  const next = (now: Tile[]): Spot[] | undefined => {
    const first = !added.length, blocks = blocksOf(mine);
    const beside = (m: Spot[]) => blocks.find((b) => m.some((c) => AROUND.slice(0, 4).some(([dx, dy]) => b.has(`${c.x + dx},${c.y + dy}`))));
    if (yard) {
      // a free yard: beside its block when everybody keeps their way, else a new block where the ground is best
      const moves = blockMoves({ own: mine, free: (x, y, block) => yardFree(yard, now, x, y, block), worth, most: roomFor }, []).slice(0, UNIT_TRIES);
      return moves.find((m) => beside(m) && yardKeeps(yard, now, [...beside(m)!], m)) ?? (first ? yardBlocks(yard, grown, random)[0] : undefined);
    }
    const moves = blockMoves({ own: mine, free, worth, most: roomFor }, first ? near(grown, 4) : []).slice(0, UNIT_TRIES);
    return moves.find((m) => (first || beside(m)) && closable(kit, [...now, ...tiles(m)], ground, seed));
  };
  let want = 0;
  do {
    const move = next([...grown, ...added]);
    if (!move) break;
    want ||= move.length * unit.steps;
    added.push(...tiles(move));
    for (const c of move) mine.add(`${c.x},${c.y}`), taken.add(`${c.x},${c.y}`);
  } while (added.length < want);
  return added;
}

/** The shapes of the block parts, drawn over their kept tiles. `kept`: where the signs stood. */
function shaped(kit: Kit, grown: readonly Tile[], kept: ReadonlySet<string>): Tile[] {
  const known = grown.filter((t) => kit.defs.has(t.name));
  const parts = new Set(known.filter((t) => isHouse(layerOfTile(kit, t))).map(at));
  return [...kit.blocks].flatMap(([layer, b]) => drawBlocks(new Set(known.filter((t) => layerOfTile(kit, t) === layer).map(at)), b.shapes, b.signs, kept, parts));
}

/** A unit of yard or one worker in a free yard. */
function growPlanned(kit: Kit, grown: readonly Tile[], unit: Unit, seed: number, n: number, yard: Yard): Tile[] {
  const random = createRng(mix(seed, n, 0));
  if (unit.target === YARD) return yardCourt(yard, grown, unit.steps, random).map((c) => ({ ...c, name: YARD_TILE, turn: Math.floor(random() * 4) }));
  const names = [...kit.defs].filter(([, d]) => tileLayer(d) === unit.target).map(([name]) => name);
  if (!names.length) return [];
  const drawn = (place: Spot) => {
    const own = names.filter((name) => shows(kit, name, place.x, place.y, seed));
    const from = own.length ? own : names;
    return { x: place.x, y: place.y, name: from[Math.floor(random() * from.length)], turn: Math.floor(random() * 4) };
  };
  if (unit.target === WORKER) {
    const place = yardWorker(yard, grown, random);
    return place ? [drawn(place)] : [];
  }
  // a part that is no block: its tiles side by side, apart from the other parts
  const row = Array.from({ length: unit.steps }, (_, i) => i);
  return (yardBlocks(yard, grown, random, [row.map((i) => [i, 0]), row.map((i) => [0, i])])[0] ?? []).map(drawn);
}

/**
 * The tiles one unit adds to `grown` (none: no room for it). `shown`: the places that show something now; a draw
 * with a tile elsewhere is preferred, so the order is seen.
 */
function growUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, n: number, shown: Set<string> | null, yard: Yard | null): Tile[] {
  if (kit.blocks.has(unit.target)) return growBlock(kit, grown, unit, ground, seed, n, shown, yard);
  if (yard && (unit.target === YARD || unit.target === WORKER || kit.singles.includes(unit.target))) return growPlanned(kit, grown, unit, seed, n, yard);
  const chosen = unit.target === YARD ? kit.defs.has(YARD_TILE) : unit.target === WORKER || isHouse(unit.target);
  const steps = unit.target === WORKER ? 1 : unit.steps;
  // what the order pays for: a tile of its own layer, with its own picture (the court is furnished by layoutOf)
  const aimed = (tiles: Tile[]) => tiles.filter((t) => layerOfTile(kit, t) === unit.target && (unit.target === YARD || shows(kit, t.name, t.x, t.y, seed))).length;
  const outside = (tiles: Tile[]) => Number(!!shown && tiles.some((t) => !shown.has(at(t))));
  let best: Tile[] = [];
  for (let attempt = 0; attempt < UNIT_TRIES; attempt++) {
    const draw = mix(seed, n, attempt);
    const added = chosen ? placeUnit(kit, grown, unit, ground, draw, shown, seed) : walkUnit(kit, grown, unit, ground, draw);
    const better = (tiles: Tile[]) =>
      aimed(tiles) > 0 && (outside(tiles) - outside(best) || aimed(tiles) - aimed(best) || tiles.length - best.length) > 0;
    // the longest beginning of the draw that can still be closed
    for (let n = added.length; n > 0 && better(added.slice(0, n)); n--) {
      if (!closable(kit, [...grown, ...added.slice(0, n)], ground, seed)) continue;
      best = added.slice(0, n);
      break;
    }
    // nothing new to show after a few draws: there is no such room
    if (aimed(best) >= Math.ceil(steps / 2) && best.length >= steps && (!shown || outside(best) || attempt >= 2)) break;
  }
  return best;
}

/**
 * The paths: between two blocks of different parts, and from each block to the court (or the start), round what was
 * grown. Cells to lay the path tile on; what the close had put there goes.
 */
function lanes(kit: Kit, grown: readonly Tile[], closed: readonly Tile[], ground: Ground): Tile[] {
  const layers = new Map([...closed, ...grown].filter((t) => kit.defs.has(t.name)).map((t) => [at(t), layerOfTile(kit, t)]));
  const kept = new Set(grown.map(at));
  const solid = (k: string) => isHouse(layers.get(k)) || layers.get(k) === WORKER;
  const beside = (x: number, y: number, n: number) => AROUND.slice(0, n).map(([dx, dy]) => `${x + dx},${y + dy}`);
  // the blocks: tiles of one part side by side
  const block = new Map<string, number>();
  let blocks = 0;
  for (const [k, layer] of layers) {
    if (!isHouse(layer) || block.has(k)) continue;
    const run = [k];
    block.set(k, blocks);
    for (const c of run) {
      const [x, y] = c.split(",").map(Number);
      for (const n of beside(x, y, 4)) if (layers.get(n) === layer && !block.has(n)) block.set(n, blocks), run.push(n);
    }
    blocks++;
  }
  const cells = new Map(near([...grown, ...closed], 2).map((c) => [`${c[0]},${c[1]}`, c]));
  for (const t of closed) cells.set(at(t), [t.x, t.y]);
  for (const t of grown) if (layers.get(at(t)) === YARD) cells.set(at(t), [t.x, t.y]);
  const open = (k: string) => {
    const c = cells.get(k);
    return !!c && !solid(k) && !ground.isBlocked(c[0], c[1]);
  };
  // the way from every open cell to the court
  const from = new Map<string, string | null>();
  const court = grown.filter((t) => layers.get(at(t)) === YARD).map(at);
  const goals = court.length ? court : beside(0, 0, 4).filter(open);
  for (const k of goals) from.set(k, null);
  for (const k of from.keys()) {
    const [x, y] = k.split(",").map(Number);
    for (const n of beside(x, y, 4)) if (open(n) && !from.has(n)) from.set(n, k);
  }
  const path = new Set<string>();
  for (const [k, [x, y]] of cells) if (open(k) && new Set(beside(x, y, 8).flatMap((n) => block.get(n) ?? [])).size > 1) path.add(k);
  const linked = new Set<number>();
  // nearest first: the order `from` was filled in
  for (const k of from.keys()) {
    const [x, y] = k.split(",").map(Number);
    for (const n of beside(x, y, 4)) {
      const b = block.get(n);
      if (b === undefined || linked.has(b)) continue;
      linked.add(b);
      for (let c: string | null = k; c; c = from.get(c)!) path.add(c);
    }
  }
  return [...path].filter((k) => !kept.has(k)).map((k) => ({ x: cells.get(k)![0], y: cells.get(k)![1], name: kit.lane!, turn: 0 }));
}

/** Trees and bushes beside the shown building, gone when something is built there. */
function trees(shown: readonly Tile[], ground: Ground, seed: number): Tile[] {
  return near(shown, 1)
    .filter(([x, y]) => !ground.isBlocked(x, y) && (mix(seed, x, y) >>> 7) % TREE_IN === 0)
    .map(([x, y]) => ({ x, y, name: PROP, turn: (mix(seed, y, x) >>> 5) & 3 }));
}

/** N, E, S, W: the sides of a tile, as faces are listed. */
const WAYS: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * A new building that starts with its court, the home behind it, the gate on the side of the road that touches the
 * placed footprint, else toward the camera. First a court 3 by 2 with the house of the config behind, its door on the court;
 * with less room, 2 by 2 and a house as it comes, behind or beside. Null: no room any way (it then starts as a house).
 * Kept order: the start tile, the one beside it on the front row, the one behind it, the others; then the home.
 */
function courtStart(kit: Kit, ground: Ground, roads: ReadonlySet<string>, footprint: readonly string[], seed: number): { grown: Tile[]; gate: number } | null {
  if (!kit.home || !kit.defs.has(YARD_TILE)) return null;
  const camera = (mix(seed, 3, 3) >>> 4) & 1 ? [3, 0] : [0, 3];
  // the sides of the placed footprint a road runs along: the longest first, then the camera's
  const placed = (footprint.length ? footprint : ["0,0"]).map((k) => k.split(",").map(Number)), held = new Set(placed.map((c) => c.join()));
  const along = (d: number) => placed.filter(([x, y]) => !held.has(`${x + WAYS[d][0]},${y + WAYS[d][1]}`) && roads.has(`${x + WAYS[d][0]},${y + WAYS[d][1]}`)).length;
  const gates = [...camera, 1, 2].sort((a, b) => along(b) - along(a));
  for (const wide of [true, false]) {
    for (const d of gates) {
      const [fx, fy] = WAYS[d];
      // the court's front is the edge of the footprint on that side, so that it reaches the road
      const front = Math.max(...placed.map(([x, y]) => x * fx + y * fy));
      const [ox, oy] = placed.filter(([x, y]) => x * fx + y * fy === front).sort((a, b) => a[0] + a[1] - b[0] - b[1])[0];
      // to the side: away from the camera first
      for (const s of d === 0 || d === 2 ? [1, 3] : [2, 0]) {
        const [sx, sy] = WAYS[s];
        const cells = [[0, 0], [sx, sy], [-fx, -fy], [sx - fx, sy - fy], ...wide ? [[-sx, -sy], [-sx - fx, -sy - fy]] : []];
        const court = cells.map(([x, y]) => ({ x: ox + x, y: oy + y, name: YARD_TILE, turn: 0 }));
        if (court.some((t) => ground.isBlocked(t.x, t.y))) continue;
        if (wide) {
          const home = doorHouse(kit, court, ground, { x: ox - 2 * fx, y: oy - 2 * fy }, d, seed);
          if (home) return { grown: [...court, home], gate: d };
          continue;
        }
        const deep = (x: number, y: number) => -((x - ox) * fx + (y - oy) * fy), aside = (x: number, y: number) => (x - ox) * sx + (y - oy) * sy;
        for (const behind of [(x: number, y: number) => deep(x, y) >= 2 && aside(x, y) >= 0 && aside(x, y) <= 1, (x: number, y: number) => deep(x, y) >= 0 && aside(x, y) >= 2]) {
          const home = growUnit(kit, court, { target: kit.home, bias: "reach", targetFirst: true, steps: 1 }, { ...ground, behind }, seed, -2, null, null);
          if (home.length) return { grown: [...court, ...home], gate: d };
        }
      }
    }
  }
  return null;
}

/** The house placed until now (the start tile of the config) at `at_`, its door on the court. Null: it does not close there. */
function doorHouse(kit: Kit, court: readonly Tile[], ground: Ground, at_: Spot, door: number, seed: number): Tile | null {
  if (ground.isBlocked(at_.x, at_.y)) return null;
  for (const start of kit.starts) {
    const def = start.t!, side = def.face.findIndex((f) => f?.includes("outD"));
    if (side < 0 || (side + start.r) % 4 !== door) continue;
    const home = { x: at_.x, y: at_.y, name: def.name!, turn: start.r };
    if (closable(kit, [...court, home], ground, seed)) return home;
  }
  return null;
}

/** The fence and gate along the front of a start court, drawn over it while nothing is grown before it. */
function frontage(kit: Kit, grown: readonly Tile[]): { tiles: Tile[]; gate: number } | null {
  const [a, b, c] = grown;
  if (!kit.home || !c || [a, b, c].some((t) => t.name !== YARD_TILE) || Math.abs(c.x - a.x) + Math.abs(c.y - a.y) !== 1) return null;
  const gate = WAYS.findIndex(([x, y]) => x === a.x - c.x && y === a.y - c.y);
  const fence = (name: string) => [...kit.defs.values()].find((t) => t.name === name);
  const had = new Set(grown.map(at));
  const tiles = [[a, "FenceGate"], [b, "FenceWall"]] as const;
  return {
    gate,
    tiles: tiles.flatMap(([t, name]) => fence(name) && !had.has(`${t.x + WAYS[gate][0]},${t.y + WAYS[gate][1]}`) ? [{ x: t.x, y: t.y, name, turn: (gate + 2) % 4 }] : []),
  };
}

/**
 * A free piece of way (wayPieces.ts) of a yard with paths: all its tiles are kept, the ways as path tiles, the little
 * square as a paved court or, planted, as bushes. None where there is no room.
 */
function waysPiece(kit: Kit, grown: readonly Tile[], ask: GrowAsk, ground: Ground, unit: Unit, n: number): Tile[] {
  if (!kit.lane) return [];
  const taken = new Map(grown.map((t) => [at(t), t.name]));
  const roads = new Set(ask.roads), shut = ask.from?.closed ?? [];
  const ways = new Set([...shut.filter((c) => ask.from!.names[c[2]] === kit.lane).map(([x, y]) => `${x},${y}`), ...[...taken].filter(([, name]) => name === kit.lane).map(([k]) => k)]
    .filter((k) => !taken.has(k) || taken.get(k) === kit.lane));
  const houses = new Set(grown.filter((t) => kit.defs.has(t.name) && isHouse(layerOfTile(kit, t))).map(at));
  const xy = (k: string) => k.split(",").map(Number) as [number, number];
  const open = (k: string) => k !== "0,0" && !taken.has(k) && !roads.has(k) && !ground.isBlocked(...xy(k));
  const found = findPiece(unit.way!, {
    ways,
    along: (k) => !taken.has(k),
    // a square never stands before a front
    open: (k) => open(k) && (unit.way === "plaza" ? !houses.has(`${xy(k)[0]},${xy(k)[1] + 1}`) : !ways.has(k)),
    worth: (p) => {
      const c = middleOf([...p.strip, ...p.side]), [behind, ahead] = flanks(p);
      const built = (l: string[]) => l.filter((k) => [k, ...nextTo(k)].some((m) => houses.has(m))).length;
      const near = freshOf(p).some((k) => nextTo(k).some((m) => taken.get(m) === kit.lane && !p.stretch.includes(m)));
      const fresh = freshOf(p).filter((k) => !ways.has(k)).length;
      return (unit.way === "plaza" ? 1.2 * built(behind) - 0.6 * built(ahead) + 0.8 * fresh : p.side.length) - (near ? 3 : 0) - 0.15 * Math.hypot(c.x, c.y);
    },
  }, unit.group ?? 1, (...m) => (mix(ask.seed, n, ...m) >>> 0) / 0x100000000);
  if (!found) return [];
  const tile = (name: string) => (k: string): Tile => ({ x: xy(k)[0], y: xy(k)[1], name, turn: 0 });
  const strip = found.planted && kit.defs.has(PROP) ? PROP : kit.defs.has(YARD_TILE) ? YARD_TILE : kit.lane;
  return [...found.strip.map(tile(strip)), ...[...found.stretch, ...found.side, ...found.link].map(tile(kit.lane))];
}

export function grow(config: BuildingConfig, ask: GrowAsk): GrowAnswer {
  if (ask.undo) return shrink(config, ask);
  // the research buildings and the homes about a court are laid out by their own rules (research.ts)
  const site = familyOf(config);
  if (site) return researchGrow(site.age, ask, site.family);
  const kit = kitOf(config);
  if (!kit) return { ok: false, why: "config" };
  const roads = new Set(kit.home ? ask.roads ?? [] : []);
  // the lane before the door is free ground, but for a building that starts with its court: its gate is its own
  const ground = groundOf(kit.home && !ask.from ? ask : { ...ask, blocked: [...ask.blocked, ...ask.lane ?? []] });
  // one dense body with its forecourt (dense.ts)
  if (kit.gap === 0) return denseGrow(kit, ask, ground.isBlocked);
  if (roads.size) ground.verge = (x, y) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => roads.has(`${x + i},${y + j}`)));
  const names: string[] = ask.from ? [...ask.from.names] : [...kit.defs.keys()];
  let grown: Tile[] = ask.from ? ask.from.grown.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn })) : [];
  const court = ask.from ? null : courtStart(kit, ground, roads, ask.footprint ?? [], ask.seed);
  if (court) grown = court.grown;
  if (!ask.from && !court) {
    // the lane counts for a building that starts as a house
    const ground2 = groundOf({ ...ask, blocked: [...ask.blocked, ...ask.lane ?? []] });
    for (let attempt = 0; attempt < UNIT_TRIES * 2 && !grown.length; attempt++) {
      const ctx = context(kit, ground2, createRng(mix(ask.seed, -1, attempt)));
      const main = ctx.grid.create(0, 0);
      const fits = ctx.solver.compatible(main), starts = kit.starts.filter((c) => c.faceId >= kit.tileset.realCount || fits.has(c.faceId));
      // the door toward the camera: the two front sides of the tile (the tile's door is south at turn 0)
      const front = attempt < UNIT_TRIES ? starts.filter((c) => c.r === 1 || c.r === 2) : starts;
      if (ctx.place(main, front, null, "Start", { phase: 0, step: 0 }) && closable(kit, [tileOf(main)], ground2, ask.seed)) grown = [tileOf(main)];
    }
    if (!grown.length) return { ok: false, why: "no_room" };
  }

  const encode = (t: Tile): GrowCell => {
    let i = names.indexOf(t.name);
    if (i < 0) i = names.push(t.name) - 1;
    const def = kit.defs.get(t.name);
    return [t.x, t.y, i, t.turn, def ? pickVariantIndex(def, { seed: ask.seed, x: t.x, y: t.y }) : -1];
  };
  const kept: GrowCell[] = ask.from ? [...ask.from.grown] : grown.map(encode);
  const steps: { cell: GrowCell; unit: number }[] = [];
  // a yard built up freely (yard.ts): what may be done is judged from what stands now
  const yard: Yard | null = kit.gap !== undefined
    ? { gap: kit.gap, isBlocked: ground.isBlocked, reach: ask.reach, seed: ask.seed, layerOf: (t) => kit.defs.has(t.name) ? layerOfTile(kit, t) : "", parts: new Set([...kit.blocks.keys(), ...kit.singles]) }
    : null;
  const done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  // a tree or a path is no reason to build elsewhere
  const covered = ask.from?.closed?.filter((c) => names[c[2]] !== PROP && names[c[2]] !== kit.lane).map(([x, y]) => `${x},${y}`);
  ask.units.forEach((unit, i) => {
    const shown = covered ? new Set([...grown.map(at), ...covered]) : null;
    const added = unit.way ? waysPiece(kit, grown, ask, ground, unit, done + i) : growUnit(kit, grown, unit, ground, ask.seed, done + i, shown, yard);
    grown = [...grown, ...added];
    for (const t of added) {
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.from && ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // a free yard is not closed by the solver: its paths, its trees and the shapes of its blocks
  const closed = yard ? { tiles: [], unresolved: 0 } : closeBest(kit, grown, ground, ask.seed);
  const paths = yard ? yardPaths(yard, grown).map((t) => ({ ...t, name: kit.lane! })) : kit.lane ? lanes(kit, grown, closed.tiles, ground) : [];
  const groves = yard && kit.defs.has(YARD_TILE)
    ? yardGroves(yard, grown, paths, ask.seed).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.x, c.y) >>> 3) & 3 }))
    : [];
  const fill = yard && kit.defs.has(YARD_TILE)
    ? yardFill(yard, grown, [...paths, ...groves]).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.y, c.x) >>> 3) & 3 }))
    : [];
  // a graph with a fence: round the free yard, its ground taken in and its gates on the ways and the road
  const ring = yard && kit.defs.has("FenceWall") ? yardFence(yard, grown, [...groves, ...fill], paths, (x, y) => !!ask.roads?.includes(`${x},${y}`)) : null;
  const fenced = new Set((ring?.fence ?? []).map(at));
  const trod = [
    ...[...paths, ...groves, ...fill].filter((t) => !fenced.has(at(t))),
    ...(ring?.ground ?? []).map((c) => ({ ...c, name: YARD_TILE, turn: (mix(ask.seed, c.y, c.x) >>> 3) & 3 })),
    ...ring?.fence ?? [],
  ];
  const onPath = new Set(trod.map(at));
  const shownNow = [...closed.tiles.filter((t) => !onPath.has(at(t))), ...trod];
  const front = frontage(kit, grown);
  // the lane before the gate is kept free by the rules: a tree there would refuse the start of a new building
  const [gx, gy] = front ? WAYS[front.gate] : [0, 0], inLane = (x: number, y: number) => x * gx + y * gy > 0 && !(x * gy) && !(y * gx);
  const around = (kit.defs.has(PROP) ? trees([...grown, ...shownNow], ground, ask.seed) : []).filter((t) => !inLane(t.x, t.y));
  const signed = new Set((ask.from?.closed ?? []).filter((c) => names[c[2]] && kit.defs.get(names[c[2]]) && tileLayer(kit.defs.get(names[c[2]])!).endsWith(SIGN)).map(([x, y]) => `${x},${y}`));
  return { ok: true, names, grown: kept, closed: [...shownNow, ...around, ...shaped(kit, grown, signed), ...front?.tiles ?? []].map(encode), steps, unresolved: closed.unresolved, ...(!ask.from && front ? { gate: front.gate } : {}) };
}
