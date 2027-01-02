/** The lines of the current: laid above the roads, checked again when applied, paid by the tile (CURRENT.md). Pure. */
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { bill, pay, refund } from "../mono/lay.ts";
import { nextKey, opposite, sidesOf, xyOf } from "../mono/net.ts";
import type { Side } from "../mono/types.ts";
import { isBelt } from "../roads/roads.ts";
import { unlockOf } from "../rules/lookup.ts";
import type { GameState, Rules, Why } from "../types.ts";

export interface WireStep {
  key: string;
  /** The sides this step joins (bits of `Side`), added to those the tile has. */
  links: number;
}
export type WireOp = { op: "lay"; steps: WireStep[] } | { op: "erase"; tiles: string[] };

export const WIRE_MOST = 400;
const MOST = WIRE_MOST;
const KEY = /^-?\d+,-?\d+$/;
const BAD: Why = { code: "wire_bad" };
const SIDES: Side[] = [0, 1, 2, 3];

const road = (s: GameState, k: string) => !!s.paths[k] && !isBelt(s.paths[k]);
const seen = (s: GameState, rules: Rules, k: string) => revealed(s, rules, ...xyOf(k));

/** Why lines cannot be laid yet, or null. */
export function wiresClosed(s: GameState, rules: Rules): Why | null {
  const set = rules.settings.current;
  if (!set) return { code: "unknown" };
  return s.unlocks.includes(set.needs) ? null : { code: "wire_closed", vars: { need: unlockOf(rules, set.needs)?.name ?? set.needs } };
}

/**
 * The way that asks the fewest new wire tiles from any of `froms` to the nearest of `goals`, by one search: along the
 * roads, through wires and train track for free. Null: none of them can be reached.
 */
export function wireWay(s: GameState, rules: Rules, froms: Iterable<string>, goals: ReadonlySet<string>): string[] | null {
  const track = s.mono?.track ?? {};
  const open = (k: string) => (road(s, k) || !!track[k]) && seen(s, rules, k);
  const price = (k: string) => track[k] || s.wires?.[k] !== undefined ? 0 : 1;
  const dist = new Map<string, number>(), back = new Map<string, string>();
  // one list for each number of new tiles, read in order
  const lists: string[][] = [[], []];
  for (const k of froms) {
    if (dist.has(k) || !open(k)) continue;
    dist.set(k, price(k));
    lists[price(k)].push(k);
  }
  for (let d = 0; d < lists.length; d++) {
    for (let i = 0; i < (lists[d]?.length ?? 0); i++) {
      const k = lists[d][i];
      if (dist.get(k) !== d) continue;
      if (goals.has(k)) {
        const way = [k];
        while (back.has(way[0])) way.unshift(back.get(way[0])!);
        return way;
      }
      for (const side of SIDES) {
        const n = nextKey(k, side);
        // two track tiles are joined by their own links; else a wire joins them, which asks for a road under both
        const rails = !!track[k] && !!track[n] && !!(track[k].links & (1 << side));
        if (!open(n) || (!rails && track[k] && track[n] && !(road(s, k) && road(s, n)))) continue;
        const at = d + (rails ? 0 : price(n));
        if ((dist.get(n) ?? Infinity) <= at) continue;
        dist.set(n, at);
        back.set(n, k);
        (lists[at] ??= []).push(n);
      }
    }
  }
  return null;
}

/**
 * The steps that lay a way (or its start, from its first tile): what adds nothing is left out, and track asks no wire
 * but where `wired` says so (the road of a pylon). `fresh`: the new tiles they pay.
 */
export function wireSteps(s: GameState, way: string[], wired: ReadonlySet<string> = new Set()): { steps: WireStep[]; fresh: number } {
  const track = s.mono?.track ?? {};
  const side = (a: string, b: string) => SIDES.find((x) => nextKey(a, x) === b)!;
  const bare = (k: string) => !!track[k] && !(wired.has(k) && road(s, k));
  // two wire tiles on track that the track joins need no link
  const railed = (a: string, b: string) => !!track[a] && !!track[b] && !!(track[a].links & (1 << side(a, b)));
  let fresh = 0;
  const steps = way.flatMap((k, i) => {
    // (two track tiles that no track joins need a wire on both)
    const apart = [way[i - 1], way[i + 1]].some((n) => n !== undefined && track[k] && track[n] && !railed(k, n));
    if (bare(k) && !apart) return [];
    let links = 0;
    for (const n of [way[i - 1], way[i + 1]]) {
      if (n !== undefined && !(railed(k, n) && bare(n))) links |= 1 << side(k, n);
    }
    const had = s.wires?.[k];
    if (!links || (had !== undefined && !(links & ~had))) return [];
    if (had === undefined) fresh++;
    return [{ key: k, links }];
  });
  return { steps, fresh };
}

/** The shortest way of a line from one tile to another. A track tile may be an end: no wire there, only a link towards it. */
export function planWire(s: GameState, rules: Rules, from: string, to: string): { steps: WireStep[] } | { why: string } {
  const closed = wiresClosed(s, rules);
  if (closed) return { why: closed.code };
  const track = s.mono?.track ?? {};
  const end = (k: string) => (road(s, k) || !!track[k]) && seen(s, rules, k);
  if (from === to || !end(from) || !end(to)) return { why: "wire_bad" };
  const way = wireWay(s, rules, [from], new Set([to]));
  if (!way) return { why: "wire_no_way" };
  const { steps } = wireSteps(s, way);
  if (!steps.length) return { why: "wire_bad" };
  return steps.length > MOST ? { why: "wire_long" } : { steps };
}

function lay(c: Ctx, steps: WireStep[]): Why | null {
  const { s, rules } = c, closed = wiresClosed(s, rules);
  if (closed) return closed;
  if (!Array.isArray(steps) || !steps.length || steps.length > MOST || new Set(steps.map((x) => x?.key)).size !== steps.length) return BAD;
  const wires = { ...s.wires };
  let fresh = 0;
  for (const { key, links } of steps) {
    if (!KEY.test(key) || !Number.isInteger(links) || links < 1 || links > 15 || !road(s, key) || !seen(s, rules, key)) return BAD;
    if (wires[key] === undefined) fresh++;
    wires[key] = (wires[key] ?? 0) | links;
  }
  for (const { key, links } of steps) {
    for (const side of sidesOf(links)) {
      const to = nextKey(key, side);
      if (!((wires[to] ?? 0) & (1 << opposite(side))) && !s.mono?.track[to]) return BAD;
    }
  }
  const no = pay(c, bill([rules.settings.current!.line, fresh]));
  if (no) return no;
  s.wires = wires;
  return null;
}

/** Takes these wire tiles off (the neighbours lose their link). The price comes back. */
function remove(c: Ctx, keys: string[]): Why | null {
  const { s } = c, wires = { ...s.wires };
  for (const k of keys) {
    for (const side of sidesOf(wires[k])) {
      const to = nextKey(k, side);
      if (wires[to] !== undefined) wires[to] &= ~(1 << opposite(side));
    }
    delete wires[k];
  }
  if (Object.keys(wires).length) s.wires = wires;
  else delete s.wires;
  const line = c.rules.settings.current?.line;
  return line ? refund(c, bill([line, keys.length])) : null;
}

/** The action `wire`. */
export function wireAction(c: Ctx, a: WireOp): Why | null {
  if (a.op === "lay") return lay(c, a.steps);
  if (a.op !== "erase" || !Array.isArray(a.tiles)) return { code: "unknown" };
  const keys = [...new Set(a.tiles)].filter((k) => c.s.wires?.[k] !== undefined);
  return keys.length ? remove(c, keys) : { code: "unknown" };
}

/** The road under this tile went: its wire goes with it. */
export function dropWire(c: Ctx, key: string): void {
  if (c.s.wires?.[key] !== undefined) remove(c, [key]);
}

/** Does a post stand on this wire tile? Each third tile, and each bend, branch and end. */
export function postAt(s: GameState, key: string): boolean {
  const links = s.wires?.[key];
  if (links === undefined) return false;
  const [x, y] = xyOf(key);
  return (x + y) % 3 === 0 || (links !== 0b0101 && links !== 0b1010);
}

/** The wires of a save: odd entries are dropped. */
export function cleanWires(raw: unknown): Record<string, number> {
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => KEY.test(k) && Number.isInteger(v) && v >= 0 && v <= 15)) as Record<string, number>;
}
