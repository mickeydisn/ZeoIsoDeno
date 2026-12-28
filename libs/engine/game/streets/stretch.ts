/**
 * The stretches of road, from one crossing to the next: what "upgrade" takes in one go. Every road tile is in one
 * stretch, full width: the tiles of a crossing go with a stretch beside it. A bend or a long run cuts nothing.
 * Rails and belts are no roads. Read from the map and kept while the road tiles stay the same. Pure.
 */
import { tileKey } from "../graph.ts";
import { isBelt, kindOf, PATH_KINDS, pathBill } from "../roads.ts";
import type { GameState, PathKind, PathTile, Point, Rules } from "../types.ts";

/** How far the arms of a crossing are looked for: enough for streets two or three wide. */
const R = 3;

export const isRoad = (v: PathTile | undefined): boolean => !!v && !isBelt(v) && kindOf(v) !== "rail" && kindOf(v) !== "erail";

/** The ring `R` tiles away, in order. */
const RING: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let i = -R; i < R; i++) out.push([i, -R]);
  for (let i = -R; i < R; i++) out.push([R, i]);
  for (let i = R; i > -R; i--) out.push([i, R]);
  for (let i = R; i > -R; i--) out.push([-R, i]);
  return out;
})();
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const SIDE = 2 * R + 1;

/** Is this tile in a crossing: three arms or more leave it (a street passing near, not joined, is no arm), or all around is road. */
function crossing(road: ReadonlySet<string>, { x, y }: Point): boolean {
  const seen = new Uint8Array(SIDE * SIDE), list = [R * SIDE + R];
  seen[list[0]] = 1;
  for (let i = 0; i < list.length; i++) {
    const a = list[i] % SIDE - R, b = (list[i] / SIDE | 0) - R;
    for (const [dx, dy] of AROUND) {
      const u = a + dx, v = b + dy;
      if (u < -R || u > R || v < -R || v > R) continue;
      const k = (v + R) * SIDE + u + R;
      if (!seen[k] && road.has(tileKey(x + u, y + v))) seen[k] = 1, list.push(k);
    }
  }
  const on = RING.map(([u, v]) => seen[(v + R) * SIDE + u + R] === 1), first = on.indexOf(false);
  if (first < 0) return true;
  let arms = 0;
  for (let i = 1; i <= RING.length; i++) if (on[(first + i) % RING.length] && !on[(first + i - 1) % RING.length]) arms++;
  return arms >= 3;
}

interface Index {
  road: Set<string>;
  list: Point[][];
  of: Map<string, number>;
}

function read(road: Set<string>): Index {
  const tiles = [...road].map((k) => {
    const i = k.indexOf(",");
    return { k, x: Number(k.slice(0, i)), y: Number(k.slice(i + 1)) };
  });
  const cross = new Set(tiles.filter((t) => crossing(road, t)).map((t) => t.k));
  const of = new Map<string, number>(), list: Point[][] = [];
  const put = (id: number, x: number, y: number) => (of.set(tileKey(x, y), id), list[id].push({ x, y }));
  /** Gives the free neighbours of the tiles of `queue` to their stretch, nearest first. */
  const spread = (queue: Point[], may: (k: string) => boolean) => {
    for (let i = 0; i < queue.length; i++) {
      const { x, y } = queue[i], id = of.get(tileKey(x, y))!;
      for (const [dx, dy] of AROUND) {
        const k = tileKey(x + dx, y + dy);
        if (of.has(k) || !road.has(k) || !may(k)) continue;
        put(id, x + dx, y + dy);
        queue.push({ x: x + dx, y: y + dy });
      }
    }
  };
  const from = (x: number, y: number, may: (k: string) => boolean) => (list.push([]), put(list.length - 1, x, y), spread([{ x, y }], may));
  // the runs between the crossings, then the crossings to the run beside them, then those with no run at all
  for (const t of tiles) if (!cross.has(t.k) && !of.has(t.k)) from(t.x, t.y, (k) => !cross.has(k));
  spread(list.flat(), () => true);
  for (const t of tiles) if (!of.has(t.k)) from(t.x, t.y, () => true);
  return { road, list, of };
}

const KEPT = new WeakMap<object, Index>();
let last: Index | undefined;

function indexOf(paths: GameState["paths"]): Index {
  let got = KEPT.get(paths);
  if (got) return got;
  const road = new Set<string>();
  for (const k in paths) if (isRoad(paths[k])) road.add(k);
  // another object, the same road tiles (a copy of the game, a better kind laid): read once
  const same = last && last.road.size === road.size && [...road].every((k) => last!.road.has(k));
  KEPT.set(paths, got = last = same ? last! : read(road));
  return got;
}

/** All the stretches of the map. */
export const stretches = (paths: GameState["paths"]): Point[][] => indexOf(paths).list;

/** The tiles of the stretch under x,y; null: no road there. Not to be changed. */
export function stretchAt(paths: GameState["paths"], x: number, y: number): Point[] | null {
  const k = tileKey(x, y);
  if (!isRoad(paths[k])) return null;
  const at = indexOf(paths), id = at.of.get(k);
  return id === undefined ? null : at.list[id];
}

/** The road kinds open now, the best first. */
export function roadKinds(s: GameState, rules: Rules): PathKind[] {
  const defs = rules.settings.pathKinds;
  return (Object.keys(PATH_KINDS) as PathKind[]).filter((k) => {
    const d = defs[k];
    return !!d && isRoad(k === "planks" ? true : k) && s.age >= (d.age ?? 0) && (!d.needs || s.unlocks.includes(d.needs));
  }).sort((a, b) => defs[b].speed - defs[a].speed);
}
export const bestKind = (s: GameState, rules: Rules): PathKind => roadKinds(s, rules)[0] ?? "earth";

/** What upgrading a stretch to `kind` takes: the tiles it changes, and the bill (that of `pathBill`). */
export function stretchBill(s: GameState, rules: Rules, tiles: readonly Point[], kind: PathKind) {
  const rank = rules.settings.pathKinds[kind]?.speed ?? 0;
  const better = tiles.filter((t) => {
    const v = s.paths[tileKey(t.x, t.y)];
    return isRoad(v) && isRoad(kind === "planks" ? true : kind) && rules.settings.pathKinds[kindOf(v!)].speed < rank;
  });
  const bill = pathBill(s, rules, better, kind);
  const lines = bill.item ? [{ item: bill.item, need: bill.need, have: bill.have }, ...(bill.also ?? [])] : [];
  return { tiles: better, lines: lines.filter((l) => l.need > 0), young: bill.young };
}
