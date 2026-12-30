/**
 * The ground of the growing buildings one can walk on, read from what the save holds (the names of the tiles, the
 * tiles), never from the page: a way must not depend on when a picture arrives.
 *
 *   openOf   every cell that is not solid: courts, paths, gardens, and what only decorates. Who is inside walks there.
 *   courtOf  the real ground of it: courts, paved ways, passages, galleries, gates. They are ways for everybody
 *            (field.ts), and the paths of the player join them (network/paths.ts of the page).
 *
 * Pure. courts_test.ts compares the names with the tiles of every building config.
 */
import { tileKey } from "../roads/field.ts";
import { about, joinsPaths, jointsIf, jointsOf, openingsFrom, type PathLevel } from "../roads/joints.ts";
import { levelsOf } from "../quarters/ground.ts";
import type { GrowCell } from "../growing/types.ts";
import type { GameState, Placed, WorldView } from "../types.ts";

/** Tiles that are ground laid to be walked on. */
const WAY = /^(Yard(In|Wall|Corner|CornerInner)|Path(In|\d)|Way\d\w+|Ground\d\w+|Gallery\d\w+|(Gate\d|Court7|Port7|Arch7)Line[345]|(Works|Turntable|Plaza|Loop7?|Lagoon|Orrery|Depot|Lawn7|Quay7|Esplanade7)Lone([0-59]|1[0459]|2[0-4])|Entry|FenceGate)$/;
/** Tiles that hold nothing solid, but are no way: a bush, and the marks of the generator that draw nothing. */
const FREE = /^(Prop|Grass|X\d(opp)?)$/;
/**
 * Gardens, orchards, beds of plants and the playground: strolled in by who is inside, as the bushes, but no short cut for
 * the carriers. Not here: the crops (Field), the glasshouses, and the rocket of the playground (its third tile).
 */
const GARDEN = /^((Patch|Garden[2456]|Orchard[23]|Herbs)Lone\d|Patio[1-4]Lone[0-35-8]|Play6Lone[013]|GardenSingle|(Garden|Posy)[ABC]\d?|[A-Z][a-z]+Plot\d+|(Woodlot|Field)Lone\d)$/;
/** A fence drawn over the court of the start: its ground is still walked by those inside. */
const FENCE = /^Fence/, COURT = "YardIn";

export const isWayTile = (name: string): boolean => WAY.test(name);
export const isGardenTile = (name: string): boolean => GARDEN.test(name);
/** What a joint may cross (joints.ts), and how little it likes to: grass, plants, gardens, trees. Never a fence, a field, a patio nor the playground. */
const softness = (name: string): number | undefined =>
  FENCE.test(name) ? undefined : /^(Grass|X\d(opp)?)$/.test(name) ? 0 : /^(Prop$|Plants\d)/.test(name) ? 1 : /^Grove/.test(name) ? 3 : GARDEN.test(name) && !/Field|Woodlot|Plot|Patio|Play/.test(name) ? 4 : undefined;

interface Ground {
  x: number;
  y: number;
  open: ReadonlySet<string>;
  court: ReadonlySet<string>;
  soft: ReadonlyMap<string, number>;
}
/** By the list of the closing tiles: each growth replaces it, a tick shares it. */
const KEPT = new WeakMap<GrowCell[], Ground>();

function groundOf(p: Placed): Ground | null {
  const g = p.grow;
  if (!g?.grown.length) return null;
  const was = KEPT.get(g.closed);
  if (was && was.x === p.x && was.y === p.y) return was;
  const way = g.names.map(isWayTile), free = g.names.map((n) => FREE.test(n) || isGardenTile(n)), fence = g.names.map((n) => FENCE.test(n)), softly = g.names.map(softness), yard = g.names.indexOf(COURT);
  const open = new Set(p.cells.map((c) => tileKey(c.x, c.y))), court = new Set<string>(), yards = new Set<string>(), soft = new Map<string, number>();
  const lay = ([x, y, name]: GrowCell, closing: boolean) => {
    const k = tileKey(p.x + x, p.y + y);
    if (!closing && name === yard) yards.add(k);
    if (way[name] || softly[name] === undefined) soft.delete(k);
    else soft.set(k, softly[name]);
    if (way[name]) court.add(k), open.add(k);
    else {
      court.delete(k);
      if (free[name] || (fence[name] && yards.has(k))) open.add(k);
      else open.delete(k);
    }
  };
  // what closes the building is drawn over what is grown
  for (const c of g.grown) lay(c, false);
  for (const c of g.closed) lay(c, true);
  const out = { x: p.x, y: p.y, open, court, soft };
  KEPT.set(g.closed, out);
  return out;
}

const NONE: ReadonlySet<string> = new Set();
/**
 * The tiles of its joints (joints.ts), for the paths of `s`. `level`: the levels of the path tiles (`pathLevels`), asked
 * only when they are worked out anew.
 */
export function jointTiles(s: Pick<GameState, "paths">, p: Placed, level?: () => PathLevel | undefined): ReadonlySet<string> {
  const ground = groundOf(p);
  return ground && jointsOf(s, p, ground, level)?.tiles || NONE;
}
/** The joint tiles `p` would have with the paths `ahead`, that it has not with those of `s`. */
export function newJoints(s: Pick<GameState, "paths">, p: Placed, ahead: GameState["paths"]): string[] {
  const ground = groundOf(p);
  if (!ground || !joinsPaths(p.build) || about(s.paths, p, ground).roads === about(ahead, p, ground).roads) return [];
  const has = jointsIf(s.paths, p, ground);
  return [...jointsIf(ahead, p, ground)].filter((k) => !has.has(k) && !ahead[k]);
}
/** The cells a path of the player may be drawn to; null: any side cell, as before. */
export function openingsOf(p: Placed): ReadonlySet<string> | null {
  const ground = joinsPaths(p.build) ? groundOf(p) : null;
  return ground && openingsFrom(p, ground);
}
/** The cells ("x,y") of a growing building that are not solid; null: not one, or not grown yet. `s`: its joints too. */
export const openOf = (p: Placed, s?: Pick<GameState, "paths">, level?: () => PathLevel | undefined): ReadonlySet<string> | null => {
  const ground = groundOf(p);
  if (!ground) return null;
  return s && jointsOf(s, p, ground, level)?.open || ground.open;
};
/** Its cells that are ways for everybody. */
export const courtOf = (p: Placed): ReadonlySet<string> => groundOf(p)?.court ?? NONE;

/** Every court tile of the game, with its level, the joints among them. A path of the player on it keeps the tile. */
export function courtTiles(s: Pick<GameState, "placed" | "paths">, level?: () => PathLevel | undefined): Map<string, number> {
  const out = new Map<string, number>();
  const add = (p: Placed, k: string) => { if (!s.paths[k]) out.set(k, levelsOf(p).get(k) ?? p.grow!.level); };
  for (const p of s.placed ?? []) {
    if (!p.grow) continue;
    for (const k of courtOf(p)) add(p, k);
    for (const k of jointTiles(s, p, level)) add(p, k);
  }
  return out;
}

/** Changes when `courtTiles` may, but for the paths: for who keeps what was made from them. */
export const courtStamp = (s: Pick<GameState, "placed">): string =>
  s.placed.flatMap((p) => p.grow?.grown.length ? [`${p.id}:${p.x},${p.y}:${p.grow.cuts ?? 0},${p.grow.grown.length},${p.grow.closed.length}`] : []).join(";");

/**
 * Does a path at level `path` open on a court at level `court`? Flat, one level up (the path climbs to the court), or
 * down by the stairs there are (one or two levels).
 */
export const opensOn = (path: number, court: number): boolean => path - court >= -1 && path - court <= 2;

/** The level of the path tiles, for `opensOn`; undefined: no land to ask (a test), every court is joined. */
export function pathLevels(s: GameState, view: WorldView | undefined): ((x: number, y: number) => number | undefined) | undefined {
  const land = view?.growLand?.(s);
  return land && ((x, y) => {
    const k = tileKey(x, y);
    // a low bridge lies at the level of its banks
    return s.decks?.[k] ?? (s.bridges?.[k] ? undefined : Math.round(land.level(x, y)));
  });
}
