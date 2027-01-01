/**
 * The ground of « Le Rempart », as a plant of « La Fonderie » (foundry/types.ts) so that its belts, its panel and its picture
 * are the very same, within a fence: a gate where resources come in for ever, the store to defend, and the ways of the monsters,
 * known from the start. Same arena and seed: same ground. Pure.
 */
import type { ArenaGround } from "../decks/types.ts";
import { HEART } from "../horde/fence.ts";
import { chance } from "../foundry/deal.ts";
import { back, farOf, inYard, openCell, stepOf } from "../foundry/ground.ts";
import { addMachine, gatePost, kiosk, mainGround, portTiles } from "../foundry/place.ts";
import { itemOfGood } from "../foundry/sector.ts";
import type { Dir, Parcel, Plant } from "../foundry/types.ts";
import { AGE_OF, type Card, FACES, type Good, goodOf } from "../linked/core.ts";
import type { Grid } from "../walk.ts";

export interface Ground { grid: Grid; arena?: Pick<ArenaGround, "houses" | "yard" | "doors"> }
export interface Field {
  p: Plant;
  /** The machines of the gate and of the store. */
  gate: number;
  store: number;
  /** The ways out of the gate; the second opens later. */
  doors: number[];
  /** The two resources, each with how much of the stream it is. */
  goods: { good: Good; many: number }[];
  /** The ways of the monsters, tile by tile, from far out to the store. */
  lanes: number[][];
}
export const LANES = 3;
/** Tiles out of their door where the monsters gather. */
const AWAY = 6;
const FAR = 1e9;
const NEAR = [[1, 0, 1, 4], [0, 1, 2, 8], [-1, 0, 4, 1], [0, -1, 8, 2]] as const;

/** The age of some cards: that of the oldest-grown. */
export const ageFor = (cards: readonly Card[]): number => Math.max(1, ...cards.map((c) => AGE_OF[c] ?? 1));
/** What a Rempart of these cards takes (arms, with how many), and what it gives. */
export function goodsFor(cards: readonly Card[]): { takes: Field["goods"]; gives: Good[] } {
  const takes = new Map<Good, number>(), gives = new Set<Good>(), age = ageFor(cards);
  for (const c of cards) for (const [good, n] of Object.entries(FACES.rempart[c]?.flux ?? {}) as [Good, number][]) n < 0 ? takes.set(good, (takes.get(good) ?? 0) - n) : gives.add(good);
  // (two kinds at least: the arms of the age complete what the cards ask)
  for (const k of ["w1", "w2"] as const) if (takes.size < 2 && !takes.has(goodOf(age, k))) takes.set(goodOf(age, k), 1);
  return { takes: [...takes].slice(0, 2).map(([good, many]) => ({ good, many })), gives: [...gives] };
}
/** A parcel of the resource `i`: each has its box and its colour, to be told apart on a belt. */
export const parcelOf = (good: Good, i: number): Parcel => ({ item: itemOfGood(good), wrap: i ? "barrel" : "crate", paint: i ? 2 : 1, stamp: false, ribbon: false, pep: 0 });

/** One step of a monster from a cell: nothing there, no fence between, no step too high. -1: it cannot. */
function stepTo(p: Plant, c: number, [dx, dy, bit, back]: (typeof NEAR)[number]): number {
  const { w, h, level, solid, walls } = p.grid, x = c % w + dx, y = Math.floor(c / w) + dy;
  if (x < 0 || y < 0 || x >= w || y >= h) return -1;
  const to = y * w + x;
  if (solid[to] || level[to] < 0 || p.house.has(to)) return -1;
  return (walls && (walls[c] & bit || walls[to] & back)) || Math.abs(level[c] - level[to]) > 2 ? -1 : to;
}
/** Steps to the nearest of these cells. */
function spread(p: Plant, from: readonly number[]): Int32Array {
  const way = new Int32Array(p.grid.w * p.grid.h).fill(FAR), queue = [...from];
  for (const c of from) way[c] = 0;
  for (const c of queue) for (const near of NEAR) {
    const to = stepTo(p, c, near);
    if (to >= 0 && way[to] > way[c] + 1) way[to] = way[c] + 1, queue.push(to);
  }
  return way;
}
/** From a door of the fence straight out, tile by tile. */
function outside(p: Plant, door: readonly number[]): number[] {
  const ways = NEAR.map((n) => {
    const out: number[] = [];
    for (let c = stepTo(p, door[0], n); c >= 0 && !inYard(p, c) && out.length < AWAY; c = stepTo(p, c, n)) out.push(c);
    return out;
  });
  return ways.reduce((a, b) => b.length > a.length ? b : a);
}
const none = (): never => { throw new Error("pas de place pour un rempart dans cette arène"); };

export function fieldOf({ grid, arena }: Ground, cards: readonly Card[], seed: number, gold: number): Field {
  const p: Plant = { grid, machines: [], house: new Map(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: gold, last: [], events: [], called: "vague", ...(arena?.yard && { yard: new Set(arena.yard) }) };
  const R = chance(seed), { w } = grid, at = (m: number) => p.machines[m].cells[0], X = (c: number) => c % w, Y = (c: number) => Math.floor(c / w);
  for (const h of arena?.houses ?? []) {
    const cells = h.cells.filter((c) => c >= 0 && grid.level[c] >= 0);
    if (cells.length) addMachine(p, "other", h.target, cells, h.top);
  }
  // (within a fence: what comes in, what goes out, then a door for each way of the monsters)
  const [into, off, ...raids] = arena?.doors ?? [];
  const main = mainGround(p), named = (m: number | undefined, name: string): number => (p.machines[m ?? none()].name = name, m!);
  let middle = -1, near = Infinity;
  for (const c of main) {
    const d = into ? Math.hypot(X(c) - X(into[0]), Y(c) - Y(into[0]) - HEART) : Math.hypot(grid.x + X(c) + 0.5, grid.y + Y(c) + 0.5);
    if (d < near && !grid.solid[c]) middle = c, near = d;
  }
  if (middle < 0) none();
  const store = named(kiosk(p, main, middle, 0, "goal", R, 1), "Entrepôt");
  // the gate: in a corner of the ground about the store, near enough for the first belts to be short
  const range = (c: number) => Math.hypot(X(c) - X(at(store)), Y(c) - Y(at(store))), around = [...main].filter((c) => range(c) >= 7 && range(c) <= 15);
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([i, j]) => {
    const found = around.filter((c) => (X(c) - X(at(store))) * i > 3 && (Y(c) - Y(at(store))) * j > 3);
    return found.length ? [found.reduce((a, b) => X(b) * i + Y(b) * j > X(a) * i + Y(a) * j ? b : a)] : [];
  });
  const gate = named(gatePost(p, main, into?.[0] ?? corners[Math.floor(R() * corners.length)] ?? around[0] ?? middle, R, into), "Porte d’entrée");
  p.machines[gate].kind = "box";
  // (what the town gathers leaves by the other)
  const exit = off && gatePost(p, main, off[0], R, off);
  if (exit !== undefined) p.machines[exit].kind = "goal", p.machines[exit].name = `Sortie${goodsFor(cards).gives.map((g) => ` · ${g}`).join("")}`;
  const goods = goodsFor(cards).takes, gives = parcelOf(goods[0].good, 0);
  // (its ways out look at the town, with free ground before them)
  const doors: number[] = [], clear = (c: number) => openCell(p, c) && !grid.solid[c] && !p.portAt.has(c);
  for (const order of [-1, 4]) {
    const bad = ({ cell, toward }: { cell: number; toward: Dir }) => farOf(grid, cell, at(store)) + [1, 2, 3].reduce((n, far) => { let c = cell; for (let i = 0; i < far && c >= 0; i++) c = stepOf(grid, c, back(toward)); return n + (c >= 0 && clear(c) ? 0 : 4 / far); }, 0);
    const best = portTiles(p, main, gate).sort((a, b) => bad(a) - bad(b))[0];
    if (best) doors.push(p.ports.length), p.portAt.set(best.cell, p.ports.length), p.ports.push({ m: gate, ...best, out: true, gives, held: 0, wait: 0, order });
  }
  if (!doors.length) none();

  // where they come from: far out, not by the gate, each way as far as may be from the others
  const goals = NEAR.map((n) => stepTo(p, at(store), n)).filter((c) => c >= 0), way = spread(p, goals);
  const angle = (c: number) => Math.atan2(Y(c) - Y(at(store)), X(c) - X(at(store))), apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  let far: number[] = [];
  for (const least of [13, 11, 9, 7, 5]) {
    far = [...way.keys()].filter((c) => way[c] < FAR && range(c) >= least && range(c) <= 18 && !p.portAt.has(c) && farOf(grid, c, at(gate)) > 5);
    if (far.length >= 24) break;
  }
  if (!far.length) none();
  const heads: number[] = [], ways = [angle(at(gate))];
  for (let i = 0; i < LANES; i++) {
    const before = raids.length ? outside(p, raids[i % raids.length]).filter((c) => way[c] < FAR) : [];
    if (before.length) { heads.push(before.at(-1)!); continue; }
    // (the first comes from a side of the gate: its turrets are not at the other end of the town)
    const score = new Map(far.map((c) => [c, (i ? Math.min(1.6, ...ways.map((o) => apart(angle(c), o))) : -Math.abs(apart(angle(c), ways[0]) - 1.5)) + R() * 0.2]));
    const head = far.reduce((a, b) => score.get(b)! > score.get(a)! ? b : a);
    heads.push(head), ways.push(angle(head));
  }
  const lanes = heads.map((head) => {
    const lane = [head];
    let last = -1;
    for (let c = head; way[c] > 0;) {
      // (straight on while it may: a way one can read)
      const next = NEAR.map((n, d) => ({ c: stepTo(p, c, n), d })).filter((o) => o.c >= 0 && way[o.c] < way[c]).sort((a, b) => way[a.c] - way[b.c] || Number(b.d === last) - Number(a.d === last))[0];
      lane.push(c = next.c), last = next.d;
    }
    return lane;
  });
  return { p, gate, store, doors, goods, lanes };
}
