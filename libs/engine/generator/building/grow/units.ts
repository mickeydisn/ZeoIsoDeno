/** One unit of growth: where its tiles go (grow.ts). Pure. */
import { createRng } from "../../../core/rng.ts";
import { tileLayer } from "../config/model.ts";
import type { GrowPhase } from "../types.ts";
import { runGrowPhase } from "../generate/growPhase.ts";
import { blockMoves, blocksOf, drawBlocks, type Spot } from "./blocks.ts";
import { type Yard, yardBlocks, yardCourt, yardFree, yardKeeps, yardWorker } from "./yard.ts";
import {
  AROUND,
  at,
  type Ground,
  isHouse,
  type Kit,
  layerOfTile,
  mix,
  near,
  real,
  restore,
  shows,
  type Tile,
  tileOf,
  type Unit,
  UNIT_TRIES,
  WORKER,
  YARD,
  YARD_TILE,
} from "./kit.ts";
import { closable } from "./closing.ts";

/** The three-storey layers: they stand at the back, away from the camera. */
const TOWERS = ["H3", "H4"];

/** Rooms side by side before the next house starts a tile further. */
const BLOCK = 4;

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
export function shaped(kit: Kit, grown: readonly Tile[], kept: ReadonlySet<string>): Tile[] {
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
export function growUnit(kit: Kit, grown: readonly Tile[], unit: Unit, ground: Ground, seed: number, n: number, shown: Set<string> | null, yard: Yard | null): Tile[] {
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
