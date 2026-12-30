/**
 * How far every place is from the city by streets that could be laid: tiles, the climb and the bridges counted as
 * route.ts counts them, read on a coarse grid. A road to a patch follows the way it finds. Pure.
 */
import { BRIDGE_DEPTH, PATH_STEP } from "../gradeTypes.ts";
import { BRIDGES_APART, type Network } from "./network.ts";
import { BRIDGE, climbCost, SPAN, SQUARE, WET } from "./route.ts";
import { far, type Tile } from "./tiles.ts";

const STEP = 4;
/** A street may leave another one only this near a node. */
const LEAVE = 8;
/** Steps a bridge may be long: both its rows count. */
const HOP = Math.floor(WET / 2 / STEP) + 2;
const WAYS: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export class Field {
  private readonly side: number;
  private readonly x0: number;
  private readonly y0: number;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly fits: Uint8Array;
  private readonly roots = new Map<number, number>();

  /** From the nodes `seeds` of the network, no farther than `reach` tiles of its centre each way. */
  constructor(private readonly net: Network, seeds: Iterable<number>, reach: number) {
    this.side = 2 * Math.ceil(reach / STEP) + 1;
    this.x0 = Math.round(net.centre.x) - Math.ceil(reach / STEP) * STEP, this.y0 = Math.round(net.centre.y) - Math.ceil(reach / STEP) * STEP;
    const size = this.side ** 2;
    this.cost = new Float32Array(size).fill(Infinity), this.from = new Int32Array(size).fill(-1), this.fits = new Uint8Array(size);
    this.spread(seeds);
  }

  private index(x: number, y: number): number {
    const a = Math.round((x - this.x0) / STEP), b = Math.round((y - this.y0) / STEP);
    return a < 0 || b < 0 || a >= this.side || b >= this.side ? -1 : b * this.side + a;
  }
  private tile = (i: number): Tile => ({ x: this.x0 + i % this.side * STEP, y: this.y0 + Math.floor(i / this.side) * STEP });

  /** Has a street room at a place of the grid? */
  private room(i: number): boolean {
    const { land, isLaid } = this.net, { x, y } = this.tile(i);
    return (this.fits[i] ||= SQUARE.every(([dx, dy]) => land.free(x + dx, y + dy) && !isLaid(x + dx, y + dy)) ? 1 : 2) === 1;
  }

  private spread(seeds: Iterable<number>) {
    const { land, graph, bridges } = this.net, rows: number[][] = [], { cost, from, side } = this;
    const reach = (i: number, was: number, total: number) => {
      if (total >= cost[i]) return;
      cost[i] = total, from[i] = was;
      (rows[Math.floor(total / 2)] ??= []).push(i);
    };
    for (const s of seeds) {
      const n = graph.nodes[s], a = this.index(n.x, n.y);
      if (a < 0) continue;
      // the places round the node, its own streets apart
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
        const i = this.index(n.x + dx * STEP, n.y + dy * STEP);
        if (i < 0 || !this.room(i)) continue;
        const d = far(this.tile(i), n);
        if (d <= LEAVE && d < cost[i]) this.roots.set(i, s), reach(i, -1, d);
      }
    }
    for (let row = 0; row < rows.length; row++) for (const i of rows[row] ?? []) {
      if (Math.floor(cost[i] / 2) !== row) continue;
      const { x, y } = this.tile(i), a = i % side, here = land.soft(x, y);
      WAYS.forEach(([dx, dy], way) => {
        const j = i + dy * side + dx;
        if (a + dx < 0 || a + dx >= side || j < 0 || j >= cost.length) return;
        if (this.room(j) && this.clear(x, y, dx, dy)) {
          const long = Math.hypot(dx, dy) * STEP;
          return reach(j, i, cost[i] + long * (1 + climbCost(land.soft(x + dx * STEP, y + dy * STEP) - here, long)));
        }
        if (way > 3 || bridges.some((b) => far(b, { x, y }) < BRIDGES_APART)) return;
        const n = this.hop(x, y, dx, dy);
        if (n && a + dx * n >= 0 && a + dx * n < side) reach(i + (dy * side + dx) * n, i, cost[i] + BRIDGE + SPAN * n * STEP);
      });
    }
  }

  /** No tile in the way, and no step too high for a path. */
  private clear(x: number, y: number, dx: number, dy: number): boolean {
    const { land, isLaid } = this.net;
    let was = land.level(x, y);
    for (let k = 1; k <= STEP; k++) {
      const tx = x + dx * k, ty = y + dy * k, now = land.level(tx, ty);
      if (!land.free(tx, ty) || isLaid(tx, ty) || Math.abs(now - was) > PATH_STEP) return false;
      was = now;
    }
    return true;
  }

  /** The steps to the other bank, or 0: no bridge there. */
  private hop(x: number, y: number, dx: number, dy: number): number {
    const { land } = this.net;
    let wet = 0;
    for (let k = 1; k <= HOP * STEP; k++) {
      const tx = x + dx * k, ty = y + dy * k;
      for (const [sx, sy] of [[0, 0], [dy ? 1 : 0, dx ? 1 : 0]]) {
        if (land.water(tx + sx, ty + sy)) wet++;
        else if (!land.free(tx + sx, ty + sy)) return 0;
      }
      if (wet > WET) return 0;
      const i = k % STEP ? -1 : this.index(tx, ty);
      if (wet && i >= 0 && this.room(i)) return Math.abs(land.level(tx, ty) - land.level(x, y)) <= BRIDGE_DEPTH ? k / STEP : 0;
    }
    return 0;
  }

  /** The nearest place a road may end at, from `least` to `most` tiles of `mid`; null: none in reach. */
  goal(mid: Tile, least: number, most: number): { cost: number; at: Tile } | null {
    let best: { cost: number; at: Tile } | null = null;
    for (let y = mid.y - most; y <= mid.y + most; y += STEP) for (let x = mid.x - most; x <= mid.x + most; x += STEP) {
      const i = this.index(x, y);
      if (i < 0 || this.cost[i] === Infinity) continue;
      const at = this.tile(i), d = far(at, mid);
      if (d >= least && d <= most && this.cost[i] < (best?.cost ?? Infinity)) best = { cost: this.cost[i], at };
    }
    return best;
  }

  /** The way to a place `goal` gave: the node it leaves, then its places. */
  way(at: Tile): { root: number; line: Tile[] } {
    const line: Tile[] = [];
    let i = this.index(at.x, at.y);
    for (;; i = this.from[i]) {
      line.unshift(this.tile(i));
      if (this.from[i] < 0) return { root: this.roots.get(i)!, line };
    }
  }
}
