/**
 * The blocks of the mayor: a town quarter stands in the middle of the ground that the streets of the city (cityPlan.ts)
 * leave between them, not along one of them. Nothing is drawn here: a block is the free ground about a centre, up to
 * the size of its quarter, so a large one takes several side by side. Once its first court is up, short paths lead from
 * three of its sides to the streets about it.
 */
import { GROW_GAP } from "../../growing/land.ts";
import { claimFor } from "../../cityMayor/plan/ground.ts";
import { claimOf, leavesRoom, offStreets } from "../../cityMayor/plan/room.ts";
import { misfit, ofTown } from "../../cityMayor/plan/town.ts";
import { revealed } from "../../land/fog.ts";
import { type Box, box, within } from "../../streets/plots.ts";
import type { BuildDef, Placed, Point } from "../../types.ts";
import type { Hands } from "../act/hands.ts";
import { NESW } from "../../../core/sides.ts";

const key = (x: number, y: number) => `${x},${y}`;
const SIDES = NESW;
const ROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** A block is filled up to this much of the ground its quarter claims at its medium size. */
const WIDE = 1.15;
/** Tiles of street that border a block, at least: else it is out in the fields. */
const SHARED = 8;
/** No tile of a block is farther than this from the start of its quarter. */
const HALF = 14;
/** Tiles between the centres looked at, and how far from a street they are. */
const STEP = 3, AWAY = [8, 11, 14];
/** Centres whose block is measured, the nearest first, and blocks tried in the end. */
const MEASURED = 220, TRIED = 14;
/** Entries of a quarter, and the longest path to one. */
const ENTRIES = 3, LONG = 22;

interface Block extends Point {
  tiles: number;
  value: number;
}

export interface Around {
  /** May this quarter be founded there, with a way to the city? */
  ok(def: BuildDef, at: Point): boolean;
  /** The lands of the town quarters that stand, the square of the camp with them. */
  town(): Box[];
  /** The square of the camp: no quarter there. */
  plaza(): Box;
  /** The ground the quarters that stand, but `but`, still have to take. */
  reserved(but?: number): ReadonlySet<string>;
  /** The middle the city grows round. */
  centre(): Point;
}

export class Islets {
  private last?: { id: string; at: Block };
  private waiting = new Set<number>();

  constructor(private p: Hands, private around: Around) {}

  /** The start of a new quarter in the best block, or null: none. */
  find(def: BuildDef): Point | null {
    for (const id of this.waiting) this.enter(id);
    if (!ofTown(def.id)) return null;
    const { last } = this;
    if (last?.id === def.id && !this.p.s.paths[key(last.at.x, last.at.y)] && this.around.ok(def, last.at)) return { x: last.at.x, y: last.at.y };
    this.last = undefined;
    const { s, rules, world: { view } } = this.p, land = view.growLand!(s), centre = this.around.centre(), plaza = this.around.plaza(), town = this.around.town();
    const taken = new Set(s.placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y)))), saved = this.around.reserved();
    const clear = (x: number, y: number) => !taken.has(key(x, y)) && !land.water(x, y) && view.amount?.(x, y) === undefined && revealed(s, rules, x, y) && !view.blocked!([{ x, y }]);
    const known = new Map<string, boolean>(), street = (k: string) => !!s.paths[k];
    // a tile is left between a block and what stands, and what is kept for a quarter is not taken
    const free = (x: number, y: number) => {
      const k = key(x, y);
      let v = known.get(k);
      if (v === undefined) known.set(k, v = !s.paths[k] && !saved.has(k) && !within(plaza, x, y) && clear(x, y) && !ROUND.some(([dx, dy]) => taken.has(key(x + dx, y + dy))));
      return v;
    };
    const streets = Object.keys(s.paths).map((k) => k.split(",").map(Number)).filter(([x, y]) => Math.hypot(x - centre.x, y - centre.y) < 90);
    const centres = new Map<string, Point>();
    for (const [x, y] of streets) {
      for (const d of AWAY) for (const [dx, dy] of ROUND) {
        const t = { x: Math.round((x + dx * d) / STEP) * STEP, y: Math.round((y + dy * d) / STEP) * STEP };
        centres.set(key(t.x, t.y), t);
      }
    }
    const near = [...centres.values()].filter((t) => free(t.x, t.y)).map((t) => ({ t, d: Math.hypot(t.x - centre.x, t.y - centre.y) })).sort((a, b) => a.d - b.d);
    // a first quarter grows into the second sort of its family: its block holds that one
    const medium = Math.max(claimOf(def.id, centre).need, claimOf(def.id.replace(/1$/, "2"), centre).need) + 1, wet = (x: number, y: number) => land.water(x, y) && !s.paths[key(x, y)];
    const list: Block[] = [];
    let measured = 0;
    for (const { t, d } of near) {
      if (measured >= MEASURED) break;
      // a block already found holds this centre: it would be much the same
      if (list.some((b) => Math.abs(b.x - t.x) + Math.abs(b.y - t.y) <= STEP)) continue;
      const level = land.level(t.x, t.y);
      const open = (x: number, y: number) => Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= HALF && free(x, y) && Math.abs(land.level(x, y) - level) <= GROW_GAP;
      const tiles = fill(t, medium * WIDE, open);
      measured++;
      if (tiles.size < medium) continue;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, mx = 0, my = 0;
      const loose = new Set<string>(), shared = new Set<string>();
      for (const k of tiles) {
        const [x, y] = k.split(",").map(Number);
        x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y), mx += x, my += y;
        for (const [dx, dy] of ROUND) {
          const n = key(x + dx, y + dy);
          if (tiles.has(n)) continue;
          if (s.paths[n]) shared.add(n);
          else if (!saved.has(n) && clear(x + dx, y + dy)) loose.add(n);
        }
      }
      // it leans on the streets that stand, and it is no tongue of land
      if (shared.size < SHARED || tiles.size < 0.45 * (x1 - x0 + 1) * (y1 - y0 + 1)) continue;
      const off = Math.hypot(mx / tiles.size - t.x, my / tiles.size - t.y);
      // the most closed in first: by the streets, and by the quarters beside it
      const value = d + misfit(town, box(x0, x1, y0, y1), wet) + 0.3 * loose.size - 0.3 * shared.size + 3 * off;
      list.push({ x: t.x, y: t.y, tiles: tiles.size, value });
    }
    const claims = s.placed.filter((q) => q.grow && !q.part).map((q) => claimFor(s, rules, q));
    const grows = (x: number, y: number, c: Point) => !taken.has(key(x, y)) && offStreets(street, x, y) && !land.water(x, y) && Math.abs(land.level(x, y) - land.level(c.x, c.y)) <= GROW_GAP;
    let tries = 0;
    for (const b of list.sort((a, b) => a.value - b.value)) {
      if (!leavesRoom(claims, claimOf(def.id, b), grows)) continue;
      if (++tries > TRIED) break;
      if (!this.around.ok(def, b)) continue;
      this.last = { id: def.id, at: b };
      return { x: b.x, y: b.y };
    }
    return null;
  }

  /** Is the quarter just put up in a block? Its ways in then come once its court stands. */
  close(q: Placed): boolean {
    const b = this.last?.at;
    if (!b || b.x !== q.x || b.y !== q.y) return false;
    this.last = undefined;
    this.waiting.add(q.id);
    return true;
  }

  private lay(tiles: Point[]): void {
    if (!tiles.length) return;
    if (!this.p.send({ type: "path", tiles, on: true }).some((e) => e.type === "refused")) return;
    for (const t of tiles) this.p.send({ type: "path", tiles: [t], on: true });
  }

  /** Short paths from the first court of the quarter to the streets, from three of its sides, the shortest first. */
  enter(id: number): void {
    const q = this.p.at(id);
    if (!q) return void this.waiting.delete(id);
    if (!q.grow?.grown.length) return;
    this.waiting.delete(id);
    const own = new Set(q.cells.map((c) => key(c.x, c.y)));
    const mid = { x: q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length, y: q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length };
    const had = SIDES.map(([dx, dy]) => q.cells.some((c) => !own.has(key(c.x + dx, c.y + dy)) && this.p.s.paths[key(c.x + dx, c.y + dy)]));
    let entries = had.filter(Boolean).length;
    const lines = SIDES.flatMap((side, d) => had[d] ? [] : [this.line(q, own, mid, side)].filter((l) => l.length)).sort((a, b) => a.length - b.length);
    for (const line of lines) {
      if (entries >= ENTRIES) break;
      this.lay(line);
      entries++;
    }
  }

  /** The way from that side of the court to the first street that lies on that side. */
  private line(q: Placed, own: Set<string>, mid: Point, [sx, sy]: number[]): Point[] {
    const { s, rules, world: { view } } = this.p, land = view.growLand!(s), level = land.level(q.x, q.y);
    const taken = new Set(s.placed.flatMap((x) => x.cells.map((c) => key(c.x, c.y)))), saved = this.around.reserved(q.id);
    const free = (x: number, y: number) => !taken.has(key(x, y)) && !saved.has(key(x, y)) && !land.water(x, y) && view.amount?.(x, y) === undefined && revealed(s, rules, x, y) && Math.abs(land.level(x, y) - level) <= 4;
    const from = new Map<string, Point | null>();
    let front: Point[] = [];
    for (const c of q.cells) {
      const t = { x: c.x + sx, y: c.y + sy }, k = key(t.x, t.y);
      if (!own.has(k) && !s.paths[k] && free(t.x, t.y) && !from.has(k)) from.set(k, null), front.push(t);
    }
    // straight on before turning
    const steps = [[sx, sy], ...SIDES.filter(([x, y]) => x !== sx || y !== sy)];
    for (let n = 0; n < LONG && front.length; n++) {
      const next: Point[] = [];
      for (const t of front) {
        const ahead = (t.x - mid.x) * sx + (t.y - mid.y) * sy, across = Math.abs((t.x - mid.x) * sy - (t.y - mid.y) * sx);
        if (ahead >= across && SIDES.some(([dx, dy]) => s.paths[key(t.x + dx, t.y + dy)])) {
          const out: Point[] = [];
          for (let at: Point | null | undefined = t; at; at = from.get(key(at.x, at.y))) out.push(at);
          return out;
        }
        for (const [dx, dy] of steps) {
          const to = { x: t.x + dx, y: t.y + dy }, k = key(to.x, to.y);
          if (!from.has(k) && !s.paths[k] && free(to.x, to.y)) from.set(k, t), next.push(to);
        }
      }
      front = next;
    }
    return [];
  }
}

/** The free tiles about `t`, the nearest first, `most` of them at most. */
function fill(t: Point, most: number, open: (x: number, y: number) => boolean): Set<string> {
  const out = new Set<string>(), seen = new Set<string>([key(t.x, t.y)]), rings: Point[][] = [[t]];
  for (let i = 0; i < rings.length && out.size < most; i++) {
    for (let j = 0; j < (rings[i]?.length ?? 0) && out.size < most; j++) {
      const a = rings[i][j];
      out.add(key(a.x, a.y));
      for (const [dx, dy] of SIDES) {
        const b = { x: a.x + dx, y: a.y + dy }, k = key(b.x, b.y);
        if (seen.has(k) || !open(b.x, b.y)) continue;
        seen.add(k);
        (rings[Math.max(i, Math.round(2 * Math.hypot(b.x - t.x, b.y - t.y)))] ??= []).push(b);
      }
    }
    while (i + 1 < rings.length && !rings[i + 1]) i++;
  }
  return out;
}
