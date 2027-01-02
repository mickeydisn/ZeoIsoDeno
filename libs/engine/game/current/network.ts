/**
 * The networks of the current (CURRENT.md): quarters, wire tiles and track tiles that are joined. The joining is found
 * again only when the wires, the track, the stations, the pylons or the generators change; what is given and asked is
 * read once for each moment of a state. Pure.
 */
import { chosen } from "../goals/choices.ts";
import { clockOf } from "../day/clock.ts";
import { buildOf } from "../rules/lookup.ts";
import { placedOf } from "../kinds.ts";
import { nextKey, opposite, sidesOf } from "../mono/net.ts";
import { lineOf } from "../mono/way.ts";
import type { GameState, Placed, Rules } from "../types.ts";

export interface CurrentNet {
  quarters: number[];
  wires: string[];
  track: string[];
  given: number;
  needed: number;
  factor: number;
}

/** What is joined, without the numbers that change at each moment. */
interface Group {
  quarters: number[];
  wires: string[];
  track: string[];
  needed: number;
  /** The pieces that give current. */
  gens: number[];
}

interface Now {
  time: number;
  placed: Placed[];
  length: number;
  wires: GameState["wires"];
  mono: GameState["mono"];
  nets: CurrentNet[];
  groups: Map<CurrentNet, Group>;
  of: Map<number, CurrentNet>;
}
const NOW = new WeakMap<GameState, Now>();
interface Kept {
  sig: string;
  wires: GameState["wires"];
  track: unknown;
  stations: unknown;
  groups: Group[];
}
let KEPT: Kept[] = [];

/** Does this rules file have the current at all? (A game without it pays nothing.) */
export const hasCurrent = (rules: Rules): boolean => !!rules.settings.current;

/** The current a quarter asks for, whatever its size: 0 before the age of the current. */
export function needOf(rules: Rules, quarter: Pick<Placed, "build">): number {
  const set = rules.settings.current;
  if (!set) return 0;
  const def = buildOf(rules, quarter.build), age = def?.age ?? 1;
  return def?.grows && age >= set.from ? set.need[age] ?? 0 : 0;
}

/** What a piece gives now (0 when it is off, has no fuel, or waits for the sun). */
export function givesOf(s: GameState, rules: Rules, part: Placed): number {
  const pw = buildOf(rules, part.build)?.power;
  if (!pw?.gives || !part.built || part.conf?.off) return 0;
  if (pw.sun) {
    const k = clockOf(s.time, rules.settings, s.clockStart);
    if (k.hour < k.rise || k.hour >= k.set) return 0;
  }
  if (pw.fuel && !(part.burn ?? 0) && !part.input.some((x) => x.id === pw.fuel!.item && x.n > 0)) return 0;
  return pw.gives;
}

function build(s: GameState, rules: Rules, quarters: Placed[], gens: Placed[]): Group[] {
  const parent = new Map<string, string>();
  const find = (a: string): string => {
    let root = a;
    while (parent.has(root)) root = parent.get(root)!;
    while (a !== root) {
      const next = parent.get(a)!;
      parent.set(a, root);
      a = next;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    const x = find(a), y = find(b);
    if (x !== y) parent.set(x, y);
  };
  const wires = s.wires ?? {}, track = s.mono?.track ?? {};
  for (const k in wires) {
    if (track[k]) union(`w${k}`, `t${k}`);
    for (const side of sidesOf(wires[k])) {
      const to = nextKey(k, side);
      if ((wires[to] ?? 0) & (1 << opposite(side))) union(`w${k}`, `w${to}`);
      if (track[to]) union(`w${k}`, `t${to}`);
    }
  }
  for (const k in track) {
    for (const side of sidesOf(track[k].links)) {
      const to = nextKey(k, side);
      if (track[to]) union(`t${k}`, `t${to}`);
    }
  }
  const nodes = new Set(quarters.map((q) => q.id));
  for (const q of quarters) {
    const at = q.grow?.pylon, k = at && `${at.x},${at.y}`;
    if (k && wires[k] !== undefined) union(`q${q.id}`, `w${k}`);
    // (a pylon on a tile of track needs no wire)
    if (k && track[k]) union(`q${q.id}`, `t${k}`);
  }
  for (const st of s.mono?.stations ?? []) {
    if (!nodes.has(st.of)) continue;
    for (const k of lineOf(st)) if (track[k]) union(`q${st.of}`, `t${k}`);
  }
  const groups = new Map<string, Group>();
  const group = (node: string) => {
    const root = find(node);
    let g = groups.get(root);
    if (!g) groups.set(root, g = { quarters: [], wires: [], track: [], needed: 0, gens: [] });
    return g;
  };
  for (const q of quarters) {
    const g = group(`q${q.id}`);
    g.quarters.push(q.id);
    g.needed += needOf(rules, q);
  }
  for (const k in wires) group(`w${k}`).wires.push(k);
  for (const k in track) group(`t${k}`).track.push(k);
  for (const p of gens) if (nodes.has(p.part!.of)) group(`q${p.part!.of}`).gens.push(p.id);
  return [...groups.values()];
}

/** The joined groups of this state, from a kept answer when nothing that joins them has changed. */
function groupsOf(s: GameState, rules: Rules): Group[] {
  const quarters: Placed[] = [], gens: Placed[] = [];
  let sig = "";
  for (const p of s.placed) {
    if (!p.built) continue;
    if (p.part) {
      if (!buildOf(rules, p.build)?.power?.gives) continue;
      gens.push(p);
      sig += `g${p.id}:${p.part.of};`;
    } else if (p.grow) {
      quarters.push(p);
      sig += `${p.id}:${p.build}:${p.grow.pylon?.x},${p.grow.pylon?.y};`;
    }
  }
  const track = s.mono?.track, stations = s.mono?.stations;
  const kept = KEPT.find((k) => k.sig === sig && k.wires === s.wires && k.track === track && k.stations === stations);
  if (kept) return kept.groups;
  const groups = build(s, rules, quarters, gens);
  KEPT = [{ sig, wires: s.wires, track, stations, groups }, ...KEPT.slice(0, 3)];
  return groups;
}

function nowOf(s: GameState, rules: Rules): Now {
  let n = NOW.get(s);
  if (n && n.time === s.time && n.placed === s.placed && n.length === s.placed.length && n.wires === s.wires && n.mono === s.mono) return n;
  n = { time: s.time, placed: s.placed, length: s.placed.length, wires: s.wires, mono: s.mono, nets: [], groups: new Map(), of: new Map() };
  const more = 1 + chosen(s, rules, "power");
  for (const g of groupsOf(s, rules)) {
    let given = 0;
    for (const id of g.gens) {
      const p = placedOf(s, id);
      if (p) given += givesOf(s, rules, p);
    }
    given *= more;
    const factor = given <= 0 ? 0 : g.needed <= 0 ? 1 : Math.min(1, given / g.needed);
    const net = { quarters: g.quarters, wires: g.wires, track: g.track, given, needed: g.needed, factor };
    n.nets.push(net);
    n.groups.set(net, g);
    for (const id of g.quarters) n.of.set(id, net);
  }
  NOW.set(s, n);
  return n;
}

export const currentNets = (s: GameState, rules: Rules): CurrentNet[] => hasCurrent(rules) ? nowOf(s, rules).nets : [];
/** The network of a quarter. */
export const netOf = (s: GameState, rules: Rules, quarter: number): CurrentNet | undefined => hasCurrent(rules) ? nowOf(s, rules).of.get(quarter) : undefined;
/** The generators of a network. */
export const gensOf = (s: GameState, rules: Rules, net: CurrentNet): number[] => nowOf(s, rules).groups.get(net)?.gens ?? [];
/** Something the numbers come from was changed in place. */
export const forgetCurrent = (s: GameState) => void NOW.delete(s);
