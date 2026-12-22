/**
 * Player climb: a step onto a tile higher than PLAYER_CLIMB_CONF.lvlDiff
 * (raw lvl) does not happen in one frame.
 *
 *  1. tickUpdateKeyboard asks `blockClimb` before applying a move: when the
 *     move enters such a tile, the player is stopped at the edge of its
 *     tile and a climb starts (PlayerState.climb).
 *  2. Each game frame, `tickPlayerClimb` raises the player by
 *     `lvlPerTick × speed / PLAYER_SPEED` raw lvl (drawPlayer draws it at
 *     tile lvl + rise). Keyboard moves are ignored meanwhile.
 *  3. At the top, the player is put on the next tile and the climb ends.
 *  4. A key toward another direction meanwhile (`letGoClimb`): the player
 *     falls back down to its tile (`fallLvlPerTick`), then can move again.
 *  5. A step down onto a tile lower than `lvlDiff`: the player moves onto it
 *     but starts at its old height and falls (`fallLvlPerTick`); moves wait
 *     until it lands.
 */
import { PLAYER_SPEED } from "@iso-game/core/constants.ts";
import type { GameState } from "@iso-game/runtime/state/gameState.ts";
import type { MapStore } from "@iso-engine/map/store.ts";
import { PLAYER_CLIMB_CONF } from "@iso-game/render/anim/animConf.ts";

/** Gap kept between the player and the tile edge while blocked. */
const EDGE_EPS = 0.01;

/** Current player move speed, in world tiles per keyboard tick. */
export const playerSpeed = (stt: GameState): number =>
  PLAYER_SPEED * stt.isoConf.mapGridMod;

/** Matrix centre tile for a position axis (same snap as TilesMatrix.setCenter). */
const tileAxis = (v: number, mod: number): number => {
  const r = Math.round(v);
  return r - r % mod;
};

/**
 * World tile the player sprite stands on, for a position axis.
 * canvasMapDrawer draws the player at loop (size/2, size/2), i.e. matrix
 * index size/2 - 1: one tile (`mod` world units) before the matrix centre
 * index floor(size/2). drawPlayer takes the lvl of that tile, so the climb
 * must test the same one.
 */
export const spriteTileAxis = (v: number, mod: number): number =>
  tileAxis(v, mod) - mod;

/** Raw lvl of a world tile (0 when unknown). */
export type TileLvlAt = (x: number, y: number) => number;

/** `TileLvlAt` read from the map, without generating missing chunks. */
export const tileLvlOn = (
  map: Pick<MapStore, "getTileNoGen">,
): TileLvlAt =>
(x, y) => map.getTileNoGen(x, y)?.lvl ?? 0;

/**
 * Furthest position on `from`'s tile toward `to`, along one axis
 * (`from` itself when the edge cannot be found).
 */
const edgeAxis = (from: number, to: number, mod: number): number => {
  const t = tileAxis(from, mod);
  if (tileAxis(to, mod) === t) return to;
  const edge = to > from ? t + mod - 0.5 - EDGE_EPS : t - 0.5 + EDGE_EPS;
  const ok = tileAxis(edge, mod) === t &&
    (to > from ? edge >= from : edge <= from);
  return ok ? edge : from;
};

/**
 * Called with the position a move would reach. When it enters a tile higher
 * than `lvlDiff`, puts the player at its tile edge, starts a climb and
 * returns true (the move must not be applied). When it enters a tile lower
 * than `lvlDiff`, starts a fall from the current height and returns false
 * (the move is applied: the player falls onto the lower tile).
 */
export const blockClimb = (
  stt: GameState,
  toXf: number,
  toYf: number,
  tileLvl: TileLvlAt,
): boolean => {
  const p = stt.playerState;
  const mod = stt.isoConf.mapGridMod;
  const fromX = spriteTileAxis(p.xf, mod), fromY = spriteTileAxis(p.yf, mod);
  const toX = spriteTileAxis(toXf, mod), toY = spriteTileAxis(toYf, mod);
  if (fromX === toX && fromY === toY) return false;

  const height = tileLvl(toX, toY) - tileLvl(fromX, fromY);

  if (-height > PLAYER_CLIMB_CONF.lvlDiff) {
    // Drop: rise is relative to the lower tile, it falls to 0 there.
    p.climb = {
      rise: -height,
      height: -height,
      dir: p.direction,
      falling: true,
      toXf,
      toYf,
    };
    return false;
  }
  if (height <= PLAYER_CLIMB_CONF.lvlDiff) return false;

  p.xf = edgeAxis(p.xf, toXf, mod);
  p.yf = edgeAxis(p.yf, toYf, mod);
  p.setXY(p.xf, p.yf);
  p.climb = { rise: 0, height, dir: p.direction, falling: false, toXf, toYf };
  return true;
};

/**
 * Key input while climbing: a direction other than the climb's lets go,
 * the player turns to it and falls. Returns true while the climb (or the
 * fall) still blocks moves.
 */
export const letGoClimb = (stt: GameState, dir: string | null): boolean => {
  const p = stt.playerState;
  const climb = p.climb;
  if (!climb) return false;
  if (!climb.falling && dir && dir !== climb.dir) {
    climb.falling = true;
    p.direction = dir;
  }
  return true;
};

/** One game frame of the climb in progress (call once per frame). */
export const tickPlayerClimb = (stt: GameState) => {
  const p = stt.playerState;
  const climb = p.climb;
  if (!climb) return;

  const speedFactor = playerSpeed(stt) / PLAYER_SPEED;

  if (climb.falling) {
    climb.rise -= PLAYER_CLIMB_CONF.fallLvlPerTick * speedFactor;
    // Landed (let go of a climb: back at its edge; drop: on the lower tile).
    if (climb.rise <= 0) p.climb = null;
    return;
  }

  climb.rise += PLAYER_CLIMB_CONF.lvlPerTick * speedFactor;
  if (climb.rise < climb.height) return;

  // At the top: step onto the next tile.
  p.climb = null;
  p.xf = climb.toXf;
  p.yf = climb.toYf;
  p.setXY(p.xf, p.yf);
};
