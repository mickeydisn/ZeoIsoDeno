/**
 * The walk of the player in the iso world: the keys follow the screen (up goes away), he slides along what stops him,
 * wades near the bank and climbs no cliff. Same numbers as the 3D game (iso-game/3d/player.ts). Pure.
 */
import { pushOut, type Solids } from "../../../../../../libs/engine/game/people/solids.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { SceneDir } from "../../../../../../iso-game/protocol/scene.ts";
import { turnPoint } from "../../../../../../libs/engine/iso/turn.ts";

/** Tiles per second, how much faster he runs, and the share left in shallow water. */
const SPEED = 4.2, RUN = 1.7, WADE = 0.55;
/** The body, in tiles. */
export const BODY = 0.17;
/** Highest step, in levels of the land (about a man's height, as in 3D). */
const STEP = 2.8;
const HALF = Math.SQRT1_2;
/** The first step of a walk is a short one (s): the page stepped slowly until then, and the key was not down all that time. */
const FIRST = 1 / 60;

/** The eight directions, from +x turning towards +y. */
const DIRS: SceneDir[] = ["NE", "N", "NW", "W", "SW", "S", "SE", "E"];
/** Where something that goes by (dx, dy) looks. */
export const dirOf = (dx: number, dy: number): SceneDir => DIRS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];

/** What the walk asks of the land. */
export interface WalkGround {
  level(x: number, y: number): number;
  wet(x: number, y: number): boolean;
  /** `x`, `z` of the solids are the x, y of the land. */
  solids(x: number, y: number): Solids;
}

export class Walk {
  readonly pos: Point = { x: 0, y: 0 };
  dir: SceneDir = "S";
  /** The speed of the ground under the feet (a path). */
  pace = 1;
  /** Moved in the last frame. */
  moving = false;
  running = false;
  wading = false;
  /** Quarter turns of the view: the keys follow the screen. */
  turn = 0;
  /** Aboard: on the water only, at this pace. */
  boat: number | null = null;
  private keys = new Set<string>();
  /** Led by somebody else in this frame (the mayor). */
  private led = false;

  constructor(public ground: WalkGround) {}

  key(code: string, down: boolean): void {
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }
  release(): void {
    this.keys.clear();
  }

  /** The player holds a key to walk. */
  get steered(): boolean {
    return ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].some((k) => this.keys.has(k));
  }

  /** One step of a walk that is not the player's: drawn as his. */
  lead(x: number, y: number): void {
    if (x !== this.pos.x || y !== this.pos.y) this.dir = dirOf(x - this.pos.x, y - this.pos.y);
    this.place(x, y);
    this.led = this.moving = true;
  }

  place(x: number, y: number): void {
    this.pos.x = x;
    this.pos.y = y;
    this.moving = false;
  }

  update(dt: number): void {
    const k = this.keys, up = +(k.has("KeyW") || k.has("ArrowUp")) - +(k.has("KeyS") || k.has("ArrowDown"));
    const side = +(k.has("KeyD") || k.has("ArrowRight")) - +(k.has("KeyA") || k.has("ArrowLeft"));
    if (!this.moving) dt = Math.min(dt, FIRST);
    this.moving = this.led && !up && !side;
    this.led = false;
    if (!up && !side) return;
    this.running = k.has("ShiftLeft") || k.has("ShiftRight");
    // the screen's up is +x and +y together, its right +x and -y
    const len = Math.hypot(up, side), [dx, dy] = turnPoint(-this.turn, (up + side) * HALF / len, (up - side) * HALF / len);
    this.wading = this.boat === null && this.wet(this.pos.x, this.pos.y);
    const step = SPEED * dt * (this.boat ?? this.pace * (this.running ? RUN : 1) * (this.wading ? WADE : 1));
    this.dir = dirOf(dx, dy);
    this.moving = this.go(dx * step, dy * step) || this.go(dx * step, 0) || this.go(0, dy * step) ||
      // face to face with a trunk: round it, by the side that is free
      [0.9, -0.9, 1.35, -1.35].some((a) => this.go((dx * Math.cos(a) - dy * Math.sin(a)) * step, (dx * Math.sin(a) + dy * Math.cos(a)) * step));
  }

  private wet = (x: number, y: number): boolean => this.ground.wet(Math.floor(x), Math.floor(y));

  /** Water one can wade in: a dry tile beside it. */
  private shallow(x: number, y: number): boolean {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !this.wet(x + a, y + b));
  }

  private go(dx: number, dy: number): boolean {
    if (!dx && !dy) return false;
    const { x, z: y } = pushOut(this.ground.solids(this.pos.x, this.pos.y), this.pos.x + dx, this.pos.y + dy, BODY);
    if (Math.hypot(x - this.pos.x, y - this.pos.y) < Math.hypot(dx, dy) * 0.25) return false;
    const wet = this.wet(x, y);
    if (this.boat !== null ? !wet : wet && !this.shallow(x, y)) return false;
    const rise = this.ground.level(Math.floor(x), Math.floor(y)) - this.ground.level(Math.floor(this.pos.x), Math.floor(this.pos.y));
    if (this.boat === null && rise > STEP) return false;
    this.pos.x = x;
    this.pos.y = y;
    return true;
  }
}
