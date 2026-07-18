import {
  GameState,
  PLAYER_SPEED,
} from "@iso-game/handlers/game/states/gameState.ts";
import { directionVector } from "@iso-game/mapIso/render/utils/renderUtils.ts";
import { TypeKeysActionUpdate } from "@iso-web/js/main/keyboad.ts";

export const tickUpdateKeyboard = (
  _stt: GameState,
  keyboardAction: TypeKeysActionUpdate,
) => {
  const mapMod = _stt.isoConf.mapGridMod;
  const speed = PLAYER_SPEED * mapMod;

  const vecD = new directionVector(
    keyboardAction.up ? 1 : keyboardAction.down ? -1 : 0,
    keyboardAction.left ? 1 : keyboardAction.right ? -1 : 0,
  );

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
  _stt.playerState.xf += vecDSpeed.x;
  _stt.playerState.yf += vecDSpeed.y;

  _stt.playerState.xf =
    Math.abs(_stt.playerState.xf - Math.round(_stt.playerState.xf)) < .001
      ? Math.round(_stt.playerState.xf)
      : _stt.playerState.xf;
  _stt.playerState.yf =
    Math.abs(_stt.playerState.yf - Math.round(_stt.playerState.yf)) < .001
      ? Math.round(_stt.playerState.yf)
      : _stt.playerState.yf;

  _stt.playerState.setXY(_stt.playerState.xf, _stt.playerState.yf);
};
