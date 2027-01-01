/**
 * The town of a new game as the mayor himself would draw it: his streets and his plots, asked one quarter after another.
 * Imported by page.ts (no command of its own); the mayor's own code (place/land), no game is played.
 * Gives `ground(rules, land)`: `found(sort, age, item)` a plot on the map, `walks(plots)` the ways along the streets.
 */
import { explore } from "../../../libs/engine/game/mayor/see/atlas.ts";
import { areaSize } from "../../../libs/engine/game/land/fog.ts";
import { claimOf } from "../../../libs/engine/game/cityMayor/plan/room.ts";
import type { Point, Rules } from "../../../libs/engine/game/types.ts";
import { Player } from "../../../libs/server/play/player.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

/** Tiles about the camp, each way, that the distances and the picture cover. */
const HALF = 200;
/** Patches this near to a plot are within its reach. */
const REACH = 24;
/** Tiles of street for each quarter: played towns have 52 to 71 (round 17). */
const STREET = 60;

export interface Plot extends Point {
  start: Point;
  cells: Point[];
  items: Set<string>;
}

export function ground(rules: Rules, land: string) {
  const world = realWorld(rules, undefined, undefined, land), p = new Player(rules, world);
  const camp = { x: Math.round(p.land.camp.x), y: Math.round(p.land.camp.y) };
  const work = explore(rules, world.reader, camp);
  let next = work.next();
  while (!next.done) next = work.next();
  const atlas = next.value;
  // all the land is known to who plans it
  const seen: Record<string, true> = {}, size = areaSize(rules), most = Math.ceil(HALF / size) + 1;
  for (let x = -most; x <= most; x++) for (let y = -most; y <= most; y++) seen[`${x},${y}`] = true;
  Object.assign(p.s, { atlas, seen_areas: seen });
  const level = (x: number, y: number) => world.view.growLand!({ placed: [], paths: {} } as never).level(x, y);
  const paved = new Map<string, number>();
  let ids = 10_000;
  // the streets never take more than this, or a test of the page runs for many minutes
  const until = performance.now() + 60_000;

  /** The blob a quarter takes from its start: free tiles, level enough, up to the size the mayor keeps for it. */
  const blob = (build: string, at: Point): Point[] => {
    const want = Math.max(30, claimOf(build, at).need), taken = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => `${c.x},${c.y}`)));
    const seen = new Set([`${at.x},${at.y}`]), cells: Point[] = [], base = level(at.x, at.y);
    let front = [{ x: at.x, y: at.y }];
    while (front.length && cells.length < want) {
      front.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
      const c = front.shift()!;
      cells.push(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = { x: c.x + dx, y: c.y + dy }, k = `${t.x},${t.y}`;
        if (seen.has(k) || taken.has(k) || p.s.paths[k] || world.water(t.x, t.y) || Math.abs(level(t.x, t.y) - base) > 6 || world.view.amount!(t.x, t.y) !== undefined) continue;
        seen.add(k);
        front.push(t);
      }
    }
    return cells;
  };

  /** The mayor's own place for a quarter of this sort, its streets laid; null: he finds none. */
  const found = (sort: string, age: number, item?: string): Plot | null => {
    const def = rules.builds.find((b) => b.id === sort)!;
    p.s = { ...p.s, age };
    // as many streets as a played town has for its quarters (about 60 tiles each): his own next streets, several from
    // one reading of the town (a reading is what costs), and no more of them after a while
    const short = () => Object.keys(p.s.paths).length < STREET * (p.s.placed.length + 1);
    if (short() && performance.now() < until) {
      for (const section of p.land.plan.next({ do: "extend" })) if (short()) p.land.plan.lay(section);
    }
    const spot = p.land.spot(def, p.land.camp, false, undefined, item);
    if (!spot) return null;
    if (spot.road.length) p.send({ type: "path", tiles: spot.road, on: true });
    const cells = blob(sort, spot), q = { id: ids++, build: sort, x: spot.x, y: spot.y, r: 0, cells, built: true, store: [], input: [], grow: { done: [], names: ["Entry"], grown: [] as unknown[], closed: [] } };
    // a new state each time: the mayor keeps what he read of one state
    p.s = { ...p.s, placed: [...p.s.placed, q as never] };
    // a quarter in a block of streets gets its ways in, once its court stands (it does at once here)
    if (p.land.islets.close(q as never)) {
      q.grow.grown = [[0, 0, 0, 0, 0]];
      p.land.islets.enter(q.id);
      q.grow.grown = [];
    }
    for (const k in p.s.paths) if (!paved.has(k)) paved.set(k, age);
    const items = new Set(Object.entries(atlas.items).filter(([, list]) => list.some((_, i) => i % 4 === 0 && Math.hypot(list[i] - spot.x, list[i + 1] - spot.y) <= REACH)).map(([id]) => id));
    if (item) items.add(item);
    const mid = { x: cells.reduce((n, c) => n + c.x, 0) / cells.length, y: cells.reduce((n, c) => n + c.y, 0) / cells.length };
    return { x: mid.x, y: mid.y, start: { x: spot.x, y: spot.y }, cells, items };
  };

  /**
   * The shapes, once all the streets are laid: the plots grow together, a tile each in turn, over free ground. A street,
   * the water or a neighbour stops them, so that a quarter takes the shape of its block.
   */
  const shape = (plots: Plot[]) => {
    const taken = new Set<string>(), noise = (x: number, y: number) => ((x * 73856093 ^ y * 19349663) >>> 0) % 97 / 97;
    const want = plots.map((q) => q.cells.length), fronts = plots.map((q) => [{ ...q.start, n: 0 }]), base = plots.map((q) => level(q.start.x, q.start.y));
    plots.forEach((q) => q.cells = []);
    for (let grown = true; grown;) {
      grown = false;
      plots.forEach((q, i) => {
        const front = fronts[i];
        while (front.length && q.cells.length < want[i]) {
          let best = 0;
          for (let k = 1; k < front.length; k++) if (front[k].n < front[best].n) best = k;
          const c = front.splice(best, 1)[0], key = `${c.x},${c.y}`;
          if (taken.has(key) || p.s.paths[key] || world.water(c.x, c.y) || world.view.amount!(c.x, c.y) !== undefined || Math.abs(level(c.x, c.y) - base[i]) > 6) continue;
          taken.add(key);
          q.cells.push({ x: c.x, y: c.y });
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) front.push({ x: c.x + dx, y: c.y + dy, n: c.n + 0.5 + noise(c.x + dx, c.y + dy) });
          grown = true;
          break;
        }
      });
    }
    for (const q of plots) {
      if (!q.cells.length) continue;
      q.x = q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length;
      q.y = q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length;
    }
  };

  const W = 2 * HALF + 1, x0 = camp.x - HALF, y0 = camp.y - HALF;
  /** Tiles walked from each plot to each other: on a street 1 a tile, off it 2, on water 6. */
  const walks = (plots: Plot[]): number[][] => {
    const cost = new Uint8Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) cost[j * W + i] = p.s.paths[`${x0 + i},${y0 + j}`] ? 2 : world.water(x0 + i, y0 + j) ? 12 : 4;
    const at = (q: Point) => Math.min(W - 1, Math.max(0, Math.round(q.y) - y0)) * W + Math.min(W - 1, Math.max(0, Math.round(q.x) - x0));
    return plots.map((from) => {
      const d = new Int32Array(W * W).fill(1e9), buckets: number[][] = [[at(from)]];
      d[at(from)] = 0;
      const ends = new Set(plots.map(at));
      for (let v = 0; v < buckets.length && ends.size; v++) {
        for (const c of buckets[v] ?? []) {
          if (d[c] !== v) continue;
          ends.delete(c);
          for (const n of [c % W ? c - 1 : -1, c % W < W - 1 ? c + 1 : -1, c - W, c + W]) {
            if (n < 0 || n >= W * W) continue;
            const m = v + cost[n];
            if (m < d[n]) d[n] = m, (buckets[m] ??= []).push(n);
          }
        }
      }
      return plots.map((to) => d[at(to)] / 2);
    });
  };

  /** The map for the page: one letter every `step` tiles, and the streets with the age that laid them. */
  const picture = (half: number, step = 2) => {
    const rows: string[] = [], n = Math.floor(2 * half / step);
    for (let j = 0; j < n; j++) {
      let row = "";
      for (let i = 0; i < n; i++) {
        const x = camp.x - half + i * step, y = camp.y - half + j * step;
        row += world.water(x, y) ? "w" : world.view.amount!(x, y) !== undefined ? "o" : world.view.blocked!([{ x, y }]) ? "r" : String(Math.max(0, Math.min(9, Math.floor(level(x, y) / 6))));
      }
      rows.push(row);
    }
    return { x0: camp.x - half, y0: camp.y - half, step, rows, paths: [...paved].map(([k, age]) => [...k.split(",").map(Number), age]) };
  };
  return { camp, found, shape, walks, picture };
}
