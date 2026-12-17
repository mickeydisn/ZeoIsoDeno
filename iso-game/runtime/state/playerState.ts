// Player and mouse state. Nothing here imports render code: the player's
// sprite animator lives in the draw context (`DrawContext.playerAnim`).
import { DEFAULT_USERNAME } from "@iso-game/protocol/types.ts";
import { log } from "@iso-engine/core/log.ts";

/** A climb: the player is blocked at a tile edge and rises to the next tile. */
export interface PlayerClimb {
  /** Raw lvl above the player's tile: climbed so far, or left to fall. */
  rise: number;
  /** Raw lvl difference to climb (next tile lvl - current tile lvl). */
  height: number;
  /** Direction of the climb: a key toward another direction makes the player fall. */
  dir: string;
  /** Falling down to its tile (climb let go, or a drop down a step). */
  falling: boolean;
  /** Position on the next tile, reached when the climb ends. */
  toXf: number;
  toYf: number;
}

// ----------------------------------------------------------------------------
export class PlayerState {
  username: string = DEFAULT_USERNAME;

  x: number = 0;
  y: number = 0;
  xf: number = 0;
  yf: number = 0;
  direction: string = "NE";
  /** Climb in progress (handlers/game/handler/playerClimb.ts), else null. */
  climb: PlayerClimb | null = null;

  /** Raw lvl the player stands above its tile (rises while climbing). */
  get climbRise(): number {
    return this.climb?.rise ?? 0;
  }

  public setCenter(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.xf = x;
    this.yf = y;
  }
  public setXY(xf: number, yf: number) {
    const x = Math.round(xf);
    const y = Math.round(yf);
    if (this.x != x || this.y != y) {
      log.debug("UPDATE XY");
    }
    this.x = x;
    this.y = y;
  }
}

// ----------------------------------------------------------------------------
export class PlayerUIState {
  keyboard = {
    up: 0, // vecD.x =  1 // NE
    down: 0, // vecD.x = -1 // SW
    left: 0, // vecD.y =  1 // NW
    right: 0, // vecD.y = -1 // SE
    shift: 0,
  };

  mouse = {
    screenX: 0,
    screenY: 0,
    mapX: 0,
    mapY: 0,
  };

  // Mouse tracking
  mouseScreenX: number = 0;
  mouseScreenY: number = 0;
  mouseWorldX: number = 0;
  mouseWorldY: number = 0;

  private _lastMouseUpdate: number = 0;

  /**
   * Store the grid cell under the mouse. `toTile` projects the screen point
   * (render code: `mouseTileOnScreen` in handlers/game/handler/tileInput.ts);
   * it is only called when the update is not throttled.
   */
  public setMouseScreen(
    toTile: () => { x: number; y: number } | null | undefined,
  ): void {
    // Throttle to max 60fps (16ms) to avoid object creation storm
    const now = Date.now();
    if (now - this._lastMouseUpdate < 16) return;
    this._lastMouseUpdate = now;

    const tile = toTile();
    if (tile) {
      this.mouseWorldX = tile.x;
      this.mouseWorldY = tile.y;
    }
  }
}
