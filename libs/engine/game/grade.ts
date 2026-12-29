/**
 * The relief under paths and rails (game version 2). A line is laid on whole levels: a path tile is flat and its
 * neighbours differ by one level (two where nothing can be graded); a rail changes level only by one ramp, one level over two tiles, on a
 * straight run. The levels chosen move the least ground, and the shoulders are eased by steps of one level.
 * Nothing under a building, on water, under another line or under a town (`kept`) is ever moved. A path climbing
 * beside another one puts its steps on the same row, and its sides follow. Pure.
 */
import { type Bank, bridgeBanks, lowDeck } from "./deck.ts";
import { tileKey } from "./graph.ts";
import { gradeRoad } from "./roadProfile.ts";
import type { GameState, PathKind, Point } from "./types.ts";
import { viaductParts } from "./viaduct.ts";
import { monoTaken } from "./mono/look.ts";

export const RAMP_TILES = 2;
/** A line cuts or fills this many levels at most. */
export const MAX_CUT = 6;
/** A hollow this deep under the line is crossed by a bridge instead of being filled. */
export const BRIDGE_DEPTH = 3;
/** A path takes a step this high where it cannot be graded; higher is a cliff. */
export const PATH_STEP = 2;
/** A high bridge stands this many levels over the water: the boats pass under. */
export const HIGH_DECK = 3;
/** The earth bank up to a viaduct is this high at most. */
const CLIMB = 8;
/** A high line is lengthened by this many tiles at most on each bank, to climb. */
const ROOM = 16;
const HARD = 100;
/** What a path out of step with the one beside costs, per level: over 1, so a step moves for one level of earth a tile. */
const ALIGN = 1.5;
/** The path beside is followed when it climbs within this many tiles: far enough not to stop halfway, a dip and a step. */
const ALIGN_ALONG = 32;
/** The sides follow this many tiles out, all along the path beside and this far before and after a step. */
const ALIGN_OUT = 3;

/** The way UP of a ramp: NE is +x, NW is +y, SW is -x, SE is -y. */
export type Way = "NE" | "NW" | "SW" | "SE";
export interface Ramp extends Point {
  half: "low" | "high";
  up: Way;
}
export interface Change extends Point {
  from: number;
  to: number;
}
export type Refused = "grade_steep" | "grade_curve" | "grade_fixed" | "grade_line" | "grade_gap" | "grade_edge" | "grade_town" | "bridge_room" | "bridge_steep" | "viaduct_room" | "viaduct_steep" | "bridge_bank" | "grade_clean" | "grade_deposit";

/** The words of the player for a refusal (a text of the rules with the same code wins). */
export const GRADE_TEXTS: Record<Refused, string> = {
  bridge_bank: "La rive ne peut pas rejoindre le niveau du pont ici.",
  grade_steep: "Le relief est trop raide ici : faites le tour.",
  grade_clean: "Pas de tracé propre ici : vise un autre point ou fais le tour.",
  grade_deposit: "Pas de chemin sur un gisement.",
  grade_curve: "La pente des rails va tout droit : allongez la ligne avant la montée.",
  grade_fixed: "On ne peut pas creuser ici.",
  grade_line: "L'autre ligne n'est pas à la même hauteur : rejoignez-la ailleurs.",
  grade_gap: "Trop de dénivelé : {gap} niveaux, {allowed} au plus.",
  grade_edge: "Le bord serait trop haut à côté d'un bâtiment ou d'un chemin.",
  grade_town: "Le terrain est trop accidenté pour un village ici.",
  bridge_room: "Il faut plus de place sur la rive pour monter au pont haut.",
  bridge_steep: "Les rives ne vont pas pour un pont haut ici : essaie un peu plus loin.",
  viaduct_room: "Les rails doivent monter au viaduc : tire-les plus loin, tout droit.",
  viaduct_steep: "Les rails ne peuvent pas monter au viaduc par ici : arrive bien en face, sur un sol plus plat.",
};

/** What the rules answer about high bridges (paths.ts, towns.ts). */
export const BRIDGE_TEXTS = {
  bridge_high_needs: "Pour un pont haut, cherche d'abord « {need} ».",
  bridge_high_water: "Un pont haut passe au-dessus de l'eau : trace-le d'une rive à l'autre.",
  bridge_low: "Un pont bas barre la route des bateaux. Remplace-le par un pont haut.",
};

export interface Grade {
  /** The level of each cell of the line (the lower one on a ramp). */
  levels: number[];
  ramps: Ramp[];
  /** The tiles to move: the line and its shoulders. `to > from`: to fill, else to dig. */
  change: Change[];
  /** The cells of the line that need a bridge: water, or a deep hollow. */
  bridges: Point[];
  refused?: Refused;
  /** A high bridge: the level of the deck of each tile of `bridges`. */
  decks?: { x: number; y: number; level: number }[];
  /** A high bridge: the tiles of the line already laid whose level and ramp are given anew. */
  freed?: Point[];
  /** The line comes up to the deck of a viaduct. */
  viaduct?: true;
  /** The banks of low bridges are set with it. */
  banks?: true;
  /** A high bridge refused for want of room: the whole line it needs, the tiles to add to it, those that something occupies. */
  room?: { line: Point[]; missing: Point[]; stuck: Point[] };
}
export interface GradeOptions {
  /** The line crosses the water on a high bridge: it climbs on its banks, and a line already there is raised. */
  high?: boolean;
  /** Road works (roadWorks.ts): the middle of the road, to grade it row by row with a short verge (roadProfile.ts). */
  road?: Point[];
  /** The player's road: clean climbs only, or refused (roadProfile.ts). */
  clean?: boolean;
}

/** What the grading asks of the land. */
export interface GradeLand {
  /** The level of the tile now, whole. */
  level(x: number, y: number): number;
  water(x: number, y: number): boolean;
  /** The levels the tile can show, when a building beside holds it (growing.ts `growRange`). */
  range?(x: number, y: number): [number, number] | undefined;
  /** A building stands there (or the ground cannot be moved). */
  built(x: number, y: number): boolean;
  /** Ground that never moves but that a line may run over, at its level: a town's houses and streets. */
  kept?(x: number, y: number): boolean;
  /** The line already laid there, or null. */
  line(x: number, y: number): { rail: boolean; ramp?: { half: "low" | "high"; up: Way } } | null;
  /** The level of the bridge deck laid there, high or low (deck.ts). */
  deck?(x: number, y: number): number | undefined;
  /** The banks of the low bridges that the line lays or touches. */
  banks?(line: Point[]): Bank[];
  /** An end of a low bridge that stands: no earthwork moves it. */
  bank?(x: number, y: number): boolean;
  /** A low bridge that no way comes to yet: its level asks nothing of the line that does. */
  afloat?(x: number, y: number): boolean;
  /** What a finished viaduct is there (viaduct.ts). */
  viaduct?(x: number, y: number): "deck" | "channel" | "plot" | undefined;
}

export const isRail = (kind: PathKind): boolean => kind === "rail";

const WAYS: Record<string, Way> = { "1,0": "NE", "0,1": "NW", "-1,0": "SW", "0,-1": "SE" };
const STEP: Record<Way, [number, number]> = { NE: [1, 0], NW: [0, 1], SW: [-1, 0], SE: [0, -1] };
const SIDES = Object.values(STEP);
const AROUND = [...SIDES, [1, 1], [-1, 1], [-1, -1], [1, -1]];

/** The land of a game as the grading reads it: the ground of the map, the earth already moved, the buildings and lines. */
export function gradeLandOf(s: Pick<GameState, "paths" | "placed" | "earth" | "ramps" | "decks" | "canals"> & { bridges?: GameState["bridges"]; mono?: GameState["mono"] }, ground: { level(x: number, y: number): number; water(x: number, y: number): boolean }): GradeLand {
  // read only when asked: in a big city they are long to make, and who asks the levels needs neither
  let cells: Set<string> | undefined, parts: ReturnType<typeof viaductParts> | undefined;
  const taken = () => cells ??= new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  const viaducts = () => parts ??= viaductParts(s);
  const level = (x: number, y: number) => s.canals?.[tileKey(x, y)] ?? s.earth?.[tileKey(x, y)] ?? Math.round(ground.level(x, y));
  const isLow = (k: string) => !!s.bridges?.[k] && s.decks?.[k] === undefined;
  const low = (x: number, y: number) => isLow(tileKey(x, y)) ? lowDeck({ paths: s.paths, bridges: s.bridges!, decks: s.decks }, level, x, y) : undefined;
  const water = (x: number, y: number) => s.canals?.[tileKey(x, y)] !== undefined || ground.water(x, y);
  const banksOf = (line: Point[]) => {
    const own = new Set(line.map((c) => tileKey(c.x, c.y)));
    // a new way on water is a bridge
    const laid = (k: string, x: number, y: number) => isLow(k) || (own.has(k) && !s.paths[k] && water(x, y));
    const seeds = line.flatMap((c) => [c, ...SIDES.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))]);
    return bridgeBanks({ level, water, low: (x, y) => laid(tileKey(x, y), x, y), way: (x, y) => own.has(tileKey(x, y)) || !!s.paths[tileKey(x, y)] }, seeds);
  };
  // while a bridge stands, the land at its ends does not move
  let fixed: Set<string> | undefined;
  const ends = () => fixed ??= new Set(banksOf(Object.keys(s.bridges ?? {}).map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }))).map((b) => tileKey(b.x, b.y)));
  return {
    // the ground under the monorail never moves (a road may still run over it)
    ...(s.mono ? { kept: (x: number, y: number) => monoTaken(s as GameState).has(tileKey(x, y)) } : {}),
    banks: banksOf,
    bank: (x, y) => ends().has(tileKey(x, y)),
    viaduct: (x, y) => viaducts().get(tileKey(x, y)),
    level,
    water,
    deck: (x, y) => s.decks?.[tileKey(x, y)] ?? low(x, y)?.level,
    afloat: (x, y) => low(x, y)?.banked === false,
    built: (x, y) => taken().has(tileKey(x, y)),
    line: (x, y) => {
      const v = s.paths[tileKey(x, y)], r = s.ramps?.[tileKey(x, y)];
      if (!v) return null;
      return { rail: v === "rail", ramp: r ? { half: r[0] === "l" ? "low" : "high", up: r.slice(1) as Way } : undefined };
    },
  };
}

// what a cell of the line is: flat, or one half of a ramp climbing (up) or going down along the line
const FLAT = 0, UP_LOW = 1, UP_HIGH = 2, DOWN_HIGH = 3, DOWN_LOW = 4, PHASES = 5;

/** The level one leaves a cell at. */
const leaving = (phase: number, level: number): number => phase === UP_HIGH ? level + 1 : level;

interface Cell {
  at: Point;
  ground: number;
  water: boolean;
  built: boolean;
  /** Already laid: its level (and phase) do not change. */
  held?: { level: number; phase: number };
  /** Joins a line beside it: the level it must have. */
  join?: number;
  /** An end of a low bridge, or a tile of it: it stands at the deck. */
  fixed?: number;
  /** On the ramp that comes down from a fixed tile: cut or filled as deep as it takes. */
  ramp?: boolean;
  /** A ramp may not be here. */
  level: boolean;
  /** Under a high bridge: the lowest deck over this water (-Infinity on the land). */
  floor?: number;
  /** On water: the highest of the water in a row with this tile; a low deck is not laid under it. */
  top?: number;
  /** A path: the levels of the paths running and climbing beside it, to fall in step with. */
  beside?: number[];
  /** The line comes up to a viaduct: on arches as far as it can (`arches`), else on an earth bank. */
  climb?: "arches" | "bank";
}

/** The cells as one line, each a side step from the one before; what follows (the width of a street) is apart. */
function chainLength(cells: Point[]): number {
  let n = Math.min(1, cells.length);
  while (n < cells.length && Math.abs(cells[n].x - cells[n - 1].x) + Math.abs(cells[n].y - cells[n - 1].y) === 1) n++;
  return n;
}

/** May a tile of a line already laid be raised with a high bridge? Not its ends, nor where another line meets it. */
function freed(rail: boolean, cells: Point[], i: number, own: Set<string>, land: GradeLand): boolean {
  if (i === 0 || i === cells.length - 1 || land.line(cells[i].x, cells[i].y)?.rail !== rail || land.viaduct?.(cells[i].x, cells[i].y)) return false;
  return SIDES.every(([dx, dy]) => own.has(tileKey(cells[i].x + dx, cells[i].y + dy)) || !land.line(cells[i].x + dx, cells[i].y + dy));
}

function readCells(rail: boolean, cells: Point[], land: GradeLand, joins: boolean, high = false, climb?: Cell["climb"]): Cell[] {
  const own = new Set(cells.map((c) => tileKey(c.x, c.y)));
  const read = cells.map((at, i) => {
    const way = (a: Point | undefined, b: Point | undefined) => a && b ? WAYS[`${b.x - a.x},${b.y - a.y}`] : undefined;
    const here = land.line(at.x, at.y), cell: Cell = { at, ground: land.level(at.x, at.y), water: land.water(at.x, at.y), built: land.built(at.x, at.y), level: false };
    if (high || climb) cell.floor = high && cell.water ? cell.ground + HIGH_DECK : -Infinity;
    if (climb) cell.climb = climb;
    if (here && !(high && freed(rail, cells, i, own, land))) {
      let phase = FLAT;
      if (here.ramp) {
        const along = way(at, cells[i + 1]) ?? way(cells[i - 1], at), low = here.ramp.half === "low";
        // a ramp already laid is only followed, never crossed
        if (along === here.ramp.up) phase = low ? UP_LOW : UP_HIGH;
        else if (along && STEP[along][0] === -STEP[here.ramp.up][0] && STEP[along][1] === -STEP[here.ramp.up][1]) phase = low ? DOWN_LOW : DOWN_HIGH;
        else phase = -1;
      }
      // a path only goes over what is there: the ramp of a rail is level ground to it
      if (!rail) phase = FLAT;
      cell.held = { level: land.deck?.(at.x, at.y) ?? cell.ground, phase };
    } else if (!here && !cell.water && land.kept?.(at.x, at.y)) cell.held = { level: cell.ground, phase: FLAT };
    const from = cells[i - 1] ?? at, to = cells[i - 1] ? at : cells[i + 1] ?? at;
    if (!rail && !cell.held) cell.beside = besides(at, to.x - from.x, to.y - from.y, own, land, cell.ground);
    for (const [dx, dy] of SIDES) {
      const x = at.x + dx, y = at.y + dy, other = own.has(tileKey(x, y)) ? null : land.line(x, y);
      if (!other || other.rail !== rail) continue;
      // a rail beside another one would make a switch: no ramp there
      cell.level = true;
      if (!joins || cell.held || (i > 0 && i < cells.length - 1 && land.viaduct?.(x, y) !== "deck") || cell.join !== undefined || land.afloat?.(x, y)) continue;
      if (!other.ramp) cell.join = land.deck?.(x, y) ?? land.level(x, y);
      else if (WAYS[`${-dx},${-dy}`] === other.ramp.up && other.ramp.half === "high") cell.join = land.level(x, y) + 1;
      else if (WAYS[`${dx},${dy}`] === other.ramp.up && other.ramp.half === "low") cell.join = land.level(x, y);
    }
    return cell;
  });
  if (!high && !climb) {
    for (let i = 0, j = 0; i < read.length; i = j) {
      for (j = i + 1; read[i].water && j < read.length && read[j].water;) j++;
      if (!read[i].water) continue;
      const top = Math.max(...read.slice(i, j).map((c) => c.ground));
      for (const c of read.slice(i, j)) c.top = top;
    }
  }
  return read;
}

/**
 * The levels of the paths that run beside `at`, along (dx, dy), and climb near there: at most one level off the
 * ground, so falling in step never moves more than one level of earth a tile.
 */
function besides(at: Point, dx: number, dy: number, own: Set<string>, land: GradeLand, ground: number): number[] {
  const out: number[] = [];
  const path = (x: number, y: number) => !own.has(tileKey(x, y)) && land.line(x, y)?.rail === false;
  for (const [x, y] of [[at.x - dy, at.y + dx], [at.x + dy, at.y - dx]]) {
    if (!path(x, y)) continue;
    const level = land.level(x, y);
    const climbs = (way: number) => {
      for (let k = 1; k <= ALIGN_ALONG; k++) {
        const a = x + dx * k * way, b = y + dy * k * way;
        if (!path(a, b)) return false;
        if (land.level(a, b) !== level) return true;
      }
      return false;
    };
    if (Math.abs(level - ground) <= 1 && (climbs(1) || climbs(-1))) out.push(level);
  }
  return out;
}

/** What it costs to lay the cell at this level and phase; Infinity: not possible. */
function cost(c: Cell, phase: number, level: number, end: boolean, rail: boolean): number {
  if (c.fixed !== undefined) {
    // a rail keeps the ramps already laid; nothing is raised under a building
    const stuck = (c.built && level !== c.ground) || (rail && c.held && c.held.phase !== FLAT);
    return phase === FLAT && level === c.fixed && !stuck ? 0 : Infinity;
  }
  if (c.floor !== undefined) {
    // a high bridge: its line starts and ends on the ground, its deck clears the water
    if (level < c.floor || (end && (c.water || (!c.held && level !== (c.join ?? c.ground))))) return Infinity;
  }
  if (c.held) return phase === c.held.phase && level === c.held.level ? 0 : Infinity;
  if (c.built) return Infinity;
  // a rail meets the line beside at its level; a path would rather, and takes a step where it cannot
  const off = c.join === undefined ? 0 : Math.abs(level - c.join);
  if (off && (rail || off > PATH_STEP)) return Infinity;
  if (c.join !== undefined && phase !== FLAT) return Infinity;
  if (phase !== FLAT && (c.level || c.water)) return Infinity;
  if (c.water) return (off + Math.max(0, (c.top ?? level) - level)) * HARD;
  if (c.climb) {
    // it comes down to the ground as late as it can on arches, as soon as it can on earth
    if (isBridge(c, level, end, phase)) return phase === FLAT ? (c.climb === "arches" ? 0 : BRIDGE_DEPTH) : Infinity;
    return Math.abs(level - c.ground) > CLIMB ? Infinity : Math.abs(level - c.ground) + (c.climb === "arches" ? CLIMB : 0);
  }
  if (isBridge(c, level, end)) return phase === FLAT ? BRIDGE_DEPTH + off * HARD : Infinity;
  const step = c.floor === undefined ? (c.beside?.reduce((n, v) => n + Math.abs(level - v), 0) ?? 0) * ALIGN : 0;
  return !c.ramp && Math.abs(level - c.ground) > MAX_CUT ? Infinity : Math.abs(level - c.ground) + off * HARD + step;
}

// the way up to a high bridge is an earth bank as high as can be, then arches
const isBridge = (c: Cell, level: number, end: boolean, phase = FLAT): boolean => c.climb ? isArch(c, level, end, phase) : !c.held && !c.ramp && (c.fixed === undefined || c.water) && (c.water || (!end && level - c.ground >= (c.floor === undefined ? BRIDGE_DEPTH : MAX_CUT)));

/** On the way to a viaduct: the ramps on earth, the flat tiles on arches where they are high enough, up to the deck itself. */
const isArch = (c: Cell, level: number, end: boolean, phase: number): boolean =>
  !c.held && (c.water || (phase === FLAT && level - c.ground >= BRIDGE_DEPTH && (!end || (c.climb === "arches" && c.join !== undefined))));

/** The cheapest levels and phases of the line, or null when there is none. */
function solve(rail: boolean, cells: Cell[]): { level: number; phase: number }[] | null {
  const n = cells.length;
  // on water the ground is the river bed: the levels to try come from the banks
  const seen = cells.flatMap((c) => [c.ground, ...(c.fixed !== undefined ? [c.fixed] : []), ...(c.held ? [c.held.level] : []), ...(c.join !== undefined ? [c.join] : []), ...(c.floor !== undefined && c.water ? [c.floor] : [])]);
  const min = Math.min(...seen) - 1, max = Math.max(...seen) + 1, span = max - min + 1, size = span * PHASES;
  const end = (i: number) => i === 0 || i === n - 1;
  // a ramp starts at i: the cells before, under and after it go the same way
  const straight = (i: number) => {
    if (i < 1 || i + RAMP_TILES > n - 1) return false;
    const a = cells[i - 1].at, b = cells[i].at, c = cells[i + 1].at, d = cells[i + 2].at;
    const dx = b.x - a.x, dy = b.y - a.y;
    return c.x - b.x === dx && c.y - b.y === dy && d.x - c.x === dx && d.y - c.y === dy;
  };
  let best = new Float64Array(size).fill(Infinity);
  const from: Int32Array[] = [];
  const index = (phase: number, level: number) => (level - min) * PHASES + phase;
  for (let level = min; level <= max; level++) {
    for (let phase = 0; phase < PHASES; phase++) {
      if (phase !== FLAT && cells[0].held?.phase !== phase) continue;
      best[index(phase, level)] = cost(cells[0], phase, level, true, rail);
    }
  }
  for (let i = 1; i < n; i++) {
    const next = new Float64Array(size).fill(Infinity), back = new Int32Array(size).fill(-1), c = cells[i], start = straight(i);
    for (let level = min; level <= max; level++) {
      for (let phase = 0; phase < (rail ? PHASES : 1); phase++) {
        const own = cost(c, phase, level, end(i), rail);
        if (own === Infinity) continue;
        const to = index(phase, level);
        const take = (p: number, l: number, extra = 0) => {
          if (l < min || l > max) return;
          const v = best[index(p, l)] + own + extra;
          if (v < next[to]) next[to] = v, back[to] = index(p, l);
        };
        const ramp = phase !== FLAT;
        // a held ramp goes on as it was laid; a new one needs a straight run
        if (ramp && !c.held && (phase === UP_LOW || phase === DOWN_HIGH) && !start) continue;
        if (phase === UP_HIGH) take(UP_LOW, level);
        else if (phase === DOWN_LOW) take(DOWN_HIGH, level);
        else {
          const at = phase === DOWN_HIGH ? level + 1 : level;
          if (rail) {
            take(FLAT, at);
            take(UP_HIGH, at - 1);
            take(DOWN_LOW, at);
          } else {
            const flat = c.water || isBridge(c, level, end(i)) || isBridge(cells[i - 1], level, end(i - 1));
            take(FLAT, level);
            // steps of one level on the banks, a high deck flat from bank to bank
            if (c.floor !== undefined && !c.held) {
              const arches = isBridge(c, level, end(i)) && isBridge(cells[i - 1], level, end(i - 1));
              if (!arches && !c.water && !cells[i - 1].water) take(FLAT, level - 1, 0.001), take(FLAT, level + 1, 0.001);
              continue;
            }
            take(FLAT, level - 1, flat ? HARD : 0.001), take(FLAT, level + 1, flat ? HARD : 0.001);
            // where nothing can be graded (held, beside a building), a higher step: the path follows the blocks
            // (never on the ramp of a bridge: it comes down one level a tile)
            if (!c.ramp && !cells[i - 1].ramp) take(FLAT, level - PATH_STEP, HARD), take(FLAT, level + PATH_STEP, HARD);
          }
        }
      }
    }
    best = next;
    from.push(back);
  }
  let last = -1;
  for (let k = 0; k < size; k++) {
    const phase = k % PHASES;
    if (phase !== FLAT && cells[n - 1].held?.phase !== phase) continue;
    if (best[k] < Infinity && (last < 0 || best[k] < best[last])) last = k;
  }
  if (last < 0) return null;
  const out = [];
  for (let i = n - 1, k = last; i >= 0; i--) {
    out.push({ level: Math.floor(k / PHASES) + min, phase: k % PHASES });
    if (i > 0) k = from[i - 1][k];
  }
  return out.reverse();
}

/** Why no levels were found. */
function why(rail: boolean, cells: Point[], land: GradeLand, read: Cell[]): Refused {
  if (read.some((c) => c.built && !c.held)) return "grade_fixed";
  if (solve(rail, readCells(rail, cells, { ...land, line: () => null }, false))) return "grade_line";
  return rail && solve(false, readCells(false, cells, land, false)) ? "grade_curve" : "grade_steep";
}

/**
 * The line of a high bridge made long enough to climb: the fewest tiles added straight on at each end. `stuck` are those
 * that a building or another line occupies. Null: no length would do.
 */
function roomFor(rail: boolean, line: Point[], land: GradeLand, high = true, climb?: Cell["climb"]): Grade["room"] | null {
  const n = line.length;
  if (n < 2) return null;
  const away = (a: Point, b: Point) => (k: number) => ({ x: a.x + (a.x - b.x) * k, y: a.y + (a.y - b.y) * k });
  const before = away(line[0], line[1]), after = away(line[n - 1], line[n - 2]);
  const longer = (a: number, b: number) => [...Array.from({ length: a }, (_, i) => before(a - i)), ...line, ...Array.from({ length: b }, (_, i) => after(i + 1))];
  const search = (on: GradeLand) => {
    const good = (a: number, b: number) => !!solve(rail, readCells(rail, longer(a, b), on, true, high, climb));
    for (let k = 1; k <= ROOM; k++) {
      if (!good(k, k)) continue;
      let a = 0, b = 0;
      while (a < k && !good(a, k)) a++;
      while (b < k && !good(a, b)) b++;
      return longer(a, b);
    }
    // one side alone may be the only one with a way down
    for (let k = 1; k <= ROOM; k++) if (good(k, 0) || good(0, k)) return good(k, 0) ? longer(k, 0) : longer(0, k);
    return null;
  };
  const inWay = (p: Point) => land.built(p.x, p.y) || (land.line(p.x, p.y) !== null && land.line(p.x, p.y)!.rail !== rail);
  const found = search(land) ?? search({ ...land, built: () => false, line: (x, y) => land.viaduct?.(x, y) === "deck" ? land.line(x, y) : null });
  if (!found) return null;
  const own = new Set(line.map((c) => tileKey(c.x, c.y))), missing = found.filter((c) => !own.has(tileKey(c.x, c.y)));
  return { line: found, missing, stuck: missing.filter(inWay) };
}

/** The tiles between a line and the one who looks at it: toward smaller x + y, straight out of each of its sides. */
function nearSide(line: Point[]): Set<string> {
  const out = new Set<string>();
  line.forEach((c, i) => {
    for (const o of [line[i - 1], line[i + 1]]) {
      if (!o) continue;
      const [dx, dy] = o.y === c.y ? [0, 1] : [1, 0];
      for (let k = 1; k <= MAX_CUT + 1; k++) out.add(tileKey(c.x - dx * k, c.y - dy * k));
    }
  });
  return out;
}

/** Eases the ground around the tiles moved, by steps of one level, until it meets the land (`reach` tiles away at most). No earth is added on the `open` tiles. */
export function shoulders(moved: { x: number; y: number; lo: number; hi: number; far?: number }[], kept: Set<string>, land: GradeLand, reach = MAX_CUT, open?: Set<string>): Change[] {
  const out: Change[] = [], done = new Set(kept), far = moved.map((m) => m.far ?? 0);
  for (let i = 0; i < moved.length; i++) {
    const m = moved[i];
    // on a long slope the step would never meet the land: it stops
    if (far[i] >= reach) continue;
    for (const [dx, dy] of AROUND) {
      const x = m.x + dx, y = m.y + dy, k = tileKey(x, y);
      if (done.has(k)) continue;
      const from = land.level(x, y), to = Math.max(m.lo - 1, Math.min(m.hi + 1, from));
      // a neighbour already met may still be the meeting point of another tile
      if (to === from || (to > from && open?.has(k))) continue;
      done.add(k);
      // never under a building, water or another line: the step stays, as a wall
      if (land.built(x, y) || land.kept?.(x, y) || land.bank?.(x, y) || land.water(x, y) || land.line(x, y) || Math.abs(to - from) > MAX_CUT) continue;
      out.push({ x, y, from, to });
      moved.push({ x, y, lo: to, hi: to });
      far.push(far[i] + 1);
    }
  }
  return out;
}

/**
 * Where a path climbs beside another, the ground at its sides steps on the same row: the tiles one level off,
 * straight out of each side, take the level of the path. Never one that would stand two levels from what stays.
 */
function inStep(line: Point[], levels: number[], read: Cell[], own: Set<string>, land: GradeLand): { x: number; y: number; from: number; to: number; far: number }[] {
  if (!read.some((c) => c.beside?.length)) return [];
  const steps = line.flatMap((_, i) => i && levels[i] !== levels[i - 1] ? [i] : []);
  const out: { x: number; y: number; from: number; to: number; far: number }[] = [], done = new Set(own);
  const stays = (x: number, y: number) => land.built(x, y) || !!land.kept?.(x, y) || !!land.bank?.(x, y) || !!land.line(x, y);
  line.forEach((at, i) => {
    if (!read[i].beside?.length && !steps.some((s) => i >= s - ALIGN_OUT && i < s + ALIGN_OUT)) return;
    const o = line[i - 1] ?? line[i + 1], level = levels[i];
    const [dx, dy] = o.y === at.y ? [0, 1] : [1, 0];
    for (const way of [1, -1]) {
      for (let k = 1, far = 0; far < ALIGN_OUT; k++) {
        const x = at.x + dx * k * way, y = at.y + dy * k * way, key = tileKey(x, y);
        if (own.has(key)) continue;
        const from = land.level(x, y);
        // over the path beside, to its other side
        if (k <= ALIGN_OUT && from === level && land.line(x, y)?.rail === false) continue;
        far++;
        if (stays(x, y) || land.water(x, y) || Math.abs(from - level) > 1) break;
        if (from === level || done.has(key)) continue;
        if (SIDES.some(([a, b]) => stays(x + a, y + b) && Math.abs(land.level(x + a, y + b) - level) > 1)) break;
        done.add(key);
        out.push({ x, y, from, to: level, far });
      }
    }
  });
  return out;
}

/**
 * The levels of a line of `kind` along `cells` (in the order of the line, side steps). Cells that are not part
 * of the line (the width of a street) take the level of their neighbour. Refused: nothing is to be moved.
 */
export function gradeLine(kind: PathKind, cells: Point[], land: GradeLand, { high = false, road, clean }: GradeOptions = {}): Grade {
  if (!cells.length) return { levels: [], ramps: [], change: [], bridges: [] };
  if (road && !isRail(kind)) return gradeRoad(gradeLine(kind, cells, land), road, cells, land, clean);
  const rail = isRail(kind), n = chainLength(cells), line = cells.slice(0, n);
  if (rail && line.some((c) => land.viaduct?.(c.x, c.y) === "deck" || deckBeside([c], (d) => land.viaduct?.(d.x, d.y) === "deck").length)) return gradeClimb(line, land, high);
  const read = readCells(rail, line, land, true, high), banks = high ? [] : land.banks?.(cells) ?? [];
  setBanks(read, banks, land);
  const found = solve(rail, read);
  if (!found && high) {
    const room = roomFor(rail, line, land);
    const refused = room ? "bridge_room" : read.some((c) => c.built && !c.held) ? "grade_fixed" : "bridge_steep";
    return { levels: [], ramps: [], change: [], bridges: [], refused, ...(room ? { room } : {}) };
  }
  if (!found) return { levels: [], ramps: [], change: [], bridges: [], refused: banks.length ? "bridge_bank" : why(rail, line, land, read) };
  if (!rail && !high) noDip(read, found);
  if (!banks.length) return finish(cells, line, read, found, land, high, false, rail);
  const off = offLine(line, found, banks, land);
  if (!off) return { levels: [], ramps: [], change: [], bridges: [], refused: "bridge_bank" };
  return { ...finish(cells, line, read, found, land, high, false, rail, off), banks: true };
}

/** The banks in the line stand at their deck, and the line comes down from them one level a tile. */
function setBanks(read: Cell[], banks: Bank[], land: GradeLand): void {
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
function offLine(line: Point[], found: { level: number }[], banks: Bank[], land: GradeLand): { at: Point; level: number; ground: number }[] | null {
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
function noDip(read: Cell[], found: { level: number }[]): void {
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
function gradeClimb(line: Point[], land: GradeLand, high: boolean): Grade {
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
const deckBeside = (cells: Point[], deck: (c: Point) => boolean): Point[] =>
  cells.flatMap((c) => SIDES.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))).filter(deck).slice(0, 1);

/** The levels found, as what is to be laid and moved. */
function finish(cells: Point[], line: Point[], read: Cell[], found: { level: number; phase: number }[], land: GradeLand, high: boolean, climbs = false, rail = false, off: { at: Point; level: number; ground: number }[] = []): Grade {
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
