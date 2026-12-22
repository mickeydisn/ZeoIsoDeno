// The game's runtime state: player, mouse, view config. One is made by
// `createServices()` (runtime/services.ts); code gets it from
// `ctx.services.state` or, in render code, from `DrawContext.gameState`.
import type { IsoConfig } from "@iso-game/render/type.ts";
import {
  PlayerState,
  PlayerUIState,
} from "@iso-game/runtime/state/playerState.ts";

export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 800;

export const PLAYER_SPEED = 0.25; // Base speed in tiles per tick, modulated by tileScaleMod

export class GameState {
  /** The world's time in seconds and the hour of the day (runtime/dayClock.ts). */
  clockTime = 0;
  clockHour = 8;

  playerState: PlayerState = new PlayerState();
  playerUIState: PlayerUIState = new PlayerUIState();

  isoConf: IsoConfig = {
    mapGridSize: 40,
    mapGridTileScale: 1.4,
    mapGridMod: 1,
    showTileBox: false,
    showIsFrise: true,
    showIsBlock: true,
    showIsBuilding: true,
  };
  setIsoConf(isoConf: IsoConfig) {
    this.isoConf = isoConf;
  }
  // Postition tracking
  save = {
    p0: { x: 0, y: 0 },
  };
}
