/**
 * "Tracer un chemin": a dirt path one tile wide from the trading house of a village to the nearest paths of the city,
 * round the water and the buildings, along the level ground. Laid as road works, at the price of a path drawn by hand.
 */
import { builtTiles } from "./built.ts";
import { Refusal } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { revealed } from "./fog.ts";
import { tileKey } from "./graph.ts";
import { builtOf } from "./kinds.ts";
import { bridgeCost } from "./paths.ts";
import { isBelt } from "./roads.ts";
import { orderRoad } from "./roadWorks.ts";
import { doorsOf, spread, startsOf, tradeWay, villageDoor, walkable } from "./tradePath.ts";
import type { GameState, Point, Rules, Why, WorldView } from "./types.ts";

/** Tiles looked at, at most; tiles between two nodes of the road (the length of a street, streets/network.ts). */
const MOST = 400_000, NODE = 33;
/** What a tile costs: already a path, a level up or down, water. */
const LAID = 0.6, CLIMB = 6, WET = 25;
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** Why no road can be traced to this village now, or null. Cheap: the search itself may still find no way. */
export function canTrace(s: GameState, rules: Rules, village: string, view?: WorldView): Why | null {
  const def = rules.neighbours?.find((v) => v.id === village);
  if (!rules.settings.trade || s.planet || !def || def.age > s.age) return { code: "unknown" };
  const door = villageDoor(s, rules, village, view)!;
  if (!revealed(s, rules, door.x, door.y)) return { code: "in_fog" };
  if (!builtOf(s, rules, "depot").length) return { code: "trade_no_depot" };
  if (tradeWay(s, rules, null, village, view)) return { code: "trade_linked" };
  const work = s.tradeRoads?.[village]?.work;
  return work !== undefined && s.roadWorks?.list.some((w) => w.id === work) ? { code: "trade_building" } : null;
}

/** The paths of the city, and the tiles beside the reserves: where a traced road may end. */
function cityTiles(s: GameState, rules: Rules): Set<string> {
  const depots = startsOf(s, rules, null), open = walkable(s), out = new Set<string>();
  for (const p of spread(doorsOf(depots, open), open)) out.add(tileKey(p.x, p.y));
  if (!out.size) for (const d of depots) for (const c of d.cells) for (const [dx, dy] of SIDES) out.add(tileKey(c.x + dx, c.y + dy));
  return out;
}

interface Node extends Point {
  cost: number;
  rank: number;
  from: Node | null;
}

/** The open nodes, the cheapest first. */
class Heap {
  private readonly list: Node[] = [];
  get size() {
    return this.list.length;
  }
  push(n: Node) {
    const open = this.list;
    let i = open.push(n) - 1;
    for (let up; i > 0 && open[up = (i - 1) >> 1].rank > n.rank; i = up) open[i] = open[up];
    open[i] = n;
  }
  pop(): Node {
    const open = this.list, top = open[0], last = open.pop()!;
    if (open.length) {
      let i = 0;
      for (let k = 1; k < open.length; k = 2 * i + 1) {
        if (k + 1 < open.length && open[k + 1].rank < open[k].rank) k++;
        if (open[k].rank >= last.rank) break;
        open[i] = open[k], i = k;
      }
      open[i] = last;
    }
    return top;
  }
}

/** The cheapest line from the door to the city, or null. */
function findLine(c: Ctx, door: Point): Point[] | null {
  const { s, rules, view } = c;
  const goals = cityTiles(s, rules), built = builtTiles(s.placed), level = view?.growLand?.(s).level, bridges = bridgeCost(s, rules) !== undefined;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const k of goals) {
    const [x, y] = k.split(",").map(Number);
    x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
  }
  const ahead = (x: number, y: number) => LAID * (Math.max(x0 - x, 0, x - x1) + Math.max(y0 - y, 0, y - y1));
  const open = new Heap(), best = new Map<string, number>();
  /** What stepping on the tile costs, or null when no path goes there. */
  const price = (x: number, y: number): number | null => {
    const k = tileKey(x, y), v = s.paths[k];
    if (v) return isBelt(v) ? null : LAID;
    if (built.has(k) || view?.amount?.(x, y) !== undefined || !revealed(s, rules, x, y)) return null;
    if (view?.water?.([{ x, y }]).length) return bridges ? WET : null;
    return view?.blocked?.([{ x, y }]) === "ground_taken" ? null : 1;
  };
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = door.x + dx, y = door.y + dy;
      if (price(x, y) === null) continue;
      const cost = Math.hypot(dx, dy);
      best.set(tileKey(x, y), cost);
      open.push({ x, y, cost, rank: cost + ahead(x, y), from: null });
    }
  }
  for (let seen = 0; open.size && seen < MOST; seen++) {
    const n = open.pop();
    if (n.cost > best.get(tileKey(n.x, n.y))!) continue;
    if (goals.has(tileKey(n.x, n.y))) {
      const line: Point[] = [];
      for (let at: Node | null = n; at; at = at.from) line.push({ x: at.x, y: at.y });
      return line;
    }
    const here = level?.(n.x, n.y) ?? 0;
    for (const [dx, dy] of SIDES) {
      const x = n.x + dx, y = n.y + dy, step = price(x, y);
      if (step === null) continue;
      // a turn costs a hair: the road runs straight where nothing asks for a bend
      const turn = n.from && (n.x - n.from.x !== dx || n.y - n.from.y !== dy) ? 0.05 : 0;
      const cost = n.cost + step + turn + CLIMB * Math.abs((level?.(x, y) ?? 0) - here), k = tileKey(x, y);
      if (cost >= (best.get(k) ?? Infinity)) continue;
      best.set(k, cost);
      open.push({ x, y, cost, rank: cost + ahead(x, y), from: n });
    }
  }
  return null;
}

export function traceRoad(c: Ctx, id: string): Why | null {
  const { s, rules } = c, no = canTrace(s, rules, id, c.view);
  if (no) return no;
  // from the city to the door
  const line = findLine(c, villageDoor(s, rules, id, c.view)!);
  if (!line) return { code: "trade_no_way" };
  // only what is not a path yet is laid
  const tiles = line.filter((t) => !s.paths[tileKey(t.x, t.y)]);
  if (!tiles.length) return { code: "trade_linked" };
  const order = (flat: boolean) => orderRoad(c, { tiles, kind: "earth", flat, by: "player", paid: true });
  let work: number;
  try {
    work = order(true);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    work = order(false); // the ground cannot be levelled there: the path follows it
  }
  const nodes = line.filter((_, i) => i && i % NODE === 0);
  s.tradeRoads = { ...s.tradeRoads, [id]: { work, nodes } };
  c.events.push({ type: "roadTraced", id, tiles: tiles.length });
  return null;
}
