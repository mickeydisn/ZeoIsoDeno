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
import { type TileConf, Tileset } from "../generate/tileset.ts";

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
}

const kits = new WeakMap<BuildingConfig, Kit | null>();

/** The config compiled once. Null: no start tile or no close phase. */
function kitOf(config: BuildingConfig): Kit | null {
  let kit = kits.get(config);
  if (kit !== undefined) return kit;
  const cfg = normalizeConfig(structuredClone(config));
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
    kit = { ...rulesOf(cfg), strict: rulesOf(pulled), looseYard: open([OPEN_ENDS[0]]), loose: open(OPEN_ENDS) };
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

/** Closes a copy of the grown tiles: the new tiles only. */
function closeOnce(kit: Rules, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  const ctx = restore(kit, grown, ground, createRng(seed));
  // "Start" tiles are never removed by a repair: what was grown stays as it is.
  runClosePhase(ctx, kit.close, 0);
  const had = new Set(grown.map(at));
  const tiles = [...ctx.grid.cells.values()].filter((c) => real(c) && !had.has(at(c)) && tileLayer(c.conf!.t!) !== WORKER).map(tileOf);
  return { tiles, unresolved: ctx.frontier.size };
}

/** The best of a few closes: whole walls and fences first, open ends only when nothing else closes. */
function closeBest(kit: Kit, grown: readonly Tile[], ground: Ground, seed: number): Closed {
  let best: Closed | null = null;
  for (let i = 0; i < CLOSE_TRIES; i++) {
    // strict draws first; if none was whole, open yard ends, then open fence ends too
    const c = closeOnce(i < 3 || !best!.unresolved ? kit.strict : i < 5 ? kit.looseYard : kit.loose, grown, ground, mix(seed, grown.length, i));
    if (!best || c.unresolved < best.unresolved || (c.unresolved === best.unresolved && c.tiles.length < best.tiles.length)) best = c;
    if (i >= 3 && !best.unresolved) break;
  }
  return best!;
}

const closable = (kit: Kit, grown: readonly Tile[], ground: Ground, seed: number) =>
  [0, 1].some((i) => !closeOnce(kit.loose, grown, ground, mix(seed, grown.length, i)).unresolved);

type Unit = GrowAsk["units"][number];

const layerOfTile = (kit: Kit, t: Tile) => tileLayer(kit.defs.get(t.name)!);
/** The layers placed one chosen cell at a time (the court, the houses round it); the others grow as the graph draws them. */
/** Every layer but the court, the fence and the open ground is a part of the house: rooms, wings, workshops. */
const isHouse = (layer = "") => !["", "FP", "F", "X", "0", "worker"].includes(layer);
/** A worker is one tile: an order places exactly one, against the building or its yard; the close never adds one. */
const WORKER = "worker";
const YARD = "FP";
const YARD_TILE = "YardIn";
/** The tile that only decorates: the trees round a building. */
const PROP = "Prop";
/** A two-storey order raises its later tiles one storey more at the back, away from the camera. */
const WING = "H2", TOWER = "H3";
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
  const away = yard8 || house4 ? 0 : 4;
  return court + 3 * Math.min(house4, 1) - 5 * big - away - Math.min(0.7 * hides, 4) - 0.3 * Math.hypot(x, y) + seen;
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
  const tiles = [...grown], added: Tile[] = [];
  let seen = !shown;
  const steps = unit.target === WORKER ? 1 : unit.steps;
  for (let step = 0; step < steps; step++) {
    const yard = unit.target === YARD && [...layers.values()].includes(YARD);
    // a court is one piece; where it is walled in, another one is opened
    const open = near(tiles, unit.target === YARD ? 2 : 3)
      .filter(([x, y]) => !ground.isBlocked(x, y) && !ctx.grid.get(x, y)?.configured)
      .filter(([x, y]) => unit.target !== WORKER || AROUND.slice(0, 4).some(([dx, dy]) => layers.has(`${x + dx},${y + dy}`)))
      .map(([x, y]) => ({ x, y, v: worth(kit, tiles, layers, x, y, unit.target, !seen && !shown!.has(`${x},${y}`)) + random() * (unit.target === YARD ? 1.5 : 4) }))
      .sort((a, b) => b.v - a.v);
    const byCourt = (p: { x: number; y: number }) => AROUND.slice(0, 4).some(([dx, dy]) => layers.get(`${p.x + dx},${p.y + dy}`) === YARD);
    const places = yard ? [...open.filter(byCourt), ...open.filter((p) => !byCourt(p))] : open;
    let placed: Tile | null = null;
    let layer = unit.target;
    for (const p of places) {
      layer = unit.target === WING && step > 0 && p.x + p.y > 0 && kit.defs.has("HouseH3Wall") && random() < 0.6 ? TOWER : unit.target;
      const cell = ctx.grid.get(p.x, p.y) ?? ctx.grid.create(p.x, p.y);
      let confs = kit.loose.tileset.confsOf(ctx.solver.compatible(cell).clone().and(kit.loose.tileset.facesOfLayer(layer))).filter((c) => c.t && tileLayer(c.t) === layer);
      if (unit.target === YARD) confs = confs.filter((c) => c.t!.name === YARD_TILE);
      // a part of the building is seen: not a tile that draws nothing
      else confs = confs.filter((c) => shows(kit, c.t!.name!, p.x, p.y, looks));
      if (confs.length && ctx.place(cell, confs, null, "Open-Target", { phase: 0, step })) {
        placed = tileOf(cell);
        break;
      }
    }
    if (!placed) break;
    seen ||= !shown!.has(at(placed));
    layers.set(at(placed), layer);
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

/**
 * The tiles one unit adds to `grown` (none: no room for it). `shown`: the places that show something now; a draw
 * with a tile elsewhere is preferred, so the order is seen.
 */
function growUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, n: number, shown: Set<string> | null): Tile[] {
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

/** Trees and bushes beside the shown building, gone when something is built there. */
function trees(shown: readonly Tile[], ground: Ground, seed: number): Tile[] {
  return near(shown, 1)
    .filter(([x, y]) => !ground.isBlocked(x, y) && (mix(seed, x, y) >>> 7) % TREE_IN === 0)
    .map(([x, y]) => ({ x, y, name: PROP, turn: (mix(seed, y, x) >>> 5) & 3 }));
}

export function grow(config: BuildingConfig, ask: GrowAsk): GrowAnswer {
  const kit = kitOf(config);
  if (!kit) return { ok: false, why: "config" };
  const ground = groundOf(ask);

  const names: string[] = ask.from ? [...ask.from.names] : [...kit.defs.keys()];
  let grown: Tile[] = ask.from ? ask.from.grown.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn })) : [];
  if (!ask.from) {
    for (let attempt = 0; attempt < UNIT_TRIES * 2 && !grown.length; attempt++) {
      const ctx = context(kit, ground, createRng(mix(ask.seed, -1, attempt)));
      const main = ctx.grid.create(0, 0);
      const fits = ctx.solver.compatible(main), starts = kit.starts.filter((c) => c.faceId >= kit.tileset.realCount || fits.has(c.faceId));
      // the door toward the camera: the two front sides of the tile (the tile's door is south at turn 0)
      const front = attempt < UNIT_TRIES ? starts.filter((c) => c.r === 1 || c.r === 2) : starts;
      if (ctx.place(main, front, null, "Start", { phase: 0, step: 0 }) && closable(kit, [tileOf(main)], ground, ask.seed)) grown = [tileOf(main)];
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
  const done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  // a tree is no reason to build elsewhere
  const covered = ask.from?.closed?.filter((c) => names[c[2]] !== PROP).map(([x, y]) => `${x},${y}`);
  ask.units.forEach((unit, i) => {
    const shown = covered ? new Set([...grown.map(at), ...covered]) : null;
    const added = growUnit(kit, grown, unit, ground, ask.seed, done + i, shown);
    grown = [...grown, ...added];
    for (const t of added) {
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.from && ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  const closed = closeBest(kit, grown, ground, ask.seed);
  const around = kit.defs.has(PROP) ? trees([...grown, ...closed.tiles], ground, ask.seed) : [];
  return { ok: true, names, grown: kept, closed: [...closed.tiles, ...around].map(encode), steps, unresolved: closed.unresolved };
}
