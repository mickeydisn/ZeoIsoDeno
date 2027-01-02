/** What the flow view says of the machines: belts, generators, jams, and the next vein of a mine. */
import { beltState } from "../machines/belts.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { buildOf, postRule } from "../rules/lookup.ts";
import { jamFactor } from "../roads/traffic.ts";
import type { ExtractorDef, GameState, Placed, Rules, Why, WorldView } from "../types.ts";

export interface BeltFlow {
  /** The buildings at its two ends (null: none). */
  from: number | null;
  to: number | null;
  /** What it can carry now, per minute. */
  perMin: number;
  why: Why | null;
}

export function beltFlows(s: GameState, rules: Rules): BeltFlow[] {
  return (s.belts ?? []).map((belt) => {
    const b = beltState(s, rules, belt);
    return { from: b.from?.id ?? null, to: b.to?.id ?? null, perMin: b.why ? 0 : Math.round(rules.settings.beltPerMin * b.power), why: b.why };
  });
}

/** A generator that waits for fuel. */
export function generatorWhy(rules: Rules, p: Placed): Why | null {
  const fuel = buildOf(rules, p.build)?.power?.fuel;
  if (!fuel || p.burn || p.input.some((x) => x.id === fuel.item && x.n > 0)) return null;
  return { code: "input_empty", vars: { item: rules.items.find((i) => i.id === fuel.item)?.name ?? fuel.item } };
}

const jammed = new WeakMap<GameState, { time: number; traffic: GameState["traffic"]; tiles: Set<string> }>();
/** The tiles that carry more than they hold, looked for once for all the buildings: only a few tiles carry anything. */
function jamsOf(s: GameState, rules: Rules): ReadonlySet<string> {
  let j = jammed.get(s);
  if (!j || j.time !== s.time || j.traffic !== s.traffic) jammed.set(s, j = { time: s.time, traffic: s.traffic, tiles: new Set(Object.keys(s.traffic ?? {}).filter((k) => jamFactor(s, rules, k) < 1)) });
  return j.tiles;
}

/** "jam" when a path tile next to the building carries more than it holds. */
export function jamWhy(s: GameState, rules: Rules, p: Placed): Why | null {
  const jams = jamsOf(s, rules);
  if (!jams.size) return null;
  for (const c of p.cells) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) if (jams.has(tileKey(c.x + dx, c.y + dy))) return { code: "jam" };
    }
  }
  return null;
}

/** The nearest plant of the post's item out of its reach (looked for up to 4 times its radius). */
export function nextVein(s: GameState, rules: Rules, p: Placed, ex: ExtractorDef, view: WorldView): { x: number; y: number; distance: number } | null {
  const mid = centerOf(p);
  let best: { x: number; y: number; distance: number } | null = null;
  for (const it of view.near!(mid.x, mid.y, ex.radius * 4)) {
    const distance = Math.hypot(it.x - mid.x, it.y - mid.y);
    if (distance <= ex.radius || (best && distance >= best.distance) || tileKey(it.x, it.y) in s.harvested) continue;
    if (postRule(rules, ex, it.sheet, it.label)?.gives) best = { x: it.x, y: it.y, distance: Math.round(distance) };
  }
  return best;
}
