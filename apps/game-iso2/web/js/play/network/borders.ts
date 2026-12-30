/**
 * Where the borders of the wide roads go, from the tiles around: a rim where the road stops, a diagonal instead of
 * the teeth of a staircase, round corners elsewhere, the angles between them softened, and nothing across a way that
 * goes on. Pure.
 */
import type { SceneGround } from "../../../../../../iso-game/protocol/scene.ts";
import type { BorderPart } from "../../../../../../libs/engine/asset/isoLife/ways/pathBorders.ts";
import { borderLabel, wayLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import { type Ground, key, SIDES, xy } from "./geo.ts";

export interface BorderLand {
  ground: Ground;
  /** A road at (x, y). */
  road(x: number, y: number): boolean;
  /** A road or a court at (x, y): a way goes on there. */
  way(x: number, y: number): boolean;
  /** Nothing may be drawn there: a building, water, any path. */
  taken(x: number, y: number): boolean;
}

const SQUARES = [[0, 0], [-1, 0], [0, -1], [-1, -1]];
/** (x, y) is inside a square of 2 x 2 tiles that all pass `on`. */
const inSquare = (on: (i: number, j: number) => boolean): boolean => SQUARES.some(([i, j]) => on(i, j) && on(i + 1, j) && on(i, j + 1) && on(i + 1, j + 1));

/** A road tile inside a square of 2 x 2 road tiles, on the flat or climbing: a wide road. */
export function inWide(land: BorderLand, x: number, y: number): boolean {
  const z = land.ground.level(x, y), on = (i: number, j: number) => land.road(x + i, y + j) && Math.abs(land.ground.level(x + i, y + j) - z) <= 1;
  return on(0, 0) && inSquare(on);
}

/**
 * How a road tile that is wide only thanks to another kind shows: the kind of that road when the road is on two
 * sides of it at least (it is part of the road's way: paved as it), `narrow` when it only reaches its edge, nothing
 * when it is away from it or wide by its own kind. `kindAt`: the kind of the road at (x, y).
 */
export function meeting(land: BorderLand, kindAt: (x: number, y: number) => string | undefined, x: number, y: number): string | undefined {
  if (!inWide(land, x, y)) return;
  const own = (i: number, j: number) => {
    const kind = kindAt(i, j), z = land.ground.level(i, j);
    return !!kind && inSquare((a, b) => kindAt(i + a, j + b) === kind && Math.abs(land.ground.level(i + a, j + b) - z) <= 1);
  };
  if (own(x, y)) return;
  const roads = SIDES.flatMap((s) => own(x + s.dx, y + s.dy) ? [kindAt(x + s.dx, y + s.dy)!] : []);
  return roads.length > 1 ? roads[0] : roads.length ? "narrow" : undefined;
}

/** A way goes on from (x, y) to the side `side`: at its level, or one up or down. */
function open(land: BorderLand, x: number, y: number, side: number): boolean {
  const nx = x + SIDES[side].dx, ny = y + SIDES[side].dy;
  return land.way(nx, ny) && Math.abs(land.ground.level(nx, ny) - land.ground.level(x, y)) <= 1;
}

/** A tile of wide road that lies flat: it may have a notch filled beside it. */
export type Flat = (x: number, y: number) => boolean;

/** Whether the notch of the empty tile (x, y) at its corner `k` is filled, and how. */
export function notch(land: BorderLand, flat: Flat, x: number, y: number, k: number): "notch_cut" | "notch_round" | undefined {
  const s = SIDES[k], t = SIDES[(k + 1) % 4], z = land.ground.level(x, y);
  const a: [number, number] = [x + s.dx, y + s.dy], b: [number, number] = [x + t.dx, y + t.dy];
  if (land.taken(x, y) || !flat(...a) || !flat(...b) || land.ground.level(...a) !== z || land.ground.level(...b) !== z) return;
  // a staircase goes on at one end or the other: straight across; a lone turn: round
  return open(land, ...a, (k + 3) % 4) && open(land, ...b, (k + 2) % 4) ? "notch_round" : "notch_cut";
}

/** What the quarter `k` of the road tile (x, y) is, before the angles are softened. */
function quarter(land: BorderLand, flat: Flat, x: number, y: number, k: number): BorderPart {
  const next = (k + 1) % 4, s = SIDES[k], t = SIDES[next], a = open(land, x, y, k), b = open(land, x, y, next);
  if (a && b) return "plain";
  // along one side: no rim where the notch beside is filled, the border leaves the tile there
  if (a) return notch(land, flat, x + t.dx, y + t.dy, (k + 3) % 4) ? "plain" : "rim1";
  if (b) return notch(land, flat, x + s.dx, y + s.dy, (k + 1) % 4) ? "plain" : "rim0";
  const stair = land.way(x + s.dx - t.dx, y + s.dy - t.dy) || land.way(x + t.dx - s.dx, y + t.dy - s.dy);
  return stair ? "cut" : "round";
}

// ---------- the quarters on their own grid, two by two in a tile ----------

/** The outer corner of the quarter `k` in its square of the grid. */
const CORNER = [[1, 1], [0, 1], [0, 0], [1, 0]];
/** A quarter: its square on the grid and which corner of its tile it is. */
interface Quarter {
  i: number;
  j: number;
  k: number;
}
const at = (i: number, j: number): Quarter => ({ i, j, k: CORNER.findIndex(([a, b]) => a === (i & 1) && b === (j & 1)) });
/** `n` quarters from `q` toward the side `side`. */
const step = (q: Quarter, side: number, n = 1): Quarter => at(q.i + n * SIDES[side % 4].dx, q.j + n * SIDES[side % 4].dy);
const tileOf = (q: Quarter): [number, number] => [q.i >> 1, q.j >> 1];
const idOf = (q: Quarter): string => `${q.i},${q.j}`;

/** The distances, 0 or 0.5 at a corner, of the grid point (i, j) to the sides `k` and `k + 1` of the quarter. */
function local(q: Quarter, i: number, j: number): [number, number] {
  const du = Math.abs(i - q.i - CORNER[q.k][0]) / 2, dv = Math.abs(j - q.j - CORNER[q.k][1]) / 2;
  return q.k % 2 ? [dv, du] : [du, dv];
}

const piece = (id: string, x: number, y: number, label: string, dir: SceneGround["dir"]): SceneGround => ({ kind: "ground", id, x, y, look: "road", joins: 0, label, dir });

/**
 * The pieces of all the flat wide roads and of the notches beside them, by tile. `flats`: "x,y" -> kind;
 * `narrow`: a road drawn one tile wide at (x, y).
 */
export function borders(land: BorderLand, flats: ReadonlyMap<string, string>, narrow: (x: number, y: number) => boolean): Map<string, SceneGround[]> {
  const flat: Flat = (x, y) => flats.has(key(x, y));
  // the shape of each quarter drawn, and the kind of its tile
  const shapes = new Map<string, { q: Quarter; part: BorderPart }>(), kinds = new Map(flats);
  const add = (x: number, y: number, k: number, part: BorderPart) => {
    const q = at(2 * x + CORNER[k][0], 2 * y + CORNER[k][1]);
    shapes.set(idOf(q), { q, part });
  };
  for (const [tile, kind] of flats) {
    const [x, y] = xy(tile);
    SIDES.forEach((s, side) => {
      add(x, y, side, quarter(land, flat, x, y, side));
      const ex = x + s.dx, ey = y + s.dy;
      // the two corners of the tile beside that touch this side
      for (const k of [(side + 2) % 4, (side + 1) % 4]) {
        const part = notch(land, flat, ex, ey, k);
        if (!part) continue;
        add(ex, ey, k, part);
        if (!kinds.has(key(ex, ey))) kinds.set(key(ex, ey), kind);
      }
    });
  }

  const shape = (q: Quarter): BorderPart | undefined => shapes.get(idOf(q))?.part;
  const road = (q: Quarter): boolean => flat(...tileOf(q));
  const softened = new Map<string, Set<string>>(), over = new Map<string, { q: Quarter; part: BorderPart }>();
  const soften = (q: Quarter, how: string) => (softened.get(idOf(q)) ?? softened.set(idOf(q), new Set()).get(idOf(q))!).add(how);
  const lay = (q: Quarter, part: BorderPart) => over.set(`${idOf(q)}:${part}`, { q, part });

  for (const { q, part } of shapes.values()) {
    const { i, j, k } = q, next = (k + 1) % 4;
    if (part === "cut" || part === "notch_cut") {
      // the two ends of the diagonal: on the side `k`, on the side `k + 1`
      for (const end of [0, 1]) {
        const on = end ? next : k, other = end ? k : next;
        // the quarter that the edge goes on along, when it goes straight
        const further = step(q, other + 2);
        if (part === "cut") {
          const then = shape(further);
          if (then === (end ? "rim0" : "rim1") || then === "round") {
            soften(q, `${end}`), soften(further, then === "round" ? `soft${1 - end}` : "soft");
            continue;
          }
        } else {
          const across = step(further, on);
          if (!shape(further) && shape(across) === (end ? "rim1" : "rim0")) {
            soften(q, `${end}`), soften(across, "fill"), lay(further, `wedge${1 - end}` as BorderPart);
            const beside = step(q, on);
            if (road(beside)) lay(beside, end ? "bend0" : "bend1");
            continue;
          }
        }
        // no straight edge there: the diagonal touches the corners of the road quarters around its end
        const inward = SIDES[end ? k : next], pi = i + CORNER[k][0] - inward.dx, pj = j + CORNER[k][1] - inward.dy;
        for (const [a, b] of [[pi - 1, pj - 1], [pi, pj - 1], [pi - 1, pj], [pi, pj]]) {
          const w = at(a, b), found = shape(w);
          if (!road(w) || (found !== "plain" && found !== "rim0" && found !== "rim1")) continue;
          const [du, dv] = local(w, pi, pj);
          lay(w, `nick${du ? 5 : 0}${dv ? 5 : 0}` as BorderPart);
        }
      }
    } else if (part === "notch_round") {
      // the arc ends along the road beside it
      for (const end of [0, 1]) {
        const beside = step(q, end ? next : k);
        if (road(beside)) lay(beside, end ? "tail0" : "tail1");
      }
    }
    if (!road(q)) continue;
    const [x, y] = tileOf(q);
    for (const [side, mouth] of [[k, "mouth0"], [next, "mouth1"]] as const) {
      const nx = x + SIDES[side].dx, ny = y + SIDES[side].dy;
      if (open(land, x, y, side) && land.road(nx, ny) && narrow(nx, ny)) lay(q, mouth);
    }
    // an inner corner with no notch to round it: nothing beyond it, the road on both its sides
    const beyond = step(step(q, k), next);
    if (part === "plain" && !shape(beyond) && !land.way(...tileOf(beyond)) && road(step(q, k)) && road(step(q, next))) lay(q, "inner");
  }

  const out = new Map<string, SceneGround[]>(), tiles = new Map<string, { q: Quarter; part: BorderPart }[]>();
  for (const found of shapes.values()) {
    const how = softened.get(idOf(found.q));
    let part = found.part;
    if (how?.has("soft")) part = `${part}_soft` as BorderPart;
    else if (how?.has("fill")) part = `${part}_fill` as BorderPart;
    else if (how?.has("soft0") || how?.has("soft1")) part = `round_${how.has("soft0") ? "soft0" : "soft1"}` as BorderPart;
    else if (how) part = `${part}_${[...how].sort().join("")}` as BorderPart;
    const tile = key(...tileOf(found.q));
    (tiles.get(tile) ?? tiles.set(tile, []).get(tile)!).push({ q: found.q, part });
  }
  for (const [tile, parts] of tiles) {
    const [x, y] = xy(tile), kind = kinds.get(tile)!;
    parts.sort((a, b) => a.q.k - b.q.k);
    out.set(
      tile,
      flats.has(tile) && parts.every((p) => p.part === "plain")
        ? [piece(`net:${tile}`, x, y, wayLabel(kind, "fill"), "NE")]
        : parts.map(({ q, part }) => piece(flats.has(tile) ? `net:${tile}:q${q.k}` : `net:${tile}:n${q.k}`, x, y, borderLabel(kind, part), SIDES[q.k].dir)),
    );
  }
  // what is laid over: its id changes with the pieces below, so it stays on top of them
  for (const { q, part } of over.values()) {
    const [x, y] = tileOf(q), tile = key(x, y), kind = kinds.get(tile)!;
    const under = tiles.get(tile)?.map((p) => p.part).join() ?? "";
    (out.get(tile) ?? out.set(tile, []).get(tile)!).push(piece(`net:${tile}:o${q.k}:${part}:${under}`, x, y, borderLabel(kind, part), SIDES[q.k].dir));
  }
  return out;
}
