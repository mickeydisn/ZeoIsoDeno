/**
 * The current as the rest of the game asks for it (CURRENT.md): how well a quarter is fed, the lamps of the pylons,
 * and the step that burns the fuel and puts the pylons. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { used } from "../goods/stats.ts";
import { placedOf } from "../kinds.ts";
import { isBelt } from "../roads/roads.ts";
import { tileKey } from "../roads/graph.ts";
import { buildOf } from "../rules/lookup.ts";
import { nextKey, opposite, SIDE_STEP, xyOf } from "../mono/net.ts";
import type { Side } from "../mono/types.ts";
import type { GameState, Placed, Point, Rules, Why } from "../types.ts";
import { currentNets, forgetCurrent, gensOf, hasCurrent, needOf, netOf } from "./network.ts";

export { currentNets, gensOf, givesOf, hasCurrent, needOf } from "./network.ts";

/** Tiles a lit pylon lights at night. */
export const PYLON_LIGHT = 6;
/** Tiles from a fed quarter or a live wire at which a belt or an arm is fed. */
const REACH = 2;

const quarterFor = (s: GameState, p: Placed): Placed => (p.part ? placedOf(s, p.part.of) : undefined) ?? p;

/** How well the quarter of `p` (or `p` itself) is fed: 1 when it needs nothing. A generator never needs current. */
export function currentFactor(s: GameState, rules: Rules, p: Placed): number {
  if (!hasCurrent(rules) || !p.built || buildOf(rules, p.build)?.power?.gives) return 1;
  const q = quarterFor(s, p);
  if (!needOf(rules, q)) return 1;
  return netOf(s, rules, q.id)?.factor ?? 0;
}

/** "no_power" or "power_low" for a building of a quarter short of current, or null. */
export function currentWhy(s: GameState, rules: Rules, p: Placed): Why | null {
  if (hasCurrent(rules) && buildOf(rules, p.build)?.arm) return null; // by the crank it works all the same
  const f = currentFactor(s, rules, p);
  if (f >= 1) return null;
  return f <= 0 ? { code: "no_power" } : { code: "power_low", vars: { n: Math.round(f * 100) } };
}

/** Is the lamp of this quarter on: its network gives something. */
export const quarterLit = (s: GameState, rules: Rules, quarter: Placed): boolean => (netOf(s, rules, quarter.id)?.given ?? 0) > 0;

const CELLS = new WeakMap<Point[], Set<string>>();
function cellsOf(p: Placed): Set<string> {
  let out = CELLS.get(p.cells);
  if (!out) CELLS.set(p.cells, out = new Set(p.cells.map((c) => tileKey(c.x, c.y))));
  return out;
}

/** The current a point gets (a belt end, an arm): from a fed quarter or a live wire near it. 1 in a game without current. */
export function currentAt(s: GameState, rules: Rules, at: Point): number {
  if (!hasCurrent(rules)) return 1;
  const near: string[] = [];
  for (let dx = -REACH; dx <= REACH; dx++) for (let dy = -REACH; dy <= REACH; dy++) near.push(tileKey(at.x + dx, at.y + dy));
  let best = 0;
  for (const net of currentNets(s, rules)) {
    if (net.given <= 0 || net.factor <= best) continue;
    const wired = near.some((k) => s.wires?.[k] !== undefined && net.wires.includes(k));
    const quarter = () =>
      net.quarters.some((id) => {
        const q = placedOf(s, id);
        return !!q && near.some((k) => cellsOf(q).has(k));
      });
    if (wired || quarter()) best = net.factor;
  }
  return best;
}

/** The wire tiles of a network that gives. */
export const liveWires = (s: GameState, rules: Rules): Set<string> => new Set(currentNets(s, rules).filter((n) => n.given > 0).flatMap((n) => n.wires));

const road = (s: GameState, k: string) => !!s.paths[k] && !isBelt(s.paths[k]);

/** Is the road of this pylon still there, with the quarter at its side? */
function holds(s: GameState, q: Placed): boolean {
  const at = q.grow!.pylon;
  if (!at) return false;
  const k = tileKey(at.x, at.y);
  return road(s, k) && cellsOf(q).has(nextKey(k, at.side));
}

/** A road beside the quarter for its pylon: rather one outside of the quarter than its own plaza or alleys. */
function contact(s: GameState, q: Placed): { x: number; y: number; side: Side } | undefined {
  const own = cellsOf(q);
  let inner: { x: number; y: number; side: Side } | undefined;
  for (const c of q.cells) {
    for (let side = 0; side < SIDE_STEP.length; side++) {
      const k = tileKey(c.x + SIDE_STEP[side][0], c.y + SIDE_STEP[side][1]);
      if (!road(s, k)) continue;
      const [x, y] = xyOf(k), found = { x, y, side: opposite(side as Side) };
      if (!own.has(k)) return found;
      inner ??= found;
    }
  }
  return inner;
}

/** Puts, moves and takes away the pylons. */
function pylons(s: GameState, rules: Rules) {
  const gens = new Set(s.placed.flatMap((p) => p.part && buildOf(rules, p.build)?.power?.gives ? [p.part.of] : []));
  for (const q of s.placed) {
    if (!q.grow || q.part || !q.built) continue;
    const wants = needOf(rules, q) > 0 || gens.has(q.id);
    if (wants && holds(s, q)) continue;
    const at = wants ? contact(s, q) : undefined;
    if (at) q.grow.pylon = at;
    else if (q.grow.pylon) delete q.grow.pylon;
  }
}

/** The quarters where somebody is at work. */
function manned(s: GameState): Set<number> {
  const out = new Set<number>();
  const add = (job: number | null | undefined) => {
    const p = job == null ? undefined : placedOf(s, job);
    if (p) out.add(quarterFor(s, p).id);
  };
  for (const z of s.citizens) if (z.phase === "work" || z.phase === "toWork" || z.phase === "toSource" || z.phase === "toStore" || z.phase === "handle") add(z.job);
  for (const z of s.robots ?? []) if (z.phase !== "wait") add(z.job);
  for (const p of s.placed) if ((p.helped ?? 0) > s.time) add(p.id);
  return out;
}

/** Burns the fuel of the generators of the networks where somebody works, and keeps the pylons at their roads. */
export function stepCurrent(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (!hasCurrent(rules)) return;
  pylons(s, rules);
  forgetCurrent(s);
  const at = manned(s);
  for (const net of currentNets(s, rules)) {
    const active = net.quarters.some((id) => at.has(id) && needOf(rules, placedOf(s, id)!) > 0);
    for (const id of gensOf(s, rules, net)) {
      const p = placedOf(s, id)!, fuel = buildOf(rules, p.build)?.power?.fuel;
      if (!fuel || p.conf?.off || (!active && !at.has(p.part!.of))) continue;
      let burn = (p.burn ?? 0) - dt;
      const stock = p.input.find((x) => x.id === fuel.item);
      if (burn <= 0 && stock) {
        burn += 60 / fuel.perMin;
        p.input = p.input.map((x) => x.id === fuel.item ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
        used(c, fuel.item, 1, p.id);
      }
      if (burn > 0) p.burn = burn;
      else delete p.burn;
    }
  }
  forgetCurrent(s); // the fuel burnt here changes the factors of the step
}
