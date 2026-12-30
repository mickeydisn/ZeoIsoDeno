/** The end of an earthwork: the line made from its levels, then written in the state or given back (grade.ts). */

import type { Bank } from "../water/deck.ts";
import { tileKey } from "../roads/graph.ts";
import type { GameState, Point } from "../types.ts";
import { monoTaken } from "../mono/look.ts";
import { MAX_CUT, HIGH_DECK, type Way, type Ramp, type Change, type Grade, type GradeLand } from "./gradeTypes.ts";
import { WAYS, STEP, SIDES, FLAT, UP_LOW, UP_HIGH, DOWN_HIGH, DOWN_LOW, type Cell, readCells, isBridge, solve, roomFor, nearSide, shoulders, inStep } from "./gradeSolve.ts";

/** The banks in the line stand at their deck, and the line comes down from them one level a tile. */
export function setBanks(read: Cell[], banks: Bank[], land: GradeLand): void {
  const at = new Map(banks.map((b) => [tileKey(b.x, b.y), b.deck]));
  read.forEach((c, i) => {
    const deck = at.get(tileKey(c.at.x, c.at.y));
    if (deck === undefined) return;
    c.fixed = deck, c.join = undefined;
    // nor is a town's ground
    if (land.kept?.(c.at.x, c.at.y) && c.ground !== deck) c.built = true;
    for (const way of [1, -1]) {
      // the water next to it is the bridge: its tiles stand at the deck too
      for (let j = i + way; read[j]?.water; j += way) read[j].fixed = deck;
      for (let k = 1; read[i + way * k] && !read[i + way * k].water; k++) {
        const n = read[i + way * k];
        if (Math.abs(n.ground - deck) <= k) break;
        n.ramp = true;
      }
    }
  });
}

/**
 * The banks the line does not run over, and the ways already laid that go on from any bank: regraded one level a tile,
 * never under both the deck and a tile farther out. Null: a building, a rail or a town holds one of them.
 */
export function offLine(line: Point[], found: { level: number }[], banks: Bank[], land: GradeLand): { at: Point; level: number; ground: number }[] | null {
  const own = new Map(line.map((c, i) => [tileKey(c.x, c.y), found[i].level]));
  const out: { at: Point; level: number; ground: number }[] = [];
  const done = new Set<string>();
  const queue: { at: Point; level: number; deck: number }[] = [];
  const set = (at: Point, level: number, deck: number): boolean => {
    const ground = land.level(at.x, at.y), line = land.line(at.x, at.y);
    if (level !== ground) {
      if (land.built(at.x, at.y) || land.kept?.(at.x, at.y) || line?.rail) return false;
      out.push({ at, level, ground });
    }
    queue.push({ at, level, deck });
    return true;
  };
  for (const b of banks) {
    const k = tileKey(b.x, b.y);
    done.add(k);
    if (own.has(k)) queue.push({ at: b, level: own.get(k)!, deck: b.deck });
    else if (!set({ x: b.x, y: b.y }, b.deck, b.deck)) return null;
  }
  const free = (x: number, y: number) => !own.has(tileKey(x, y)) && !done.has(tileKey(x, y)) && !!land.line(x, y) && !land.water(x, y) && land.deck?.(x, y) === undefined;
  /** The highest tile of the way going out from (x, y), a few tiles far. */
  const farther = (x: number, y: number, k: number, seen: Set<string>): number =>
    SIDES.reduce((top, [dx, dy]) => {
      const a = x + dx, b = y + dy, key = tileKey(a, b);
      if (seen.has(key) || !free(a, b) || k <= 0) return top;
      seen.add(key);
      return Math.max(top, land.level(a, b), farther(a, b, k - 1, seen));
    }, -Infinity);
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i];
    for (const [dx, dy] of SIDES) {
      const x = from.at.x + dx, y = from.at.y + dy;
      if (!free(x, y)) continue;
      done.add(tileKey(x, y));
      const ground = land.level(x, y), want = Math.max(ground, Math.min(from.deck, farther(x, y, MAX_CUT, new Set([tileKey(x, y)]))));
      const level = Math.max(from.level - 1, Math.min(from.level + 1, want));
      // the way fits already: nothing changes past it
      if (level !== ground && !set({ x, y }, level, from.deck)) return null;
    }
  }
  return out;
}

/**
 * A path never dips just before a bridge: from the deck outward, no tile stays under both the deck and a tile of the
 * line farther out. What is laid already, built or out of reach stays as it is.
 */
export function noDip(read: Cell[], found: { level: number }[]): void {
  read.forEach((bank, i) => {
    if (bank.fixed === undefined) return;
    for (const way of [1, -1]) {
      let end = i + way;
      while (read[end] && !read[end].water && read[end].fixed === undefined) end += way;
      let far = -Infinity;
      for (let k = end - way; k !== i; k -= way) {
        const c = read[k], to = Math.min(bank.fixed, far);
        far = Math.max(far, found[k].level);
        if (to > found[k].level && !c.held && !c.built && (c.ramp || to - c.ground <= MAX_CUT)) found[k].level = to;
      }
    }
  });
}

/** A line of rails that comes up to the deck of a viaduct: like a high bridge, it starts on the ground and has its ramps. */
export function gradeClimb(line: Point[], land: GradeLand, high: boolean): Grade {
  const climb = high ? "arches" : "bank", deck = (c: Point) => land.viaduct?.(c.x, c.y) === "deck";
  // read with the tile of the deck it comes to: its last ramp may touch it
  const before = deck(line[0]) ? [] : deckBeside(line.slice(0, 1), deck), after = line.length === 1 && before.length || deck(line[line.length - 1]) ? [] : deckBeside(line.slice(-1), deck);
  const all = [...before, ...line, ...after], read = readCells(true, all, land, true, high, climb), found = solve(true, read);
  if (found) {
    const made = finish(all, all, read, found, land, high, true, true);
    return { ...made, levels: made.levels.slice(before.length, before.length + line.length), viaduct: true };
  }
  const room = roomFor(true, all, land, high, climb), missing = room?.missing.filter((c) => !deck(c)) ?? [];
  return { levels: [], ramps: [], change: [], bridges: [], refused: missing.length ? "viaduct_room" : "viaduct_steep", viaduct: true, ...(missing.length ? { room: { ...room!, missing } } : {}) };
}

/** The tile of a deck beside one of `cells`. */
export const deckBeside = (cells: Point[], deck: (c: Point) => boolean): Point[] =>
  cells.flatMap((c) => SIDES.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))).filter(deck).slice(0, 1);

/** The levels found, as what is to be laid and moved. */
export function finish(cells: Point[], line: Point[], read: Cell[], found: { level: number; phase: number }[], land: GradeLand, high: boolean, climbs = false, rail = false, off: { at: Point; level: number; ground: number }[] = []): Grade {
  const n = line.length;
  const levels = found.map((f) => f.level), ramps: Ramp[] = [], bridges: Point[] = [], change: Change[] = [];
  const moved: { x: number; y: number; lo: number; hi: number; far?: number }[] = [], kept = new Set(cells.map((c) => tileKey(c.x, c.y)));
  const put = (at: Point, level: number, hi: number, ground: number) => {
    if (level === ground) return;
    change.push({ x: at.x, y: at.y, from: ground, to: level });
    moved.push({ x: at.x, y: at.y, lo: level, hi });
  };
  found.forEach((f, i) => {
    const c = read[i];
    if (f.phase !== FLAT && !c.held) {
      // the way up: along the line when it climbs, against it when it goes down
      const j = i + 1 < n ? i : i - 1, dx = line[j + 1].x - line[j].x, dy = line[j + 1].y - line[j].y;
      const climbs = f.phase === UP_LOW || f.phase === UP_HIGH, up = WAYS[climbs ? `${dx},${dy}` : `${-dx},${-dy}`];
      ramps.push({ x: c.at.x, y: c.at.y, half: f.phase === UP_LOW || f.phase === DOWN_LOW ? "low" : "high", up });
    }
    if (isBridge(c, f.level, i === 0 || i === n - 1, f.phase)) bridges.push(c.at);
    else if (!c.water && (!c.held || c.fixed !== undefined)) put(c.at, f.level, f.phase === UP_HIGH || f.phase === DOWN_HIGH ? f.level + 1 : f.level, c.ground);
  });
  // the sides of a wide street
  const laid = new Map(line.map((c, i) => [tileKey(c.x, c.y), levels[i]]));
  const middle = new Map(laid);
  for (const c of cells.slice(n)) {
    const near = (from: Map<string, number>) => SIDES.map(([dx, dy]) => from.get(tileKey(c.x + dx, c.y + dy))).find((v) => v !== undefined);
    const beside = near(middle) ?? near(laid);
    const ground = land.level(c.x, c.y);
    const level = land.line(c.x, c.y) || land.built(c.x, c.y) || land.kept?.(c.x, c.y) || land.water(c.x, c.y) || beside === undefined ? ground : beside;
    laid.set(tileKey(c.x, c.y), level);
    levels.push(level);
    const over = land.water(c.x, c.y);
    if (over) bridges.push(c);
    if (high && over && beside !== undefined) levels[levels.length - 1] = beside, laid.set(tileKey(c.x, c.y), beside);
    else if (!off.some((o) => o.at.x === c.x && o.at.y === c.y)) put(c, level, level, ground);
  }
  if (!rail && !high) {
    for (const { x, y, from, to, far } of inStep(line, levels, read, kept, land)) {
      kept.add(tileKey(x, y));
      change.push({ x, y, from, to });
      moved.push({ x, y, lo: to, hi: to, far });
    }
  }
  for (const o of off) {
    kept.add(tileKey(o.at.x, o.at.y));
    put(o.at, o.level, o.level, o.ground);
  }
  // the arches of a high line are looked at from the near side: no earth is heaped up there
  const open = high || climbs ? nearSide(line) : undefined;
  const out: Grade = { levels, ramps, bridges, change: [...change, ...shoulders(moved, kept, land, MAX_CUT, open)] };
  if (!high && !climbs) return out;
  const at = new Map(cells.map((c, i) => [tileKey(c.x, c.y), levels[i]]));
  return { ...out, decks: bridges.map((b) => ({ ...b, level: at.get(tileKey(b.x, b.y))! })).filter((b) => high || b.level - land.level(b.x, b.y) >= HIGH_DECK), freed: line.filter((c, i) => !read[i].held && land.line(c.x, c.y)) };
}

/** The tiles of a grade to dig and to fill, for the drawing of the page. */
export function earthOf(g: Grade): { dig: Point[]; fill: Point[] } {
  const at = ({ x, y }: Change) => ({ x, y });
  return { dig: g.change.filter((c) => c.to < c.from).map(at), fill: g.change.filter((c) => c.to > c.from).map(at) };
}

/** Writes a grade in the state (copies: what is shared with older states is not touched). */
export function keepGrade(s: GameState, g: Pick<Grade, "change" | "decks" | "freed"> & { ramps?: Ramp[] }): void {
  if (g.change.length) {
    const earth = { ...s.earth };
    for (const c of g.change) earth[tileKey(c.x, c.y)] = c.to;
    s.earth = earth;
  }
  if (g.freed?.length && s.ramps) {
    const ramps = { ...s.ramps };
    for (const c of g.freed) delete ramps[tileKey(c.x, c.y)];
    s.ramps = ramps;
  }
  if (g.decks?.length) {
    const decks = { ...s.decks };
    for (const d of g.decks) decks[tileKey(d.x, d.y)] = d.level;
    s.decks = decks;
  }
  if (g.ramps?.length) {
    const ramps = { ...s.ramps };
    for (const r of g.ramps) ramps[tileKey(r.x, r.y)] = r.half[0] + r.up;
    s.ramps = ramps;
  }
}

/** A line is taken off `keys`: its ramps go (both halves), the ground stays as it is. */
export function dropRamps(s: GameState, keys: string[]): void {
  if (!s.ramps || !keys.some((k) => s.ramps![k])) return;
  const ramps = { ...s.ramps };
  for (const k of keys) {
    const r = ramps[k];
    if (!r) continue;
    const [x, y] = k.split(",").map(Number), [dx, dy] = STEP[r.slice(1) as Way], side = r[0] === "l" ? 1 : -1;
    delete ramps[tileKey(x + dx * side, y + dy * side)];
    delete ramps[k];
  }
  s.ramps = ramps;
}

/** The earth of tiles given back (undo): their earlier level, or null for the ground of the map. Not under a building. */
export function giveBack(s: GameState, tiles: [number, number, number | null][]): void {
  const built = new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  const earth = { ...s.earth };
  for (const [x, y, level] of tiles) {
    const k = tileKey(x, y);
    if (built.has(k) || s.paths[k] || monoTaken(s).has(k)) continue;
    if (level === null) delete earth[k];
    else earth[k] = level;
  }
  s.earth = earth;
}
