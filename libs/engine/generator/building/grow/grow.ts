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
  const tiles = [...ctx.grid.cells.values()].filter((c) => real(c) && !had.has(at(c))).map(tileOf);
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

/** The tiles one unit adds to `grown` (none: no room for it). */
function growUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, n: number): Tile[] {
  const had = new Set(grown.map(at));
  const phase: GrowPhase = { kind: "grow", count: 1, target: unit.target, bias: unit.bias, targetFirst: unit.targetFirst };
  let best: Tile[] = [];
  for (let attempt = 0; attempt < UNIT_TRIES; attempt++) {
    const ctx = restore(kit.loose, grown, ground, createRng(mix(seed, n, attempt)));
    const added: Tile[] = [];
    const seen = new Set(had);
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
    const aimed = (tiles: Tile[]) => tiles.filter((t) => tileLayer(kit.defs.get(t.name)!) === unit.target).length;
    const better = (tiles: Tile[]) => aimed(tiles) > aimed(best) || (aimed(tiles) > 0 && aimed(tiles) === aimed(best) && tiles.length > best.length);
    // the longest beginning of the draw that can still be closed
    for (let n = added.length; n > 0 && better(added.slice(0, n)); n--) {
      if (!closable(kit, [...grown, ...added.slice(0, n)], ground, seed)) continue;
      best = added.slice(0, n);
      break;
    }
    if (aimed(best) >= Math.ceil(unit.steps / 2) && best.length >= unit.steps) break;
  }
  return best;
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
  ask.units.forEach((unit, i) => {
    const added = growUnit(kit, grown, unit, ground, ask.seed, done + i);
    grown = [...grown, ...added];
    for (const t of added) {
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.from && ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  const closed = closeBest(kit, grown, ground, ask.seed);
  return { ok: true, names, grown: kept, closed: closed.tiles.map(encode), steps, unresolved: closed.unresolved };
}
