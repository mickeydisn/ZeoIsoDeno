/**
 * Where the paths go up one level: the lower tile is a way up (climbs.ts), and whoever stands on a path follows it
 * instead of jumping a level. Pure.
 */
import { climbAt, type ClimbShape } from "../../../../../../libs/engine/asset/isoLife/ways/climbShape.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import type { SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { type CourtLevels, courtSides, courtsOf } from "./courtSides.ts";
import { type Ground, key, levelAt, round3, SIDES } from "./geo.ts";
import { deckLift, familyOf } from "./bridgeDeck.ts";

const road = (paths: GameState["paths"], x: number, y: number): boolean => {
  const t = paths[key(x, y)];
  return t !== undefined && familyOf(t) === "road";
};

/** The sides (0 NE, 1 NW, 2 SW, 3 SE) of the road tile (x, y) where the road goes on one level higher, or opens on a court there. */
export function climbsOf(paths: GameState["paths"], ground: Ground, x: number, y: number, courts?: CourtLevels): number[] {
  const z = ground.level(x, y), up = courts ? courtSides(courts, x, y, z).filter((c) => c.level === z + 1).map((c) => c.side) : [];
  return SIDES.flatMap((s, i) => road(paths, x + s.dx, y + s.dy) && ground.level(x + s.dx, y + s.dy) === z + 1 || up.includes(i) ? [i] : []);
}

/** The whole tile climbs on a straight run or a path end; elsewhere only the arm that goes up. */
export function climbShape(joins: number, ups: number[]): ClimbShape {
  const axis = SIDES[ups[0]].bit | SIDES[(ups[0] + 2) % 4].bit;
  return ups.length === 1 && !(joins & ~axis) ? "full" : "half";
}

/** A sprite raised by `lift` where it stands and where it walks to (the beasts: they know nothing of the ways). */
export function lifted(s: SceneSprite, lift: (x: number, y: number) => number): SceneSprite {
  const from = lift(s.x, s.y), to = s.move ? lift(s.move.x ?? s.x, s.move.y ?? s.y) : 0;
  if (!from && !to) return s;
  return { ...s, lift: from, ...(s.move ? { move: { ...s.move, lift: to } } : {}) };
}

/**
 * The levels to add to whoever stands at (x, y) over the soft ground: the deck of a bridge, or the flat and the
 * ways up of a road. `land`: the map's own levels.
 */
export function footLift(s: Pick<GameState, "bridges" | "paths" | "decks" | "earth" | "canals"> & Partial<Pick<GameState, "placed">>, land: Ground, x: number, y: number): number {
  // as the sprites stand: (i, j) is the middle of tile (i, j)
  const i = Math.round(x), j = Math.round(y), u = x - i + 0.5, v = y - j + 0.5;
  const courts = courtsOf(s, land), court = courts.get(key(i, j));
  const soft = () => Object.keys(s.bridges ?? {}).length ? deckLift(s, land, x, y) : 0;
  if ((!road(s.paths, i, j) && court === undefined) || key(i, j) in (s.bridges ?? {})) return soft();
  const dug: Ground = { level: (a, b) => s.canals?.[key(a, b)] ?? courts.get(key(a, b)) ?? s.earth?.[key(a, b)] ?? land.level(a, b) }, ups = court === undefined ? climbsOf(s.paths, dug, i, j, courts) : [];
  // a court is flat up to the paths that climb to it; elsewhere the ground is soft, as without it
  if (court !== undefined && !SIDES.some((d) => road(s.paths, i + d.dx, j + d.dy) && dug.level(i + d.dx, j + d.dy) === court - 1)) return soft();
  // in a quarter on a slope, the side one stands on tells: toward a court of another level the ground is soft
  if (court !== undefined) {
    const beside = SIDES.map((d) => courts.get(key(i + d.dx, j + d.dy)));
    if (beside.some((z) => z !== undefined && z !== court)) {
      const near = SIDES.map((d) => 0.5 - (d.dx * (u - 0.5) + d.dy * (v - 0.5))), at = beside[near.indexOf(Math.min(...near))];
      if (at !== undefined && at !== court) return soft();
    }
  }
  const joins = SIDES.reduce((m, d) => road(s.paths, i + d.dx, j + d.dy) ? m | d.bit : m, 0) | courtSides(courts, i, j, dug.level(i, j)).reduce((m, c) => m | SIDES[c.side].bit, 0);
  const rise = ups.map((up) => climbAt([u, v, 1 - u, 1 - v][up], climbShape(joins, ups)));
  const up = dug.level(i, j) + Math.max(0, ...rise) - levelAt(dug, x, y);
  // beside a bridge, the deck already rises over this half of the road tile: without it he would jump onto it
  return round3(SIDES.some((d) => key(i + d.dx, j + d.dy) in (s.bridges ?? {})) ? Math.max(up, deckLift(s, land, x, y)) : up);
}
