import type { GameState } from "@iso-game/runtime/state/gameState.ts";
import { directionVector } from "@iso-game/render/utils/renderUtils.ts";
import type { TypeKeysActionUpdate } from "@iso-game/protocol/input.ts";
import {
  blockClimb,
  letGoClimb,
  playerSpeed,
  type TileLvlAt,
} from "@iso-game/handlers/game/handler/playerClimb.ts";
import { collide, type SolidAt } from "@iso-game/handlers/game/handler/collision.ts";

/** One step of an offset toward the nearest tile centre. */
export const settle = (value: number, speed: number): number => {
  const center = Math.round(value);
  return Math.abs(center - value) <= speed ? center : value + Math.sign(center - value) * speed;
};

export const tickUpdateKeyboard = (
  _stt: GameState,
  keyboardAction: TypeKeysActionUpdate,
  tileLvl: TileLvlAt,
  solid?: SolidAt,
  /** false (version 1): an axis no key pushes keeps where the player left it. */
  slide = true,
) => {
  const speed = playerSpeed(_stt);

  const vecD = new directionVector(
    keyboardAction.up ? 1 : keyboardAction.down ? -1 : 0,
    keyboardAction.left ? 1 : keyboardAction.right ? -1 : 0,
  );

  // Climbing a step: moves wait until the player is at the top, or back
  // down (another direction makes it let go and fall).
  if (letGoClimb(_stt, vecD.toDirection())) return;

  // Direction .
  _stt.playerState.direction = vecD.toDirection() || _stt.playerState.direction;

  const vecDSpeed = vecD.toVecDistance(speed);

  if (vecD.x == 0 && vecD.y == 0) {
    _stt.playerState.xf = _stt.playerState.x;
    _stt.playerState.yf = _stt.playerState.y;
    return;
  }

  // if move : an axis no key pushes slides back to the middle of its tile.
  let xf = vecD.x || !slide ? _stt.playerState.xf + vecDSpeed.x : settle(_stt.playerState.xf, speed);
  let yf = vecD.y || !slide ? _stt.playerState.yf + vecDSpeed.y : settle(_stt.playerState.yf, speed);
  xf = Math.abs(xf - Math.round(xf)) < .001 ? Math.round(xf) : xf;
  yf = Math.abs(yf - Math.round(yf)) < .001 ? Math.round(yf) : yf;

  // A building or a citizen in the way: slide along it, or stay.
  if (solid) {
    const to = collide(_stt.playerState, xf, yf, _stt.isoConf.mapGridMod, solid);
    if (!to) return;
    xf = to.xf;
    yf = to.yf;
  }

  // Entering a much higher tile: blocked at the edge, climb starts.
  if (blockClimb(_stt, xf, yf, tileLvl)) return;

  _stt.playerState.xf = xf;
  _stt.playerState.yf = yf;

  _stt.playerState.setXY(_stt.playerState.xf, _stt.playerState.yf);
};
