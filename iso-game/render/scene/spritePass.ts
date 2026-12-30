/**
 * Everything that stands on the land, far to near: the land's plants, the sprites of the scene (cut in strips,
 * @iso-engine/iso/depth.ts), and the hills in front of them, painted again over what they hide.
 */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { stripAt, stripDepth } from "@iso-engine/iso/depth.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { SceneMood, SceneSprite } from "@iso-game/protocol/scene.ts";
import { isMoving, liftAt, placeAt } from "@iso-game/protocol/sceneMotion.ts";
import type { Atlas } from "./sheets/atlas.ts";
import type { Slip } from "./camera/slip.ts";
import { SMALL } from "./effects/pass.ts";
import type { Trail } from "./effects/trail.ts";
import type { GroundPictures } from "./ground/groundPictures.ts";
import { Growing } from "./life/growing.ts";
import type { Growths } from "./life/growths.ts";
import { HeldLight } from "./light/heldLight.ts";
import { Hills } from "./light/hills.ts";
import { Jobs } from "./jobs.ts";
import type { SceneLand } from "./ground/land.ts";
import { LandThings } from "./ground/landThings.ts";
import type { LightFaces } from "./light/lightFaces.ts";
import { Mend } from "./ground/mend.ts";
import type { Patch } from "./ground/patches.ts";
import { groundLevel, Pictures } from "./sheets/pictures.ts";
import type { Roofs } from "./light/roofs.ts";
import type { SceneList, SceneThingState } from "./sceneList.ts";
import type { SceneScreen } from "./camera/screen.ts";
import { covers, FADED, fadeTo, type PlayerSpot } from "./light/seeThrough.ts";
import type { Cell, SceneSheets } from "./sheets/sheets.ts";
import { Tints } from "./sheets/tints.ts";
import { Veil } from "./light/veil.ts";

export type { PlayerSpot };

type Ctx = OffscreenCanvasRenderingContext2D;

/** A sprite that is not on the screen. */
const NOWHERE: Patch = { l: 0, t: 0, r: 0, b: 0 };
/** Px of the line round a sprite at zoom 1, and where its shape is drawn (the corners too, for a wider line). */
const OUTLINE = 1.1, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, ROUND = [...SIDES, [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const;

/** The things that stand still and must stay in sight. */
function* clearOf(list: SceneList) {
  for (const t of list.sprites.values()) if (t.s.clear && !t.s.move) yield t.s;
}

/** May a sprite be seen somewhere on its way? */
export function onWay(screen: SceneScreen, s: SceneSprite): boolean {
  const to = s.move ?? s, x = Math.min(s.x, to.x), y = Math.min(s.y, to.y);
  return screen.sees(x, y, Math.abs(to.x - s.x) + s.w, Math.abs(to.y - s.y) + s.h, 80, 40);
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
  /** Once the light masks are there: what the lamps light, made with the pictures of the night. */
  faces: LightFaces | null = null;
  /** Px of the scene for one of `faces`. */
  facePx = 2;
  /** The sun throws shadows in this picture: what stands is laid on the map of the tops by day too. */
  sun = false;
  /** Where the walkers leave their steps in this picture; null: nowhere. */
  trail: Trail | null = null;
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
    this.glows.length = this.heats.length = 0;
    this.feet = null;
    if (this.slip) this.slip.body = null;
    this.who = player;
    this.roofs = list.roofs;
    this.dark = list.mood.night > 0.01;
    const lit = this.pictures.lit = this.dark || this.sun ? this.faces : null;
    if (lit) lit.sun = this.sun, lit.day = !this.dark;
    lit?.begin(screen, this.facePx);
    this.mend.clear();
    this.pictures.begin(screen, now);
    this.hills.begin(this.pictures.sight(screen));
    const who = player ? list.sprites.get(player) : undefined;
    const spot = who && { ...placeAt(who, now) };
    const inSight = spot && who.s.clear ? [{ ...spot, w: 1, h: 1 }] : [];
    for (const m of list.marks.values()) if (m.shape === "ghost") inSight.push(m);
    this.veil.begin(clearOf(list), inSight);
    this.things.queue(screen, spot);
    if (this.sun && lit && this.ground.far) this.heldLight.sunlight(screen, lit);
    if (this.dark && lit && this.ground.far) this.heldLight.lamplight(screen, lit, lights, beams);
    for (const t of list.sprites.values()) if (t.s.id !== hide) this.sprite(screen, t, spot, list.mood.night, now, dt);
    this.growths.begin();
    for (const m of list.marks.values()) {
      if (m.shape === "ghost") this.growing.ghost(screen, m);
      else if (m.shape === "growth" || m.shape === "site") {
        if (this.growing.growth(screen, m, now)) this.moving = true;
      } else if (m.shape === "wire") this.jobs.next((m.from[0] + m.from[1] + m.to[0] + m.to[1]) / 2, 1).wire = m;
    }
    this.things.again(screen, spot);
    this.jobs.paint(ctx, screen, apart, this.dark ? lit : null);
  }

  /** One sprite by itself, nothing of the land with it (after `draw`, whose picture it belongs to). */
  alone(ctx: Ctx, screen: SceneScreen, t: SceneThingState, night: number, now: number): void {
    this.pictures.lit = null;
    this.jobs.clear();
    this.sprite(screen, t, undefined, night, now, 0);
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

  private sprite(screen: SceneScreen, t: SceneThingState, player: PlayerSpot | undefined, night: number, now: number, dt: number): void {
    const s = t.s, pictures = this.pictures;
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
    const z = pictures.level = this.groundLevel(x, y, s.w, s.h) + liftAt(t, now);
    pictures.faint = (s.alpha ?? 1) <= 0.5;
    if (this.trail && s.w === 1 && s.h === 1 && !liftAt(t, now)) this.trail.walk(s.id, x + 0.5, y + 0.5, z, now);
    const sx = screen.x(x, y), sy = screen.y(x, y, z), first = this.jobs.count, patch = this.mend.patches.push(NOWHERE) - 1;
    if (s.id === this.who) this.feet = { x: x + 0.5, y: y + 0.5, z };
    if (s.label.startsWith("fx_")) this.hot(s.label, sx, sy - (s.w + s.h) / 2 * SY * screen.zoom, screen.zoom);
    const alpha = (s.alpha ?? 1) * this.fade(t, cell, x, y, z, player, dt);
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
    const far = s.behind ?? 0, shown = pictures.picture(screen, cell, sx, sy, s.w, s.h, s.depth ?? deep + far, alpha, true);
    if (shown) {
      for (let i = 0; i < s.w; i++) this.hills.queueBefore(this.jobs, Math.round(x) + i, Math.round(y), z, patch);
      for (let j = 1; j < s.h; j++) this.hills.queueBefore(this.jobs, Math.round(x), Math.round(y) + j, z, patch);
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
      pictures.picture(screen, top, sx + part.dx * screen.zoom, sy + part.dy * screen.zoom, s.w, s.h, depth, seen, whole);
    }
    if (mine && shown) {
      const patch = this.jobs.patchSince(first);
      this.jobs.who = { from: first, to: this.jobs.count, patch, on: mine.begin(patch, -pictures.snapX, -pictures.snapY) };
    }
    pictures.snapX = pictures.snapY = 0;
    if (shown && this.ground.far) {
      this.mend.patches[patch] = this.jobs.patchSince(first);
      this.mend.plantsBefore(Math.round(x), Math.round(y), s.w, s.h, patch, this.ground.highest);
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

  /** The alpha of a building, faded when it hides the player. */
  private fade(t: SceneThingState, cell: Cell, x: number, y: number, z: number, player: PlayerSpot | undefined, dt: number): number {
    const s = t.s;
    const hides = !!player && (s.fades ?? s.w * s.h > 1) && covers(this.land, cell, x, y, z, s.w, s.h, player);
    const goal = hides ? FADED : 1;
    if (t.fade !== goal) {
      t.fade = fadeTo(t.fade, goal, dt);
      this.moving = true;
    }
    return t.fade;
  }
}
