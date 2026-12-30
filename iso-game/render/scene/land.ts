/**
 * The land as the scene draws it: plain arrays per square of LAND_SIDE tiles, made elsewhere (runtime/landRole.ts: making
 * land takes tens of milliseconds, never during a picture), plus the changes of this game only (cut trees, painted tiles).
 */
import { hashName } from "@iso-engine/asset/voxelEnv/params.ts";
import { COAT_KINDS } from "./cartoonGround.ts";
import { plantLabel, WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { softLevel, terrace } from "@iso-engine/iso/view.ts";
import { turnedName, turnRect, turnTile } from "@iso-engine/iso/turn.ts";
import type { LandChange } from "@iso-game/protocol/scene.ts";

/** Tiles on a side of one square of land (a divisor of the map's CHUNK_SIZE). */
export const LAND_SIDE = 16;

/** A plant, a stone, an ore of the land: a sheet picture on one tile. */
export interface LandThing {
  key: string;
  /** Corner of its tile, with its own shift. */
  x: number;
  y: number;
  z: number;
  /** Px at zoom 1 above the ground (piled up things). */
  up: number;
  /** A built wall: never see-through but where it hides the player. */
  full?: boolean;
  /** A ground one walks on: under everybody, but for what stands on it. */
  floor?: boolean;
}

/** The ground of a town on a tile. */
export interface TownPaint {
  ground: "path" | "building" | "garden";
  color: [number, number, number];
  /** Meets the land by its soft join, as a garden does. */
  soft?: true;
}

export interface LandSquare {
  cx: number;
  cy: number;
  /** Level of each tile, [i * LAND_SIDE + j] for (x0 + i, y0 + j). */
  levels: Float32Array;
  /** 0xRRGGBB. */
  colors: Uint32Array;
  /** Which land each tile is (landKinds.ts). */
  kinds: Uint8Array;
  things: LandThing[];
  low: number;
  high: number;
}

/** One number per tile, for maps and sets. */
export const tileKey = (x: number, y: number): number => (x + 0x80000) * 0x100000 + (y + 0x80000);
const squareOf = (v: number): number => Math.floor(v / LAND_SIDE);
/** 0xRRGGBB as "#rrggbb". */
export const cssColor = (rgb: number): string => `#${rgb.toString(16).padStart(6, "0")}`;
/** A tile and the four that share a side with it. */
const BESIDE = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** A tile, those beside it and those at its corners. */
const AROUND = [...BESIDE, [1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

/** The roads laid on the land, in the turned view. */
export interface Ways {
  /** What the tile holds. */
  way(x: number, y: number): Way;
  /** Goes up when a road of this square of land changes. */
  wayStamp(cx: number, cy: number): number;
}
export const NO_WAY = 0, EARTH_WAY = 1, MADE_WAY = 2;
export type Way = typeof NO_WAY | typeof EARTH_WAY | typeof MADE_WAY;

export class SceneLand {
  /** Known by the pictures of the ground (groundPictures.ts); null: no road. */
  ways: Ways | null = null;
  /** As made, and as seen in this game. */
  private made = new Map<number, LandSquare>();
  private seen = new Map<number, LandSquare>();
  /** The last square read: the next question is mostly about the same one. */
  private last: LandSquare | null = null;
  private asked = new Set<number>();
  private hidden = new Set<number>();
  private paint = new Map<number, number>();
  private raised = new Map<number, number>();
  private flooded = new Set<number>();
  private coats = new Map<number, number>();
  private towns = new Map<number, TownPaint>();
  /** The things the game stands on the land, by owner, and by square. */
  private owned = new Map<string, Omit<LandThing, "z">[]>();
  private added = new Map<number, Omit<LandThing, "z">[]>();
  /** The cartoon look: levels go by whole steps, the trees are the tall drawn ones. */
  terraced = false;
  /**
   * The turn of the view: the squares and the tiles read (`square`, `level`...) are those of the turned view; what is
   * made, asked and changed stays in the world.
   */
  private turn = 0;
  /** The level answered while a square is not there yet. */
  unknown = 0;

  /** A square asked for comes in: nothing known changed, `changed` tells of its edges. */
  arriving = false;
  /** How many levels were asked of squares not there yet. */
  misses = 0;

  constructor(private on: {
    /** Make this square, and give it to `receive`. Asked once. */
    ask: (cx: number, cy: number) => void;
    /** The picture of this tile is out of date; `shape`: its level changed too. */
    changed: (x: number, y: number, shape: boolean) => void;
  }) {}

  setTurn(turn: number): void {
    this.turn = turn;
    this.seen.clear();
    this.last = null;
  }

  /** Null while it is being made. */
  square(cx: number, cy: number): LandSquare | null {
    const last = this.last;
    if (last && last.cx === cx && last.cy === cy) return last;
    const key = tileKey(cx, cy), known = this.seen.get(key);
    if (known) return this.last = known;
    const [wx, wy] = turnTile(-this.turn, cx, cy), world = tileKey(wx, wy), made = this.made.get(world);
    if (made) {
      const now = turnedSquare(this.turn, cx, cy, this.withChanges(made));
      this.seen.set(key, now);
      return this.last = now;
    }
    if (!this.asked.has(world)) this.asked.add(world), this.on.ask(wx, wy);
    return null;
  }

  /** Another land: nothing of this one is kept, its changes neither. */
  reset(): void {
    for (const kept of [this.made, this.seen, this.asked, this.hidden, this.paint, this.raised, this.flooded, this.owned, this.added, this.coats, this.towns]) kept.clear();
    this.last = null;
  }

  /** Every square asked for is there (none asked yet: false). */
  get whole(): boolean {
    return this.asked.size > 0 && this.asked.size === this.made.size;
  }

  receive(s: LandSquare): void {
    if (this.terraced) for (const t of s.things) t.key = plantLabel(t.key, s.kinds[index(Math.round(t.x), Math.round(t.y))], hashName(`${t.x},${t.y}`));
    this.made.set(tileKey(s.cx, s.cy), s);
    this.last = null;
    const [cx, cy] = turnTile(this.turn, s.cx, s.cy);
    this.arriving = true;
    this.on.changed(cx * LAND_SIDE, cy * LAND_SIDE, true);
    // the walls of the squares behind go down to this one
    this.on.changed((cx + 1) * LAND_SIDE - 1, (cy + 1) * LAND_SIDE - 1, true);
    this.arriving = false;
    // made ready between two pictures, not in one
    this.square(cx, cy);
  }

  level(x: number, y: number): number {
    const square = this.square(squareOf(x), squareOf(y));
    return square ? square.levels[index(x, y)] : (this.misses++, this.unknown);
  }
  color(x: number, y: number): number {
    return this.square(squareOf(x), squareOf(y))?.colors[index(x, y)] ?? 0;
  }

  kind(x: number, y: number): number {
    return this.square(squareOf(x), squareOf(y))?.kinds[index(x, y)] ?? 0;
  }
  /** What the player coated this tile with, 0: nothing. */
  coat(x: number, y: number): number {
    return this.coats.size ? this.coats.get(tileKey(...turnTile(-this.turn, x, y))) ?? 0 : 0;
  }

  /** Null: the land's own colour. */
  painted(x: number, y: number): string | null {
    const rgb = this.paint.size ? this.paint.get(tileKey(...turnTile(-this.turn, x, y))) : undefined;
    return rgb === undefined ? null : cssColor(rgb);
  }

  town(x: number, y: number): TownPaint | null {
    return this.towns.size ? this.towns.get(tileKey(...turnTile(-this.turn, x, y))) ?? null : null;
  }

  /** The level under a point between tiles: it goes softly from one tile to the next. */
  levelAt(x: number, y: number): number {
    return softLevel((i, j) => this.level(i, j), x, y);
  }

  apply(change: LandChange): void {
    for (const [x, y] of change.hide ?? []) this.hidden.add(tileKey(x, y)), this.forget(x, y, false);
    for (const [x, y] of change.show ?? []) this.hidden.delete(tileKey(x, y)), this.forget(x, y, false);
    if (change.paint) this.repaint(change.paint);
    if (change.level) this.relevel(change.level);
    if (change.things) this.stand(change.things);
    if (change.coat) this.recoat(change.coat);
    if (change.town) this.pave(change.town);
    if (change.wet) this.flood(change.wet);
  }

  private repaint(changes: NonNullable<LandChange["paint"]>): void {
    for (const { x, y, color } of changes) {
      if (color) this.paint.set(tileKey(x, y), color[0] << 16 | color[1] << 8 | color[2]);
      else this.paint.delete(tileKey(x, y));
      this.forget(x, y, false);
    }
  }

  private relevel(changes: NonNullable<LandChange["level"]>): void {
    for (const { x, y, level } of changes) {
      const key = tileKey(x, y), own = this.made.get(tileKey(squareOf(x), squareOf(y)))?.levels[index(x, y)], was = this.raised.get(key) ?? own, now = level ?? own;
      if (level === null) this.raised.delete(key);
      else this.raised.set(key, level);
      // put at the level it has: nothing to paint again
      if (own === undefined || was !== now) this.forget(x, y, true);
    }
  }

  private recoat(changes: NonNullable<LandChange["coat"]>): void {
    for (const [x, y, coat] of changes) {
      if (coat) this.coats.set(tileKey(x, y), coat);
      else this.coats.delete(tileKey(x, y));
      // the soft joins of a tile are drawn on its neighbours
      this.forgetAll(x, y, AROUND);
    }
  }

  private pave(changes: NonNullable<LandChange["town"]>): void {
    for (const { x, y, color, ground, soft } of changes) {
      if (color) this.towns.set(tileKey(x, y), { color, ground: ground ?? "path", soft });
      else this.towns.delete(tileKey(x, y));
      // the edge of a tile depends on those beside it
      this.forgetAll(x, y, BESIDE);
    }
  }

  private flood(changes: NonNullable<LandChange["wet"]>): void {
    for (const [x, y, wet] of changes) {
      if (wet) this.flooded.add(tileKey(x, y));
      else this.flooded.delete(tileKey(x, y));
      // the shores of the tiles around are drawn on them
      this.forgetAll(x, y, AROUND);
    }
  }

  private forgetAll(x: number, y: number, offsets: readonly (readonly [number, number])[]): void {
    for (const [i, j] of offsets) this.forget(x + i, y + j, false);
  }

  /** The pictures of all the things the game stands on the land, as the view shows them. */
  names(): Set<string> {
    return new Set([...this.owned.values()].flatMap((things) => things.map((t) => turnedName(this.turn, t.key))));
  }

  private stand(changes: NonNullable<LandChange["things"]>): void {
    // what stands on each tile, before and after: a building sent again with one piece more repaints that piece only
    const before = new Map<number, string>(), after = new Map<number, string>();
    const note = (into: Map<number, string>, things: Omit<LandThing, "z">[]) => {
      for (const t of things) {
        const key = tileKey(Math.round(t.x), Math.round(t.y));
        into.set(key, `${into.get(key) ?? ""}|${t.key} ${t.x} ${t.y} ${t.up} ${!!t.full} ${!!t.floor}`);
      }
    };
    const tiles = new Map<number, [number, number]>();
    for (const { owner, things } of changes) {
      const was = this.owned.get(owner) ?? [];
      note(before, was), note(after, things);
      for (const t of [...was, ...things]) tiles.set(tileKey(Math.round(t.x), Math.round(t.y)), [Math.round(t.x), Math.round(t.y)]);
      if (things.length) this.owned.set(owner, things);
      else this.owned.delete(owner);
    }
    this.added.clear();
    for (const t of [...this.owned.values()].flat()) {
      const key = tileKey(squareOf(Math.round(t.x)), squareOf(Math.round(t.y)));
      let list = this.added.get(key);
      if (!list) this.added.set(key, list = []);
      list.push(t);
    }
    for (const [key, [x, y]] of tiles) if (before.get(key) !== after.get(key)) this.forget(x, y, false);
  }

  private forget(x: number, y: number, shape: boolean): void {
    this.last = null;
    const [vx, vy] = turnTile(this.turn, x, y);
    this.seen.delete(tileKey(squareOf(vx), squareOf(vy)));
    this.on.changed(vx, vy, shape);
  }

  private withChanges(made: LandSquare): LandSquare {
    const { cx, cy } = made, x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE;
    const levels = made.levels.slice(), colors = made.colors.slice(), kinds = this.flooded.size || this.coats.size ? made.kinds.slice() : made.kinds;
    if (this.raised.size || this.paint.size || this.flooded.size || this.coats.size) {
      for (let i = 0, k = 0; i < LAND_SIDE; i++) {
        for (let j = 0; j < LAND_SIDE; j++, k++) {
          const key = tileKey(x0 + i, y0 + j);
          levels[k] = this.raised.get(key) ?? levels[k];
          colors[k] = this.paint.get(key) ?? colors[k];
          const coat = this.coats.get(key);
          if (coat) kinds[k] = COAT_KINDS[coat] ?? kinds[k];
          if (this.flooded.has(key)) kinds[k] = WATER;
        }
      }
    }
    if (this.terraced) for (let k = 0; k < levels.length; k++) levels[k] = terrace(levels[k]);
    const things: Omit<LandThing, "z">[] = made.things.filter((t) => !this.hidden.has(tileKey(Math.round(t.x), Math.round(t.y))));
    things.push(...this.added.get(tileKey(cx, cy)) ?? []);
    const at = (t: Omit<LandThing, "z">) => levels[index(Math.round(t.x), Math.round(t.y))];
    return { cx, cy, levels, colors, kinds, things: things.map((t) => ({ ...t, z: at(t) })), low: Math.min(...levels), high: Math.max(...levels) };
  }
}

/** A square of the world as it lies in the turned view, at (cx, cy) there. */
function turnedSquare(turn: number, cx: number, cy: number, s: LandSquare): LandSquare {
  if (!turn) return s;
  const levels = new Float32Array(s.levels.length), colors = new Uint32Array(s.colors.length), kinds = new Uint8Array(s.kinds.length);
  for (let i = 0, k = 0; i < LAND_SIDE; i++) {
    for (let j = 0; j < LAND_SIDE; j++, k++) {
      const from = index(...turnTile(-turn, cx * LAND_SIDE + i, cy * LAND_SIDE + j));
      levels[k] = s.levels[from], colors[k] = s.colors[from], kinds[k] = s.kinds[from];
    }
  }
  const things = s.things.map((t) => {
    const { x, y } = turnRect(turn, t.x, t.y, 1, 1);
    return { ...t, x, y, key: turnedName(turn, t.key) };
  });
  return { ...s, cx, cy, levels, colors, kinds, things };
}

const index = (x: number, y: number): number => (x & (LAND_SIDE - 1)) * LAND_SIDE + (y & (LAND_SIDE - 1));
