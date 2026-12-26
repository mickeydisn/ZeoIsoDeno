/**
 * The ways laid on the ground: roads and rails by their joins, wide streets and their pavements, the ramps of the
 * rails, the steps of the paths, the level crossings and the bridges; the sides of the land that was graded. Pure.
 */
import { archLabel, bridgeLabel, climbLabel, CROSSING, DECK_MOST, endLabel, GROUND_FILL, groundCut, HIGH, LONG, PAVED, PAVEMENT, pillarsApart, rampLabel, stepLabel, wayLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneGround, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState, PathTile, Point } from "../../../../../../libs/engine/game/types.ts";
import { viaductParts } from "../../../../../../libs/engine/game/viaduct.ts";
import { lowDeck } from "../../../../../../libs/engine/game/deck.ts";
import { archTiles } from "../viaductThings.ts";
import { bridgeLook, type BridgePart, bridgePart } from "../../../../../../libs/engine/asset/isoLife/bridgeLook.ts";
import { climbShape, climbsOf } from "./climb.ts";
import { type CourtLevels, courtSides, courtsOf, edges, openGround, spills } from "./courtSides.ts";
import { type Ground, key, sideOf, SIDES, xy, levelAt, round3 } from "./geo.ts";

/** A half of a ramp: `up` the side the rail climbs to (0 NE, 1 NW, 2 SW, 3 SE), `half` 0 the low one. */
export interface Ramp {
  up: number;
  half: 0 | 1;
}
export interface Land extends Ground {
  /** Water under a path: a bridge stands there. */
  water?(x: number, y: number): boolean;
  /** The land whose cover hangs over a cutting. */
  cover?(x: number, y: number): "stone" | "dirt" | "sand" | "grass" | "snow";
}
/** The tiles whose level was changed to lay a line (grade.ts): "x,y" -> from, to. */
export type Earthworks = Map<string, { from: number; to: number }>;

type Family = "road" | "rail" | "belt";
export const kindOf = (tile: PathTile): string => tile === true ? "planks" : tile;
export const familyOf = (tile: PathTile): Family => tile === "rail" || tile === "erail" ? "rail" : tile === "belt" || tile === "strap" ? "belt" : "road";

type Paths = GameState["paths"];
const family = (paths: Paths, x: number, y: number): Family | undefined => {
  const t = paths[key(x, y)];
  return t === undefined ? undefined : familyOf(t);
};
/** The sides of (x, y) where the same family goes on. */
export function joinsOf(paths: Paths, x: number, y: number, of: Family): number {
  return SIDES.reduce((m, s) => family(paths, x + s.dx, y + s.dy) === of ? m | s.bit : m, 0);
}
const straight = (mask: number): boolean => mask === 5 || mask === 10;

const WAYS = ["NE", "NW", "SW", "SE"];

/**
 * The ramps of the rails: those of the state (`ramps`, laid by grade.ts: "lNE", "hNE"...); without them, read from
 * the levels: where a line goes up one level, the two straight tiles before the step are its low and high halves.
 * Both halves stand on the lower level.
 */
export function rampsOf(paths: Paths, land: Ground, stored?: Record<string, string>): Map<string, Ramp> {
  const out = new Map<string, Ramp>();
  if (stored) {
    for (const [k, v] of Object.entries(stored)) if (k in paths) out.set(k, { up: WAYS.indexOf(v.slice(1)), half: v[0] === "l" ? 0 : 1 });
    return out;
  }
  for (const [k, tile] of Object.entries(paths)) {
    if (familyOf(tile) !== "rail") continue;
    const [x, y] = xy(k), z = land.level(x, y);
    SIDES.forEach((s, up) => {
      const next = key(x + s.dx, y + s.dy), back = key(x - s.dx, y - s.dy);
      // this tile is the high half: the line goes on one level up, and comes flat from behind
      if (!(next in paths) || land.level(x + s.dx, y + s.dy) !== z + 1 || !(back in paths) || land.level(x - s.dx, y - s.dy) !== z) return;
      if (!straight(joinsOf(paths, x, y, "rail")) || !straight(joinsOf(paths, x - s.dx, y - s.dy, "rail"))) return;
      out.set(k, { up, half: 1 }), out.set(back, { up, half: 0 });
    });
  }
  return out;
}

const piece = (id: string, x: number, y: number, look: SceneGround["look"], label: string, dir: SceneGround["dir"] = "NE", joins = 0): SceneGround =>
  ({ kind: "ground", id, x, y, look, joins, label, dir });

/**
 * The stairs of a path down to a path one or two levels lower (any ground, a save from before the grading too);
 * its id changes with the piece below, so it stays on top of it.
 */
export function steps(paths: Paths, land: Ground, x: number, y: number, kind: string, under: string): SceneGround[] {
  const z = land.level(x, y);
  return SIDES.flatMap((s) => {
    const near = paths[key(x + s.dx, y + s.dy)];
    if (near === undefined || familyOf(near) === "rail") return [];
    const down = z - land.level(x + s.dx, y + s.dy);
    // one level between two roads is a way up of the lower tile (climb.ts), not stairs
    if (down !== 2 && !(down === 1 && (familyOf(near) !== "road" || familyOf(paths[key(x, y)] ?? "belt") !== "road"))) return [];
    const label = stepLabel(kind, down, under.endsWith("_fill"));
    return [piece(`net:${x},${y}:${s.dir}:${under}`, x, y, "road", label, s.dir)];
  });
}

/** The sides of the graded land: the bank of a raised tile, the wall above a dug one. */
export function earthSides(works: Earthworks, land: Land): SceneGround[] {
  const out: SceneGround[] = [], add = (x: number, y: number, side: number, label: string) =>
    out.push(piece(`net:side:${x},${y}:${side}`, x, y, "cover", label, SIDES[side].dir));
  for (const [k, { from, to }] of works) {
    const [x, y] = xy(k);
    SIDES.forEach((s, i) => {
      const nx = x + s.dx, ny = y + s.dy;
      // under snow the bank is white, as the walls are
      if (to > from && land.level(nx, ny) < to) add(x, y, i, land.cover?.(x, y) === "snow" ? groundCut("snow") : GROUND_FILL);
      // the wall belongs to the higher neighbour
      else if (to < from && land.level(nx, ny) > to && !works.has(key(nx, ny))) add(nx, ny, (i + 2) % 4, groundCut(land.cover?.(nx, ny) ?? "grass"));
    });
  }
  return out;
}

/** The stairs of a path down to a court one or two levels lower. */
function courtSteps(courts: CourtLevels, land: Ground, x: number, y: number, kind: string, under: string): SceneGround[] {
  const z = land.level(x, y);
  return courtSides(courts, x, y, z).filter((c) => c.level < z)
    .map((c) => piece(`net:${x},${y}:${SIDES[c.side].dir}:${under}`, x, y, "road", stepLabel(kind, z - c.level, under.endsWith("_fill")), SIDES[c.side].dir));
}

/** A road tile inside a flat square of 2 x 2 road tiles: a wide street, painted whole. */
function wide(paths: Paths, land: Ground, x: number, y: number): boolean {
  return [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([i, j]) =>
    [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => family(paths, x + i + a, y + j + b) === "road" && land.level(x + i + a, y + j + b) === land.level(x, y))
  );
}
/** The sides then the corners of a street that nothing runs into, as `path_pavement` names them. */
const EDGES: [string, number, number, number, number][] = [
  ["NE", 1, 0, 0, 0], ["NW", 0, 1, 0, 0], ["SW", -1, 0, 0, 0], ["SE", 0, -1, 0, 0], ["N", 1, 0, 0, 1], ["W", -1, 0, 0, 1], ["S", -1, 0, 0, -1], ["E", 1, 0, 0, -1],
];
function pavements(paths: Paths, x: number, y: number, courts: CourtLevels): SceneGround[] {
  const road = (i: number, j: number) => family(paths, x + i, y + j) === "road" || courts.has(key(x + i, y + j));
  return EDGES.flatMap(([dir, a, b, c, d]) => {
    const corner = c !== 0 || d !== 0;
    const bare = corner ? road(a, b) && road(c, d) && !road(a + c, b + d) : !road(a, b);
    return bare ? [piece(`net:${x},${y}:pave${dir}`, x, y, "road", PAVEMENT, dir as SceneGround["dir"])] : [];
  });
}

/** How many bridge tiles stand in a row with (x, y) along (dx, dy). */
function span(bridges: GameState["bridges"], x: number, y: number, dx: number, dy: number): number {
  let n = 1;
  for (const way of [1, -1]) for (let i = way; key(x + dx * i, y + dy * i) in bridges && n < LONG; i += way) n++;
  return n;
}

/** A bridge tile: its axis, where the banks are, how many bridge tiles stand beside it; its pillars under it, when apart. */
function bridge(s: GameState, land: Land, x: number, y: number, tile: PathTile): SceneGround[] {
  const on = (i: number, j: number) => key(x + i, y + j) in s.bridges, mask = joinsOf(s.paths, x, y, familyOf(tile));
  const alongX = (mask & 5) !== 0 || (mask & 10) === 0, [ax, ay] = alongX ? [1, 0] : [0, 1];
  const banks = [1, -1].filter((way) => !on(ax * way, ay * way) && key(x + ax * way, y + ay * way) in s.paths);
  const beside = [1, -1].filter((way) => on(ay * way, ax * way));
  let part: BridgePart = "mid", dir = SIDES[sideOf(ax, ay)].dir;
  if (familyOf(tile) === "rail") part = "rail";
  else if (beside.length === 2) part = "deck";
  else if (beside.length === 1) part = "side", dir = SIDES[sideOf(beside[0] > 0 ? -ax : ax, beside[0] > 0 ? -ay : ay)].dir;
  else if (banks.length === 1) part = "end", dir = SIDES[sideOf(ax * banks[0], ay * banks[0])].dir;
  // the deck meets banks that stand above the water or the hollow
  const up = Math.min(DECK_MOST, Math.max(0, deckLevel(s, land, x, y) - land.level(x, y)));
  const rail = familyOf(tile) === "rail", long = !beside.length && (span(s.bridges, x, y, ax, ay) >= LONG || (rail && up >= HIGH));
  const look = bridgeLook({ kind: kindOf(tile), rail, age: s.age, hollow: s.canals?.[key(x, y)] === undefined && !(land.water?.(x, y) ?? true), wide: beside.length > 0, long });
  part = bridgePart(look, rail, part);
  const of = (id: string, what: string) => piece(id, x, y, rail ? "rail" : "road", bridgeLabel(look, what, up), dir);
  return [...(pillarsApart(look, up) ? [of(`net:${x},${y}:foot`, "foot")] : []), of(`net:${x},${y}`, part)];
}

/** The level of a bridge over (x, y): its own when it is high, else the one flat deck of the whole bridge (deck.ts). */
export function deckLevel(s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground, x: number, y: number): number {
  return s.decks?.[key(x, y)] ?? lowDeck(s, (i, j) => land.level(i, j), x, y).level;
}

/** The levels of a deck over (x, y) past what its pictures stand on (DECK_MOST): its piece is raised by them. */
export function deckBeyond(s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground, x: number, y: number): number {
  return key(x, y) in s.bridges ? Math.max(0, deckLevel(s, land, x, y) - land.level(x, y) - DECK_MOST) : 0;
}

/** The ground with each bridge tile at the level of its deck. */
export const deckGround = (s: Pick<GameState, "bridges" | "paths" | "decks">, land: Ground): Ground => ({
  level: (x, y) => key(x, y) in s.bridges ? deckLevel(s, land, x, y) : land.level(x, y),
});

/** The top of a road bridge's planks above the level of its banks, in levels (a rail bridge is flush). */
const DECK_TOP = 0.4;

/**
 * The levels to add to whoever stands at (x, y) - a person, a cart, a robot - so that he walks on the
 * deck of a bridge instead of the water or the hollow under it; 0 away from the bridges, rising over
 * the half tile before one. `land`: the map's own levels (same base as `state.earth`, applied here).
 */
export function deckLift(s: Pick<GameState, "bridges" | "paths" | "decks" | "earth" | "canals">, land: Ground, x: number, y: number): number {
  const dug: Ground = { level: (i, j) => s.canals?.[key(i, j)] ?? s.earth?.[key(i, j)] ?? land.level(i, j) }, decks = deckGround(s, dug);
  const top: Ground = {
    level: (i, j) => {
      const k = key(i, j), rail = s.paths[k] !== undefined && familyOf(s.paths[k]) === "rail";
      return decks.level(i, j) + (k in s.bridges && !rail ? DECK_TOP : 0);
    },
  };
  return round3(levelAt(top, x, y) - levelAt(dug, x, y));
}

/** A rail tile that roads run into from both its other sides. */
const crossing = (paths: Paths, x: number, y: number): boolean => {
  const mask = joinsOf(paths, x, y, "rail");
  return straight(mask) && SIDES.every((s) => (mask & s.bit) !== 0 || family(paths, x + s.dx, y + s.dy) === "road");
};

/** All the roads and rails of the state (the belts: belts.ts). */
export function pathThings(s: GameState, land: Land, ramps = rampsOf(s.paths, land)): SceneGround[] {
  const built = new Set(s.placed.flatMap((p) => p.cells.map((c: Point) => key(c.x, c.y))));
  // the deck of a viaduct is drawn with it; the bridge that goes on from it wears its arches
  const own = viaductParts(s), arches = archTiles(s);
  const courts = courtsOf(s), open = openGround(s), ground = deckGround(s, land);
  return Object.entries(s.paths).flatMap(([k, tile]): SceneGround[] => {
    if (own.has(k)) return [];
    const of = familyOf(tile), [x, y] = xy(k), kind = kindOf(tile), id = `net:${k}`;
    if (of === "belt") return [];
    if (arches.has(k)) return [piece(id, x, y, "rail", archLabel(arches.get(k)!, s.decks![k] - land.level(x, y)), joinsOf(s.paths, x, y, "rail") & 5 ? "NE" : "NW")];
    if (k in s.bridges) return bridge(s, land, x, y, tile);
    if (of === "rail") {
      const ramp = ramps.get(k), mask = joinsOf(s.paths, x, y, "rail");
      if (ramp) return [piece(id, x, y, "rail", rampLabel(kind, ramp.half), SIDES[ramp.up].dir, mask)];
      if (crossing(s.paths, x, y)) return [piece(id, x, y, "rail", CROSSING, mask === 5 ? "NE" : "NW", mask)];
      return [piece(id, x, y, "rail", wayLabel(kind, mask), "NE", mask)];
    }
    let joins = joinsOf(s.paths, x, y, "road"), doors = 0;
    SIDES.forEach((d) => {
      const near = key(x + d.dx, y + d.dy);
      if (built.has(near)) doors |= d.bit;
      else if (family(s.paths, x + d.dx, y + d.dy) === "rail" && crossing(s.paths, x + d.dx, y + d.dy)) joins |= d.bit;
    });
    // a path opens on the court it touches, whatever else it joins
    const z = ground.level(x, y), sides = courtSides(courts, x, y, z).map((c) => c.side);
    for (const side of sides) joins |= SIDES[side].bit;
    if (!(joins & (joins - 1))) joins |= doors;
    // a bank under the deck of its bridge climbs to it
    const ups = climbsOf(s.paths, ground, x, y, courts);
    const down = (label: string) => [...steps(s.paths, land, x, y, kind, label), ...courtSteps(courts, ground, x, y, kind, label)];
    const climb = (up: number, shape: "full" | "half" | "fill", pieceId: string) => piece(pieceId, x, y, "road", climbLabel(kind, shape), SIDES[up].dir);
    if (wide(s.paths, land, x, y)) {
      if (ups.length) return [climb(ups[0], "fill", id), ...down(wayLabel(kind, "fill"))];
      const fill = wayLabel(kind, "fill");
      return [piece(id, x, y, "road", fill), ...(PAVED.test(kind) ? pavements(s.paths, x, y, courts) : []), ...down(fill)];
    }
    const label = wayLabel(kind, joins);
    if (ups.length && climbShape(joins, ups) === "full") return [climb(ups[0], "full", id), ...down(label)];
    const arms = ups.map((up) => climb(up, "half", `net:${k}:climb${up}:${label}`));
    // a bend at a court keeps its full width there
    const turn = SIDES.findIndex((d, i) => joins === (d.bit | SIDES[(i + 1) % 4].bit));
    if (turn >= 0 && sides.length && !ups.length) return [piece(id, x, y, "road", endLabel(kind, "corner"), SIDES[turn].dir, joins), ...down(label)];
    return [piece(id, x, y, "road", label, "NE", joins), ...(ups.length ? [] : edges(open, x, y, z, kind, joins)), ...arms, ...down(label)];
  });
}

/** What the roads spill on the first tile of the courts they open on. */
export function spillThings(s: GameState, land: Land): SceneSprite[] {
  const courts = courtsOf(s), ground = deckGround(s, land);
  if (!courts.size) return [];
  return Object.entries(s.paths).flatMap(([k, tile]) => {
    const [x, y] = xy(k);
    return familyOf(tile) === "road" && !(k in s.bridges) ? spills(courts, x, y, ground.level(x, y), kindOf(tile)) : [];
  });
}
