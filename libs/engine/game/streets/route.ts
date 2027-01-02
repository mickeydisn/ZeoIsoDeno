/**
 * The line of a street two tiles wide: a square of two by two goes from one place to another, bends little by little,
 * climbs at an even pace and so follows the curves of the land. It crosses water only straight, by a bridge the rules
 * allow. A tile of the line is the lowest corner of the square. Pure.
 */
import { BRIDGE_DEPTH, PATH_STEP } from "../land/gradeTypes.ts";
import { DEFAULT_SETTINGS } from "../rules/defaults.ts";
import type { Terrain } from "./terrain.ts";
import { far, keyOf, type StreetGround, type Tile } from "./tiles.ts";

/** A climb of one level in `EVEN` tiles costs `CLIMB` tiles more a tile, one twice as steep four times that; `LEAN`: the same for a street that lies across the slope. */
const EVEN = 10, CLIMB = 0.9, LEAN = 0.25;
/** What the climb adds to a street of `long` tiles, for each tile of it. */
export const climbCost = (rise: number, long: number): number => CLIMB * (rise * EVEN / long) ** 2;
/** A level climbed out of the axes costs `SKEW` tiles more, one climbed on a bend `TWIST`: climbs run straight. */
const SKEW = 6, TWIST = 2;
/** What a bend costs (one of the sixteen headings, two of them), and a tile away from the straight line. */
const BENDS = [0, 0.35, 1.8], ASIDE = 0.025;
/** The way round may be this much longer than the straight line, and go this far aside. */
const LONGER = 1.45, WIDE = 16;
/** What a bridge costs, in tiles, and each tile of it. */
export const BRIDGE = 25, SPAN = 4;
/** Tiles of water a bridge may cross, both rows: the rule of the first ages. */
export const WET = DEFAULT_SETTINGS.bridgeMax;
/** The search goes by strides of this many tiles. */
const STRIDE = 2;
const HEADINGS: readonly (readonly [number, number])[] = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]];
const TURNS = HEADINGS.length;

export const SQUARE: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [0, 1], [1, 1]];

/** Every tile of a street whose line is `line`, each once. */
export function streetTiles(line: readonly Tile[]): Tile[] {
  const out = new Map<string, Tile>();
  for (const t of line) for (const [dx, dy] of SQUARE) out.set(keyOf(t.x + dx, t.y + dy), { x: t.x + dx, y: t.y + dy });
  return [...out.values()];
}

/** The tiles under a line of points, each beside the one before, with no corner cut in two. */
function drawn(points: readonly Tile[]): Tile[] {
  const out: Tile[] = [];
  const put = (t: Tile) => {
    const last = out.at(-1), before = out.at(-2);
    if (last && last.x === t.x && last.y === t.y) return;
    if (before && Math.abs(before.x - t.x) <= 1 && Math.abs(before.y - t.y) <= 1) out.pop();
    out.push(t);
  };
  points.forEach((p, i) => {
    const q = points[i + 1] ?? p, n = Math.max(1, Math.ceil(far(p, q) * 3));
    for (let k = 0; k < n; k++) put({ x: Math.round(p.x + (q.x - p.x) * k / n), y: Math.round(p.y + (q.y - p.y) * k / n) });
  });
  return out;
}

interface Point extends Tile {
  /** An end of a bridge, or of the street: it does not move. */
  held: boolean;
}
/** The bends made round, `times` over. */
function rounded(points: readonly Point[], times: number): Point[] {
  let now = [...points];
  for (let n = 0; n < times; n++) now = now.map((p, i) => p.held ? p : { x: (now[i - 1].x + 2 * p.x + now[i + 1].x) / 4, y: (now[i - 1].y + 2 * p.y + now[i + 1].y) / 4, held: false });
  return now;
}

export interface RouteAsk {
  /** The tiles free for this street (its ends count too). */
  open?: StreetGround["free"];
  /** May it cross water? */
  bridge?: boolean;
}

/** The line from `a` to `b`, or null: no way, or one too long. */
export function routeStreet(a: Tile, b: Tile, land: Terrain, { open = land.free, bridge = false }: RouteAsk = {}): Tile[] | null {
  const straight = Math.max(1, far(a, b)), most = straight * LONGER + 6, ux = (b.x - a.x) / straight, uy = (b.y - a.y) / straight;
  const x0 = Math.min(a.x, b.x) - WIDE, y0 = Math.min(a.y, b.y) - WIDE, w = Math.max(a.x, b.x) + WIDE - x0 + 1, h = Math.max(a.y, b.y) + WIDE - y0 + 1;
  const known = new Uint8Array(w * h); // 1: the square fits, 2: it does not
  const fits = (x: number, y: number): boolean => {
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
    const i = (y - y0) * w + x - x0;
    return (known[i] ||= SQUARE.every(([dx, dy]) => open(x + dx, y + dy)) ? 1 : 2) === 1;
  };
  if (!fits(a.x, a.y) || !fits(b.x, b.y)) return null;
  /** Is every square between two places free, with no step too high for a path? */
  const clear = (x: number, y: number, dx: number, dy: number): boolean => {
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    let was = land.level(x, y);
    for (let i = 1; i <= n; i++) {
      const tx = x + Math.round(dx * i / n), ty = y + Math.round(dy * i / n), now = land.level(tx, ty);
      if (!fits(tx, ty) || Math.abs(now - was) > PATH_STEP) return false;
      was = now;
    }
    return true;
  };
  /** The tiles to the other bank straight ahead, or 0: no bridge there. */
  const span = (x: number, y: number, dx: number, dy: number): number => {
    let wet = 0;
    for (let n = 1; wet <= WET; n++) {
      const tx = x + dx * n, ty = y + dy * n;
      if (wet && n % STRIDE === 0 && fits(tx, ty)) return Math.abs(land.level(tx, ty) - land.level(x, y)) <= BRIDGE_DEPTH ? n : 0;
      let row = 0;
      for (const [sx, sy] of SQUARE) {
        if (land.water(tx + sx, ty + sy)) row++;
        else if (!open(tx + sx, ty + sy)) return 0;
      }
      if (!row && n > WET) return 0;
      wet += row / 2;
    }
    return 0;
  };

  const cols = Math.floor(w / STRIDE) + 1, ax = (a.x - x0) % STRIDE, ay = (a.y - y0) % STRIDE;
  const stateOf = (x: number, y: number, turn: number) => (Math.floor((y - y0) / STRIDE) * cols + Math.floor((x - x0) / STRIDE)) * TURNS + turn;
  const size = cols * (Math.floor(h / STRIDE) + 1) * TURNS, cost = new Float32Array(size).fill(Infinity), from = new Int32Array(size).fill(-1), shut = new Uint8Array(size);
  const placeOf = (s: number): Tile => {
    const cell = Math.floor(s / TURNS);
    return { x: cell % cols * STRIDE + x0 + ax, y: Math.floor(cell / cols) * STRIDE + y0 + ay };
  };
  const rows: number[][] = []; // by cost, hope included
  let row = 0;
  const reach = (s: number, was: number, x: number, y: number, total: number) => {
    if (total >= cost[s]) return;
    cost[s] = total, from[s] = was;
    (rows[Math.max(row, Math.floor((total + Math.hypot(x - b.x, y - b.y)) * 2))] ??= []).push(s);
  };
  const pace = (rise: number, long: number, weight: number) => weight * (rise * EVEN / long) ** 2;
  const go = (s: number, x: number, y: number, turn: number, bend: number) => {
    const [hx, hy] = HEADINGS[turn], dx = hx * STRIDE, dy = hy * STRIDE, long = Math.hypot(dx, dy), was = s < 0 ? 0 : cost[s];
    if (!clear(x, y, dx, dy)) {
      const n = bridge && turn % 4 === 0 ? span(x, y, hx, hy) : 0;
      if (n) reach(stateOf(x + hx * n, y + hy * n, turn), s, x + hx * n, y + hy * n, was + BENDS[bend] + BRIDGE + SPAN * n);
      return;
    }
    const mx = x + dx / 2, my = y + dy / 2, sx = Math.round(-dy / long * 3), sy = Math.round(dx / long * 3);
    const rise = land.soft(x + dx, y + dy) - land.soft(x, y), lean = land.soft(mx + sx, my + sy) - land.soft(mx - sx, my - sy);
    const aside = Math.abs((x + dx - a.x) * uy - (y + dy - a.y) * ux);
    const crooked = Math.abs(rise) * ((turn % 4 ? SKEW : 0) + TWIST * bend);
    reach(stateOf(x + dx, y + dy, turn), s, x + dx, y + dy, was + BENDS[bend] + crooked + long * (1 + pace(rise, long, CLIMB) + pace(lean, 6, LEAN) + ASIDE * aside));
  };
  const lineOf = (last: number): Tile[] | null => {
    const points: Point[] = [];
    for (let s = last; s >= 0; s = from[s]) points.unshift({ ...placeOf(s), held: false });
    points.unshift({ ...a, held: true });
    if (far(points[points.length - 1], b)) points.push({ ...b, held: true });
    else points[points.length - 1].held = true;
    // both ends of a bridge, and the points before them, stay in line
    let bridged = false;
    for (let i = 1; i < points.length; i++) if (land.wet(points[i - 1], points[i])) for (const k of [i - 2, i - 1, i, i + 1]) if (points[k]) points[k].held = bridged = true;
    const good = (t: Tile, i: number, line: Tile[]) => {
      if (bridged && SQUARE.some(([dx, dy]) => land.water(t.x + dx, t.y + dy))) return true;
      const before = line[i - 1];
      return fits(t.x, t.y) && (!before || land.water(before.x, before.y) || Math.abs(land.level(t.x, t.y) - land.level(before.x, before.y)) <= PATH_STEP);
    };
    const line = [4, 2, 0].map((n) => drawn(rounded(points, n))).find((l) => l.every(good));
    if (!line || line.length > most) return null;
    return streetTiles(line).filter((t) => land.water(t.x, t.y)).length <= WET ? line : null;
  };

  for (let turn = 0; turn < TURNS; turn++) go(-1, a.x, a.y, turn, 0);
  for (; row < rows.length; row++) {
    for (const s of rows[row] ?? []) {
      if (shut[s]) continue;
      shut[s] = 1;
      const { x, y } = placeOf(s), turn = s % TURNS;
      if (Math.hypot(x - b.x, y - b.y) < STRIDE * 1.5 && clear(x, y, b.x - x, b.y - y)) return lineOf(s);
      for (let bend = -2; bend <= 2; bend++) go(s, x, y, (turn + bend + TURNS) % TURNS, Math.abs(bend));
    }
  }
  return null;
}

/**
 * The tiles to add so that a street already there is two wide: each tile that is in no square of four gets the one that
 * asks the least. What cannot be widened stays as it is.
 */
export function widening(paths: ReadonlySet<string>, free: StreetGround["free"], only: Iterable<Tile>): Tile[] {
  const now = new Set(paths), out: Tile[] = [];
  for (const t of only) {
    let best: Tile[] | null = null;
    for (const [ox, oy] of SQUARE) {
      const lack = SQUARE.map(([dx, dy]) => ({ x: t.x - ox + dx, y: t.y - oy + dy })).filter((q) => !now.has(keyOf(q.x, q.y)));
      if (lack.length < (best?.length ?? 4) && lack.every((q) => free(q.x, q.y))) best = lack;
    }
    for (const q of best ?? []) now.add(keyOf(q.x, q.y)), out.push(q);
  }
  return out;
}
