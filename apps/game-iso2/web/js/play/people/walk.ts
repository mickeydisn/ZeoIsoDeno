/**
 * The walk of the player in the iso world: the keys follow the screen (up goes away), he slides along what stops him,
 * wades near the bank and climbs no cliff. Pure.
 */
import { depthIn, pushOut, type Solids } from "../../../../../../libs/engine/game/people/solids.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { SceneDir } from "../../../../../../iso-game/protocol/scene.ts";
import { turnPoint } from "../../../../../../libs/engine/iso/turn.ts";

/** Tiles per second, how much faster he runs, and the share left in shallow water. */
const SPEED = 4.62, RUN = 1.7, WADE = 0.55;
/** The body, in tiles. */
export const BODY = 0.17;
/** The longest move at once, in tiles: a longer one (a slow frame, a run) is cut, so that no wall is jumped. */
const STRIDE = 0.12;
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
  /** How much faster he goes: his age and the path under his feet (`playerPace`). */
  pace = 1;
  /** Moved in the last frame. */
  moving = false;
  running = false;
  wading = false;
  /** Quarter turns of the view: the keys follow the screen. */
  turn = 0;
  private keys = new Set<string>();
  /** Led by somebody else in this frame (the mayor). */
  private led = false;
  /** What is in the way, read once a frame. */
  private near: Solids = { discs: [], boxes: [] };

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
    this.wading = this.wet(this.pos.x, this.pos.y);
    this.near = this.ground.solids(this.pos.x, this.pos.y);
    this.leave();
    const long = SPEED * dt * this.pace * (this.running ? RUN : 1) * (this.wading ? WADE : 1);
    this.dir = dirOf(dx, dy);
    const times = Math.max(1, Math.ceil(long / STRIDE));
    for (let i = 0; i < times && this.stride(dx, dy, long / times); i++) this.moving = true;
  }

  /** One short move: straight on, else along what stops him. False: he stays where he is. */
  private stride(dx: number, dy: number, step: number): boolean {
    return this.go(dx * step, dy * step) || this.go(dx * step, 0) || this.go(0, dy * step) ||
      // face to face with a trunk: round it, by the side that is free
      [0.9, -0.9, 1.35, -1.35].some((a) => this.go((dx * Math.cos(a) - dy * Math.sin(a)) * step, (dx * Math.sin(a) + dy * Math.cos(a)) * step));
  }

  /** Shut inside a building (it grew over him, or an old place): he is put at the nearest free place. */
  private leave(): void {
    const { x, y } = this.pos;
    // half a body deep: on the seam of two tiles, no box alone holds him deeper than a body
    if (depthIn({ discs: [], boxes: this.near.boxes }, x, y, BODY) <= BODY / 2) return;
    for (let r = 0.25; r <= 12; r += 0.25) {
      for (let i = 0, n = Math.ceil(r * 16); i < n; i++) {
        const a = i / n * 2 * Math.PI, px = x + r * Math.cos(a), py = y + r * Math.sin(a);
        if (this.wet(px, py)) continue;
        const near = this.ground.solids(px, py);
        // with room to spare: not in a crack between two buildings
        if (depthIn(near, px, py, BODY + 0.08)) continue;
        this.pos.x = px, this.pos.y = py, this.near = near;
        return;
      }
    }
  }

  private wet = (x: number, y: number): boolean => this.ground.wet(Math.floor(x), Math.floor(y));

  /** Water one can wade in: a dry tile beside it. */
  private shallow(x: number, y: number): boolean {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !this.wet(x + a, y + b));
  }

  private go(dx: number, dy: number): boolean {
    if (!dx && !dy) return false;
    const { x, z: y } = pushOut(this.near, this.pos.x + dx, this.pos.y + dy, BODY);
    if (Math.hypot(x - this.pos.x, y - this.pos.y) < Math.hypot(dx, dy) * 0.25) return false;
    // between two walls the push out of one goes into the other: he never goes deeper
    if (depthIn(this.near, x, y, BODY) > depthIn(this.near, this.pos.x, this.pos.y, BODY) + 1e-4) return false;
    const wet = this.wet(x, y);
    if (wet && !this.shallow(x, y)) return false;
    const rise = this.ground.level(Math.floor(x), Math.floor(y)) - this.ground.level(Math.floor(this.pos.x), Math.floor(this.pos.y));
    if (rise > STEP) return false;
    this.pos.x = x;
    this.pos.y = y;
    return true;
  }
}
