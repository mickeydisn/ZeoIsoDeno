/** Le tracé des chemins, calcul seul : un coude en L (jamais de diagonale), accroché au bord des bâtiments. */
import { hiddenTiles } from "@iso-engine/game/roads/tunnels.ts";
import type { Point } from "@iso-engine/game/types.ts";
import { findAround } from "./routeAround.ts";

const key = (p: Point) => `${p.x},${p.y}`;
const SIDES: Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export interface Block {
  id: number;
  cells: Point[];
  /** Its cells a path should be drawn to (an inner way, a place a joint opens: engine/game/roads/joints.ts); none: any. */
  doors?: ReadonlySet<string>;
}

/** Le pont de rondins : bois par case d'eau (undefined : pas encore cherché), eau au plus d'un coup, bois dans le sac. */
export interface Bridge {
  cost: number | undefined;
  max: number;
  wood: number;
}

export interface RouteInput {
  start: Point;
  end: Point;
  flip?: boolean;
  straight?: boolean;
  /** Drawn by hand: the tiles the mouse went over (see `follow`); the trail is exactly these, not a bend. */
  trail?: Point[];
  buildings: Block[];
  hasPath(p: Point): boolean;
  /** Pourquoi le sol de cette case ne porte pas un chemin (arbre, rocher, pente), ou null. L'eau n'est pas dite ici. */
  reasonOf(p: Point): string | null;
  isWater(p: Point): boolean;
  bridge: Bridge;
  /** A belt is being drawn: it is not laid on a path. */
  belt?: boolean;
  /** A belt: it may go under what is in its way, this many tiles at most. */
  under?: number;
}

export interface Bad {
  tile: Point;
  reason: string;
}

export interface Route {
  all: Point[];
  /** The middle of a route found over the land, its diagonal steps kept (flatRoute.ts). */
  line?: Point[];
  tiles: Point[];
  bad: Bad[];
  /** The tiles a belt goes under. */
  under: Point[];
  linked: number[];
  water: number;
  wood: number;
  short: boolean;
  dangling: boolean;
  ok: boolean;
  /** Le coude pris : true = horizontal d'abord. */
  horizFirst: boolean;
}

function fixHoriz(a: Point, b: Point): Point[] {
  const out: Point[] = [];
  const sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(b.y - a.y) || 1;
  for (let x = a.x; x !== b.x; x += sx) out.push({ x, y: a.y });
  for (let y = a.y; y !== b.y; y += sy) out.push({ x: b.x, y });
  out.push({ x: b.x, y: b.y });
  return out;
}

function fixVert(a: Point, b: Point): Point[] {
  const out: Point[] = [];
  const sx = Math.sign(b.x - a.x) || 1, sy = Math.sign(b.y - a.y) || 1;
  for (let y = a.y; y !== b.y; y += sy) out.push({ x: a.x, y });
  for (let x = a.x; x !== b.x; x += sx) out.push({ x, y: b.y });
  out.push({ x: b.x, y: b.y });
  return out;
}

/** Le chemin en L de `a` à `b` : d'abord le long de x (`horizFirst`) ou de y. Les deux bouts compris, aucune diagonale. */
export function elbow(a: Point, b: Point, horizFirst: boolean): Point[] {
  return horizFirst ? fixHoriz(a, b) : fixVert(a, b);
}

export const bigSideFirst = (a: Point, b: Point) => Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);

/** Maj : la ligne droite, sur le grand côté. La fin est ramenée sur la ligne. */
export function straightLine(a: Point, b: Point): Point[] {
  return bigSideFirst(a, b) ? fixHoriz(a, { x: b.x, y: a.y }) : fixVert(a, { x: a.x, y: b.y });
}

/** La case libre au bord de `own` la plus proche de `toward` (par un côté, `own.doors` d'abord) ; ou null. */
export function edgeTile(own: Block, toward: Point, all: Block[]): Point | null {
  const taken = new Set(all.flatMap((b) => b.cells.map(key)));
  let best: Point | null = null, bestD = Infinity, bestDoor = false;
  for (const c of own.cells) {
    const door = !!own.doors?.has(key(c));
    for (const s of SIDES) {
      const p = { x: c.x + s.x, y: c.y + s.y };
      if (taken.has(key(p))) continue;
      const d = Math.abs(p.x - toward.x) + Math.abs(p.y - toward.y);
      if (door === bestDoor ? d < bestD : door) best = p, bestD = d, bestDoor = door;
    }
  }
  return best;
}

export function blockAt(p: Point, all: Block[]): Block | null {
  return all.find((b) => b.cells.some((c) => c.x === p.x && c.y === p.y)) ?? null;
}

export function touches(cells: Point[], on: (p: Point) => boolean): boolean {
  return cells.some((c) => SIDES.some((s) => on({ x: c.x + s.x, y: c.y + s.y })));
}

/** The mouse may move back over this many tiles to take them off the trail; further, it crosses it (a loop). */
const BACK = 6;

/** The trail once the mouse is on `to`: the tiles in between are filled without a diagonal, a step back takes tiles off. */
export function follow(trail: Point[], to: Point): Point[] {
  const out = [...trail];
  while (out.length) {
    const from = out[out.length - 1], dx = to.x - from.x, dy = to.y - from.y;
    if (!dx && !dy) return out;
    const next = Math.abs(dx) >= Math.abs(dy) ? { x: from.x + Math.sign(dx), y: from.y } : { x: from.x, y: from.y + Math.sign(dy) };
    const seen = out.findLastIndex((p) => p.x === next.x && p.y === next.y);
    if (seen >= 0 && seen >= out.length - BACK) out.length = seen + 1;
    else out.push(next);
  }
  return [to];
}

/** The hand-drawn trail: cut at the buildings it starts and ends in, and led round what stands in its way. */
function byHand(trail: Point[], cost: (t: Point) => number | null, inEnd: (t: Point) => boolean): Point[] {
  let from = 0, to = trail.length;
  while (from < to - 1 && inEnd(trail[from])) from++;
  while (to > from + 1 && inEnd(trail[to - 1])) to--;
  const drawn = trail.slice(from, to), out: Point[] = [];
  for (let n = 0; n < drawn.length; n++) {
    if (cost(drawn[n]) !== null || !out.length) {
      out.push(drawn[n]);
      continue;
    }
    const after = drawn.findIndex((t, m) => m > n && cost(t) !== null);
    const way = after < 0 ? null : findAround(out[out.length - 1], drawn[after], cost);
    if (way) out.push(...way.slice(1)), n = after;
    else out.push(drawn[n]); // no way round: this tile is shown in red
  }
  const seen = new Set<string>();
  return out.filter((t) => !seen.has(key(t)) && seen.add(key(t)));
}

const HELD = new WeakMap<Block[], ReadonlyMap<string, number[]>>();
/** The places in the list of the buildings that stand on each cell; kept with the list. */
export function heldBy(all: Block[]): ReadonlyMap<string, number[]> {
  const was = HELD.get(all);
  if (was) return was;
  const out = new Map<string, number[]>();
  all.forEach((b, n) => {
    for (const c of b.cells) {
      const k = key(c), there = out.get(k);
      if (there) there.push(n);
      else out.set(k, [n]);
    }
  });
  HELD.set(all, out);
  return out;
}

/** Les cases gênées d'un tracé, et le nombre de cases d'eau. `i.under` set: a belt that may go under. */
function judge(list: Point[], i: RouteInput, taken: { has(k: string): boolean }): { bad: Bad[]; water: number; under: Point[] } {
  const bad: Bad[] = [];
  let water = 0;
  const open = (k: string) => { const [x, y] = k.split(",").map(Number); return !taken.has(k) && !i.hasPath({ x, y }); };
  const hidden = i.under ? hiddenTiles(list, open, (k) => !open(k), i.under) : new Set<string>();
  // a belt cannot be laid on a path: in the middle of its line that cuts it (at its ends it joins or extends)
  const from = list.findIndex((t) => !i.hasPath(t)), to = list.findLastIndex((t) => !i.hasPath(t));
  list.forEach((t, n) => {
    if (hidden.has(key(t))) return;
    if (i.hasPath(t)) {
      if (i.belt && n > from && n < to) bad.push({ tile: t, reason: "ground_taken" });
    } else if (taken.has(key(t))) bad.push({ tile: t, reason: "ground_taken" });
    else if (i.isWater(t)) {
      water++;
      if (i.bridge.cost === undefined) bad.push({ tile: t, reason: "need_bridge" });
    } else {
      const r = i.reasonOf(t);
      if (r) bad.push({ tile: t, reason: r });
    }
  });
  if (water > i.bridge.max && i.bridge.cost !== undefined) {
    for (const t of list) if (!i.hasPath(t) && i.isWater(t)) bad.push({ tile: t, reason: "too_much_water" });
  }
  return { bad, water, under: list.filter((t) => hidden.has(key(t))) };
}

function nothing(): Route {
  return { all: [], tiles: [], under: [], bad: [], linked: [], water: 0, wood: 0, short: false, dangling: false, ok: false, horizFirst: true };
}

export function planRoute(i: RouteInput): Route {
  let a = i.start, b = i.end;
  const bs = blockAt(a, i.buildings), be = blockAt(b, i.buildings);
  if (bs && be && bs.id === be.id) return nothing();
  // partir d'un bâtiment ou finir dessus : on s'accroche à son bord, à la case la plus proche de l'autre bout
  if (bs) a = edgeTile(bs, b, i.buildings) ?? a;
  if (be) b = edgeTile(be, a, i.buildings) ?? b;
  const taken = heldBy(i.buildings);
  // a belt drawn in one straight line is the line itself: it may go under
  const line = i.belt && i.trail && (i.trail.every((t) => t.x === i.trail![0].x) || i.trail.every((t) => t.y === i.trail![0].y));
  const trail = line ? undefined : i.trail;
  const end = (t: Point) => key(t) === key(a) || key(t) === key(b);
  const cost = (t: Point) => i.hasPath(t) ? (i.belt && !end(t) ? null : 1) : taken.has(key(t)) ? null : i.isWater(t) ? (i.bridge.cost === undefined ? null : 5) : i.reasonOf(t) ? null : 1;
  const first = i.flip ? !bigSideFirst(a, b) : bigSideFirst(a, b);
  const options = i.straight
    ? [{ h: bigSideFirst(a, b), list: straightLine(a, b) }]
    : [{ h: first, list: elbow(a, b, first) }, { h: !first, list: elbow(a, b, !first) }];
  // A belt goes under when the drag is straight or there is no way round; else it goes round like a trail.
  const across = !!i.under && (!!i.straight || a.x === b.x || a.y === b.y);
  const flat = { ...i, under: undefined }, wanted = across ? i : flat;
  // le coude voulu d'abord ; s'il gêne, l'autre est essayé avant de refuser
  const bend = (how: RouteInput) => {
    let pick = options[0], res = judge(pick.list, how, taken);
    if (!trail && (res.bad.length || res.under.length) && options.length > 1) {
      const other = judge(options[1].list, how, taken);
      if (!other.bad.length && (res.bad.length || !other.under.length)) pick = options[1], res = other;
    }
    return { pick, res };
  };
  let { pick, res } = bend(wanted);
  let all = pick.list;
  if (trail) {
    const ends = new Set([bs, be].flatMap((x) => x?.cells.map(key) ?? []));
    all = byHand(trail, cost, (t) => ends.has(key(t)));
    res = judge(all, flat, taken);
    // no way round for a belt: under, along the line drawn
    const low = i.under && res.bad.length ? judge(all, i, taken) : null;
    if (low && !low.bad.length) res = low;
  }
  // something is in the way of both bends: the trail goes round by itself (not the straight line the player holds)
  if (!trail && res.bad.length && !i.straight) {
    const way = findAround(a, b, cost);
    const round = way && judge(way, flat, taken);
    if (way && !round!.bad.length) all = way, res = round!;
  }
  if (!trail && res.bad.length && i.under && !across) {
    const low = bend(i);
    if (!low.res.bad.length) pick = low.pick, all = pick.list, res = low.res;
  }
  // no way although both ends are free: one short sentence, nothing paid
  if (res.bad.length && !i.straight && !judge([a, b], flat, taken).bad.length) res = { ...res, bad: res.bad.map((x) => ({ ...x, reason: /bridge|water/.test(x.reason) ? x.reason : "no_way" })) };
  const tiles = all.filter((t) => !i.hasPath(t) && !res.under.includes(t));
  const wood = res.water * (i.bridge.cost ?? 0);
  const short = res.bad.length === 0 && wood > i.bridge.wood;
  const near = (t: Point) => [...new Set(SIDES.flatMap((s) => taken.get(key({ x: t.x + s.x, y: t.y + s.y })) ?? []))].sort((p, q) => p - q).map((n) => i.buildings[n]);
  const linked = new Set<number>();
  for (const t of all) for (const x of near(t)) linked.add(x.id);
  if (bs) linked.add(bs.id);
  if (be) linked.add(be.id);
  const last = all[all.length - 1];
  const dangling = !near(last).length && !SIDES.some((s) => i.hasPath({ x: last.x + s.x, y: last.y + s.y })) && !be;
  return { all, tiles, under: res.under, bad: res.bad, linked: [...linked], water: res.water, wood, short, dangling, ok: res.bad.length === 0 && !short && tiles.length > 0, horizFirst: pick.h };
}

/** Effacer : la même forme (coude, ligne droite, accroche), seulement les cases qui sont un chemin. */
export function planErase(i: Pick<RouteInput, "start" | "end" | "flip" | "straight" | "trail" | "buildings" | "hasPath">): Point[] {
  const r = planRoute({ ...i, reasonOf: () => null, isWater: () => false, bridge: { cost: 0, max: 99, wood: 0 } });
  return r.all.filter((t) => i.hasPath(t));
}
