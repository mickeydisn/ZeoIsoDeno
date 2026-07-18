import { DrawContext, IsoConfig } from "@iso-game/mapIso/render/type.ts";
import {
  PlayerState,
  PlayerUIState,
} from "@iso-game/handlers/game/states/payerState.ts";

export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 800;

export const PLAYER_SPEED = 0.25; // Base speed in tiles per tick, modulated by tileScaleMod

export interface PotionActionEntry {
  func: string;
  config: Record<string, unknown>;
}

export class GameState {
  private static instance: GameState;
  public static getInstance(): GameState {
    return GameState.instance ??= new GameState();
  }
  constructor() {}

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

export const gobalGameState = GameState.getInstance();
