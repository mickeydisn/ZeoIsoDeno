import type { GameState } from "@iso-game/runtime/state/gameState.ts";
import { directionVector } from "@iso-game/mapIso/render/utils/renderUtils.ts";
import type { TypeKeysActionUpdate } from "@iso-game/protocol/input.ts";
import {
  blockClimb,
  letGoClimb,
  playerSpeed,
  type TileLvlAt,
} from "@iso-game/handlers/game/handler/playerClimb.ts";

export const tickUpdateKeyboard = (
  _stt: GameState,
  keyboardAction: TypeKeysActionUpdate,
  tileLvl: TileLvlAt,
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

  const offX = _stt.playerState.xf - _stt.playerState.x;
  const offY = _stt.playerState.yf - _stt.playerState.y;

  /*
         TODO , need to manage the OFFSET Properly :
            - if an offset exist on an axe, and key not impact this axe,:
                - the offset must be reduce.
                - if the direction impact the offset axe. the offset must follow the dirrection( never go back )
                - else ,slide to the neir offset
        */

  if (vecD.x == 0 && vecD.y == 0) {
    _stt.playerState.xf = _stt.playerState.x;
    _stt.playerState.yf = _stt.playerState.y;
    return;
  }

  // if move :
  let xf = _stt.playerState.xf + vecDSpeed.x;
  let yf = _stt.playerState.yf + vecDSpeed.y;
  xf = Math.abs(xf - Math.round(xf)) < .001 ? Math.round(xf) : xf;
  yf = Math.abs(yf - Math.round(yf)) < .001 ? Math.round(yf) : yf;

  // Entering a much higher tile: blocked at the edge, climb starts.
  if (blockClimb(_stt, xf, yf, tileLvl)) return;

  _stt.playerState.xf = xf;
  _stt.playerState.yf = yf;

  _stt.playerState.setXY(_stt.playerState.xf, _stt.playerState.yf);
};
