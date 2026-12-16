import { DrawContext } from "@iso-game/mapIso/render/type.ts";
import { SpriteAnimator } from "@iso-game/mapIso/render/anim/spriteAnimator.ts";
import { PLAYER_ANIM_CONF } from "@iso-game/mapIso/render/anim/animConf.ts";

export interface PotionActionEntry {
  func: string;
  config: Record<string, unknown>;
}

export interface Potion {
  id: string;
  name: string;
  icon: string;
  actions: PotionActionEntry[];
  remainingUses: number;
  createdAt: number;
}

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
  username: string = "mickey-test";

  x: number = 0;
  y: number = 0;
  xf: number = 0;
  yf: number = 0;
  direction: string = "NE";
  /** Sprite animation (walk / climb / idle emo), updated by drawPlayer. */
  anim: SpriteAnimator = new SpriteAnimator(PLAYER_ANIM_CONF);
  /** Climb in progress (handlers/game/handler/playerClimb.ts), else null. */
  climb: PlayerClimb | null = null;

  /** Raw lvl the player stands above its tile (rises while climbing). */
  get climbRise(): number {
    return this.climb?.rise ?? 0;
  }

  inventory: Potion[] = [];
  activePotionId: string | null = null;

  public setCenter(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.xf = x;
    this.yf = y;
  }
  public setXY(xf: number, yf: number) {
    const x = Math.round(xf);
    const y = Math.round(yf);
    if (this.x != x && this.x != y) {
      console.log("UPDATE XY");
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

  public setMouseScreen(
    _drawCtx: DrawContext,
    screenX: number,
    screenY: number,
  ): void {
    // Throttle to max 60fps (16ms) to avoid object creation storm
    const now = Date.now();
    if (now - this._lastMouseUpdate < 16) return;
    this._lastMouseUpdate = now;

    const tile = _drawCtx.isoProject.screenToTileWithHeight(
      screenX,
      screenY,
      _drawCtx.tilesMatrix,
    );
    // Use internal IsometricProjector for coordinate conversion
    if (tile) {
      this.mouseWorldX = tile.x;
      this.mouseWorldY = tile.y;
    }
  }
}
