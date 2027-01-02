/**
 * Everything that stands on the land, far to near: the land's plants, the sprites of the scene (cut in strips,
 * @iso-engine/iso/depth.ts), and the hills in front of them, painted again over what they hide.
 */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { stripAt, stripDepth } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { MarkGhost, SceneMood, SceneSprite } from "@iso-game/protocol/scene.ts";
import { dirAt, isMoving, liftAt, placeAt } from "@iso-game/protocol/sceneMotion.ts";
import type { Atlas } from "./sheets/atlas.ts";
import type { Slip } from "./camera/slip.ts";
import { SMALL } from "./effects/pass.ts";
import type { Trail } from "./effects/trail.ts";
import type { GroundPictures } from "./ground/groundPictures.ts";
import { footDot } from "./life/footDot.ts";
import { Growing } from "./life/growing.ts";
import type { Growths } from "./life/growths.ts";
import type { Hearth } from "./life/sparks.ts";
import { landing } from "./light/cover.ts";
import { smokeLean } from "./life/wind.ts";
import { HeldLight } from "./light/heldLight.ts";
import { Hills } from "./light/hills.ts";
import { Jobs } from "./jobs.ts";
import type { SceneLand } from "./ground/land.ts";
import { LandThings } from "./ground/landThings.ts";
import type { LightFaces, Tops } from "./light/lightFaces.ts";
import { Mend } from "./ground/mend.ts";
import type { Patch } from "./ground/patches.ts";
import { groundLevel, Pictures } from "./sheets/pictures.ts";
import type { Roofs } from "./light/roofs.ts";
import type { SceneList, SceneThingState } from "./sceneList.ts";
import type { SceneScreen } from "./camera/screen.ts";
import { SeeThrough } from "./light/seeThrough.ts";
import type { Cell, SceneSheets } from "./sheets/sheets.ts";
import { Tints } from "./sheets/tints.ts";
import { Veil } from "./light/veil.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** A sprite that is not on the screen. */
const NOWHERE: Patch = { l: 0, t: 0, r: 0, b: 0 };
/** The smoke is cut in so many flat bands, each pushed further by the wind than the one under it. */
const BANDS = 8;
/** Px of the line round a sprite at zoom 1, and where its shape is drawn (the corners too, for a wider line). */
const OUTLINE = 1.1, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, ROUND = [...SIDES, [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;

/** The things that stand still and must stay in sight. */
function* clearOf(list: SceneList) {
  for (const t of list.sprites.values()) if (t.s.clear && !t.s.move) yield t.s;
}

/** May a sprite be seen somewhere on its way? */
export function onWay(screen: SceneScreen, s: SceneSprite): boolean {
  let x = s.x, y = s.y, x1 = x, y1 = y;
  for (const p of s.move ? [s.move, ...s.move.then ?? []] : []) x = Math.min(x, p.x), y = Math.min(y, p.y), x1 = Math.max(x1, p.x), y1 = Math.max(y1, p.y);
  return screen.sees(x, y, x1 - x + s.w, y1 - y + s.h, 80, 40);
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
  private tints = new Tints();
  private veil = new Veil();
  private mend: Mend;
  private hills: Hills;
  private jobs: Jobs;
  private pictures: Pictures;
  private things: LandThings;
  private heldLight: HeldLight;
  private growing: Growing;
  readonly growths: Growths;
  readonly atlas: Atlas;
  /** The lit windows and fires of this picture: the night leaves them their light. */
  readonly glows: Glow[] = [];
  /** Where the player's feet are in this picture; null: nobody. */
  feet: { x: number; y: number; z: number } | null = null;
  /** The picture is made of large px, then slides by smaller ones: the player is laid apart. */
  slip: Slip | null = null;
  /** The fires and chimneys of this picture, four numbers each (effects/pass.ts, `heats`). */
  readonly heats: number[] = [];
  /** Where flames burn in this picture, and where sparks rise (the flames, the forges, the kitchens). */
  readonly flames: Hearth[] = [];
  readonly hearths: Hearth[] = [];
  /** The roof under each chimney's smoke, a level, as the map of the tops last told it. */
  private chimneys = new Map<string, number>();
  /** The wind the smoke leans in, as the trees'; 0: straight up. `stillAir`: it leans without moving. */
  wind = 0;
  stillAir = false;
  /** Once the light masks are there: what the lamps light, made with the pictures of the night. */
  faces: LightFaces | null = null;
  /** Px of the scene for one of `faces`. */
  facePx = 2;
  /** The sun throws shadows in this picture: what stands is laid on the map of the tops by day too. */
  sun = false;
  /** Something flies or falls in this picture: what stands must be on the map to hide it. */
  air = false;
  /** Where the walkers leave their steps in this picture; null: nowhere. */
  trail: Trail | null = null;
  private through = new SeeThrough();
  private dark = false;
  private who: string | undefined;
  private roofs: Roofs | undefined;
  /** Something moves by itself: the next frame is not the same. */
  moving = false;
  /** When a picture that stands still shows its next step (ms); Infinity: never. */
  wakeAt = Infinity;

  constructor(private land: SceneLand, private ground: GroundPictures, private sheets: SceneSheets) {
    this.mend = new Mend(land);
    this.hills = new Hills(land, ground, this.veil, this.mend);
    this.jobs = new Jobs(land, this.hills);
    this.pictures = new Pictures(this.jobs, sheets);
    this.things = new LandThings(land, ground, sheets, this.jobs, this.pictures, this.hills, this.mend, this.veil);
    this.heldLight = new HeldLight(land, ground, sheets);
    this.growing = new Growing(land, ground, sheets, this.jobs, this.pictures, this.mend, this.tints);
    this.growths = this.growing.growths;
    this.atlas = this.pictures.atlas;
  }

  /** Pixel art: every picture on whole px. */
  get art(): boolean {
    return this.pictures.art;
  }

  set art(art: boolean) {
    this.pictures.art = art;
  }

  /** The picture is made of large px: every picture on whole px. */
  set whole(whole: boolean) {
    this.pictures.whole = whole;
  }

  /** What stands in this picture, for what flies or falls; null: not known. */
  get tops(): Tops | null {
    return this.air ? this.faces?.picture.tops ?? null : null;
  }

  /** Jobs of the last picture painted. */
  get drawn(): number {
    return this.jobs.drawn;
  }

  /** The level of a tile changed. */
  shapeChanged(): void {
    this.faces?.landChanged();
    this.hills.clear();
  }

  draw(ctx: Ctx, screen: SceneScreen, list: SceneList, player: string | undefined, now: number, dt: number, hide?: string, apart = false, lights: SceneMood["lights"] = list.mood.lights, beams: SceneMood["lights"] = []): void {
    this.jobs.clear();
    this.moving = false;
    this.wakeAt = Infinity;
    this.glows.length = this.heats.length = this.flames.length = this.hearths.length = 0;
    this.feet = null;
    if (this.slip) this.slip.body = null;
    this.who = player;
    this.roofs = list.roofs;
    this.dark = list.mood.night > 0.01;
    // before the map of the last picture is laid anew
    this.underSmoke(list);
    const lit = this.pictures.lit = this.dark || this.sun || this.air ? this.faces : null;
    // by day it is the crown of a tree that hides, not its trunk
    if (lit) lit.sun = this.sun || !this.dark, lit.day = !this.dark;
    lit?.begin(screen, this.facePx);
    this.mend.clear();
    this.pictures.begin(screen, now);
    this.hills.begin(this.pictures.sight(screen));
    const inSight: MarkGhost[] = [];
    for (const m of list.marks.values()) if (m.shape === "ghost") inSight.push(m);
    this.veil.begin(clearOf(list), inSight);
    this.things.queue(screen);
    if ((this.sun || this.air) && lit && this.ground.far) this.heldLight.sunlight(screen, lit);
    if (this.dark && lit && this.ground.far) this.heldLight.lamplight(screen, lit, lights, beams);
    for (const t of list.sprites.values()) if (t.s.id !== hide) this.sprite(screen, t, list.mood.night, now);
    this.growths.begin();
    for (const m of list.marks.values()) {
      if (m.shape === "ghost") this.growing.ghost(screen, m);
      else if (m.shape === "growth" || m.shape === "site") {
        if (this.growing.growth(screen, m, now)) this.moving = true;
      } else if (m.shape === "wire") this.jobs.next((m.from[0] + m.from[1] + m.to[0] + m.to[1]) / 2 - (m.over ?? 0), 1).wire = m;
    }
    this.things.again(screen);
    this.through.begin(screen, this.feet, dt);
    this.jobs.paint(ctx, screen, apart, this.dark ? lit : null, this.through);
    if (this.through.moving) this.moving = true;
  }

  /** One sprite by itself, nothing of the land with it (after `draw`, whose picture it belongs to). */
  alone(ctx: Ctx, screen: SceneScreen, t: SceneThingState, night: number, now: number): void {
    this.pictures.lit = null;
    this.jobs.clear();
    this.sprite(screen, t, night, now);
    // the hills queued with it are left out
    this.jobs.dropHills();
    this.jobs.paint(ctx, screen);
  }

  /** The plants held in the pictures of the land, alone (after `draw`): their shape, for the effects. `part`: only those that touch this part of the canvas. */
  plants(ctx: Ctx, screen: SceneScreen, part?: Patch): void {
    this.things.alone(ctx, screen, part);
  }

  /** The same `plants`, `less` times smaller, from pictures kept beside those of the land. */
  plantsHeld(ctx: Ctx, screen: SceneScreen, less: number): void {
    this.things.held(ctx, screen, less);
  }

  private sprite(screen: SceneScreen, t: SceneThingState, night: number, now: number): void {
    const dir = dirAt(t, now), s = dir === t.s.dir ? t.s : { ...t.s, dir }, pictures = this.pictures;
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
    // chimney smoke comes out on top of the roof
    const z = pictures.level = Math.max(this.groundLevel(x, y, s.w, s.h) + liftAt(t, now), this.chimneys.get(s.id) ?? -Infinity);
    pictures.faint = (s.alpha ?? 1) <= 0.5;
    if (this.trail && s.w === 1 && s.h === 1 && !liftAt(t, now)) this.trail.walk(s.id, x + 0.5, y + 0.5, z, now);
    const sx = screen.x(x, y), sy = screen.y(x, y, z), first = this.jobs.count, patch = this.mend.patches.push(NOWHERE) - 1;
    if (s.id === this.who) this.feet = { x: x + 0.5, y: y + 0.5, z };
    if (s.label.startsWith("fx_")) this.hot(s.label, sx, sy - (s.w + s.h) / 2 * SY * screen.zoom, screen.zoom);
    const alpha = s.alpha ?? 1;
    if (s.label === "fx_fire") {
      const flame = { x: x + s.w / 2, y: y + s.h / 2, z: z + 0.5 };
      this.flames.push(flame), this.hearths.push(flame);
    } else if (s.id.endsWith("-fire") && s.label === "fx_smoke") this.hearths.push({ x: x + s.w / 2, y: y + s.h / 2, z });
    if (!pictures.art && screen.w * screen.h < SMALL && (x % 1 || y % 1)) pictures.snapX = Math.round(sx) - sx, pictures.snapY = Math.round(sy) - sy;
    const mine = s.id === this.who && this.slip;
    if (mine) pictures.snapX = Math.round(sx) - sx, pictures.snapY = Math.round(sy) - sy;
    // who walks by a raised deck goes under its beam, with all he carries
    const walks = this.roofs?.size && s.w === 1 && s.h === 1 && s.behind === undefined && s.depth === undefined && !s.roof && (s.move || x % 1 || y % 1) && liftAt(t, now) < 1;
    const deep = walks ? this.roofs!.depth(x, y) : x + y, under = deep > x + y;
    if (s.outline) {
      const line = this.tints.of(cell, s.outline, 1), wide = s.outlineWidth ?? OUTLINE, px = Math.max(wide / OUTLINE, wide * screen.zoom);
      for (const [dx, dy] of s.outlineWidth ? ROUND : SIDES) pictures.picture(screen, line, sx + dx * px, sy + dy * px, s.w, s.h, deep + 0.02, alpha, true);
    }
    const far = s.behind ?? 0;
    // under the body: queued before it, at its depth
    if (s.dot) {
      const lit = footDot(this.jobs.next(s.depth ?? deep + far, 1), s.dot, sx, sy - (s.w + s.h) / 2 * SY * screen.zoom, screen.zoom, alpha, night);
      if (lit.alpha > 0.01) this.glows.push(lit);
    }
    const shown = pictures.picture(screen, cell, sx, sy, s.w, s.h, s.depth ?? deep + far, alpha, true);
    if (shown && this.wind && s.label === "fx_smoke") this.lean(screen, x, y, s.depth ?? deep + far, now);
    if (shown) {
      // drawn before the whole building (`behind` under 0): only what stands before its front corner comes back over it
      if (far < 0) {
        const fx = Math.floor(x + far / 2), fy = Math.floor(y + far / 2);
        this.hills.queueBefore(this.jobs, fx, fy, z, patch);
      }
      else {
        for (let i = 0; i < s.w; i++) this.hills.queueBefore(this.jobs, Math.round(x) + i, Math.round(y), z, patch);
        for (let j = 1; j < s.h; j++) this.hills.queueBefore(this.jobs, Math.round(x), Math.round(y) + j, z, patch);
      }
    }
    for (const part of over ?? []) {
      const seen = part.glow ? alpha * night : alpha;
      // not every building has something that shines
      if (seen < 0.02 || (part.glow && !this.sheets.has(part.label))) continue;
      const plain = this.sheets.cell(part.label, part.dir ?? s.dir, part.frame ?? 0), top = plain && part.tint ? this.tints.of(plain, part.tint) : plain;
      if (!top) continue;
      // a part of the whole building (its stock, its lit windows) is cut in strips like it
      const whole = !part.dx && !part.dy, depth = (under ? deep : whole ? x + y : stripDepth(x, y, stripAt(s.w, s.h, part.dx / SX))) + far - 0.02;
      if (part.glow) this.glow(screen, top, sx, sy, s.w, s.h, seen);
      pictures.picture(screen, top, sx + part.dx * screen.zoom, sy + part.dy * screen.zoom, s.w, s.h, depth, seen, whole);
    }
    if (s.id === this.who && shown) this.jobs.isWho(first, (patch) => mine ? mine.begin(patch, -pictures.snapX, -pictures.snapY) : null);
    pictures.snapX = pictures.snapY = 0;
    if (shown && this.ground.far) {
      this.mend.patches[patch] = this.jobs.patchSince(first);
      const front = far < 0 ? far / 2 : 0;
      this.mend.plantsBefore(Math.round(x + front), Math.round(y + front), s.w, s.h, patch, this.ground.highest);
    }
  }

  private underSmoke(list: SceneList): void {
    for (const { s } of list.sprites.values()) {
      if (s.label !== "fx_smoke" || (s.behind ?? 0) >= 0) continue;
      const roof = landing(this.faces?.picture.tops ?? null, s.x + 0.5, s.y + 0.5);
      if (roof !== null) this.chimneys.set(s.id, roof);
    }
  }

  /** The smoke queued last is cut in bands, pushed aside by the gust the higher they are: whole px in a small picture. */
  private lean(screen: SceneScreen, x: number, y: number, depth: number, now: number): void {
    const job = this.jobs.last(), { image, sx, sy, sw, sh, dx, dy, dw, dh, alpha } = job, t = now / 1000 % 5000;
    let from = 0, band = 0;
    for (let i = 0; i < BANDS; i++) {
      const to = i === BANDS - 1 ? dh : Math.round(dh * (i + 1) / BANDS);
      if (to <= from) continue;
      const j = band++ ? this.jobs.next(depth, 1) : job, push = smokeLean(x, y, 1 - (from + to) / 2 / dh, t, this.wind, this.stillAir) * screen.zoom;
      j.image = image, j.alpha = alpha, j.stand = null;
      j.sx = sx, j.sy = sy + sh * from / dh, j.sw = sw, j.sh = sh * (to - from) / dh;
      j.dx = dx + (this.pictures.whole || this.pictures.art ? Math.round(push) : push), j.dy = dy + from, j.dw = dw, j.dh = to - from;
      from = to;
    }
  }

  /** Pictures one after another (the sails of a windmill); the first one, still, until all are there. */
  private cycle(screen: SceneScreen, s: SceneSprite, x: number, y: number, now: number): void {
    const cells = s.cycle!.map((l) => l ? this.sheets.cell(l, s.dir) : undefined), all = !cells.includes(null);
    if (s.fps && all) this.steps(now, s.fps);
    const cell = cells[s.fps && all ? Math.floor(now / 1000 * s.fps) % cells.length : 0];
    const z = this.groundLevel(x, y, s.w, s.h) + (s.lift ?? 0), far = s.dir === "NW" || s.dir === "SW" ? 0.1 : -0.1;
    this.pictures.level = z, this.pictures.faint = (s.alpha ?? 1) <= 0.5;
    if (cell) this.pictures.picture(screen, cell, screen.x(x, y), screen.y(x, y, z), s.w, s.h, x + y + far, s.alpha ?? 1, false);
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

  groundLevel(x: number, y: number, w: number, h: number): number {
    return groundLevel(this.land, x, y, w, h);
  }
}
