/**
 * Everything that stands on the land, far to near: the land's plants, the sprites of the scene (cut in strips,
 * @iso-engine/iso/depth.ts), and the hills in front of them, painted again over what they hide.
 */
import { paintWire } from "./wire.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { firstStrip, isBehind, lastStrip, stripAt, stripDepth } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { MarkWire, SceneMark, SceneMood, SceneSprite } from "@iso-game/protocol/scene.ts";
import { isMoving, liftAt, placeAt } from "@iso-game/protocol/sceneMotion.ts";
import { Atlas } from "./atlas.ts";
import type { GroundPictures } from "./groundPictures.ts";
import { LAND_SIDE, type LandSquare, type LandThing, type SceneLand, tileKey } from "./land.ts";
import type { SceneList, SceneThingState } from "./sceneList.ts";
import { SceneScreen } from "./screen.ts";
import { BEHIND_HILL, HILL_SEEN_THROUGH, Veil } from "./veil.ts";
import type { Cell, SceneSheets } from "./sheets.ts";
import { SMALL } from "./effects/pass.ts";
import type { Trail } from "./effects/trail.ts";
import type { LightFaces, Stand } from "./lightFaces.ts";
import { LAMP_WIDE } from "./mood.ts";
import { Tints } from "./tints.ts";
import { depthOf, drawShape, type GrowPicture, type GrowShape } from "../../../libs/engine/generator/building/growEffect/mod.ts";
import { Growths } from "./growths.ts";
import { inside, type Patch } from "./patches.ts";
import type { Roofs } from "./roofs.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** A tile must hide this much of a sprite behind it to be painted again (px), and rise at least so many levels. */
// steps of one level are not painted again: the lone tile bit the crowns of the trees behind it, and no wall showed why
const HILL_PX = 6, HILL = 1.5;
/** How many tiles in front a hill is looked for. */
const HILL_REACH = 7;
/** Under this size (device px per px at zoom 1) hills are not painted again: nothing would be seen. */
const HILL_ZOOM = 0.4;
/** How many tiles in front of a sprite a plant may still cover it. */
const PLANT_REACH = 5;
/** A sprite that is not on the screen. */
const NOWHERE: Patch = { l: 0, t: 0, r: 0, b: 0 };
/** Room for what grows on a tile, px at zoom 1 round its front corner: beside, above, below. */
const GROWTH_SIDE = 64, GROWTH_UP = 170, GROWTH_LOW = 8;
/** Sheet px of a flat ground over the front corner of its tile (a tile is 64), and of its low edges. */
const FLOOR_PX = 66, FLOOR_LIP = 14;
/** Alpha of a building with the player behind it, and how fast it comes (per second). */
const FADED = 0.4, FADE_SPEED = 5;

/** Px of the line round a sprite at zoom 1, and where its shape is drawn (the corners too, for a wider line). */
const OUTLINE = 1.1, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, ROUND = [...SIDES, [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;

const inSquare = (x: number, y: number): number => (x & (LAND_SIDE - 1)) * LAND_SIDE + (y & (LAND_SIDE - 1));

const sameLights = (a: SceneMood["lights"], b: SceneMood["lights"]): boolean => a === b || (a.length === b.length && a.every((l, i) => l.x === b[i].x && l.y === b[i].y && l.r === b[i].r));

/** What these lamps reach in a square; `front`: tiles before a lamp a thing may still hide it from. */
function litIn(things: LandThing[], cx: number, cy: number, lights: SceneMood["lights"], front: number): LandThing[] {
  const x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE, near: { x: number; y: number; far: number }[] = [];
  for (const { x, y, r } of lights) {
    const far = r * LAMP_WIDE + 1;
    if (x + far >= x0 && y + far >= y0 && x - far - front <= x0 + LAND_SIDE && y - far - front <= y0 + LAND_SIDE) near.push({ x, y, far });
  }
  return near.length ? things.filter((t) => near.some(({ x, y, far }) => {
    const a = x - t.x, b = y - t.y, s = Math.min(front, Math.max(0, (a + b) / 2));
    return (a - s) ** 2 + (b - s) ** 2 <= far * far;
  })) : [];
}

/** Adds a patch to those of a tile; true when the tile had some already. */
function mark(tiles: Map<number, number[]>, key: number, patch: number): boolean {
  const known = tiles.get(key);
  // a few patches a tile: a list is made much faster than a set, and there are thousands of tiles at each picture
  if (!known) tiles.set(key, [patch]);
  else if (!known.includes(patch)) known.push(patch);
  return !!known;
}

/** The things that stand still and must stay in sight. */
function* clearOf(list: SceneList) {
  for (const t of list.sprites.values()) if (t.s.clear && !t.s.move) yield t.s;
}

/** May a sprite be seen somewhere on its way? */
export function onWay(screen: SceneScreen, s: SceneSprite): boolean {
  const to = s.move ?? s, x = Math.min(s.x, to.x), y = Math.min(s.y, to.y);
  return screen.sees(x, y, Math.abs(to.x - s.x) + s.w, Math.abs(to.y - s.y) + s.h, 80, 40);
}

/** Ms a picture takes, at most, to make cells smaller when the view goes far. */
const HALVE_MS = 4;

/** One drawImage, or one tile of hill. Kept from frame to frame: nothing is allocated while drawing. */
interface Job {
  image: CanvasImageSource | null;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  alpha: number;
  /** A wire to draw instead of a picture. */
  wire: MarkWire | null;
  /** A cloud, a stake, a pile... of a building that grows, its ground point at (dx, dy). */
  shape: GrowShape | null;
  /** For the lamps. */
  stand: Stand | null;
  /** Held by the picture of the land already, drawn again before a sprite. */
  held: boolean;
}

export interface PlayerSpot {
  x: number;
  y: number;
}

/** A lit picture, where it is on the canvas (px), at `q` px of the canvas for one of the sheet. */
export interface Glow {
  cell: Cell;
  x: number;
  y: number;
  q: number;
  alpha: number;
}

export class SpritePass {
  private jobs: Job[] = [];
  private order = new Float64Array(4096);
  private count = 0;
  private hills = new Map<number, number[] | null>();
  /** Of `lightHeld`: the lamps of the last picture, how far before one a thing may hide it, and what they reach of each square. */
  private lamps: SceneMood["lights"] = [];
  private front = 0;
  private reached = new WeakMap<LandSquare, LandThing[]>();
  /** The tiles of a square something stands on. */
  private taken = new WeakMap<LandSquare, Uint8Array>();
  /** The hills painted again, and far away the patches they are painted in. */
  private hillsNow = new Map<number, number[]>();
  /** The least rise that counts at this zoom, by steps: the known hills are searched again when it changes. */
  private rise = HILL;
  private tints = new Tints();
  private veil = new Veil();
  readonly growths = new Growths();
  readonly atlas = new Atlas(undefined, true);
  /** Pixel art seen from far: the kept cells are made this many times smaller again. */
  private half = 1;
  /** Until when cells are made smaller for this picture (ms): all of them at once would stop the drawing. */
  private halfUntil = 0;
  /** Far away: the tiles whose plants and walls are drawn again, being in front of a sprite, and in which patches. */
  private before = new Map<number, number[]>();
  /** Far away: the rectangle of each sprite drawn. */
  private patches: Patch[] = [];
  /** The lit windows and fires of this picture: the night leaves them their light. */
  readonly glows: Glow[] = [];
  /** Where the player's feet are in this picture; null: nobody. */
  feet: { x: number; y: number; z: number } | null = null;
  /** The fires and chimneys of this picture, four numbers each (effects/pass.ts, `heats`). */
  readonly heats: number[] = [];
  /** Once the light masks are there: what the lamps light, made with the pictures of the night. */
  faces: LightFaces | null = null;
  /** Px of the scene for one of `faces`. */
  facePx = 2;
  /** The sun throws shadows in this picture: what stands is laid on the map of the tops by day too. */
  sun = false;
  /** The plants are drawn as the pictures of the land hold them: none is seen through. */
  private whole = false;
  /** Where the walkers leave their steps in this picture; null: nowhere. */
  trail: Trail | null = null;
  /** `faces`, when this picture has a night or a sun. */
  private lit: LightFaces | null = null;
  private dark = false;
  private who: string | undefined;
  private roofs: Roofs | undefined;
  /** The level of the thing being queued, and what it is for the lamps; null: nothing. */
  private level: number | null = null;
  private stand: Stand | null = null;
  /** The thing being queued is itself faint, a mere sign: no shadow. */
  private faint = false;
  /** Something moves by itself: the next frame is not the same. */
  moving = false;
  /** When a picture that stands still shows its next step (ms); Infinity: never. */
  wakeAt = Infinity;
  drawn = 0;

  constructor(private land: SceneLand, private ground: GroundPictures, private sheets: SceneSheets) {}

  /** The level of a tile changed. */
  shapeChanged(): void {
    this.faces?.landChanged();
    this.hills.clear();
  }

  draw(ctx: Ctx, screen: SceneScreen, list: SceneList, player: string | undefined, now: number, dt: number, hide?: string, apart = false, lights: SceneMood["lights"] = list.mood.lights, beams: SceneMood["lights"] = []): void {
    this.count = 0;
    this.moving = false;
    this.wakeAt = Infinity;
    this.glows.length = this.heats.length = 0;
    this.feet = null;
    this.who = player;
    this.roofs = list.roofs;
    this.dark = list.mood.night > 0.01;
    this.lit = this.dark || this.sun ? this.faces : null;
    if (this.lit) this.lit.sun = this.sun, this.lit.day = !this.dark;
    this.lit?.begin(screen, this.facePx);
    this.hillsNow.clear();
    this.before.clear();
    this.patches.length = 0;
    this.atlas.begin(screen.zoom / SHEET_SCALE, now);
    this.half = this.art ? Math.max(1, Math.round(this.sheets.scale * SHEET_SCALE / screen.zoom)) : 1;
    this.halfUntil = performance.now() + HALVE_MS;
    const rise = Math.max(HILL, Math.ceil(HILL_PX / (LEVEL_PX * this.sight(screen)) * 4) / 4);
    if (rise !== this.rise) this.rise = rise, this.hills.clear();
    const who = player ? list.sprites.get(player) : undefined;
    const spot = who && { ...placeAt(who, now) };
    const inSight = spot && who.s.clear ? [{ ...spot, w: 1, h: 1 }] : [];
    for (const m of list.marks.values()) if (m.shape === "ghost") inSight.push(m);
    this.veil.begin(clearOf(list), inSight);
    this.landThings(screen, spot);
    if (this.sun && this.lit && this.ground.far) this.sunHeld(screen);
    if (this.dark && this.lit && this.ground.far) this.lightHeld(screen, lights, beams);
    for (const t of list.sprites.values()) if (t.s.id !== hide) this.sprite(screen, t, spot, list.mood.night, now, dt);
    this.growths.begin();
    for (const m of list.marks.values()) {
      if (m.shape === "ghost") this.ghost(screen, m);
      else if (m.shape === "growth" || m.shape === "site") this.growth(screen, m, now);
      else if (m.shape === "wire") this.next((m.from[0] + m.from[1] + m.to[0] + m.to[1]) / 2, 1).wire = m;
    }
    this.landAgain(screen, spot);
    this.paint(ctx, screen, apart);
  }

  /** One sprite by itself, nothing of the land with it (after `draw`, whose picture it belongs to). */
  alone(ctx: Ctx, screen: SceneScreen, t: SceneThingState, night: number, now: number): void {
    this.lit = null;
    this.count = 0;
    this.sprite(screen, t, undefined, night, now, 0);
    // the hills queued with it are left out
    const order = this.order.subarray(0, this.count);
    let n = 0;
    for (const o of order) if (this.jobs[o % 0x100000].image) order[n++] = o;
    this.count = n;
    this.paint(ctx, screen);
  }

  /** The plants held in the pictures of the land, alone (after `draw`): their shape, for the effects. `part`: only those that touch this part of the canvas. */
  plants(ctx: Ctx, screen: SceneScreen, part?: Patch): void {
    this.lit = null;
    this.count = 0;
    this.whole = true;
    const { from, to } = screen.squares(LAND_SIDE);
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        if (!this.ground.holds(cx, cy) || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        for (const t of this.land.square(cx, cy)?.things ?? []) this.landThing(screen, t, undefined, true);
      }
    }
    this.whole = false;
    for (let i = 0; part && i < this.count; i++) {
      const j = this.jobs[i];
      if (j.dx >= part.r || j.dx + j.dw <= part.l || j.dy >= part.b || j.dy + j.dh <= part.t) j.dw = 0;
    }
    this.paint(ctx, screen);
  }

  /**
   * The same `plants`, `less` times smaller, from a picture kept beside each one of the land: on a walk far away the
   * thousands of them were drawn twice at each picture.
   */
  plantsHeld(ctx: Ctx, screen: SceneScreen, less: number): void {
    for (const p of this.ground.heldPictures) {
      if (p.standing?.less !== less) {
        const canvas = new OffscreenCanvas(Math.ceil(p.canvas.width / less), Math.ceil(p.canvas.height / less)), on = canvas.getContext("2d")! as Ctx, q = p.scale / less;
        if (this.art) on.imageSmoothingEnabled = false;
        const x0 = p.cx * LAND_SIDE, y0 = p.cy * LAND_SIDE, at = { zoom: q, ox: p.ox * q - (x0 - y0) * SX * q, oy: p.oy * q + (x0 + y0) * SY * q };
        const own = new SceneScreen(screen.view, canvas.width, canvas.height, 1, at);
        this.lit = null, this.count = 0, this.whole = true, this.halfUntil = Infinity;
        for (const t of this.land.square(p.cx, p.cy)?.things ?? []) this.landThing(own, t, undefined, true);
        this.whole = false;
        this.paint(on, own);
        this.ground.stood(p, { canvas, less });
      }
      const [x, y, w, h] = this.ground.placeOf(p, screen), { canvas } = p.standing!;
      // the last px of the smaller one may be a part of a px of the other
      ctx.drawImage(canvas, x, y, w * canvas.width * less / p.canvas.width, h * canvas.height * less / p.canvas.height);
    }
  }

  /** The cell made smaller, or as it is until there is time to: the next picture makes some more. */
  private halfOf(cell: Cell): Cell {
    const small = this.sheets.halved(cell, this.half, performance.now() < this.halfUntil);
    if (!small) this.atlas.due = 0;
    return small ?? cell;
  }

  // ---------- what to draw ----------

  private landThings(screen: SceneScreen, player: PlayerSpot | undefined): void {
    const { from, to } = screen.squares(LAND_SIDE);
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        if (!screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        if (this.ground.holds(cx, cy)) continue;
        for (const t of this.land.square(cx, cy)?.things ?? []) this.landThing(screen, t, player);
      }
    }
  }

  /**
   * Far away the plants are in the pictures of the land: the lamps must see them all the same, or a tree is lit as the
   * grass behind it and throws no shadow. Those a lamp reaches only, the far ones first, under all that is drawn now.
   */
  private lightHeld(screen: SceneScreen, lights: SceneMood["lights"], beams: SceneMood["lights"]): void {
    // what stands before the light may cover it, the higher the further
    const front = Math.max(this.front, PLANT_REACH + Math.ceil(this.ground.highest / (2 * SY))), found = new Set<LandThing>();
    // the lamps stand still, and so does the land: what they reach is looked for once a square
    if (front !== this.front || !sameLights(lights, this.lamps)) this.front = front, this.reached = new WeakMap();
    this.lamps = lights;
    const { from, to } = screen.squares(LAND_SIDE);
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        const square = this.ground.holds(cx, cy) ? this.land.square(cx, cy) : null;
        if (!square) continue;
        let all = this.reached.get(square);
        if (!all) this.reached.set(square, all = litIn(square.things, cx, cy, lights, front));
        for (const t of all) found.add(t);
        if (beams.length) for (const t of litIn(square.things, cx, cy, beams, front)) found.add(t);
      }
    }
    for (const t of [...found].sort((a, b) => b.x + b.y - a.x - a.y)) {
      const cell = this.sheets.named(t.key), z = t.z + t.up / LEVEL_PX;
      const stand = cell && this.lit!.stand(screen, cell, screen.x(t.x, t.y), screen.y(t.x, t.y, z), 1, 1, z, undefined, undefined, t);
      if (stand) this.lit!.lay(stand, screen.zoom, 0, 0, screen.w, screen.h);
    }
  }

  /** Far away: the plants kept in the pictures of the land throw their shadows too. */
  private sunHeld(screen: SceneScreen): void {
    const { from, to } = screen.squares(LAND_SIDE);
    for (let cx = from.cx; cx <= to.cx; cx++) {
      for (let cy = Math.max(from.cy, from.sum - cx); cy <= Math.min(to.cy, to.sum - cx); cy++) {
        if (!this.ground.holds(cx, cy) || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
        for (const t of this.land.square(cx, cy)?.things ?? []) {
          if (this.lit!.laid(t)) continue;
          const cell = this.sheets.named(t.key), z = t.z + t.up / LEVEL_PX;
          if (cell) this.lit!.stand(screen, cell, screen.x(t.x, t.y), screen.y(t.x, t.y, z), 1, 1, z, undefined, undefined, t);
        }
      }
    }
  }

  /** What stands on the tiles before the sprites, from the squares held in pictures (the others are drawn already), in the order of these pictures. */
  private landAgain(screen: SceneScreen, player: PlayerSpot | undefined): void {
    const squares = new Map<number, [number, number]>();
    for (const key of this.before.keys()) {
      const cx = Math.floor((Math.floor(key / 0x100000) - 0x80000) / LAND_SIDE), cy = Math.floor((key % 0x100000 - 0x80000) / LAND_SIDE);
      if (this.ground.holds(cx, cy)) squares.set(tileKey(cx, cy), [cx, cy]);
    }
    for (const [cx, cy] of [...squares.values()].sort((a, b) => b[0] + b[1] - a[0] - a[1] || a[0] - b[0])) {
      for (const t of this.land.square(cx, cy)?.things ?? []) {
        const patches = this.before.get(tileKey(Math.round(t.x), Math.round(t.y))), first = this.count;
        if (!patches) continue;
        this.landThing(screen, t, player, true);
        for (let i = first; i < this.count; i++) this.jobs[i].held = true;
        this.keepInside(first, patches.map((i) => this.patches[i]));
      }
    }
  }

  /** Marks the tiles in front of a footprint whose plants may cover it, in its patch. */
  private plantsBefore(x: number, y: number, w: number, h: number, patch: number): void {
    // a tower is seen over what stands far behind it
    const reach = PLANT_REACH + Math.ceil(this.ground.highest / (2 * SY));
    for (let i = -reach; i < w; i++) {
      for (let j = -reach; j < h; j++) if ((i < 0 || j < 0) && i - j <= w + 1 && j - i <= h + 1 && this.stands(x + i, y + j)) mark(this.before, tileKey(x + i, y + j), patch);
    }
  }
  /** Does something of the land stand on this tile? */
  private stands(x: number, y: number): boolean {
    const square = this.land.square(Math.floor(x / LAND_SIDE), Math.floor(y / LAND_SIDE));
    if (!square) return false;
    let taken = this.taken.get(square);
    if (!taken) {
      this.taken.set(square, taken = new Uint8Array(LAND_SIDE * LAND_SIDE));
      for (const t of square.things) taken[inSquare(Math.round(t.x), Math.round(t.y))] = 1;
    }
    return taken[inSquare(x, y)] > 0;
  }

  /** The rectangle of the pictures queued since `first`. */
  private patchSince(first: number): Patch {
    const p = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    for (let i = first; i < this.count; i++) {
      const j = this.jobs[i];
      if (j.image) p.l = Math.min(p.l, j.dx), p.t = Math.min(p.t, j.dy), p.r = Math.max(p.r, j.dx + j.dw), p.b = Math.max(p.b, j.dy + j.dh);
    }
    return { l: Math.floor(p.l), t: Math.floor(p.t), r: Math.ceil(p.r), b: Math.ceil(p.b) };
  }

  /** Of the pictures queued since `first`, only what is inside the patches stays. */
  private keepInside(first: number, patches: Patch[]): void {
    for (let i = first, end = this.count; i < end; i++) {
      const { image, sx, sy, sw, sh, dx, dy, dw, dh, alpha } = this.jobs[i], place = this.order[i] - i, kx = sw / dw, ky = sh / dh;
      const parts = inside({ l: dx, t: dy, r: dx + dw, b: dy + dh }, patches);
      if (!parts.length) this.jobs[i].dw = 0;
      parts.forEach((p, k) => {
        const j = k ? this.next(0, 1) : this.jobs[i];
        if (k) this.order[this.count - 1] = place + this.count - 1;
        j.image = image, j.alpha = alpha, j.stand = this.jobs[i].stand, j.held = true;
        j.sx = sx + (p.l - dx) * kx, j.sy = sy + (p.t - dy) * ky, j.sw = (p.r - p.l) * kx, j.sh = (p.b - p.t) * ky;
        j.dx = p.l, j.dy = p.t, j.dw = p.r - p.l, j.dh = p.b - p.t;
      });
    }
  }

  /** `again`: it is in the picture of the land already, drawn once more before a sprite. */
  private landThing(screen: SceneScreen, t: LandThing, player: PlayerSpot | undefined, again = false): void {
    this.thing = t;
    this.landOne(screen, t, player, again);
    this.thing = null;
  }
  private landOne(screen: SceneScreen, t: LandThing, player: PlayerSpot | undefined, again: boolean): void {
    const q = screen.zoom, x = screen.x(t.x, t.y), y = screen.y(t.x, t.y, t.z) - t.up * q;
    if (x < -100 * q || x > screen.w + 100 * q || y < -20 || y > screen.h + 170 * q) return;
    const cell = this.sheets.named(t.key);
    if (!cell) return;
    this.level = t.z + t.up / LEVEL_PX, this.faint = false;
    const tx = Math.round(t.x), ty = Math.round(t.y);
    if (t.full) {
      const alpha = player && this.covers(cell, t.x, t.y, t.z + t.up / LEVEL_PX, 1, 1, player) ? FADED : 1;
      if (t.floor) return this.floor(screen, cell, x, y, t.x + t.y, alpha, again);
      this.picture(screen, cell, x, y, 1, 1, t.x + t.y, alpha, false);
      return;
    }
    // a plant behind a hill is not covered tile by tile (that cut its crown in two): it is faded as a whole
    const behind = this.sight(screen) >= HILL_ZOOM && this.hillsOf(tx, ty, t.z) ? BEHIND_HILL : 1;
    this.picture(screen, cell, x, y, 1, 1, t.x + t.y, this.whole ? 1 : Math.min(behind, this.veil.alpha(tx, ty)), false);
  }

  /**
   * A ground one walks on. Its flat part comes before whoever is on it or steps on it from the tile behind (a whole tile
   * of depth more); what stands on it (a tree, crates) stays at its place.
   */
  private floor(screen: SceneScreen, cell: Cell, x: number, y: number, depth: number, alpha: number, again: boolean): void {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const left = x + (box.x0 - ax) * q, right = x + (box.x1 - ax) * q, top = y + (box.y0 - ay) * q, bottom = y + (box.y1 - ay) * q;
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h) return;
    // whole px between the two parts, or a light line would show
    const cut = ay - FLOOR_PX, stands = box.y0 < cut - FLOOR_LIP, line = stands ? Math.min(bottom, Math.round(y + (cut - ay) * q)) : top;
    const part = (from: number, to: number, deep: number, rank: number, seen: number) => {
      if (to <= from) return;
      this.job(cell, box.x0, box.x1, left, right, from, to, deep, seen, rank);
      const j = this.jobs[this.count - 1], k = j.sh / (bottom - top);
      j.sy += (from - top) * k, j.sh = (to - from) * k;
    };
    this.stand = this.standOf(screen, cell, x, y, 1, 1, alpha);
    if (!again) part(line, bottom, depth + 1, 0, 1);
    if (stands) part(top, line, depth, 1, alpha);
    this.stand = null;
  }

  private sprite(screen: SceneScreen, t: SceneThingState, player: PlayerSpot | undefined, night: number, now: number, dt: number): void {
    const s = t.s;
    if (isMoving(t, now) && onWay(screen, s)) this.moving = true;
    const { x, y } = placeAt(t, now);
    if (!screen.sees(x, y, s.w, s.h, 80, 40)) return;
    if (s.cycle) return this.cycle(screen, s, x, y, now);
    let frame = s.frame ?? 0;
    if (s.fps) {
      const frames = Math.max(1, this.sheets.frames(s.label));
      if (frames > 1) this.steps(now, s.fps);
      frame = (frame + Math.floor(now / 1000 * s.fps)) % frames;
    }
    // its sheet is being opened: as it was drawn last
    let cell = this.sheets.cell(s.label, s.dir, frame) ?? t.cell, over = s.over;
    if (!cell) return;
    t.cell = cell;
    // the stock drawn with its building, or the building with its parts apart: in the place of its picture
    const full = over?.find((o) => this.sheets.whole(o.label)), filled = full && this.sheets.cell(full.label, s.dir);
    if (filled) cell = filled, over = over!.filter((o) => o !== full);
    else if (s.moves) {
      const anim = this.sheets.anim(s.label), base = anim && this.sheets.cell(anim.base, s.dir);
      if (base) {
        this.steps(now, s.moves);
        cell = base, over = [{ label: `${anim.part}_${Math.floor(now / 1000 * s.moves) % anim.frames}`, dx: 0, dy: 0 }, ...over ?? []];
      }
    }
    if (s.tint) cell = this.tints.of(cell, s.tint);
    const z = this.level = this.groundLevel(x, y, s.w, s.h) + liftAt(t, now);
    this.faint = (s.alpha ?? 1) <= 0.5;
    if (this.trail && s.w === 1 && s.h === 1 && !liftAt(t, now)) this.trail.walk(s.id, x + 0.5, y + 0.5, z, now);
    const sx = screen.x(x, y), sy = screen.y(x, y, z), first = this.count, patch = this.patches.push(NOWHERE) - 1;
    if (s.id === this.who) this.feet = { x: x + 0.5, y: y + 0.5, z };
    if (s.label.startsWith("fx_")) this.hot(s.label, sx, sy - (s.w + s.h) / 2 * SY * screen.zoom, screen.zoom);
    const alpha = (s.alpha ?? 1) * this.fade(t, cell, x, y, z, player, dt);
    if (!this.art && screen.w * screen.h < SMALL && (x % 1 || y % 1)) this.snap = [Math.round(sx) - sx, Math.round(sy) - sy];
    // who walks by a raised deck goes under its beam, with all he carries
    const walks = this.roofs?.size && s.w === 1 && s.h === 1 && s.behind === undefined && s.depth === undefined && !s.roof && (s.move || x % 1 || y % 1) && liftAt(t, now) < 1;
    const deep = walks ? this.roofs!.depth(x, y) : x + y, under = deep > x + y;
    if (s.outline) {
      const line = this.tints.of(cell, s.outline, 1), wide = s.outlineWidth ?? OUTLINE, px = Math.max(wide / OUTLINE, wide * screen.zoom);
      for (const [dx, dy] of s.outlineWidth ? ROUND : SIDES) this.picture(screen, line, sx + dx * px, sy + dy * px, s.w, s.h, deep + 0.02, alpha, true);
    }
    const far = s.behind ?? 0, shown = this.picture(screen, cell, sx, sy, s.w, s.h, s.depth ?? deep + far, alpha, true);
    if (shown) {
      for (let i = 0; i < s.w; i++) this.hillsBefore(screen, Math.round(x) + i, Math.round(y), z, patch);
      for (let j = 1; j < s.h; j++) this.hillsBefore(screen, Math.round(x), Math.round(y) + j, z, patch);
    }
    for (const part of over ?? []) {
      const seen = part.glow ? alpha * night : alpha;
      // not every building has something that shines
      if (seen < 0.02 || (part.glow && !this.sheets.has(part.label))) continue;
      const top = this.sheets.cell(part.label, part.dir ?? s.dir, part.frame ?? 0);
      if (!top) continue;
      // a part of the whole building (its stock, its lit windows) is cut in strips like it
      const whole = !part.dx && !part.dy, depth = (under ? deep : whole ? x + y : stripDepth(x, y, stripAt(s.w, s.h, part.dx / SX))) + far - 0.02;
      if (part.glow) this.glow(screen, top, sx, sy, s.w, s.h, seen);
      this.picture(screen, top, sx + part.dx * screen.zoom, sy + part.dy * screen.zoom, s.w, s.h, depth, seen, whole);
    }
    this.snap = [0, 0];
    if (shown && this.ground.far) {
      this.patches[patch] = this.patchSince(first);
      this.plantsBefore(Math.round(x), Math.round(y), s.w, s.h, patch);
    }
  }

  /** Pictures one after another (the sails of a windmill); the first one, still, until all are there. */
  private cycle(screen: SceneScreen, s: SceneSprite, x: number, y: number, now: number): void {
    const cells = s.cycle!.map((l) => l ? this.sheets.cell(l, s.dir) : undefined), all = !cells.includes(null);
    if (s.fps && all) this.steps(now, s.fps);
    const cell = cells[s.fps && all ? Math.floor(now / 1000 * s.fps) % cells.length : 0];
    const z = this.groundLevel(x, y, s.w, s.h) + (s.lift ?? 0), far = s.dir === "NW" || s.dir === "SW" ? 0.1 : -0.1;
    if (cell) this.picture(screen, cell, screen.x(x, y), screen.y(x, y, z), s.w, s.h, x + y + far, s.alpha ?? 1, false);
  }

  /** An animation of `fps` steps a second: the next picture is wanted at its next step, not before. */
  private steps(now: number, fps: number): void {
    this.wakeAt = Math.min(this.wakeAt, (Math.floor(now / 1000 * fps) + 1) * 1000 / fps);
  }

  /** `x`, `y`: the foot of the flame or of the smoke. */
  private hot(label: string, x: number, y: number, zoom: number): void {
    if (label.startsWith("fx_fire")) this.heats.push(x, y - 10 * zoom, 15 * zoom, 1);
    else if (label.startsWith("fx_smoke")) this.heats.push(x, y, 10 * zoom, 0.7);
  }

  private glow(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, alpha: number): void {
    const [ax, ay] = cellAnchor(cell.shape, w, h), q = screen.zoom / SHEET_SCALE;
    this.glows.push({ cell, x: x + (cell.box.x0 - ax) * q, y: y + (cell.box.y0 - ay) * q, q, alpha });
  }

  private ghost(screen: SceneScreen, g: Extract<SceneMark, { shape: "ghost" }>): void {
    let cell = this.sheets.cell(g.label, g.dir, g.frame ?? 0);
    if (!cell) return;
    if (!g.ok) cell = this.tints.of(cell, "#ff3020");
    const z = this.groundLevel(g.x, g.y, g.w, g.h);
    this.level = null;
    this.picture(screen, cell, screen.x(g.x, g.y), screen.y(g.x, g.y, z) - (g.up ?? 0) * screen.zoom, g.w, g.h, g.x + g.y, 0.75, true);
  }

  /** A building that grows, or the ground marked for it: its pictures and its smoke, each at its depth. */
  private growth(screen: SceneScreen, m: Extract<SceneMark, { shape: "growth" | "site" }>, now: number): void {
    // each on the level of its tile, as the land holds them once built
    const at = (x: number, y: number) => this.land.level(Math.round(x), Math.round(y)), shown = this.growths.pieces(m, now, (b) => screen.sees(b.x - 1, b.y - 1, b.w + 2, b.h + 2, 40, 20));
    if (!shown) return;
    if (shown.moving) this.moving = true;
    // far away the land holds its plants and walls in pictures: those before a tile that changes are drawn again
    if (this.ground.far) {
      const up = shown.pieces.reduce((most, p) => p.kind === "picture" ? Math.max(most, p.up) : most, 0) + GROWTH_UP;
      for (const t of shown.plan?.turns ?? []) {
        const x = screen.x(t.x, t.y), y = screen.y(t.x, t.y, at(t.x, t.y)), q = screen.zoom;
        const patch = this.patches.push({ l: Math.floor(x - GROWTH_SIDE * q), t: Math.floor(y - up * q), r: Math.ceil(x + GROWTH_SIDE * q), b: Math.ceil(y + GROWTH_LOW * q) }) - 1;
        this.plantsBefore(t.x, t.y, 1, 1, patch);
      }
    }
    for (const p of shown.pieces) {
      // a cloud or a post stands in its tile, a picture at its corner
      const z = p.kind === "picture" ? at(p.x, p.y) : this.land.level(Math.floor(p.x), Math.floor(p.y));
      const x = screen.x(p.x, p.y), y = screen.y(p.x, p.y, z);
      if (p.kind === "picture") {
        const cell = this.sheets.named(p.key);
        if (cell) this.part(screen, cell, x, y - p.up * screen.zoom, p);
        continue;
      }
      // too small to be seen
      if (p.look === "chip" && this.sight(screen) < 0.4) continue;
      const j = this.next(depthOf(p), 1);
      j.shape = p, j.dx = x, j.dy = y;
    }
  }

  /** A picture of a growth: a slice of it, squashed about the middle of its foot (as `drawFrame` of the effect). */
  private part(screen: SceneScreen, cell: Cell, x: number, y: number, p: GrowPicture): void {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell, [ax, ay] = cellAnchor(cell.shape, 1, 1);
    const tall = p.tall ?? 1, wide = tall === 1 ? 1 : 1 / Math.sqrt(Math.max(0.55, tall)), foot = y - SY * screen.zoom, high = box.y1 - box.y0;
    const a = box.y1 - high * (p.to ?? 1), b = box.y1 - high * (p.from ?? 0), row = (r: number) => foot + (y + (r - ay) * q - foot) * tall;
    const left = x + (box.x0 - ax) * q * wide, right = x + (box.x1 - ax) * q * wide, top = row(a), bottom = row(b);
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h || b <= a) return;
    this.job(cell, box.x0, box.x1, left, right, top, bottom, p.x + p.y, p.alpha);
    if (a === box.y0 && b === box.y1) return;
    const j = this.jobs[this.count - 1], k = j.sh / high;
    j.sy += (a - box.y0) * k, j.sh = (b - a) * k;
  }

  /** A single tile follows the slope; a large footprint stands on the level of its middle. */
  groundLevel(x: number, y: number, w: number, h: number): number {
    return w <= 1 && h <= 1 ? this.land.levelAt(x, y) : this.land.level(Math.floor(x + w / 2), Math.floor(y + h / 2));
  }

  /** Alpha of a building in front of the player: its picture covers his body. */
  /** Does this picture hide the player's body? `z`: the level it stands on. */
  private covers(cell: Cell, x: number, y: number, z: number, w: number, h: number, player: PlayerSpot): boolean {
    if (!isBehind({ ...player, w: 1, h: 1 }, { x, y, w, h })) return false;
    const [ax, ay] = cellAnchor(cell.shape, w, h), pz = this.land.levelAt(player.x, player.y);
    // the middle of the player's body, in sheet px of the picture's cell
    const px = ax + ((player.x - player.y) - (x - y)) * SX * SHEET_SCALE;
    const py = ay - (((player.x + player.y) - (x + y)) * SY + (pz - z) * LEVEL_PX + 30) * SHEET_SCALE;
    return px > cell.box.x0 && px < cell.box.x1 && py > cell.box.y0 && py < cell.box.y1;
  }

  private fade(t: SceneThingState, cell: Cell, x: number, y: number, z: number, player: PlayerSpot | undefined, dt: number): number {
    const s = t.s;
    const hides = !!player && (s.fades ?? s.w * s.h > 1) && this.covers(cell, x, y, z, s.w, s.h, player);
    const goal = hides ? FADED : 1, step = FADE_SPEED * dt * (1 - FADED);
    if (t.fade !== goal) {
      t.fade = Math.abs(goal - t.fade) <= step ? goal : t.fade + Math.sign(goal - t.fade) * step;
      this.moving = true;
    }
    return t.fade;
  }

  /** Pixel art: every picture on whole px. */
  art = false;
  /** Px the sprite being drawn is moved by. In a small picture who walks goes by whole px, or his px would melt into one another a little more, a little less, at each step. */
  private snap: [number, number] = [0, 0];
  /** The thing of the land being drawn. */
  private thing: LandThing | null = null;

  /** The zoom as the eye sees it, for what is left out when small: in pixel art the buffer's does not tell. */
  private sight(screen: SceneScreen): number {
    return this.art ? screen.view.zoom : screen.zoom;
  }

  /** Queues a picture, in strips when `cut` and its footprint is larger than a tile. False when off the screen. */
  private picture(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, depth: number, alpha: number, cut: boolean): boolean {
    if (this.half > 1) cell = this.halfOf(cell);
    const q = screen.zoom / SHEET_SCALE, { box } = cell;
    const [ax, ay] = cellAnchor(cell.shape, w, h), X = x, Y = y;
    x += this.snap[0], y += this.snap[1];
    if (this.art) {
      // the whole picture moves to a whole px: its px stay those of the canvas, its strips are cut between them
      const l = x + (box.x0 - ax) * q, t = y + (box.y0 - ay) * q;
      x += Math.round(l) - l, y += Math.round(t) - t;
    }
    const left = x + (box.x0 - ax) * q, top = y + (box.y0 - ay) * q, right = x + (box.x1 - ax) * q, bottom = y + (box.y1 - ay) * q;
    // before what is out of the picture is left: its shadow may come in
    const stand = this.standOf(screen, cell, x, y, w, h, alpha, X, Y);
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h) return false;
    this.stand = stand;
    if (!cut || (w <= 1 && h <= 1)) {
      this.job(cell, box.x0, box.x1, left, right, top, bottom, depth, alpha);
      this.stand = null;
      return true;
    }
    const first = firstStrip(h), last = lastStrip(w), half = SX * screen.zoom;
    let from = left;
    for (let i = first; i <= last; i++) {
      // whole px between two strips, or a light line would show
      const to = i === last ? right : Math.min(right, Math.round(x + (i + 1) * half));
      if (to <= from) continue;
      const a = ax + (from - x) / q, b = ax + (to - x) / q;
      if (to > 0 && from < screen.w) this.job(cell, a, b, from, to, top, bottom, depth + stripDepth(0, 0, i), alpha);
      from = to;
    }
    this.stand = null;
    return true;
  }

  /** What the lamps see of a picture: nothing by day, nor of one seen through. */
  /** What is seen through (before the player, behind a hill) keeps its shadow, or it would go and come as one walks. */
  private standOf(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, alpha: number, X = x, Y = y): Stand | null {
    const stand = this.lit && this.level !== null && !this.faint ? this.lit.stand(screen, cell, x, y, w, h, this.level, X, Y, this.thing) : null;
    return alpha > 0.5 ? stand : null;
  }

  private job(cell: Cell, a: number, b: number, left: number, right: number, top: number, bottom: number, depth: number, alpha: number, rank = 1): void {
    const j = this.next(depth, rank), slot = cell.shared ? null : this.atlas.slot(cell), s = cell.scale ?? 1, k = slot ? slot.level : s;
    j.image = slot ? slot.canvas : cell.image;
    j.sx = slot ? slot.x + (a - cell.box.x0) * k : (cell.sx + a) * s;
    j.sy = slot ? slot.y : (cell.sy + cell.box.y0) * s;
    j.sw = (b - a) * k;
    j.sh = (cell.box.y1 - cell.box.y0) * k;
    j.dx = left;
    j.dy = top;
    j.dw = right - left;
    j.dh = bottom - top;
    if (this.art) {
      j.dx = Math.round(left), j.dy = Math.round(top);
      j.dw = Math.round(right) - j.dx, j.dh = Math.round(bottom) - j.dy;
    }
    j.alpha = alpha;
  }

  /** The hills in front of a thing standing on tile (x, y) at level z. */
  private hillsBefore(screen: SceneScreen, x: number, y: number, z: number, patch: number): void {
    if (this.sight(screen) < HILL_ZOOM) return;
    for (const key of this.hillsOf(x, y, z) ?? []) {
      // what stands on it is in the picture of the land: it comes back over it
      if (this.ground.far) mark(this.before, key, patch);
      if (mark(this.hillsNow, key, patch)) continue;
      const hx = Math.floor(key / 0x100000) - 0x80000, hy = key % 0x100000 - 0x80000;
      const j = this.next(hx + hy, 0);
      j.image = null;
      j.dx = hx;
      j.dy = hy;
    }
  }

  /** Tiles nearer than (x, y) that rise over its ground enough to hide something, and those that hide them in turn. */
  private hillsOf(x: number, y: number, z: number): number[] | null {
    const own = tileKey(x, y), known = this.hills.get(own);
    if (known !== undefined) return known;
    const found = new Set<number>(), todo: [number, number, number][] = [[x, y, z]], { misses } = this.land;
    for (let next = todo.pop(); next; next = todo.pop()) {
      const [tx, ty, tz] = next;
      for (let a = 0; a <= HILL_REACH; a++) {
        for (let b = Math.max(0, a - 1); b <= a + 1; b++) {
          if (a + b === 0) continue;
          const key = tileKey(tx - a, ty - b), hz = this.land.level(tx - a, ty - b), rise = hz - tz;
          if (rise < this.rise || rise * LEVEL_PX <= (a + b - 2) * SY || found.has(key)) continue;
          found.add(key);
          todo.push([tx - a, ty - b, hz]);
        }
      }
    }
    const tiles = found.size ? [...found] : null;
    // some of the land is still to come: looked for again
    if (this.land.misses === misses) this.hills.set(own, tiles);
    return tiles;
  }

  // ---------- drawing ----------

  /** The next free job, sorted by depth (large first); in one tile the ground (rank 0) comes before what stands on it. */
  private next(depth: number, rank: number): Job {
    const i = this.count++;
    if (i >= this.order.length) {
      const more = new Float64Array(this.order.length * 2);
      more.set(this.order);
      this.order = more;
    }
    // an integer: the depth in 1/64 tile, the rank, the number of the job
    this.order[i] = ((0x400000 - Math.round(depth * 64)) * 2 + rank) * 0x100000 + i;
    const job = this.jobs[i] ??= { image: null, sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: 0, dh: 0, alpha: 1, wire: null, shape: null, stand: null, held: false };
    job.stand = this.stand;
    job.wire = job.shape = null;
    job.held = false;
    return job;
  }

  /** A hill over the sprites behind it, and over nothing else of the picture of the land. */
  private hillInside(ctx: Ctx, screen: SceneScreen, x: number, y: number): void {
    ctx.save();
    ctx.beginPath();
    for (const i of this.hillsNow.get(tileKey(x, y)) ?? []) {
      const { l, t, r, b } = this.patches[i];
      ctx.rect(l, t, r - l, b - t);
    }
    ctx.clip();
    this.ground.paintOver(ctx, screen, x, y);
    ctx.restore();
  }

  /**
   * `apart`: on a canvas that holds only what stands, laid later on the picture of the land. The hills and the held plants
   * before a sprite are in that picture already: they take away what they hide of it. Painted again they would be things
   * too, a rectangle without shadow nor grass that follows the walker.
   */
  private paint(ctx: Ctx, screen: SceneScreen, apart = false): void {
    let out = false;
    const hides = (on: boolean) => {
      if (on !== out) ctx.globalCompositeOperation = (out = on) ? "destination-out" : "source-over";
    };
    const order = this.order.subarray(0, this.count).sort();
    let alpha = 1;
    for (let i = 0; i < order.length; i++) {
      const j = this.jobs[order[i] % 0x100000];
      hides(apart && !j.wire && !j.shape && (!j.image || j.held));
      if (j.wire) {
        if (alpha !== 1) ctx.globalAlpha = alpha = 1;
        paintWire(ctx, screen, this.land, j.wire);
        continue;
      }
      if (j.shape) {
        if (alpha !== 1) ctx.globalAlpha = alpha = 1;
        drawShape(ctx, j.shape, j.dx, j.dy, screen.zoom);
        continue;
      }
      if (!j.image) {
        // a hill in front of what must stay in sight is seen through
        const hill = this.veil.alpha(j.dx, j.dy) < 1 ? HILL_SEEN_THROUGH : 1;
        if (alpha !== hill) ctx.globalAlpha = alpha = hill;
        if (this.ground.far) this.hillInside(ctx, screen, j.dx, j.dy);
        else this.ground.paintOver(ctx, screen, j.dx, j.dy);
        continue;
      }
      // nothing of it is in a patch
      if (j.dw === 0) continue;
      if (j.alpha !== alpha) ctx.globalAlpha = alpha = j.alpha;
      ctx.drawImage(j.image, j.sx, j.sy, j.sw, j.sh, j.dx, j.dy, j.dw, j.dh);
      if (j.stand && this.dark) this.lit?.lay(j.stand, screen.zoom, j.dx, j.dy, j.dw, j.dh);
    }
    hides(false);
    ctx.globalAlpha = 1;
    this.drawn = this.count;
  }
}

