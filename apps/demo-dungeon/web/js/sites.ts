/**
 * What is built on the ground of a dungeon once it lies there: site after site, each in the beats and under the smoke
 * of the game (generator/building/growEffect). Here when each begins and its clouds; the shader of scene.ts raises the
 * walls and drops the roofs by the same beats. Pure.
 */
import { type GrowMaterial, type GrowPuff, planGrowth } from "@iso-engine/generator/building/growEffect/mod.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { key } from "@iso-engine/game/roads/tileKeys.ts";

/** A tile where something is built, taken away, or both; `z`: the height of its ground. */
export interface Change {
  x: number;
  y: number;
  z: number;
  solid: LayoutTile["solid"];
  had: boolean;
  has: boolean;
}
/** A cloud or a chip, on the clock of the dungeon; `z`: the ground it comes from. */
export type Puff = GrowPuff & { z: number };
export interface Site {
  /** When what is new comes there, and what was there goes. */
  at: number;
  /** A house: its walls go up in jumps from `at`, then its roof falls. Else it pops up. */
  house: boolean;
  /** All the tiles of a house. */
  body: Change[];
}
/** Seconds one site takes, as in the game; all of them begin within so many, one every so often at most. */
export const BUILD = 1.15;
const WITHIN = 1.8, EVERY = 0.09;
/** The side of the cells in which walls, posts and lamps come together. */
const CELL = 5;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** `from`: when the ground lies; `far`: the sites come in this order. */
export function planSites(changes: readonly Change[], from: number, far: (c: Change) => number, seed: number, material: GrowMaterial): { sites: Map<string, Site>; puffs: Puff[]; end: number } {
  const at = new Map(changes.map((c) => [key(c.x, c.y), c])), done = new Set<string>(), groups: { house: boolean; body: Change[] }[] = [], cells = new Map<string, Change[]>();
  for (const c of changes) {
    if (done.has(key(c.x, c.y))) continue;
    if (c.solid !== "house" || !c.has) {
      const k = key(Math.floor(c.x / CELL), Math.floor(c.y / CELL));
      cells.set(k, [...cells.get(k) ?? [], c]);
      continue;
    }
    done.add(key(c.x, c.y));
    const body = [c];
    for (const o of body) for (const [dx, dy] of SIDES) {
      const k = key(o.x + dx, o.y + dy), n = at.get(k);
      if (n?.has && n.solid === "house" && !done.has(k)) done.add(k), body.push(n);
    }
    // one picture for another: it does not go up again
    groups.push({ house: !body.every((o) => o.had), body });
  }
  for (const body of cells.values()) groups.push({ house: false, body });
  const order = groups.map((g) => ({ ...g, d: Math.min(...g.body.map(far)) })).sort((a, b) => a.d - b.d), span = Math.min(WITHIN, order.length * EVERY);
  const sites = new Map<string, Site>(), puffs: Puff[] = [];
  order.forEach(({ house, body }, i) => {
    const start = from + i / order.length * span;
    const tile = (c: Change, name: string): LayoutTile => ({ x: c.x, y: c.y, solid: c.solid, items: [{ key: name, up: 0, ox: 0, oy: 0 }] });
    const plan = planGrowth({ from: body.filter((c) => c.had).map((c) => tile(c, "was")), to: body.filter((c) => c.has).map((c) => tile(c, "now")), seed: seed + i, material });
    const when = new Map(plan.turns.map((t) => [key(t.x, t.y), t.at]));
    for (const c of body) sites.set(key(c.x, c.y), { at: start + (house ? 0 : when.get(key(c.x, c.y)) ?? 0), house, body });
    // what only lies about makes no smoke; a wall or a lamp a small one, a house all of it
    const firm = body.filter((c) => c.solid);
    if (!firm.length) return;
    const first = Math.min(...plan.turns.map((t) => t.at));
    for (const p of plan.puffs ?? []) {
      if (!house && p.at > first + 0.03) continue;
      const near = firm.reduce((a, b) => Math.hypot(b.x + 0.5 - p.x, b.y + 0.5 - p.y) < Math.hypot(a.x + 0.5 - p.x, a.y + 0.5 - p.y) ? b : a);
      puffs.push({ ...p, at: p.at + start, z: near.z });
    }
  });
  return { sites, puffs, end: order.length ? from + span + BUILD : from };
}
