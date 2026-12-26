/**
 * Where people sit: the decorations of the map and those of the growing buildings. Said by the rules (`seats` on a
 * build or on a kind of growth): how many at once, and what they do there. Pure.
 */
import { openOf } from "./courts.ts";
import { centerOf, tileKey } from "./graph.ts";
import type { SeatUse } from "./lifeTypes.ts";
import { buildOf } from "./rules.ts";
import type { Citizen, GameState, Placed, Point, Rules, WorldView } from "./types.ts";

/** One thing people come to. */
export interface Spot {
  /** The placed building (or part) it belongs to, and its name in the state: "id:i". */
  id: number;
  key: string;
  name: string;
  /** The middle of its tile. */
  x: number;
  y: number;
  n: number;
  does: SeatUse[];
}

const targetOf = (name: string, target: string) => target === "FP" ? /^yard/i.test(name) : name.toLowerCase().startsWith(target.toLowerCase());

/**
 * The seats a growing building keeps on its own tiles: written when it grew (`GrowState.seats`). A building grown
 * before that is read from its tiles, whose names say the kind: one tile for each unit, spread over those of the kind.
 */
export function grownSeats(rules: Rules, p: Placed): [string, number, number][] {
  const g = p.grow, kinds = buildOf(rules, p.build)?.grows?.kinds;
  if (!g || !kinds) return [];
  if (g.seats) return g.seats;
  return kinds.filter((k) => k.seats).flatMap((k) => {
    const units = g.done.reduce((n, u) => n + (u.kind === k.id ? u.n : 0), 0), tiles = g.grown.filter((c) => targetOf(g.names[c[2]] ?? "", k.target));
    return Array.from({ length: Math.min(units, tiles.length) }, (_, i): [string, number, number] => {
      const c = tiles[Math.floor(i * tiles.length / units)];
      return [k.id, c[0], c[1]];
    });
  });
}

/** Every place to sit of the village. */
export function spotsOf(s: GameState, rules: Rules): Spot[] {
  const out: Spot[] = [];
  for (const p of s.placed) {
    if (!p.built) continue;
    const def = buildOf(rules, p.build);
    if (def?.seats) {
      const units = p.part ? Math.min(p.part.n, p.cells.length) : 1;
      for (let i = 0; i < units; i++) {
        const at = p.part ? p.cells[Math.floor(i * p.cells.length / units)] : centerOf(p);
        out.push({ id: p.id, key: `${p.id}:${i}`, name: def.name, x: at.x, y: at.y, n: def.seats.n, does: def.seats.does });
      }
    }
    if (!p.grow?.grown.length) continue;
    grownSeats(rules, p).forEach(([kind, x, y], i) => {
      const k = def?.grows?.kinds.find((q) => q.id === kind);
      if (k?.seats) out.push({ id: p.id, key: `${p.id}:g${i}`, name: `${k.name} (${def!.name})`, x: p.x + x, y: p.y + y, n: k.seats.n, does: k.seats.does });
    });
  }
  return out;
}

const SITTING = ["toSeat", "seat"];
/** The places taken: those who sit, those who are coming. */
export function takenSeats(s: GameState): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  for (const z of s.citizens) {
    if (!z.day?.seat || !SITTING.includes(z.phase)) continue;
    const { spot, i } = z.day.seat;
    (out.get(spot) ?? out.set(spot, new Set()).get(spot)!).add(i);
  }
  return out;
}

/** Seats taken and seats in all, for the page. */
export function seatCount(s: GameState, rules: Rules): { used: number; all: number } {
  return { used: s.citizens.filter((z) => z.day?.seat && z.phase === "seat").length, all: spotsOf(s, rules).reduce((n, x) => n + x.n, 0) };
}

const ROUND = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

/**
 * Where the person number `i` of a spot stands: round it, on ground one can walk on (a yard: on its own tile first).
 * Null: closed in, one stays at the edge.
 */
export function standAround(s: GameState, view: WorldView | undefined, spot: Spot, i: number, solid: ReadonlySet<string>): Point | null {
  const p = s.placed.find((q) => q.id === spot.id), host = p?.part ? s.placed.find((q) => q.id === p.part!.of) : p;
  const walk = host ? openOf(host) : null;
  const own = !!walk?.has(tileKey(spot.x, spot.y));
  // round all its tiles when it is a big one (the square of the totem, a fountain)
  const half = p && !p.part && !p.grow ? Math.max(...p.cells.map((c) => Math.max(Math.abs(c.x - spot.x), Math.abs(c.y - spot.y)))) : 0;
  const at = [
    ...(own ? [{ x: spot.x, y: spot.y }] : []),
    ...ROUND.map(([dx, dy]) => ({ x: Math.round(spot.x + dx * (half + 1)), y: Math.round(spot.y + dy * (half + 1)) })),
  ].filter((q) => walk?.has(tileKey(q.x, q.y)) || (!solid.has(tileKey(q.x, q.y)) && !view?.water?.([q]).length));
  return at.length ? at[i % at.length] : null;
}

/** Is this one sitting, or on its way to a seat? */
export const isResting = (z: Citizen): boolean => SITTING.includes(z.phase);
