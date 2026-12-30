/**
 * Power: the steam and the electric grids.
 *
 *   steam     a generator and its users are linked by paths, at most `radius` (12) path steps away
 *   electric  poles that touch each other make one network; a building within the radius of a pole is on it
 *             (by its centre); a piece of a growing quarter is on it when any of the quarter's tiles is in reach,
 *             so all the pieces of one quarter share the same current
 *
 * The factor of a user is min(1, given / needed); 0 when it is on no grid. A generator with `fuel`
 * burns one piece of its input stock at a time (only while something of its grid is at work), a
 * generator with `sun` gives by day only. A grid is found again only when the paths or the buildings
 * change; the sum of gives and needs is cheap and made each time it is asked.
 */
import { chosen } from "../goals/choices.ts";
import { isBelt } from "../roads/roads.ts";
import { clockOf } from "../day/clock.ts";
import type { Ctx } from "../ctx.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { buildOf } from "../rules/lookup.ts";
import { used } from "../goods/stats.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Why } from "../types.ts";
import { dist } from "../common.ts";

/** Path steps a steam grid reaches from its generator when the rules give no `radius`. */
export const STEAM_RADIUS = 12;

type Grid = "steam" | "electric";
interface Member {
  /** What the steam reaches it by: itself, or the growing building it is a piece of. */
  at: Placed;
  p: Placed;
  def: BuildDef;
}
interface Group {
  grid: Grid;
  members: Member[];
  /** The poles of an electric network: a point and its radius. */
  poles: { at: Point; radius: number }[];
}

const EMPTY: Group[] = [];
const USES = new WeakMap<Rules, boolean>();
const TOPOLOGY = new WeakMap<object, { sig: string; groups: Group[] }>();

/** Does this rules file have any power at all? (A game without it pays nothing.) */
export function hasPower(rules: Rules): boolean {
  let v = USES.get(rules);
  if (v === undefined) USES.set(rules, v = rules.builds.some((b) => b.power || b.pole));
  return v;
}

/** The tiles next to a building (sides and corners). */
function around(p: Placed): string[] {
  const out: string[] = [];
  for (const c of p.cells) {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) out.push(tileKey(c.x + dx, c.y + dy));
  }
  return out;
}

function union(parent: number[], a: number, b: number) {
  parent[find(parent, a)] = find(parent, b);
}
function find(parent: number[], a: number): number {
  while (parent[a] !== a) a = parent[a] = parent[parent[a]];
  return a;
}

const walkable = (s: GameState, k: string) => !!s.paths[k] && !isBelt(s.paths[k]);

function buildGroups(s: GameState, members: Member[]): Group[] {
  const parent = members.map((_, i) => i);
  // steam: from each generator, along the paths
  const touching = new Map<string, number[]>();
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "steam") return;
    for (const k of around(m.at)) if (walkable(s, k)) (touching.get(k) ?? touching.set(k, []).get(k)!).push(i);
  });
  // the steam goes about inside one growing building
  const inside = new Map<number, number>();
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "steam" || !m.p.part) return;
    const first = inside.get(m.at.id);
    if (first === undefined) inside.set(m.at.id, i);
    else union(parent, i, first);
  });
  members.forEach((m, i) => {
    const pw = m.def.power;
    if (pw?.grid !== "steam" || !pw.gives) return;
    let front = around(m.at).filter((k) => walkable(s, k));
    const seen = new Set(front);
    for (let step = 1; front.length && step <= (pw.radius ?? STEAM_RADIUS); step++) {
      const next: string[] = [];
      for (const k of front) {
        for (const j of touching.get(k) ?? []) union(parent, i, j);
        const [x, y] = k.split(",").map(Number);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const n = tileKey(x + dx, y + dy);
            if (!seen.has(n) && walkable(s, n)) {
              seen.add(n);
              next.push(n);
            }
          }
        }
      }
      front = next;
    }
  });
  // electric: the poles that touch, then the buildings in reach of a pole
  const poles = members.map((m, i) => ({ i, at: centerOf(m.p), radius: m.def.pole?.radius ?? 0 })).filter((x) => x.radius > 0);
  poles.forEach((a, n) => {
    for (const b of poles.slice(n + 1)) if (dist(a.at, b.at) <= a.radius + b.radius) union(parent, a.i, b.i);
  });
  members.forEach((m, i) => {
    if (m.def.power?.grid !== "electric") return;
    // a piece of a quarter is reached by any of the tiles of its quarter, a building by its centre
    const spots = m.p.part ? m.at.cells : [centerOf(m.p)];
    for (const pole of poles) if (spots.some((at) => dist(at, pole.at) <= pole.radius)) union(parent, i, pole.i);
  });
  const groups = new Map<number, Group>();
  members.forEach((m, i) => {
    const root = find(parent, i);
    let g = groups.get(root);
    if (!g) groups.set(root, g = { grid: m.def.power?.grid ?? "electric", members: [], poles: [] });
    g.members.push(m);
    if (m.def.pole) g.poles.push({ at: centerOf(m.p), radius: m.def.pole.radius });
  });
  return [...groups.values()];
}

/** What is known of the grids for one moment of one state (asked many times in a step). */
interface Now {
  time: number;
  placed: Placed[];
  paths: object;
  length: number;
  groups: Group[];
  of: Map<number, Group>;
  ratios: Map<Group, number>;
}
const NOW = new WeakMap<GameState, Now>();

function nowOf(s: GameState, rules: Rules): Now {
  let n = NOW.get(s);
  if (!n || n.time !== s.time || n.placed !== s.placed || n.paths !== s.paths || n.length !== s.placed.length) {
    const groups = groupsOf(s, rules);
    const of = new Map(groups.flatMap((g) => g.members.map((m) => [m.p.id, g] as const)));
    NOW.set(s, n = { time: s.time, placed: s.placed, paths: s.paths, length: s.placed.length, groups, of, ratios: new Map() });
  }
  return n;
}

function groupsOf(s: GameState, rules: Rules): Group[] {
  if (!hasPower(rules)) return EMPTY;
  const members: Member[] = [];
  let sig = "";
  for (const p of s.placed) {
    if (!p.built) continue;
    const def = buildOf(rules, p.build);
    if (!def || (!def.power && !def.pole)) continue;
    // a piece of a growing building is reached by all that building touches
    const whole = p.part ? s.placed.find((q) => q.id === p.part!.of) : undefined;
    members.push({ p, def, at: whole ?? p });
    sig += `${p.id}:${p.build}:${p.x}:${p.y}:${whole?.cells.length ?? p.cells.length};`;
  }
  let cached = TOPOLOGY.get(s.paths);
  if (!cached || cached.sig !== sig) TOPOLOGY.set(s.paths, cached = { sig, groups: buildGroups(s, members) });
  // the buildings of this state (the topology may come from an older copy of them)
  const now = new Map(members.map((m) => [m.p.id, m]));
  return cached.groups.map((g) => ({ ...g, members: g.members.map((m) => now.get(m.p.id)!) }));
}

const isDay = (s: GameState, rules: Rules) => {
  const k = clockOf(s.time, rules.settings, s.clockStart);
  return k.hour >= k.rise && k.hour < k.set;
};

/** What a generator gives now (0 when it is off, has no fuel, or waits for the sun). */
function givenBy(s: GameState, rules: Rules, m: Member): number {
  const pw = m.def.power;
  if (!pw?.gives || m.p.conf?.off) return 0;
  if (pw.sun && !isDay(s, rules)) return 0;
  if (pw.fuel && !(m.p.burn ?? 0) && !m.p.input.some((x) => x.id === pw.fuel!.item && x.n > 0)) return 0;
  return pw.gives;
}

/** The demand of a group: its users that are on, and the belts that lean on it (see belts.ts). */
function neededBy(s: GameState, rules: Rules, g: Group): number {
  let n = 0;
  for (const m of g.members) if (!m.p.conf?.off) n += m.def.power?.needs ?? 0;
  if (s.belts?.length && g.grid === "electric") {
    for (const belt of s.belts) {
      const ends = [belt.tiles[0], belt.tiles[belt.tiles.length - 1]].map((k) => k.split(",").map(Number));
      if (ends.some(([x, y]) => covered(g, { x, y }))) n += rules.settings.beltPower;
    }
  }
  if (g.grid === "electric") { for (const p of s.placed) if (p.built && buildOf(rules, p.build)?.arm && covered(g, p.cells[0])) n += rules.settings.beltPower; }
  return n;
}

const covered = (g: Group, at: Point) => g.poles.some((p) => Math.hypot(p.at.x - at.x, p.at.y - at.y) <= p.radius);

function ratio(s: GameState, rules: Rules, g: Group): number {
  const n = nowOf(s, rules);
  let v = n.ratios.get(g);
  if (v === undefined) n.ratios.set(g, v = ratioOf(s, rules, g));
  return v;
}

function ratioOf(s: GameState, rules: Rules, g: Group): number {
  let given = 0;
  for (const m of g.members) given += givenBy(s, rules, m);
  if (given <= 0) return 0;
  given *= 1 + chosen(s, rules, "power");
  const need = neededBy(s, rules, g);
  return need <= 0 ? 1 : Math.min(1, given / need);
}

/** How well the building `p` is powered: 1 when it needs nothing. */
export function powerFactor(s: GameState, rules: Rules, p: Placed): number {
  if (!hasPower(rules) || !buildOf(rules, p.build)?.power?.needs) return 1;
  const g = nowOf(s, rules).of.get(p.id);
  return g ? ratio(s, rules, g) : 0;
}

/** The power a point gets from the electric network over it (a belt end). */
export function powerAt(s: GameState, rules: Rules, at: Point): number {
  let best = 0;
  if (!hasPower(rules)) return 0;
  for (const g of nowOf(s, rules).groups) if (g.grid === "electric" && covered(g, at)) best = Math.max(best, ratio(s, rules, g));
  return best;
}

/** "no_power" or "power_low" for a building that needs power, or null. */
export function powerWhy(s: GameState, rules: Rules, p: Placed): Why | null {
  if (buildOf(rules, p.build)?.arm) return null; // by the crank it works all the same
  const f = powerFactor(s, rules, p);
  if (f >= 1) return null;
  return f <= 0 ? { code: "no_power" } : { code: "power_low", vars: { n: Math.round(f * 100) } };
}

/** Is something of the grid at work: a batch that somebody makes, a post that digs, an arm or a belt that carries, a robot on its way? A lamp is not. */
function atWork(s: GameState, rules: Rules, g: Group, manned: ReadonlySet<number>): boolean {
  const turns = (m: Member) => {
    if (!m.def.power?.needs || m.p.conf?.off) return false;
    if (m.def.workshop) return m.p.cycle !== undefined && (manned.has(m.p.id) || (m.p.helped ?? 0) > s.time);
    if (m.def.arm) return !!m.p.arm;
    if (m.def.robots) return !!s.robots?.some((z) => z.job === m.p.id && z.phase !== "wait");
    return manned.has(m.p.id);
  };
  if (g.members.some(turns)) return true;
  if (g.grid !== "electric") return false;
  const ends = (tiles: string[]) => [tiles[0], tiles[tiles.length - 1]].map((k) => k.split(",").map(Number));
  return !!s.belts?.some((b) => b.line?.length && s.paths[b.tiles[0]] !== "strap" && ends(b.tiles).some(([x, y]) => covered(g, { x, y }))) ||
    s.placed.some((p) => p.arm && covered(g, p.cells[0]));
}

/** Burns the fuel of the generators of the grids where something is at work. */
export function stepPower(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!hasPower(rules)) return;
  NOW.delete(s); // the fuel burnt here changes the ratios of the step
  const manned = new Set(s.citizens.flatMap((z) => z.job !== null && z.phase === "work" ? [z.job] : []));
  for (const g of nowOf(s, rules).groups) {
    if (!g.members.some((m) => m.def.power?.fuel) || !atWork(s, rules, g, manned)) continue;
    for (const m of g.members) {
      const fuel = m.def.power?.fuel;
      if (!fuel || m.p.conf?.off) continue;
      let burn = (m.p.burn ?? 0) - dt;
      const stock = m.p.input.find((x) => x.id === fuel.item);
      if (burn <= 0 && stock) {
        burn += 60 / fuel.perMin;
        m.p.input = m.p.input.map((x) => x.id === fuel.item ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
        used(c, fuel.item, 1, m.p.id);
      }
      if (burn > 0) m.p.burn = burn;
      else delete m.p.burn;
    }
  }
  NOW.delete(s);
}
