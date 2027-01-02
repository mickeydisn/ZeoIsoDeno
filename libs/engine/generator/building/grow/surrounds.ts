/** Around the rooms of a growing building: paths, trees, the start court and its front, free pieces of way (grow.ts). Pure. */
import type { GrowAsk } from "../../../game/growing/types.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "./wayPieces.ts";
import { type Spot } from "./blocks.ts";
import {
  AROUND,
  at,
  type Ground,
  isHouse,
  type Kit,
  layerOfTile,
  mix,
  near,
  PROP,
  type Tile,
  type Unit,
  WORKER,
  YARD,
  YARD_TILE,
} from "./kit.ts";
import { closable } from "./closing.ts";
import { growUnit } from "./units.ts";
import { NESW } from "../../../core/sides.ts";

/** One free tile in this many beside the shown building carries a tree. */
const TREE_IN = 3;

/**
 * The paths: between two blocks of different parts, and from each block to the court (or the start), round what was
 * grown. Cells to lay the path tile on; what the close had put there goes.
 */
export function lanes(kit: Kit, grown: readonly Tile[], closed: readonly Tile[], ground: Ground): Tile[] {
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
export function trees(shown: readonly Tile[], ground: Ground, seed: number): Tile[] {
  return near(shown, 1)
    .filter(([x, y]) => !ground.isBlocked(x, y) && (mix(seed, x, y) >>> 7) % TREE_IN === 0)
    .map(([x, y]) => ({ x, y, name: PROP, turn: (mix(seed, y, x) >>> 5) & 3 }));
}

/** N, E, S, W: the sides of a tile, as faces are listed. */
export const WAYS: readonly [number, number][] = NESW;

/**
 * A new building that starts with its court, the home behind it, the gate on the side of the road that touches the
 * placed footprint, else toward the camera. First a court 3 by 2 with the house of the config behind, its door on the court;
 * with less room, 2 by 2 and a house as it comes, behind or beside. Null: no room any way (it then starts as a house).
 * Kept order: the start tile, the one beside it on the front row, the one behind it, the others; then the home.
 */
export function courtStart(kit: Kit, ground: Ground, roads: ReadonlySet<string>, footprint: readonly string[], seed: number): { grown: Tile[]; gate: number } | null {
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
export function frontage(kit: Kit, grown: readonly Tile[]): { tiles: Tile[]; gate: number } | null {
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
export function waysPiece(kit: Kit, grown: readonly Tile[], ask: GrowAsk, ground: Ground, unit: Unit, n: number): Tile[] {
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
