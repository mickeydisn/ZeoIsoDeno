/**
 * Everything that stands on the land, far to near: the land's plants, the sprites of the scene (cut in strips,
 * @iso-engine/iso/depth.ts), and the hills in front of them, painted again over what they hide.
 */
import { paintWire } from "./wire.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { firstStrip, isBehind, lastStrip, stripAt, stripDepth } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneMark, MarkWire } from "@iso-game/protocol/scene.ts";
import { isMoving, liftAt, placeAt } from "@iso-game/protocol/sceneMotion.ts";
import { Atlas } from "./atlas.ts";
import type { GroundPictures } from "./groundPictures.ts";
import { LAND_SIDE, type LandThing, type SceneLand, tileKey } from "./land.ts";
import type { SceneList, SceneThingState } from "./sceneList.ts";
import type { SceneScreen } from "./screen.ts";
import { BEHIND_HILL, HILL_SEEN_THROUGH, Veil } from "./veil.ts";
import type { Cell, SceneSheets } from "./sheets.ts";
import { Tints } from "./tints.ts";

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
/** Alpha of a building with the player behind it, and how fast it comes (per second). */
const FADED = 0.4, FADE_SPEED = 5;

/** Px of the line round a sprite at zoom 1, and where its shape is drawn. */
const OUTLINE = 1.1, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The things that stand still and must stay in sight. */
function* clearOf(list: SceneList) {
  for (const t of list.sprites.values()) if (t.s.clear && !t.s.move) yield t.s;
}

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
  private hillsNow = new Set<number>();
  /** The least rise that counts at this zoom, by steps: the known hills are searched again when it changes. */
  private rise = HILL;
  private tints = new Tints();
  private veil = new Veil();
  readonly atlas = new Atlas();
  /** Far away: the tiles whose plants are drawn again, being in front of a sprite. */
  private before = new Set<number>();
  /** The lit windows and fires of this picture: the night leaves them their light. */
  readonly glows: Glow[] = [];
  /** Something moves by itself: the next frame is not the same. */
  moving = false;
  drawn = 0;

  constructor(private land: SceneLand, private ground: GroundPictures, private sheets: SceneSheets) {}

  /** The level of a tile changed. */
  shapeChanged(): void {
    this.hills.clear();
  }

  draw(ctx: Ctx, screen: SceneScreen, list: SceneList, player: string | undefined, now: number, dt: number, hide?: string): void {
    this.count = 0;
    this.moving = false;
    this.glows.length = 0;
    this.hillsNow.clear();
    this.before.clear();
    this.atlas.begin(screen.zoom / SHEET_SCALE, now);
    const rise = Math.max(HILL, Math.ceil(HILL_PX / (LEVEL_PX * screen.zoom) * 4) / 4);
    if (rise !== this.rise) this.rise = rise, this.hills.clear();
    const who = player ? list.sprites.get(player) : undefined;
    const spot = who && { ...placeAt(who, now) };
    const inSight = spot && who.s.clear ? [{ ...spot, w: 1, h: 1 }] : [];
    for (const m of list.marks.values()) if (m.shape === "ghost") inSight.push(m);
    this.veil.begin(clearOf(list), inSight);
    this.landThings(screen, spot);
    for (const t of list.sprites.values()) if (t.s.id !== hide) this.sprite(screen, t, spot, list.mood.night, now, dt);
    for (const m of list.marks.values()) {
      if (m.shape === "ghost") this.ghost(screen, m);
      else if (m.shape === "wire") this.next((m.from[0] + m.from[1] + m.to[0] + m.to[1]) / 2, 1).wire = m;
    }
    for (const key of this.before) this.thingsOf(screen, Math.floor(key / 0x100000) - 0x80000, key % 0x100000 - 0x80000, spot);
    this.paint(ctx, screen);
  }

  /** One sprite by itself, nothing of the land with it (after `draw`, whose picture it belongs to). */
  alone(ctx: Ctx, screen: SceneScreen, t: SceneThingState, night: number, now: number): void {
    this.count = 0;
    this.sprite(screen, t, undefined, night, now, 0);
    // the hills queued with it are left out
    const order = this.order.subarray(0, this.count);
    let n = 0;
    for (const o of order) if (this.jobs[o % 0x100000].image) order[n++] = o;
    this.count = n;
    this.paint(ctx, screen);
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

  private thingsOf(screen: SceneScreen, x: number, y: number, player: PlayerSpot | undefined): void {
    const cx = Math.floor(x / LAND_SIDE), cy = Math.floor(y / LAND_SIDE);
    // else drawn already with its square
    const things = this.ground.holds(cx, cy) ? this.land.square(cx, cy)?.things ?? [] : [];
    for (const t of things) if (Math.round(t.x) === x && Math.round(t.y) === y) this.landThing(screen, t, player);
  }

  /** Marks the tiles in front of a footprint whose plants may cover it. */
  private plantsBefore(x: number, y: number, w: number, h: number): void {
    for (let i = -PLANT_REACH; i < w; i++) {
      for (let j = -PLANT_REACH; j < h; j++) if ((i < 0 || j < 0) && i - j <= w + 1 && j - i <= h + 1) this.before.add(tileKey(x + i, y + j));
    }
  }

  private landThing(screen: SceneScreen, t: LandThing, player: PlayerSpot | undefined): void {
    const q = screen.zoom, x = screen.x(t.x, t.y), y = screen.y(t.x, t.y, t.z) - t.up * q;
    if (x < -100 * q || x > screen.w + 100 * q || y < -20 || y > screen.h + 170 * q) return;
    const cell = this.sheets.named(t.key);
    if (!cell) return;
    const tx = Math.round(t.x), ty = Math.round(t.y);
    if (t.full) {
      const alpha = player && this.covers(cell, t.x, t.y, t.z + t.up / LEVEL_PX, 1, 1, player) ? FADED : 1;
      this.picture(screen, cell, x, y, 1, 1, t.x + t.y, alpha, false);
      return;
    }
    // a plant behind a hill is not covered tile by tile (that cut its crown in two): it is faded as a whole
    const behind = q >= HILL_ZOOM && this.hillsOf(tx, ty, t.z) ? BEHIND_HILL : 1;
    this.picture(screen, cell, x, y, 1, 1, t.x + t.y, Math.min(behind, this.veil.alpha(tx, ty)), false);
  }

  private sprite(screen: SceneScreen, t: SceneThingState, player: PlayerSpot | undefined, night: number, now: number, dt: number): void {
    const s = t.s;
    if (isMoving(t, now)) this.moving = true;
    const { x, y } = placeAt(t, now);
    if (!screen.sees(x, y, s.w, s.h, 80, 40)) return;
    let frame = s.frame ?? 0;
    if (s.fps) {
      this.moving = true;
      frame = (frame + Math.floor(now / 1000 * s.fps)) % Math.max(1, this.sheets.frames(s.label));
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
        this.moving = true;
        cell = base, over = [{ label: `${anim.part}_${Math.floor(now / 1000 * s.moves) % anim.frames}`, dx: 0, dy: 0 }, ...over ?? []];
      }
    }
    if (s.tint) cell = this.tints.of(cell, s.tint);
    const z = this.groundLevel(x, y, s.w, s.h) + liftAt(t, now);
    const sx = screen.x(x, y), sy = screen.y(x, y, z);
    const alpha = (s.alpha ?? 1) * this.fade(t, cell, x, y, z, player, dt);
    if (s.outline) {
      const line = this.tints.of(cell, s.outline, 1), px = Math.max(1, OUTLINE * screen.zoom);
      for (const [dx, dy] of SIDES) this.picture(screen, line, sx + dx * px, sy + dy * px, s.w, s.h, x + y + 0.02, alpha, true);
    }
    const far = s.behind ?? 0;
    if (this.picture(screen, cell, sx, sy, s.w, s.h, x + y + far, alpha, true)) {
      if (this.ground.far) this.plantsBefore(Math.round(x), Math.round(y), s.w, s.h);
      for (let i = 0; i < s.w; i++) this.hillsBefore(screen, Math.round(x) + i, Math.round(y), z);
      for (let j = 1; j < s.h; j++) this.hillsBefore(screen, Math.round(x), Math.round(y) + j, z);
    }
    for (const part of over ?? []) {
      const shown = part.glow ? alpha * night : alpha;
      // not every building has something that shines
      if (shown < 0.02 || (part.glow && !this.sheets.has(part.label))) continue;
      const top = this.sheets.cell(part.label, part.dir ?? s.dir, part.frame ?? 0);
      if (!top) continue;
      // a part of the whole building (its stock, its lit windows) is cut in strips like it
      const whole = !part.dx && !part.dy, depth = (whole ? x + y : stripDepth(x, y, stripAt(s.w, s.h, part.dx / SX))) + far - 0.02;
      if (part.glow) this.glow(screen, top, sx, sy, s.w, s.h, shown);
      this.picture(screen, top, sx + part.dx * screen.zoom, sy + part.dy * screen.zoom, s.w, s.h, depth, shown, whole);
    }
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
    this.picture(screen, cell, screen.x(g.x, g.y), screen.y(g.x, g.y, z) - (g.up ?? 0) * screen.zoom, g.w, g.h, g.x + g.y, 0.75, true);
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

  /** Queues a picture, in strips when `cut` and its footprint is larger than a tile. False when off the screen. */
  private picture(screen: SceneScreen, cell: Cell, x: number, y: number, w: number, h: number, depth: number, alpha: number, cut: boolean): boolean {
    const q = screen.zoom / SHEET_SCALE, { box } = cell;
    const [ax, ay] = cellAnchor(cell.shape, w, h);
    const left = x + (box.x0 - ax) * q, top = y + (box.y0 - ay) * q, right = x + (box.x1 - ax) * q, bottom = y + (box.y1 - ay) * q;
    if (right <= 0 || left >= screen.w || bottom <= 0 || top >= screen.h) return false;
    if (!cut || (w <= 1 && h <= 1)) {
      this.job(cell, box.x0, box.x1, left, right, top, bottom, depth, alpha);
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
    return true;
  }

  private job(cell: Cell, a: number, b: number, left: number, right: number, top: number, bottom: number, depth: number, alpha: number): void {
    const j = this.next(depth, 1), slot = this.atlas.slot(cell), k = slot ? this.atlas.level : 1;
    j.image = slot ? slot.canvas : cell.image;
    j.sx = slot ? slot.x + (a - cell.box.x0) * k : cell.sx + a;
    j.sy = slot ? slot.y : cell.sy + cell.box.y0;
    j.sw = (b - a) * k;
    j.sh = (cell.box.y1 - cell.box.y0) * k;
    j.dx = left;
    j.dy = top;
    j.dw = right - left;
    j.dh = bottom - top;
    j.alpha = alpha;
  }

  /** The hills in front of a thing standing on tile (x, y) at level z. */
  private hillsBefore(screen: SceneScreen, x: number, y: number, z: number): void {
    if (screen.zoom < HILL_ZOOM) return;
    for (const key of this.hillsOf(x, y, z) ?? []) {
      if (this.hillsNow.has(key)) continue;
      this.hillsNow.add(key);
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
    const found = new Set<number>(), todo: [number, number, number][] = [[x, y, z]];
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
    this.hills.set(own, tiles);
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
    const job = this.jobs[i] ??= { image: null, sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: 0, dh: 0, alpha: 1, wire: null };
    job.wire = null;
    return job;
  }

  private paint(ctx: Ctx, screen: SceneScreen): void {
    const order = this.order.subarray(0, this.count).sort();
    let alpha = 1;
    for (let i = 0; i < order.length; i++) {
      const j = this.jobs[order[i] % 0x100000];
      if (j.wire) {
        if (alpha !== 1) ctx.globalAlpha = alpha = 1;
        paintWire(ctx, screen, this.land, j.wire);
        continue;
      }
      if (!j.image) {
        // a hill in front of what must stay in sight is seen through
        const hill = this.veil.alpha(j.dx, j.dy) < 1 ? HILL_SEEN_THROUGH : 1;
        if (alpha !== hill) ctx.globalAlpha = alpha = hill;
        this.ground.paintOver(ctx, screen, j.dx, j.dy);
        continue;
      }
      if (j.alpha !== alpha) ctx.globalAlpha = alpha = j.alpha;
      ctx.drawImage(j.image, j.sx, j.sy, j.sw, j.sh, j.dx, j.dy, j.dw, j.dh);
    }
    ctx.globalAlpha = 1;
    this.drawn = this.count;
  }
}

