/**
 * A dense storage (a graph with a path tile and `blockGap: 0`): a small district of halls, one storage place. Nothing
 * is drawn by the solver. The same layout serves the storages of every age (storeKinds.ts, storeGraph.ts).
 *
 *   halls      each unit adds one module of its kind, at the best place there is: it makes a hall longer, gives it a
 *              wing (L, T, U), leans on a hall of a kind it may join, or starts a new hall an alley away. The seed says
 *              which halls join, which turn and how long each gets
 *   place      near the gate and the main alley; its own age close by; what is tall on the far side from the camera. A
 *              place that would shut something in is never taken, and nothing is kept for what was not ordered
 *   ground     only where somebody walks: the main alley, the shortest way to each hall, the alleys between two halls,
 *              the yards. Its edge is uneven; elsewhere the grass comes up to the walls
 *   about      goods of the hall beside, sheds leaning on a wall, covered links between two halls, cranes, trees: closed
 *              tiles, chosen anew each time, never in the way
 *   way in     by the main alley, on to the road when there is one. Nothing goes round: halls, trees, goods and the
 *              edge of the ground make the outline
 *
 * What was grown stays where it is, whatever way it was laid out: everything is read back from the tiles. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growTypes.ts";
import { pickVariantIndex } from "../assets/pick.ts";
import { tileLayer } from "../config/model.ts";
import { expandRotations } from "../generate/faces.ts";
import type { TileDef } from "../types.ts";
import { type Placed, shapeAt, shapesOf, type Spot } from "./blocks.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "./wayPieces.ts";
import { joins, LOOK_BY_UNIT, STORE_ALLEYS, STORE_KINDS, STORE_ROOFS, unitTiles } from "./storeKinds.ts";

type Shapes = ReturnType<typeof shapesOf>;
export interface DenseKit {
  defs: Map<string, TileDef>;
  blocks: Map<string, { cell: string; shapes: Shapes; signs: Shapes }>;
  lane?: string;
}

/** N, E, S, W. */
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ROUND: readonly [number, number][] = [...SIDES, [1, -1], [1, 1], [-1, 1], [-1, -1]];
/** The parts that make the body, from the low one to the high one in each age. */
const BODY = Object.keys(STORE_KINDS);
/** Open ground a person walks on, among what is grown. */
const OPEN = ["FP", "0"];
/** The columns of the main alley: the way goes in by the first, beside the keeper's booth; things stand on the second. */
const LANE_U = -1;
const SIDE_U = -2;
const YARD = "YardIn";
/** The first tile of the way in: its turn says the side it comes from. `FenceGate`: the same in the saves of before, when a fence went round. */
const ENTRY = "Entry";
const ENTRIES = [ENTRY, "FenceGate"];
/** The way in goes on to a road this far. */
const TO_ROAD = 6;
/** An edge of the ground this long gets wider somewhere. */
const STRAIGHT = 6;
/** Halls that stand wall to wall make a block of so many tiles at most, by the age of the one that is added. */
const BLOCK = [0, 32, 56, 100, 120];
const key = (x: number, y: number) => `${x},${y}`;
const spot = (k: string): [number, number] => k.split(",").map(Number) as [number, number];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const hash = (...n: number[]) => (n.reduce((h, v) => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 13), 0x2545f491) >>> 0) / 0x100000000;

/** The cells of `own` with a whole ring of `cells` around them: where a roof goes on over its outer tiles. */
const within1 = (cells: ReadonlySet<string>, own: Iterable<string> = cells) =>
  new Set([...own].filter((k) => {
    const [x, y] = spot(k);
    return ROUND.every(([dx, dy]) => cells.has(key(x + dx, y + dy)));
  }));

/** Can the walls and the roof of these cells be drawn, `deep` tiles across? No arm too thin or too thick, no cell in two inner corners. */
function sound(cells: ReadonlySet<string>, deep: number, own: Iterable<string> = cells): boolean {
  const list = [...own];
  const fits = (set: ReadonlySet<string>, all: readonly string[], thick: boolean) =>
    all.every((k) => {
      const [x, y] = spot(k), shape = shapeAt(set, x, y);
      if (shape === "in") return thick;
      if (shape.startsWith("notch")) return ROUND.slice(4).filter(([dx, dy]) => !set.has(key(x + dx, y + dy))).length === 1;
      return shape.length === 1 || (shape.length === 2 && shape !== "02" && shape !== "13");
    });
  if (!fits(cells, list, deep > 2)) return false;
  // no neck: two cells side by side are part of a square
  const neck = (k: string) => {
    const [x, y] = spot(k), has = (a: number, b: number) => cells.has(key(x + a, y + b));
    return (has(1, 0) && !(has(0, 1) && has(1, 1)) && !(has(0, -1) && has(1, -1))) || (has(0, 1) && !(has(1, 0) && has(1, 1)) && !(has(-1, 0) && has(-1, 1)));
  };
  if (list.some(neck)) return false;
  if (deep === 2) return true;
  const inner = within1(cells), mine = list.filter((k) => inner.has(k));
  if (deep === 4) return fits(inner, mine, false);
  // three across: the top is a line, never a square
  return mine.every((k) => {
    const [x, y] = spot(k);
    return ![[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => inner.has(key(x + a, y)) && inner.has(key(x, y + b)) && inner.has(key(x + a, y + b)));
  });
}

/** The tiles of a layer that is a line, by the sides it goes on to. */
function linesOf(tiles: readonly TileDef[]): Map<string, { name: string; turn: number }> {
  const out = new Map<string, { name: string; turn: number }>();
  for (const def of tiles) {
    expandRotations([def]).slice(0, 4).forEach((conf, turn) => {
      const open = [0, 1, 2, 3].filter((s) => conf.face[s]?.endsWith("_eq")).join("");
      if (!out.has(open)) out.set(open, { name: def.name!, turn });
    });
  }
  return out;
}

/** The tiles of one hall: one kind, side by side. `root`: the oldest of them. */
interface Hall {
  layer: string;
  cells: Set<string>;
  root: [number, number];
}

/** The side the forecourt is on: as the way in stands with the halls behind it, else a road, else the camera's. */
function frontOf(ask: GrowAsk, tried: (d: number) => boolean, behind: (d: number) => boolean): number {
  const gates = (ask.from?.closed ?? []).filter((c) => ENTRIES.includes(ask.from!.names[c[2]])).map((c) => (c[3] + 2) % 4);
  if (gates.length) return gates.find(behind) ?? [0, 1, 2, 3].find(behind) ?? gates[0];
  const roads = (ask.roads ?? []).map(spot);
  // the road before the gate, not the one that goes on along a side
  const near = (d: number) => roads.filter(([x, y]) => {
    const ahead = x * SIDES[d][0] + y * SIDES[d][1];
    return ahead > 0 && ahead <= 4 && Math.abs(x * SIDES[d][1] - y * SIDES[d][0]) <= 3;
  }).length;
  return [0, 3, 1, 2].sort((a, b) => near(b) - near(a)).find(tried) ?? 0;
}

export function denseGrow(kit: DenseKit, ask: GrowAsk, isBlocked: (x: number, y: number) => boolean): GrowAnswer {
  const names = ask.from ? [...ask.from.names] : [...kit.defs.keys()];
  const layerOf = (name: string) => kit.defs.has(name) ? tileLayer(kit.defs.get(name)!) : "";
  const encode = (t: Placed): GrowCell => {
    let i = names.indexOf(t.name);
    if (i < 0) i = names.push(t.name) - 1;
    const def = kit.defs.get(t.name);
    return [t.x, t.y, i, t.turn, def ? pickVariantIndex(def, { seed: ask.seed, x: t.x, y: t.y }) : -1];
  };
  const grown: Placed[] = ask.from
    ? ask.from.grown.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn }))
    : [{ x: 0, y: 0, name: [...kit.defs].find(([, d]) => tileLayer(d) === "H")![0], turn: 0 }];
  /** The free pieces of way (wayPieces.ts), by the tile: the age of their paving. A paving of a way is grown for them only. */
  const piece = new Map(grown.flatMap((t) => { const m = t.name.match(/^Way(\d)/); return m ? [[key(t.x, t.y), +m[1]] as [string, number]] : []; }));
  const taken = new Map(grown.filter((t) => layerOf(t.name) !== "0" && !piece.has(key(t.x, t.y))).map((t) => [key(t.x, t.y), layerOf(t.name)]));
  const free = (x: number, y: number) => !taken.has(key(x, y)) && !isBlocked(x, y);
  const first = { x: 0, y: 0 };
  /** Room for a first block behind the start, on side d's far side. */
  const room = (d: number) => {
    const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4];
    return [1, 2].every((v) => [0, 1].every((u) => free(first.x + u * sx - v * fx, first.y + u * sy - v * fy)));
  };
  /** Seen from side d, is the main alley free of halls from end to end, and the ground before the gate? */
  const behind = (d: number) => [...taken].every(([k, l]) => {
    if (!BODY.includes(l)) return true;
    const [x, y] = spot(k), u = x * SIDES[(d + 1) % 4][0] + y * SIDES[(d + 1) % 4][1], v = -(x * SIDES[d][0] + y * SIDES[d][1]);
    return u !== LANE_U && u !== SIDE_U && !(v <= 0 && v > -3 && u < 3 && u >= SIDE_U - 1);
  });
  const front = frontOf(ask, room, behind);
  if (!ask.from && !room(front)) return { ok: false, why: "no_room" };
  const [fx, fy] = SIDES[front], [sx, sy] = SIDES[(front + 1) % 4];
  /** Local places: u along the front, v behind it (0 and less: the forecourt). */
  const at = (u: number, v: number): Spot => ({ x: u * sx - v * fx, y: u * sy - v * fy });
  const local = (x: number, y: number) => ({ u: x * sx + y * sy, v: -(x * fx + y * fy) });
  const isBody = (k: string) => BODY.includes(taken.get(k) ?? "");
  const body = () => [...taken.keys()].filter(isBody).map(spot);
  /** Inside the reach, one tile left before its end, and allowed. */
  const within = (p: Spot) => Math.max(Math.abs(p.x), Math.abs(p.y)) < ask.reach && !isBlocked(p.x, p.y);
  const room4 = (p: Spot) => within(p) && !taken.has(key(p.x, p.y)) && !piece.has(key(p.x, p.y));
  const beside = (k: string) => {
    const [x, y] = spot(k);
    return SIDES.map(([dx, dy]) => key(x + dx, y + dy));
  };
  /** The cells of `set` side by side with `from`, in groups. */
  function groups(set: ReadonlySet<string>): string[][] {
    const left = new Set(set), out: string[][] = [];
    for (const start of left) {
      const group = new Set([start]);
      for (const k of group) for (const n of beside(k)) if (left.has(n)) group.add(n);
      for (const k of group) left.delete(k);
      out.push([...group]);
    }
    return out;
  }

  /** The halls that stand, each by itself even when one of another kind leans on it. */
  const standing = () => BODY.flatMap((layer) => groups(new Set([...taken].filter(([, l]) => l === layer).map(([k]) => k))));

  /**
   * The walk from the gate over the free ground, once `halls` and `things`
   * are built too. `from`: the cell each one is reached from. `lost`: the halls, things and yards nobody walks to.
   */
  function walk(halls: readonly Spot[] = [], things: readonly Spot[] = []) {
    const hall = new Set(halls.map((p) => key(p.x, p.y))), thing = new Set(things.map((p) => key(p.x, p.y)));
    const all = [...[...taken.keys()].map((k) => local(...spot(k))), ...[...halls, ...things].map((p) => local(p.x, p.y))];
    const us = [LANE_U, SIDE_U, ...all.map((p) => p.u)], vs = [0, ...all.map((p) => p.v)];
    const box = { u0: Math.min(...us) - 2, u1: Math.max(...us) + 2, low: Math.min(...vs) - 1, high: Math.max(...vs) + 3 };
    const open = new Set<string>();
    for (let u = box.u0; u <= box.u1; u++) {
      for (let v = box.low; v <= box.high; v++) {
        const p = at(u, v), k = key(p.x, p.y), l = taken.get(k);
        if (!isBlocked(p.x, p.y) && !hall.has(k) && !thing.has(k) && (l === undefined || OPEN.includes(l))) open.add(k);
      }
    }
    const lane = at(LANE_U, 0), start = key(lane.x, lane.y);
    const from = new Map<string, string>(open.has(start) ? [[start, ""]] : []);
    for (const k of from.keys()) for (const n of beside(k)) if (open.has(n) && !from.has(n)) from.set(n, k);
    const solid = new Set([...taken].filter(([, l]) => !BODY.includes(l) && !OPEN.includes(l) && l !== "H").map(([k]) => k));
    for (const k of thing) solid.add(k);
    const reached = (cells: string[]) => cells.some((c) => beside(c).some((n) => from.has(n)));
    const lost = [...standing(), ...groups(hall)].filter((g) => !reached(g)).length +
      [...solid].filter((k) => !reached([k]) && !beside(k).some((n) => solid.has(n) && reached([n]))).length +
      [...taken].filter(([k, l]) => OPEN.includes(l) && !from.has(k) && !thing.has(k)).length;
    return { box, from, solid, lost };
  }

  const hallsNow = (): Hall[] => {
    const order = new Map(grown.map((t, i) => [key(t.x, t.y), i]));
    return BODY.flatMap((layer) =>
      groups(new Set([...taken].filter(([, l]) => l === layer).map(([k]) => k))).map((cells) => ({
        layer, cells: new Set(cells), root: spot(cells.reduce((a, b) => (order.get(a) ?? Infinity) <= (order.get(b) ?? Infinity) ? a : b)),
      }))
    );
  };
  /** One of the things of a list, for this hall. */
  const drawOf = <T>(list: readonly T[], root: readonly [number, number], n: number): T => list[Math.floor(hash(ask.seed, ...root, n) * list.length)];
  /** Near the camera: x + y is low there. */
  const near = (p: Spot) => -(p.x + p.y);

  /** The place of the next unit of `layer`. `loose`: any place that leaves the ways, when no good one is left. */
  function onGround(layer: string, loose = false): Spot[] | null {
    const kind = STORE_KINDS[layer], { deep, mod, age } = kind, halls = hallsNow(), now = walk().lost;
    const owner = new Map(halls.flatMap((h, i) => [...h.cells].map((k) => [k, i] as const)));
    // the halls that stand wall to wall, as blocks
    const blocks = groups(new Set(owner.keys())), blockOf = new Map(blocks.flatMap((b, i) => b.map((k) => [k, i] as const)));
    const alley = STORE_ALLEYS[age], found: { cells: Spot[]; cost: number }[] = [];
    /** The halls that still get longer: the ground about them is left to them while there is other. */
    const longer = halls.map((h) => h.cells.size / unitTiles(h.layer) < drawOf(STORE_KINDS[h.layer].units, h.root, 7));
    const spots = [...owner.keys()].map(spot);
    const same = halls.filter((h) => STORE_KINDS[h.layer].age === age).flatMap((h) => [...h.cells].map(spot));
    for (const [w, d] of deep === mod ? [[mod, deep]] : [[mod, deep], [deep, mod]]) {
      for (let v0 = -ask.reach; v0 < ask.reach; v0++) {
        for (let u0 = -ask.reach; u0 < ask.reach; u0++) {
          // the main alley stays free from end to end, and the ground before the gate
          if (u0 <= LANE_U && u0 + w > SIDE_U || v0 <= 0 && v0 + d > -3 && u0 < 3 && u0 + w > SIDE_U - 2) continue;
          const cells = Array.from({ length: w * d }, (_, i) => at(u0 + i % w, v0 + Math.floor(i / w)));
          if (!cells.every(room4)) continue;
          const touch = new Map<number, number>(), diagonal = new Set<number>(), by = new Set<number>();
          let tight = 0;
          for (let i = -mod; i < w + mod; i++) {
            for (let j = -mod; j < d + mod; j++) {
              if (i >= 0 && i < w && j >= 0 && j < d) continue;
              const p = at(u0 + i, v0 + j), h = owner.get(key(p.x, p.y));
              if (h === undefined) continue;
              const [a, b] = [Math.max(-i, i - w + 1, 0), Math.max(-j, j - d + 1, 0)];
              if (a + b === 1) touch.set(h, (touch.get(h) ?? 0) + 1);
              else if (a <= 1 && b <= 1) diagonal.add(h);
              else if (by.add(h) && a <= 2 && b <= 2) tight++;
            }
          }
          if ([...diagonal].some((h) => !touch.has(h)) || touch.size > 2) continue;
          let cost = 0;
          const keys = cells.map((c) => key(c.x, c.y));
          const mine = [...touch.keys()].filter((h) => halls[h].layer === layer), others = [...touch.keys()].filter((h) => halls[h].layer !== layer);
          if (mine.length > 1) continue;
          if (mine.length) {
            const hall = halls[mine[0]], all = new Set([...hall.cells, ...keys]), units = Math.round(hall.cells.size / unitTiles(layer));
            if (units >= drawOf(kind.units, hall.root, 7) && !loose || !sound(all, deep)) continue;
            const xs = [...all].map((k) => spot(k)[0]), ys = [...all].map((k) => spot(k)[1]);
            const bent = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1) > all.size;
            // most halls turn, once they are two units long or at once when they get no longer; some stay straight
            const turns = hash(ask.seed, ...hall.root, 11) < 0.75, ready = units > 1 || drawOf(kind.units, hall.root, 7) < 3;
            cost -= bent ? turns && ready ? 44 : 14 : turns && ready ? 26 : 34;
          } else if (!others.length) cost += 5;
          for (const h of others) {
            const other = halls[h], both = touch.get(h)!;
            if (!joins(layer, other.layer) || both < 2) cost = Infinity;
            // more than half of the pairs of halls that could; a long wall in common is worth more
            else cost += hash(ask.seed, ...other.root, BODY.indexOf(layer), 5) < 0.6 ? -4 - both : loose ? 6 : Infinity;
          }
          if (cost === Infinity) continue;
          const block = new Set([...touch.keys()].map((h) => blockOf.get([...halls[h].cells][0])!)), whole = [...block].reduce((n, b) => n + blocks[b].length, 0) + w * d;
          if (block.size && whole > BLOCK[age] && !loose) continue;
          for (const h of by) if (longer[h] && !mine.includes(h)) cost += 3.5;
          if (alley > 1) cost += Math.min(3, 0.6 * tight);
          const mu = u0 + (w - 1) / 2, mv = v0 + (d - 1) / 2, middle = at(mu, mv);
          cost += 0.9 * Math.abs(mu - (LANE_U + SIDE_U) / 2) + (mv > 0 ? 1.05 * mv : 6 - 1.6 * mv);
          // beside the main alley
          if (u0 === 0 || u0 + w === SIDE_U) cost -= 1.5;
          // tall behind, low before
          cost += 0.22 * (kind.tall - 1.4) * near(middle);
          // a hall away from all the others stands alone
          if (!touch.size && spots.length) cost += 1.6 * Math.max(0, Math.min(12, ...spots.map(([x, y]) => Math.max(Math.abs(x - middle.x), Math.abs(y - middle.y)))) - (mod + 1) / 2 - 2);
          if (same.length) cost += 0.7 * Math.min(12, ...same.map(([x, y]) => Math.max(Math.abs(x - middle.x), Math.abs(y - middle.y))));
          found.push({ cells, cost: cost + 2.5 * hash(ask.seed, u0, v0, w, BODY.indexOf(layer)) });
        }
      }
    }
    return found.sort((a, b) => a.cost - b.cost).slice(0, loose ? undefined : 300).find((m) => walk(m.cells).lost <= now)?.cells ?? null;
  }

  /** The place of each unit of `layer`: a good one, else any. */
  const nextUnit = (layer: string) => onGround(layer) ?? onGround(layer, true) ?? [];

  /**
   * The open ground: the ways that can be walked to, and the shortest ones to what they leave out. `way`: the cells
   * that are a way, not yard.
   */
  function ground(more: readonly Spot[] = []): { all: Set<string>; way: Set<string> } {
    const { box, from, solid } = walk([], more);
    const out = new Set<string>(), hall = new Set([...taken.keys()].filter(isBody));
    const reach = (k: string) => {
      for (let c = from.has(k) ? k : ""; c; c = from.get(c)!) out.add(c);
    };
    const start = key(at(LANE_U, 0).x, at(LANE_U, 0).y);
    reach(start);
    for (const k of piece.keys()) reach(k);
    // the walk is in order of distance: the first way found beside is the shortest
    const order = [...from.keys()];
    const serve = (cells: readonly string[]) => {
      if (cells.some((c) => beside(c).some((n) => out.has(n)))) return;
      const near = new Set(cells.flatMap(beside)), found = order.find((k) => near.has(k));
      if (found) reach(found);
    };
    for (const one of standing()) serve(one);
    for (const k of solid) serve([k]);
    // an alley: a hall on both sides, two tiles apart at most
    const wall = (x: number, y: number, dx: number, dy: number) => [1, 2].find((i) => hall.has(key(x + i * dx, y + i * dy))) ?? 9;
    for (const k of from.keys()) {
      const [x, y] = spot(k);
      if ([[1, 0], [0, 1]].some(([dx, dy]) => wall(x, y, dx, dy) + wall(x, y, -dx, -dy) <= 3)) out.add(k);
    }
    // the main alley as far as somebody turns off it
    const lane = [...out].map((k) => local(...spot(k))).filter((p) => p.u >= SIDE_U - 1 && p.u <= LANE_U + 1).map((p) => p.v), end = Math.max(1, ...lane);
    for (let v = 0; v <= end; v++) for (const u of [LANE_U, SIDE_U]) if (from.has(key(at(u, v).x, at(u, v).y))) out.add(key(at(u, v).x, at(u, v).y));
    const way = new Set(out);
    for (const [k, l] of taken) if (OPEN.includes(l)) reach(k), way.delete(k);
    // what is shut in among the halls is ground too, when it can be walked to
    const stands = (k: string) => out.has(k) || taken.has(k), outside = new Set<string>();
    const inBox = (k: string) => {
      const { u, v } = local(...spot(k));
      return u >= box.u0 && u <= box.u1 && v >= box.low && v <= box.high;
    };
    for (let u = box.u0; u <= box.u1; u++) {
      for (let v = box.low; v <= box.high; v++) {
        if (u > box.u0 && u < box.u1 && v > box.low && v < box.high) continue;
        const p = at(u, v);
        if (!stands(key(p.x, p.y))) outside.add(key(p.x, p.y));
      }
    }
    for (const k of outside) for (const n of beside(k)) if (!stands(n) && inBox(n)) outside.add(n);
    for (const k of from.keys()) if (!stands(k) && !outside.has(k) && inBox(k)) out.add(k);
    // only what hangs together with the gate's way
    const seen = new Set(out.has(start) ? [start] : []);
    for (const k of seen) for (const n of beside(k)) if (out.has(n)) seen.add(n);
    for (const k of out) if (!seen.has(k)) out.delete(k), way.delete(k);
    return { all: out, way };
  }

  /** How many things stand, the relay counted once. */
  const things = () => [...taken.values()].filter((l) => !BODY.includes(l) && !OPEN.includes(l) && !["H", "relay"].includes(l)).length;

  /**
   * The place of a thing `long` tiles long: on the second column of the main alley, on a corner of a yard, else on the
   * grass beside a way. Never where it would cut a way. `loose`: anywhere, when there is no such place.
   */
  function place(long: number, loose = false, group: readonly Spot[] = []): Spot[] | null {
    const now = walk().lost, n = things(), { all } = ground();
    const others = [...taken].filter(([, l]) => !BODY.includes(l) && !OPEN.includes(l) && l !== "H").map(([k]) => spot(k));
    const vs = [...all].map((k) => local(...spot(k)).v), low = Math.min(-2, ...vs) - (loose ? 6 : 1), high = Math.max(2, ...vs) + (loose ? 6 : 1), found: { cells: Spot[]; v: number }[] = [];
    for (let v = low; v <= high; v++) {
      for (let u = -ask.reach; u < ask.reach; u++) {
        for (const along of long > 1 ? [true, false] : [true]) {
          const cells = Array.from({ length: long }, (_, i) => along ? at(u, v + i) : at(u + i, v));
          if (!cells.every(room4) || cells.some((c) => local(c.x, c.y).u === LANE_U)) continue;
          const keys = cells.map((c) => key(c.x, c.y)), on = keys.some((k) => all.has(k));
          // the others of its unit: a few tiles away, never side by side
          const apart = Math.min(...group.flatMap((g) => cells.map((c) => Math.max(Math.abs(c.x - g.x), Math.abs(c.y - g.y)))));
          if (apart < 3) continue;
          if (!loose && !keys.some((k) => beside(k).some((b) => all.has(b)))) continue;
          // the angle of a hall that turns is the place for a well
          const walls = new Set(keys.flatMap((k) => beside(k).flatMap((b, s) => isBody(b) ? [s % 2] : []))).size;
          const close = others.filter(([x, y]) => cells.some((c) => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= 2)).length;
          found.push({ cells, v: (u === SIDE_U && v > 0 ? 6 : on ? 0 : 5) + 2 * walls - 5 * close - 0.35 * Math.abs(v - 2) - 0.25 * Math.abs(u) + 3 * hash(ask.seed, u, v, n) - (group.length ? 1.5 * Math.abs(apart - 4) : 0) });
        }
      }
    }
    return found.sort((a, b) => b.v - a.v).slice(0, loose ? undefined : 200).find((m) => walk([], m.cells).lost <= now)?.cells ?? (loose || group.length ? null : place(long, true));
  }

  /** The places of a yard: the angles between halls and ways first, side by side with what is ground. */
  function yards(n: number): Spot[] {
    const now = walk().lost, out: Spot[] = [];
    for (let i = 0; i < n; i++) {
      const { all, way } = ground(), own = new Set([...taken].filter(([, l]) => l === "FP").map(([k]) => k));
      const seen = new Set([...all, ...own].flatMap((k) => [k, ...beside(k)]));
      const best = [...seen].filter((k) => room4({ x: spot(k)[0], y: spot(k)[1] }) && !(local(...spot(k)).u === LANE_U && local(...spot(k)).v < 2)).map((k) => {
        const [x, y] = spot(k), { u, v } = local(x, y), by = beside(k);
        const walls = by.filter(isBody).length, open = by.filter((b) => all.has(b) || own.has(b)).length;
        // the fourth of a square
        const square = [[1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) => [key(x + a, y), key(x, y + b), key(x + a, y + b)].every((c) => all.has(c) || own.has(c))).length;
        const main = u === LANE_U || u === SIDE_U ? 30 : 0;
        return { x, y, k, v: 2.2 * walls + 1.2 * open + 2 * square - (way.has(k) ? 5 : 0) - main - 0.45 * (Math.abs(u) + Math.abs(v)) + 1.5 * hash(ask.seed, x, y, 13) };
      }).sort((a, b) => b.v - a.v);
      const found = best.find((p) => {
        taken.set(p.k, "FP");
        const good = walk().lost <= now;
        if (!good) taken.delete(p.k);
        return good;
      });
      if (found) out.push({ x: found.x, y: found.y });
    }
    // put down by who asked
    for (const p of out) taken.delete(key(p.x, p.y));
    return out;
  }

  /** The kind of the hall a cell is beside, and the side it is on. */
  const hallBy = (k: string): { layer: string; side: number } | null => {
    const side = beside(k).findIndex(isBody);
    return side < 0 ? null : { layer: taken.get(beside(k)[side])!, side };
  };

  /**
   * What stands about the halls, on the grass or in a yard, never on a way: links, leaning sheds, cranes, goods, trees.
   * `open` is the ground; what is put on it leaves it in one piece, and everything reached.
   */
  function about(open: ReadonlySet<string>, way: ReadonlySet<string>): Map<string, { name: string; turn: number }> {
    const out = new Map<string, { name: string; turn: number }>(), halls = hallsNow();
    const has = (name: string) => kit.defs.has(name);
    const passes = () => groups(new Set([...open].filter((k) => !out.has(k)))).length, before = passes();
    const built = [...standing(), ...[...taken].filter(([, l]) => !BODY.includes(l) && !OPEN.includes(l) && l !== "H").map(([k]) => [k])];
    /** Is everything beside these places still reached from another one? */
    const served = (keys: readonly string[]) => built.filter((g) => g.some((c) => beside(c).some((b) => keys.includes(b))))
      .every((g) => g.some((c) => beside(c).some((b) => open.has(b) && !out.has(b))));
    const main = new Set([...open].filter((k) => [LANE_U, SIDE_U].includes(local(...spot(k)).u)));
    /** The way in. */
    const entrance = (k: string) => local(...spot(k)).u === LANE_U && local(...spot(k)).v < 0;
    const put = (tiles: { k: string; name: string; turn: number }[]) => {
      if (tiles.some(({ k, name }) => !has(name) || out.has(k) || main.has(k) || entrance(k) || !room4({ x: spot(k)[0], y: spot(k)[1] }))) return false;
      for (const { k, name, turn } of tiles) out.set(k, { name, turn });
      if (tiles.some(({ k }) => open.has(k)) && (passes() > before || !served(tiles.map((t) => t.k)))) {
        for (const { k } of tiles) out.delete(k);
        return false;
      }
      return true;
    };
    const late = (layer: string) => STORE_KINDS[layer].age > 2;
    // covered links: straight from wall to wall, three tiles at most, one for a pair of halls
    const linked = new Set<string>(), owner = new Map(halls.flatMap((h, i) => [...h.cells].map((k) => [k, i] as const)));
    for (const [k, i] of owner) {
      const [x, y] = spot(k);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        if (owner.has(key(x + dx, y + dy)) || !late(halls[i].layer)) continue;
        const far = [2, 3, 4].find((n) => owner.has(key(x + n * dx, y + n * dy))), j = far && owner.get(key(x + far * dx, y + far * dy));
        if (!far || j === undefined || j === i || !late(halls[j].layer) || linked.has(`${i} ${j}`) || linked.has(`${j} ${i}`)) continue;
        // in the middle of the wall, not at its corner
        if ([[dy, dx], [-dy, -dx]].some(([a, b]) => !halls[i].cells.has(key(x + a, y + b)) || !halls[j].cells.has(key(x + far * dx + a, y + far * dy + b)))) continue;
        if (hash(ask.seed, ...halls[i].root, ...halls[j].root) > 0.6) continue;
        const name = `Link${Math.max(STORE_KINDS[halls[i].layer].age, STORE_KINDS[halls[j].layer].age)}`;
        if (put(Array.from({ length: far - 1 }, (_, n) => ({ k: key(x + (n + 1) * dx, y + (n + 1) * dy), name, turn: dx })))) linked.add(`${i} ${j}`);
      }
    }
    // sheds leaning on a wall, two to four tiles long
    for (const h of halls) {
      const name = `Lean${STORE_KINDS[h.layer].age}`;
      if (!late(h.layer) || !has(name) || hash(ask.seed, ...h.root, 21) > 0.7) continue;
      const runs: { side: number; run: string[] }[] = [];
      SIDES.forEach(([dx, dy], side) => {
        const wall = new Set([...h.cells].map((k) => key(spot(k)[0] + dx, spot(k)[1] + dy)).filter((k) => !open.has(k) && !out.has(k) && room4({ x: spot(k)[0], y: spot(k)[1] })));
        for (const run of groups(wall)) {
          if (run.length < 4) continue;
          run.sort((a, b) => spot(a)[0] - spot(b)[0] || spot(a)[1] - spot(b)[1]);
          runs.push({ side, run: run.slice(1, 1 + Math.min(run.length - 2, 2 + Math.floor(hash(ask.seed, ...h.root, 22) * 3))) });
        }
      });
      const seenSide = (s: number) => Number(s === 0 || s === 3);
      const best = runs.sort((a, b) => seenSide(b.side) - seenSide(a.side) || b.run.length - a.run.length)[0];
      if (best) put(best.run.map((k) => ({ k, name, turn: best.side })));
    }
    const { box } = walk(), spots: string[] = [];
    for (let v = box.low; v <= box.high; v++) for (let u = box.u0; u <= box.u1; u++) spots.push(key(at(u, v).x, at(u, v).y));
    const free = spots.filter((k) => !way.has(k) && !out.has(k) && room4({ x: spot(k)[0], y: spot(k)[1] }) && beside(k).some((b) => open.has(b) || isBody(b)));
    const shake = (list: string[], n: number) => list.map((k) => [hash(ask.seed, ...spot(k), n), k] as const).sort((a, b) => a[0] - b[0]).map(([, k]) => k);
    const apart = (k: string, names: RegExp, d: number) => ![...out].some(([o, t]) => names.test(t.name) && Math.max(Math.abs(spot(o)[0] - spot(k)[0]), Math.abs(spot(o)[1] - spot(k)[1])) < d);
    const quarter = (k: string, n: number) => ROUND.map(([dx, dy]) => taken.get(key(spot(k)[0] + n * dx, spot(k)[1] + n * dy))).find((l) => l && BODY.includes(l));
    // a crane, bins or scales here and there in the quarters of the later ages, in sight of a way
    let gears = 0;
    for (const k of shake(free.filter((k) => beside(k).some((b) => open.has(b))), 31)) {
      const by = quarter(k, 1);
      if (gears >= 5 || !by || !late(by) || !apart(k, /^Gear/, 7)) continue;
      if (put([{ k, name: `Gear${STORE_KINDS[by].age}`, turn: Math.floor(4 * hash(ask.seed, ...spot(k), 32)) }])) gears++;
    }
    // goods by the hall they belong to: in the angles of the halls, small groups against the walls and in the yards
    for (const k of shake(free, 41)) {
      const by = hallBy(k), layer = by?.layer ?? (open.has(k) ? quarter(k, 2) : undefined);
      if (!layer) continue;
      const angle = new Set(beside(k).flatMap((b, s) => isBody(b) ? [s % 2] : [])).size > 1;
      const next = beside(k).filter((b) => /^Goods/.test(out.get(b)?.name ?? "")).length;
      if (hash(ask.seed, ...spot(k), 42) > (angle ? 0.85 : next === 1 ? 0.6 : next ? 0 : open.has(k) ? 0.42 : 0.2)) continue;
      const own = `Goods${cap(layer)}`, name = has(own) ? own : `Goods${has("Goods2") && STORE_KINDS[layer].age === 2 ? 2 : 1}`;
      put([{ k, name, turn: by ? (by.side + 2) % 4 : Math.floor(4 * hash(ask.seed, ...spot(k), 43)) }]);
    }
    // trees at the edge, in the bends of the outline
    let trees = has("Tree") ? 1 + Math.round(body().length / 28) : 0;
    for (const k of shake(free.filter((k) => !open.has(k)), 51)) {
      if (trees && apart(k, /^Tree/, 4) && put([{ k, name: "Tree", turn: Math.floor(4 * hash(ask.seed, ...spot(k), 52)) }])) trees--;
    }
    return out;
  }

  /** The tiles drawn over the halls: walls, corners, the inside, the roofs and the doors of each. */
  function drawn(): Placed[] {
    const halls = hallsNow(), parts = new Set(body().map(([x, y]) => key(x, y)));
    return [
      ...halls.flatMap((h) => {
        const block = kit.blocks.get(h.layer);
        return block && STORE_KINDS[h.layer].deep === 2 ? lowHall(h, block, parts) : [];
      }),
      ...greatHalls(halls.filter((h) => STORE_KINDS[h.layer].deep > 2)),
    ];
  }

  /** The pair of rows a place of an older hall belongs to (a long roof of its own): counted from the lowest one of its run. */
  const spanOf = (x: number, y: number) => {
    const { u, v } = local(x, y);
    let low = v;
    for (let p = at(u, low - 1); isBody(key(p.x, p.y)); p = at(u, low - 1)) low--;
    return low + 2 * Math.floor((v - low) / 2);
  };

  /** A hall two tiles deep. It runs into the higher ones of its age beside it, which keep their walls above it. */
  function lowHall(h: Hall, block: { shapes: Shapes; signs: Shapes }, parts: ReadonlySet<string>): Placed[] {
    const higher = [...parts].filter((k) => STORE_KINDS[taken.get(k)!].deep === 2 && BODY.indexOf(taken.get(k)!) > BODY.indexOf(h.layer));
    const joined = new Set([...h.cells, ...higher]), all = sound(joined, 2, h.cells) ? joined : h.cells, older = !sound(all, 2, h.cells);
    const shaped = [...h.cells].map((k) => {
      const [x, y] = spot(k);
      if (!older) return { x, y, shape: shapeAt(all, x, y) };
      // of the first layouts: each pair of rows a roof of its own, its walls against the next pair hidden
      const span = spanOf(x, y), here = shapeAt(new Set([...joined].filter((c) => spanOf(...spot(c)) === span)), x, y);
      return { x, y, shape: block.shapes.has(here) ? here : shapeAt(joined, x, y) };
    });
    // signs: the corners nearest the camera first, three tiles apart, one for so many tiles; none in the angle of a wing
    const signed: Spot[] = [], angle = (x: number, y: number) => ROUND.some(([dx, dy]) => shaped.some((t) => t.x === x + dx && t.y === y + dy && t.shape.startsWith("notch")));
    const corners = shaped.filter((t) => block.signs.has(t.shape) && /^(01|12|23|03)$/.test(t.shape))
      .sort((a, b) => Number(b.shape === "03") - Number(a.shape === "03") || Number(angle(a.x, a.y)) - Number(angle(b.x, b.y)) || a.x + a.y - b.x - b.y || a.x - b.x);
    for (const c of corners) if (signed.length < Math.max(1, Math.floor(h.cells.size / 8)) && signed.every((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) >= 3)) signed.push(c);
    return shaped.flatMap((t) => {
      const tile = (signed.some((s) => s.x === t.x && s.y === t.y) ? block.signs : block.shapes).get(t.shape);
      return tile ? [{ x: t.x, y: t.y, ...tile }] : [];
    });
  }

  /**
   * The halls three and four tiles deep. Each has a look, or each of its units one; those under one roof are drawn as
   * one, whatever their outline; a lower one runs into the wall of a higher one it leans on, when the roofs allow it.
   * The outer tiles carry the walls and the first slope, those inside the rest of the roof (`<Look>Top...`).
   */
  function greatHalls(halls: readonly Hall[]): Placed[] {
    const look = new Map<string, string>(), out: Placed[] = [];
    for (const h of halls) {
      const kind = STORE_KINDS[h.layer], size = unitTiles(h.layer), one = drawOf(kind.looks, h.root, 3), first = Math.floor(2 * hash(ask.seed, ...h.root, 4));
      grown.map((t) => key(t.x, t.y)).filter((k) => h.cells.has(k)).forEach((k, i) =>
        look.set(k, LOOK_BY_UNIT.includes(h.layer) ? kind.looks[(Math.floor(i / size) + first) % kind.looks.length] : one)
      );
    }
    for (const roof of new Set([...look.values()].map((l) => STORE_ROOFS[l].roof))) {
      const { ridge } = STORE_ROOFS[roof], deep = BODY.map((k) => STORE_KINDS[k]).find((k) => k.looks.includes(roof))!.deep;
      const defs = [...kit.defs.values()].filter((d) => tileLayer(d) === `${roof}Top`), tops = deep === 3 ? linesOf(defs) : shapesOf(defs);
      const higher = [...look].filter(([, l]) => STORE_ROOFS[l].walls >= ridge - 0.05).map(([k]) => k);
      for (const own of groups(new Set([...look].filter(([, l]) => STORE_ROOFS[l].roof === roof).map(([k]) => k)))) {
        const joined = new Set([...own, ...higher]), all = sound(joined, deep, own) ? joined : new Set(own), inner = within1(all), doors = doorsOf(own, all);
        for (const k of own) {
          const [x, y] = spot(k), block = kit.blocks.get(look.get(k)!), shape = shapeAt(all, x, y);
          if (!block) continue;
          const top = !inner.has(k) ? null : deep === 3 ? SIDES.flatMap(([dx, dy], s) => inner.has(key(x + dx, y + dy)) ? [s] : []).join("") : shapeAt(inner, x, y);
          const tile = top !== null ? tops.get(top) ?? block.shapes.get("in") : (doors.has(k) ? block.signs.get(shape) : undefined) ?? block.shapes.get(shape);
          if (tile) out.push({ x, y, ...tile });
        }
      }
    }
    return out;
  }

  /** The doors of a hall: on walls somebody can stand before, those the camera sees first, four tiles apart, none in the angle of a wing. */
  function doorsOf(own: readonly string[], all: ReadonlySet<string>): Set<string> {
    const out: string[] = [];
    const walls = own.flatMap((k) => {
      const [x, y] = spot(k), shape = shapeAt(all, x, y), s = Number(shape);
      if (!/^[0-3]$/.test(shape)) return [];
      const before = key(x + SIDES[s][0], y + SIDES[s][1]);
      if (extra.has(before) || taken.has(before)) return [];
      const angle = beside(k).some((b) => all.has(b) && shapeAt(all, ...spot(b)).startsWith("notch"));
      return [{ k, v: (s === 0 || s === 3 ? 4 : 0) - (angle ? 6 : 0) - (trodden(before) ? 0 : 7) + hash(ask.seed, x, y, 61) }];
    }).sort((a, b) => b.v - a.v);
    for (const { k } of walls) {
      if (out.length < Math.max(1, Math.floor(own.length / 12)) && out.every((o) => Math.max(Math.abs(spot(o)[0] - spot(k)[0]), Math.abs(spot(o)[1] - spot(k)[1])) >= 4)) out.push(k);
    }
    return new Set(out);
  }

  /** A free piece of way (wayPieces.ts). A planted square is a line of trees; a paved one holds a bench or a lamp. */
  function addPiece(how: "wide" | "plaza", long: number, n: number, put: (p: Spot, name: string, turn?: number) => void, lay: (p: Spot, name: string) => void): void {
    const { way } = ground(), now = walk().lost, road = new Set(ask.roads);
    const newest = [4, 3, 2, 1].find((a) => kit.defs.has(`Way${a}In`));
    if (!newest) return;
    const at4 = (k: string) => ({ x: spot(k)[0], y: spot(k)[1] });
    const posts = ["BenchSingle", "LampSingle"].filter((name) => kit.defs.has(name));
    const found = findPiece(how, {
      ways: way,
      along: (k) => !piece.has(k) && !taken.has(k),
      open: (k) => room4(at4(k)) && !road.has(k) && (how === "plaza" || !way.has(k)),
      keeps: (p) => how !== "plaza" || walk([], p.strip.map(at4)).lost <= now,
      worth: (p) => {
        const c = middleOf([...p.strip, ...p.side]), [behind, ahead] = flanks(p);
        const built = (l: string[]) => l.filter((k) => [k, ...nextTo(k)].some(isBody)).length;
        const near = freshOf(p).some((k) => nextTo(k).some((m) => piece.has(m) && !p.stretch.includes(m)));
        const fresh = freshOf(p).filter((k) => !way.has(k)).length;
        return (how === "plaza" ? 1.2 * built(behind) - 0.6 * built(ahead) + 0.8 * fresh : p.side.length) - (near ? 3 : 0) - 0.15 * Math.hypot(c.x, c.y);
      },
    }, long, (...m) => hash(ask.seed, n, ...m));
    if (!found) return;
    const size = found.strip.length, post = Math.floor(size * hash(ask.seed, n, 66));
    found.strip.forEach((k, i) => {
      if (found.planted && kit.defs.has("Tree")) put(at4(k), "Tree", Math.floor(4 * hash(ask.seed, ...spot(k), 68)));
      else if (posts.length && (i === post || (size > 3 && i === (post + 2) % size))) put(at4(k), posts[(n + i) % posts.length]);
      else lay(at4(k), `Way${Math.max(1, newest - 1)}In`);
    });
    for (const k of [...found.stretch, ...found.side, ...found.link]) lay(at4(k), `Way${newest}In`);
  }

  const steps: { cell: GrowCell; unit: number }[] = [];
  const kept: GrowCell[] = ask.from ? [...ask.from.grown] : grown.map(encode);
  ask.units.forEach((unit, i) => {
    const added: Placed[] = [];
    const put = (p: Spot, name: string, turn = 0) => {
      added.push({ x: p.x, y: p.y, name, turn });
      taken.set(key(p.x, p.y), layerOf(name));
    };
    const block = kit.blocks.get(unit.target);
    if (unit.way) {
      addPiece(unit.way, unit.group ?? 1, (ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0) + i, put, (p, name) => {
        added.push({ x: p.x, y: p.y, name, turn: 0 });
        piece.set(key(p.x, p.y), +name[3]);
      });
    } else if (BODY.includes(unit.target) && block) {
      // one module, whatever the steps
      for (const c of nextUnit(unit.target)) put(c, block.cell);
    } else if (unit.target === "FP") {
      for (const p of yards(unit.steps)) put(p, YARD, Math.floor(4 * hash(ask.seed, p.x, p.y)));
    } else if (block) {
      // the relay: two tiles side by side, its marker on one
      const cells = place(2), sign = block.signs.get("03");
      if (cells && sign) put(cells[0], sign.name, sign.turn), put(cells[1], block.cell);
    } else {
      const name = [...kit.defs].find(([, d]) => tileLayer(d) === unit.target)?.[0];
      for (let j = 0; name && j < (unit.group ?? 1); j++) {
        const cells = place(1, false, added);
        if (!cells) break;
        put(cells[0], name, Math.floor(4 * hash(ask.seed, cells[0].x, cells[0].y)));
      }
    }
    for (const t of added) {
      grown.push(t);
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // the open ground, with what stands on it
  const { all: yard, way } = ground(), inner = new Set(yard);
  for (const k of taken.keys()) inner.add(k);
  // no hole in the ground: a cell shut in on three sides is taken in, when one of them is open
  for (let more = true; more;) {
    more = false;
    for (const k of [...inner]) {
      for (const n of beside(k)) {
        if (inner.has(n) || isBlocked(...spot(n)) || beside(n).filter((c) => inner.has(c)).length < 3 || !beside(n).some((c) => yard.has(c) && OPEN.includes(taken.get(c) ?? "0"))) continue;
        inner.add(n), yard.add(n), more = true;
      }
    }
  }
  // a place of a yard on its own at the end of a way gets the square it stands on
  for (const [k, l] of taken) {
    const [x, y] = spot(k);
    if (!OPEN.includes(l) || beside(k).filter((n) => inner.has(n)).length > 1) continue;
    const squares = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [key(x + a, y), key(x + a, y + b), key(x, y + b)])
      .filter((q) => q.every((c) => yard.has(c) || (!inner.has(c) && within({ x: spot(c)[0], y: spot(c)[1] }))));
    for (const c of squares.sort((a, b) => b.filter((c) => yard.has(c)).length - a.filter((c) => yard.has(c)).length)[0] ?? []) inner.add(c), yard.add(c);
  }
  const extra = about(new Set([...yard].filter((k) => OPEN.includes(taken.get(k) ?? "0"))), way);
  for (const k of extra.keys()) inner.add(k), yard.add(k);
  /** Ground a person can stand on. */
  const trodden = (k: string) => yard.has(k) && !extra.has(k) && OPEN.includes(taken.get(k) ?? "0");
  // an uneven edge: the grass comes in where nobody needs the ground
  const ground4 = (k: string) => beside(k).filter(trodden);
  /** Without this place, is all the ground still in one piece, and everything beside it still reached? */
  const spare = (k: string) => {
    const by = ground4(k);
    // nor is one next to it left with a single way out
    if (!by.length || by.some((n) => beside(n).filter((c) => c !== k && inner.has(c)).length < 2)) return false;
    const seen = new Set([by[0]]);
    for (const c of seen) for (const n of ground4(c)) if (n !== k) seen.add(n);
    if (by.some((n) => !seen.has(n))) return false;
    const served = (cells: readonly string[]) => !cells.some((c) => beside(c).includes(k)) || cells.some((c) => ground4(c).some((n) => n !== k));
    return standing().every(served) && [...taken].every(([c, l]) => BODY.includes(l) || OPEN.includes(l) || served([c]));
  };
  for (const pass of [0, 1]) {
    for (const k of [...yard].sort((a, b) => hash(ask.seed, ...spot(a), 71) - hash(ask.seed, ...spot(b), 71))) {
      if (!trodden(k) || taken.has(k) || piece.has(k) || (local(...spot(k)).u === LANE_U && local(...spot(k)).v < 2) || hash(ask.seed, ...spot(k), 72 + pass) > 0.6) continue;
      const bare = beside(k).filter((n) => !inner.has(n) && !isBlocked(...spot(n))).length;
      if (bare && spare(k)) yard.delete(k), inner.delete(k), way.delete(k);
    }
  }
  // where the edge is straight all the same, because all of it is needed: a bit wider here and there
  for (const s of [0, 1, 2, 3]) {
    const [out, on] = [SIDES[s], SIDES[(s + 1) % 4]], next = (k: string, d: readonly number[], n = 1) => key(spot(k)[0] + n * d[0], spot(k)[1] + n * d[1]);
    const edge = new Set([...yard].filter((k) => trodden(k) && !inner.has(next(k, out))));
    for (const first of [...edge].filter((k) => !edge.has(next(k, on, -1)))) {
      let long = 1;
      while (edge.has(next(first, on, long))) long++;
      if (long < STRAIGHT) continue;
      // the middle first, or nearly
      const places = Array.from({ length: long - 3 }, (_, i) => i + 1).sort((a, b) => Math.abs(a - long / 2) - Math.abs(b - long / 2) + 2 * (hash(ask.seed, ...spot(first), a) - hash(ask.seed, ...spot(first), b)));
      const wider = places.map((i) => [i, i + 1].map((n) => next(next(first, on, n), out)))
        .find((more) => more.every((k) => within({ x: spot(k)[0], y: spot(k)[1] }) && local(...spot(k)).u !== LANE_U && [next(k, out), next(k, on), next(k, on, -1)].every((n) => !inner.has(n))));
      for (const k of wider ?? []) yard.add(k), inner.add(k);
    }
  }
  for (const [k, l] of taken) if (!BODY.includes(l) && l !== "H") yard.add(k);
  // nor a way that sticks out and leads nowhere: from its end back
  for (let more = true; more;) {
    more = false;
    for (const k of yard) if (!taken.has(k) && !piece.has(k) && !extra.has(k) && beside(k).filter((n) => inner.has(n)).length < 2) yard.delete(k), inner.delete(k), more = true;
  }

  // the way in: from the main alley out to the road, else one tile over the edge
  const ahead: string[] = [], onRoad = (p: Spot) => !!ask.roads?.includes(key(p.x, p.y));
  let v = 0;
  while (trodden(key(at(LANE_U, v - 1).x, at(LANE_U, v - 1).y))) v--;
  for (let i = 1; i <= TO_ROAD; i++) {
    const p = at(LANE_U, v - i), k = key(p.x, p.y);
    if (onRoad(p)) break;
    if (!within(p) || taken.has(k) || extra.has(k)) {
      ahead.length = 0;
      break;
    }
    ahead.push(k);
    if (i === TO_ROAD) ahead.length = 0;
  }
  for (const k of ahead) yard.add(k), inner.add(k), way.add(k);
  // drawn by the building, so never where a yard was grown; only its turn is read again
  const lane = (k: string) => trodden(k) && !taken.has(k), vOf = (k: string) => local(...spot(k)).v;
  const entry = ahead.at(-1) ?? [...yard].filter((k) => lane(k) && local(...spot(k)).u === LANE_U).sort((a, b) => vOf(a) - vOf(b))[0] ?? [...yard].find(lane);

  // the ground: the ways in the paving of the age they lead to, the main alley and the yards in the building's own
  const ages = body().map(([x, y]) => ({ x, y, age: STORE_KINDS[taken.get(key(x, y))!].age as number }));
  const ageAt = (x: number, y: number) => {
    let best = 0, far = 3;
    for (const b of ages) {
      const d = Math.max(Math.abs(b.x - x), Math.abs(b.y - y));
      if (d < far || (d === far && b.age > best)) best = b.age, far = d;
    }
    return best;
  };
  // what the ground runs on to: more ground, a wall, a road, what stands in the middle of it. It ends before the rest
  const isThing = (k: string) => taken.has(k) && !OPEN.includes(taken.get(k)!) && !isBody(k);
  const wide = (k: string) => trodden(k) || isBody(k) || /^(Lean|Link)/.test(extra.get(k)?.name ?? "") || onRoad({ x: spot(k)[0], y: spot(k)[1] });
  const stood = new Set([key(0, 0), ...yard].filter((k) => !wide(k) && extra.get(k)?.name !== "Tree"));
  const amid = new Set(groups(stood).filter((g) => g.every((k) => beside(k).every((n) => wide(n) || stood.has(n))) && g.flatMap(beside).filter(trodden).length > 1).flat());
  const goesOn = (k: string) => wide(k) || amid.has(k);
  const paved = (k: string): Placed => {
    const [x, y] = spot(k), u = local(x, y).u, age = piece.get(k) ?? (u !== LANE_U && u !== SIDE_U && Math.min(own, ageAt(x, y)) || own);
    const runs = [0, 1, 2, 3].filter((s) => goesOn(beside(k)[s])).join("");
    const tile = pavings.get(age)?.get(runs);
    return tile ? { x, y, ...tile } : { x, y, name: kit.lane ?? YARD, turn: 0 };
  };
  const pavings = new Map([1, 2, 3, 4].map((a) => [a, linesOf([...kit.defs.values()].filter((d) => d.name!.startsWith(`Way${a}`)))]));
  const own = Math.max(1, ...[...pavings].filter(([, t]) => t.size).map(([a]) => a));
  // the mark of the way in is under the ground: read again, never seen
  const closed: Placed[] = entry && kit.defs.has(ENTRY) ? [{ x: spot(entry)[0], y: spot(entry)[1], name: ENTRY, turn: (front + 2) % 4 }] : [];
  for (const k of new Set([key(0, 0), ...yard])) {
    const [x, y] = spot(k), stand = extra.get(k) ?? (isThing(k) ? grown.find((t) => t.x === x && t.y === y) : undefined);
    if (trodden(k)) closed.push(paved(k));
    else if (stand && amid.has(k) && kit.defs.has(`${stand.name}On`)) closed.push({ x, y, name: `${stand.name}On`, turn: stand.turn });
    else if (extra.has(k)) closed.push({ x, y, ...extra.get(k)! });
  }
  for (const t of drawn()) closed.push(t);
  return { ok: true, names, grown: kept, closed: closed.map(encode), steps, unresolved: 0 };
}
