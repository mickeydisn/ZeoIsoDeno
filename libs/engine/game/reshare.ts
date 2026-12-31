/**
 * After an action, which works on a full copy of the state: what it left as it was is given back as the very same
 * object. All that is worked out once from such an object (the tiles beside a building, the levels and joints of a
 * quarter, the land to draw again...) then stays, and the step after the action does not work the whole camp out
 * again. Only what is never changed in place (clone.ts) is given back: the content is the same, bit for bit. Pure.
 */
import type { Citizen, GameState, Placed } from "./types.ts";

/** Records read and replaced as a whole. */
const RECORDS = ["paths", "bridges", "earth", "paint", "ramps", "decks", "canals", "banks", "harvested", "hits", "planted"] as const;

/** The same content, in the same order (the order of the path tiles counts). */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return Object.is(a, b);
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b), ra = a as Record<string, unknown>, rb = b as Record<string, unknown>;
  if (ka.length !== kb.length) return false;
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] !== kb[i]) return false;
    const x = ra[ka[i]], y = rb[kb[i]];
    if (x !== y && !same(x, y)) return false;
  }
  return true;
}

/**
 * The tiles of a building are kept by what is worked out from them, sometimes with where it stands and the levels of its
 * quarter: they are all given back together, or none.
 */
function building(before: Placed, after: Placed): void {
  const a = before.grow, b = after.grow;
  if (before.x !== after.x || before.y !== after.y || !a !== !b || !same(before.cells, after.cells)) return;
  if (a && b) {
    if (a.level !== b.level || !same(a.names, b.names) || !same(a.grown, b.grown) || !same(a.closed, b.closed) || !same(a.relief, b.relief)) return;
    [b.names, b.grown, b.closed] = [a.names, a.grown, a.closed];
    if (b.relief) b.relief = a.relief;
  }
  after.cells = before.cells;
}

function routes(before: readonly Citizen[], after: Citizen[]): void {
  const was = new Map(before.map((z) => [z.id, z.route]));
  for (const z of after) {
    const route = was.get(z.id);
    if (route && same(route, z.route)) z.route = route;
  }
}

/** Changes `after`, the copy an action worked on; `before` is only read. */
export function reshare(before: GameState, after: GameState): void {
  for (const key of RECORDS) {
    if (before[key] !== after[key] && same(before[key], after[key])) (after as unknown as Record<string, unknown>)[key] = before[key];
  }
  const was = new Map(before.placed.map((p) => [p.id, p]));
  for (const p of after.placed) {
    const old = was.get(p.id);
    if (old) building(old, p);
  }
  routes(before.citizens, after.citizens);
  if (before.robots && after.robots) routes(before.robots, after.robots);
}
