/**
 * One picture of game-iso2, layer after layer: ground, ground marks, pieces on the belts, sprites, night and weather,
 * signs. It draws again only when something changed or moves. In pixel art the night comes after the effects, under the
 * signs (effects/nightPass.ts).
 */
import { beamLights } from "./beams.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import type { IsoView } from "@iso-engine/iso/view.ts";
import { turnedName, turnPoint } from "@iso-engine/iso/turn.ts";
import type { SceneMark, LandChange, SceneChange } from "@iso-game/protocol/scene.ts";
import type { PictureAt, SceneEffects as EffectsWanted, SceneStats, SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import { Atlas } from "./atlas.ts";
import { SceneEffects } from "./effects/effects.ts";
import { sunny } from "./effects/look.ts";
import { Trail } from "./effects/trail.ts";
import { SoftLamps } from "./effects/lampLight.ts";
import { NightPass } from "./effects/nightPass.ts";
import { PalettePass } from "./effects/palette.ts";
import { LANDS } from "@iso-engine/asset/isoLife/ground.ts";
import { Butterflies } from "./butterflies.ts";
import { Fireflies } from "./fireflies.ts";
import { Flutter } from "./flutter.ts";
import { GroundPictures } from "./groundPictures.ts";
import { ItemPass } from "./itemPass.ts";
import { FACE_PX, LightFaces } from "./lightFaces.ts";
import type { LightMasks } from "@iso-engine/asset/lightMask.ts";
import type { Volumes } from "@iso-engine/asset/plantVolume.ts";
import { SceneLand } from "./land.ts";
import { Marks } from "./marks.ts";
import { darkOf, MoodPass } from "./mood.ts";
import { SceneList } from "./sceneList.ts";
import { lyingPart } from "./patches.ts";
import { type ArtWindow, artWindow, SceneScreen } from "./screen.ts";
import type { SceneSheets } from "./sheets.ts";
import { onWay, SpritePass } from "./spritePass.ts";
import { StillGround } from "./stillGround.ts";
import { TurnAnim } from "./turnAnim.ts";

/** Behind the land (nothing is ever seen there but the first moments). */
const EMPTY = "#22303a";
/** Milliseconds the signs take to come back after a turn. */
const SIGNS_BACK_MS = 120;
/** Milliseconds between two looks at the pieces that move off the screen. */
const LOOK_AWAY = 100;
/** The marks painted on the ground. */
const LYING = new Set(["tiles", "radius", "route", "ghost"]);
/** Seconds a picture counts for after a rest: a fade goes on from where it was. */
const LONG = 0.1, SHORT = 1 / 30;
/** Milliseconds a picture without its ground counts for at most. */
const LONGEST = 30;

/**
 * Pixel art seen from far: px of the buffer for one of the page's canvas before the cells are halved, the margin kept
 * round it so it does not go back and forth, the most ever let, and the ms the zoom must be still first.
 */
const MOST = 1, SLACK = 1.25, HARD = 1.5, STILL = 200;

const NO_TIME = { all: 0, ground: 0, sprites: 0, items: 0, marks: 0, night: 0, end: 0 };

type Layer = "ground" | "sprites" | "items" | "marks" | "night";

const GRASS = LANDS.indexOf("grass");

export class SceneDrawer {
  readonly land: SceneLand;
  readonly list: SceneList;
  /** Where the picture is made: the page's canvas, in pixel art a small buffer enlarged over it at the end. */
  private ctx: OffscreenCanvasRenderingContext2D;
  private page: OffscreenCanvasRenderingContext2D;
  /** Pixel art: where the window lies in the buffer of the last picture. */
  private window: ArtWindow | null = null;
  /** Pixel art: how many times its px are halved (-1: not chosen yet), the zoom last seen and since when. */
  private halved = -1;
  private zoom = 0;
  private zoomedAt = 0;
  /** When a picture is wanted to halve or go back. */
  private due = Infinity;
  /** Size of the window, css px. */
  private css = { w: 1, h: 1 };
  private ground: GroundPictures;
  private still: StillGround;
  private sprites: SpritePass;
  /** The pieces of the ground pictures, side by side. */
  private pieces = new Atlas(Infinity);
  private items: ItemPass;
  /** The pictures are drawn pixel by pixel (cells kept smaller). */
  private pixel: boolean;
  /** The window wanted; in pixel art it is set at the start of the next picture, so the canvas is never shown empty. */
  private wanted: [number, number, number] | null = null;
  /** The pixel-art colours, last pass over each picture; null: the colours as they are. */
  private palette: PalettePass | null = null;
  /** The night of pixel art with its colours; null: the night is the mood's. */
  private nights: NightPass | null = null;
  private marks: Marks;
  private mood: MoodPass;
  /** Null until the player first asks for them. */
  private effects: SceneEffects | null = null;
  /** The steps in the grass, made with the first picture that shows them. */
  private trail: Trail | null = null;
  private calm = false;
  private fireflies: Fireflies;
  private butterflies: Butterflies;
  private flutter = new Flutter();
  private volumes: Volumes | null = null;
  private view: IsoView = { x: 0, y: 0, z: 0, zoom: 1 };
  private player: string | undefined;
  private turn = 0;
  private turning = new TurnAnim();
  /** The player put over the turning pictures. */
  private alone = new OffscreenCanvas(1, 1);
  /** A picture is on the screen: there is something to turn from. */
  private shown = false;
  private bare = false;
  /** When the signs started to come back after a turn; null: they are there. */
  private back: number | null = null;
  /** A turn is over, its picture is on the screen. */
  onTurned: (turn: number) => void = () => {};
  /** A growth played whole is over. */
  set onGrown(told: (id: string) => void) {
    this.sprites.growths.onOver = told;
  }
  /** A picture shows the land elsewhere than the one before. */
  onDrawn: (at: PictureAt) => void = () => {};
  private told = "";
  private ratio = 1;
  /** When the next picture is wanted (ms): 0 as soon as may be, Infinity never while nothing changes. */
  private at = 0;
  private last = 0;
  /** The last picture asked for one more at once. */
  private followed = false;
  private waits = { n: 0, sum: 0, max: 0 };
  /** The screen of the last picture. */
  private screen: SceneScreen | null = null;
  private rest = false;
  /** The marks of the ground, before what stands is taken out of them. */
  private layer = new OffscreenCanvas(1, 1).getContext("2d")!;
  private pace = 0;
  /** Milliseconds of all the pictures since the last `stats`. */
  private whole = 0;
  private spent: Record<Layer, number> = { ground: 0, sprites: 0, items: 0, marks: 0, night: 0 };
  private pictures = 0;
  /** The slowest picture since the last `stats`. */
  private slow: NonNullable<SceneStats["slow"]> = { ...NO_TIME };

  constructor(private canvas: OffscreenCanvas, askLand: (cx: number, cy: number) => void, private sheets: SceneSheets, cartoon = false, private tellEffects: (state: SceneToPage["effects"]) => void = () => {}, palette = false) {
    this.page = canvas.getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D;
    this.ctx = sheets.art ? new OffscreenCanvas(1, 1).getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D : this.page;
    this.land = new SceneLand({
      ask: askLand,
      changed: (x, y, shape) => {
        this.ground.tileChanged(x, y, shape);
        this.at = 0;
        // what is known of the rest stays: on a walk some land comes at each moment
        if (this.land.arriving) return this.sprites.faces?.arrived(x, y);
        this.sprites.faces?.thingsChanged();
        if (shape) this.sprites.shapeChanged();
      },
    });
    this.land.terraced = cartoon;
    this.ground = new GroundPictures(this.land, (ctx, label, px, py) => this.paintLabel(ctx, label, px, py), cartoon);
    this.ground.onScale = (q) => this.pieces.begin(q, performance.now());
    this.still = new StillGround(this.ground, EMPTY);
    this.sprites = new SpritePass(this.land, this.ground, sheets);
    this.items = new ItemPass(this.land, sheets);
    this.marks = new Marks(this.land, sheets);
    this.mood = new MoodPass(this.land);
    this.fireflies = new Fireflies(this.land);
    this.butterflies = new Butterflies(this.land);
    this.land.ways = this.ground;
    this.list = new SceneList(this.ground);
    this.pixel = sheets.scale < 1;
    this.pieces.scale = this.sprites.atlas.scale = sheets.scale;
    if (this.pixel) this.ground.keepLess(sheets.scale);
    this.still.pixel = this.pixel;
    if (sheets.art) this.sprites.art = this.marks.art = true, this.sprites.atlas.holds = false, this.ground.pixelArt(sheets.scale * SHEET_SCALE);
    if (palette) this.palette = new PalettePass();
    if (sheets.art && this.palette) this.nights = new NightPass(this.palette.table), this.mood.pixel = true;
  }

  size(w: number, h: number, ratio: number): void {
    this.wanted = [w, h, ratio];
    this.at = 0;
    if (!this.sheets.art || !this.shown) this.resize();
  }
  private resize(): void {
    if (!this.wanted) return;
    const [w, h, ratio] = this.wanted;
    this.wanted = null;
    this.canvas.width = Math.max(1, Math.round(w * ratio));
    this.canvas.height = Math.max(1, Math.round(h * ratio));
    this.ratio = ratio;
    this.css = { w, h };
  }
  /** `calm`: the player wants no moves on the screen. */
  look(view: IsoView & { player?: string; calm?: boolean }): void {
    const turn = view.turn ?? 0;
    this.calm = !!view.calm;
    if (turn !== this.turn) this.turnTo(turn, !view.calm);
    // from here on everything is in the turned view
    const [x, y] = turnPoint(turn, view.x, view.y);
    this.view = turn ? { ...view, x, y, turn: 0 } : view;
    this.land.unknown = view.z;
    this.player = view.player;
    this.at = 0;
  }
  /** A quarter turn: the same land and the same things, seen from another side. */
  private turnTo(turn: number, move: boolean): void {
    if (move && this.shown) {
      // the picture of before, without the player: never shown as it is, the turning one takes its place at once
      this.bare = true, this.at = 0;
      this.frame(performance.now());
      this.bare = false;
      const way = (turn - this.turn + 4) % 4;
      this.turning.start(this.ctx.canvas, way === 3 ? -1 : way);
    } else {
      this.turning.stop();
      this.onTurned(turn);
    }
    this.back = null;
    this.turn = turn;
    this.trail?.clear();
    this.land.setTurn(turn);
    this.sheets.turned();
    this.sheets.expect(this.land.names());
    this.ground.reset();
    this.list.setTurn(turn);
    this.sprites.shapeChanged();
    // all at once: no flat squares while the new pictures come
    this.ground.rush = true;
  }
  change(change: SceneChange, now: number): void {
    const { ground, list } = this, { version } = ground;
    const ids = [...change.drop ?? [], ...(change.put ?? []).map((t) => t.id)], before = ids.some((id) => this.shows(id));
    list.apply(change, now);
    for (const { id } of change.put ?? []) {
      // as the view shows it
      const t = list.marks.get(id);
      if (t?.shape === "growth") this.sheets.bring(t.to.flatMap((tile) => tile.items.map((i) => i.key)));
    }
    // sprites that stay off the screen ask for no picture
    if (before || change.mood || change.items || ground.version !== version || ids.some((id) => this.shows(id))) this.at = 0;
  }
  /** Lets go of what was brought ahead, but for what stands in the scene. */
  release(): void {
    const shown = this.land.names();
    for (const { s } of this.list.sprites.values()) for (const label of s.cycle ?? [s.label]) shown.add(`${label}_${s.dir}`);
    for (const m of this.list.marks.values()) if (m.shape === "growth") for (const t of [...m.from, ...m.to]) for (const i of t.items) shown.add(i.key);
    this.sheets.release(shown);
    this.sprites.atlas.clear();
    this.at = 0;
  }

  /** Is this thing of the list on the screen, now or on its way? A mark always is. */
  private shows(id: string): boolean {
    const t = this.list.sprites.get(id);
    return t ? !this.screen || (!!t.s.beam && this.list.mood.night > 0.01) || onWay(this.screen, t.s) : this.list.marks.has(id);
  }
  /** Pictures a second at most (0: all of them); `rest`: a pause, what moves by itself stands still. */
  setPace(fps: number, rest: boolean): void {
    if (this.rest && !rest) this.at = 0;
    this.pace = fps, this.rest = rest;
  }
  useEffects(wanted: EffectsWanted): void {
    this.effects ??= new SceneEffects(this.tellEffects, undefined, !!this.nights);
    this.effects.set(wanted);
    this.at = 0;
  }
  /** Another land: its squares are asked again, from the new one. */
  newLand(): void {
    this.turning.stop();
    this.trail?.clear();
    this.shown = false;
    this.land.reset();
    this.sheets.turned();
    this.ground.reset();
    this.sprites.shapeChanged();
    this.at = 0;
  }
  changeLand(change: LandChange): void {
    this.land.apply(change);
    if (change.things) this.sheets.expect(new Set(change.things.flatMap((o) => o.things.map((t) => turnedName(this.turn, t.key)))));
  }
  sheetsLoaded(): void {
    this.ground.sheetsLoaded((label) => this.sheets.there(label));
    this.items.sheetsLoaded();
    this.at = 0;
  }

  /** The time (ms) the next picture is wanted, Infinity: the last one is right until something changes. */
  get next(): number {
    return Math.min(this.at, this.rest ? Infinity : this.effects?.next ?? Infinity);
  }

  /** Draws when needed; false when the last picture is still right. */
  frame(now: number): boolean {
    const start = performance.now(), drew = this.at <= now ? this.draw(now) : !this.rest && this.effectsOnly(now);
    this.whole += performance.now() - start;
    return drew;
  }

  private draw(now: number): true {
    this.resize();
    const screen = this.sheets.art ? this.artScreen(now) : new SceneScreen(this.view, this.canvas.width, this.canvas.height, this.ratio);
    const { list, spent } = this, page = this.ctx, fx = this.effects?.begin(screen.w, screen.h), ctx = fx ?? page, gap = (now - this.last) / 1000, dt = gap > LONG ? SHORT : gap;
    // slower than the loop asked for, when the two pictures followed each other: for the governor of the effects
    const wait = this.followed ? now - this.last - (this.pace ? Math.max(0, 1000 / this.pace - 1000 / 60) : 0) : undefined;
    this.last = now;
    if (wait !== undefined) this.waits.n++, this.waits.sum += wait, this.waits.max = Math.max(this.waits.max, wait);
    this.screen = screen;
    // said at each picture: a canvas resized forgets it
    if (this.pixel) page.imageSmoothingEnabled = ctx.imageSmoothingEnabled = false;
    const start = performance.now(), before = { ...spent };
    let t = start;
    const lap = (layer: Layer) => {
      const end = performance.now();
      spent[layer] += end - t;
      t = end;
    };
    let more = this.still.draw(ctx, screen);
    lap("ground");
    // in a turn, nothing that speaks of the mouse or stands over the world is part of the pictures
    const turning = this.bare || this.turning.running, ground = () => turning ? [...list.marks.values()].filter((m) => m.id !== "aim") : [...list.marks.values()];
    const low = () => {
      this.marksUnder(ctx, screen, ground(), !!fx);
      if (fx) this.effects!.keep(screen, this.ratio, list.marks, (ctx, screen) => this.marks.under(ctx, screen, ground()));
      lap("marks");
      this.items.draw(ctx, screen, list, now);
      lap("items");
    };
    // with the effects what stands has its own canvas: the marks wait for the shape of what the ground holds
    if (!fx) low();
    const hide = this.bare || this.turning.running ? this.player : undefined;
    const things = fx ? this.effects!.things() : ctx;
    if (this.pixel) things.imageSmoothingEnabled = false;
    // as fine on the page whatever the px of its canvas
    this.sprites.facePx = this.sheets.art ? FACE_PX : Math.max(1, Math.round(FACE_PX * this.ratio));
    this.sprites.sun = !!fx && sunny(list.mood) && this.effects!.sunShadows;
    this.sprites.trail = fx && this.effects!.liveGrass ? this.trail ??= new Trail() : null;
    // what shines on its way is where it is now
    const beams = list.mood.night > 0.01 ? beamLights(list.sprites.values(), now, (s, x, y) => this.sprites.groundLevel(x, y, s.w, s.h)) : [];
    const mood = beams.length ? { ...list.mood, lights: [...list.mood.lights, ...beams] } : list.mood;
    this.sprites.draw(things, screen, list, this.player, now, dt, hide, !!fx, list.mood.lights, beams);
    if (fx) {
      const key = this.ground.far ? `${screen.ox} ${screen.oy} ${screen.zoom} ${screen.w} ${screen.h} ${this.ground.version}` : "";
      this.effects!.plants(key, (ctx, less) => this.sprites.plantsHeld(ctx, screen, less));
      lap("sprites");
      low();
      this.effects!.join();
    }
    lap("sprites");
    this.mood.draw(ctx, screen, mood, now, this.sprites.glows, this.sprites.faces?.picture);
    lap("night");
    if (fx && this.effects!.stepsStir && !this.calm) this.flutter.step(this.sprites.feet, list.mood, now, (x, y) => this.land.kind(x, y) === GRASS && !this.land.town(x, y) && !list.taken(x, y, this.player));
    if (fx) this.effects!.pace = this.pace;
    // while land comes the pictures are late, but not by the effects
    if (fx) this.effects!.end(page, { screen, land: this.land, mood: list.mood, lamps: this.mood.light, low: this.mood.low, lampLead: this.mood.lead, tops: this.sprites.sun ? this.sprites.faces?.picture.tops ?? null : null, trail: this.sprites.trail, calm: this.calm, heats: this.sprites.heats, body: this.body(screen) }, now, more ? undefined : wait);
    lap("marks");
    this.night();
    if (!this.bare) this.flies(screen, now);
    lap("night");
    if (!turning) this.signs(page, screen, now);
    lap("marks");
    this.pictures++;
    this.shown = true;
    this.tellPlace(screen);
    if (this.turning.running && !this.bare) {
      this.turning.draw(page, now, ...screen.at(this.view.x, this.view.y, this.view.z));
      // the last one is drawn once more, with the player in it
      this.playerOver(page, screen, now);
      more = true;
      if (!this.turning.running) this.back = now, this.onTurned(this.turn);
    }
    t = performance.now();
    this.present();
    const end = performance.now();
    // softly: one long picture must not stop the land from coming
    this.ground.others += (Math.min(LONGEST, end - start - (spent.ground - before.ground)) - this.ground.others) * 0.2;
    if (end - start > this.slow.all) {
      const of = (l: Layer) => Math.round(spent[l] - before[l]);
      this.slow = { all: Math.round(end - start), ground: of("ground"), sprites: of("sprites"), items: of("items"), marks: of("marks"), night: of("night"), end: Math.round(end - t) };
    }
    // in a pause a step begun is still ended
    const beaming = beams.some((b) => b.moves && screen.sees(b.x - b.r, b.y - b.r, 2 * b.r, 2 * b.r, 80, 80));
    const goes = more || beaming || this.back !== null || this.sprites.moving, moves = !this.rest && (this.items.moving || this.marks.moving || this.mood.moving);
    this.followed = goes || moves;
    const later = this.rest ? Infinity : Math.min(this.sprites.wakeAt, this.items.away ? now + LOOK_AWAY : Infinity);
    this.at = this.followed ? 0 : Math.min(later, this.due, this.sprites.atlas.due);
    return true;
  }

  /** Where the player is drawn. */
  private body(screen: SceneScreen): [number, number, number, number] | null {
    const { feet } = this.sprites, q = screen.zoom;
    if (!feet) return null;
    const [x, y] = screen.at(feet.x, feet.y, feet.z);
    return [x, y - 26 * q, 22 * q, 38 * q];
  }

  /** The marks lying on the ground. Far away plants and houses are in the picture of the ground: the marks go behind them all the same. */
  private marksUnder(ctx: OffscreenCanvasRenderingContext2D, screen: SceneScreen, marks: SceneMark[], fx: boolean): void {
    if (!this.ground.far || !marks.some((m) => LYING.has(m.shape))) return this.marks.under(ctx, screen, marks);
    // often one tile under the mouse: only there are the plants drawn again
    const part = fx ? { l: 0, t: 0, r: screen.w, b: screen.h } : lyingPart(screen, this.land, marks);
    if (!part) return;
    const { layer } = this, { w, h } = screen;
    if (layer.canvas.width !== w || layer.canvas.height !== h) layer.canvas.width = w, layer.canvas.height = h;
    const { l, t } = part, wide = part.r - l, high = part.b - t;
    layer.save();
    layer.beginPath();
    layer.rect(l, t, wide, high);
    layer.clip();
    layer.clearRect(l, t, wide, high);
    this.marks.under(layer, screen, marks);
    if (fx) this.effects!.uncover(layer);
    else {
      layer.globalCompositeOperation = "destination-out";
      if (this.pixel) layer.imageSmoothingEnabled = false;
      // each picture is laid as it is: one after the other they take away what they cover
      this.sprites.plants(layer, screen, part);
      layer.globalCompositeOperation = "source-over";
    }
    layer.restore();
    ctx.drawImage(layer.canvas, l, t, wide, high, l, t, wide, high);
  }

  /** The masks the lamps light the buildings by are there. Without a graphics card, their light stays a plain circle. */
  lightBy(masks: LightMasks): void {
    if (!this.nights) {
      try {
        this.mood.soft = new SoftLamps();
      } catch (e) {
        return console.info("Lamps without the card:", (e as Error).message);
      }
    } else if (!this.nights.onCard) return;
    this.sprites.faces = new LightFaces(masks, this.land), this.sprites.faces.volumes = this.volumes, this.at = 0;
  }

  /** The true volumes of the plants and rocks are there: the sun throws their shadows by them. */
  growBy(volumes: Volumes): void {
    this.volumes = volumes, this.at = 0;
    if (this.sprites.faces) this.sprites.faces.volumes = volumes;
  }

  /** Pixel art at night: laid on the finished scene, under the signs. */
  private night(): void {
    if (this.mood.held) this.nights?.apply(this.ctx, this.mood.held);
  }

  /** The fireflies shine by themselves: over the night. The butterflies of the day. */
  private flies(screen: SceneScreen, now: number): void {
    if (this.effects?.fireflies) this.fireflies.draw(this.ctx, screen, this.list.mood, this.calm ? 0 : now, this.pixel);
    if (this.effects?.butterflies && !this.calm) this.butterflies.draw(this.ctx, screen, this.list.mood, now, this.pixel);
    if (this.effects?.stepsStir && !this.calm) this.flutter.draw(this.ctx, screen, now, this.pixel);
  }

  /** The screen of a picture of pixel art, in its buffer: the px halve when the view goes far, once the zoom is still. */
  private artScreen(now: number): SceneScreen {
    const { view } = this, { w, h } = this.css, full = this.sheets.scale * SHEET_SCALE;
    const window = (n: number) => artWindow(view, w, h, full / 2 ** n), per = (n: number) => full / 2 ** n / view.zoom / this.ratio;
    if (view.zoom !== this.zoom) this.zoom = view.zoom, this.zoomedAt = now;
    this.due = Infinity;
    if (this.halved < 0) { for (this.halved = 0; per(this.halved) > MOST;) this.halved++; }
    let n = this.halved;
    while (per(n) > MOST * SLACK) n++;
    // the size that falls px for px is taken as soon as it does
    while (n > 0 && per(n - 1) < MOST * 1.001) n--;
    if (n !== this.halved) {
      if (per(this.halved) > HARD) this.halved = n;
      else if (now - this.zoomedAt < STILL) this.due = this.zoomedAt + STILL;
      else if (this.ground.prepare(window(n).screen)) this.halved = n;
      else this.due = 0;
    }
    this.window = window(this.halved);
    // each px takes a whole number of the canvas's: it falls on them, not between two, or a move would blur it
    const { from, span } = this.window, times = this.page.canvas.width / span[0], whole = Math.round(times);
    if (whole && Math.abs(times - whole) < 0.01) this.window.from = [Math.round(from[0] * whole) / whole, Math.round(from[1] * whole) / whole];
    const { screen } = this.window, { canvas } = this.ctx;
    if (canvas.width !== screen.w || canvas.height !== screen.h) canvas.width = screen.w, canvas.height = screen.h;
    return screen;
  }

  /** The last pass: the colours of pixel art and, its buffer, the enlargement over the page's canvas. */
  private present(): void {
    const { window, page } = this, night = !!this.mood.held;
    if (!window) return this.palette?.apply(this.ctx, night);
    const { from, span } = window;
    if (this.palette) return this.palette.enlarge(this.ctx, page, from, span, night);
    page.imageSmoothingEnabled = false;
    page.drawImage(this.ctx.canvas, from[0], from[1], span[0], span[1], 0, 0, page.canvas.width, page.canvas.height);
  }

  private tellPlace(screen: SceneScreen): void {
    if (this.bare) return;
    // css px: in pixel art, from the buffer through its window
    const { window } = this, per = window ? screen.zoom / this.view.zoom : this.ratio, [cx, cy] = window?.from ?? [0, 0];
    const [x, y] = screen.at(0, 0, 0), at = { x: (x - cx) / per, y: (y - cy) / per, zoom: this.view.zoom, turn: this.turn }, key = `${at.x} ${at.y} ${at.zoom} ${at.turn}`;
    if (key !== this.told) this.told = key, this.onDrawn(at);
  }

  /** The signs, bars and texts over everything; after a turn they come back softly. */
  private signs(page: OffscreenCanvasRenderingContext2D, screen: SceneScreen, now: number): void {
    const alpha = this.back === null ? 1 : Math.min(1, (now - this.back) / SIGNS_BACK_MS);
    page.globalAlpha = alpha;
    this.marks.over(page, screen, this.list.marks.values(), now);
    page.globalAlpha = 1;
    if (alpha >= 1) this.back = null;
  }

  /** The player alone, upright over the turning pictures, with the dark of the hour. */
  private playerOver(page: OffscreenCanvasRenderingContext2D, screen: SceneScreen, now: number): void {
    const who = this.player ? this.list.sprites.get(this.player) : undefined, { alone } = this;
    if (!who) return;
    if (alone.width !== screen.w || alone.height !== screen.h) alone.width = screen.w, alone.height = screen.h;
    const ctx = alone.getContext("2d")!, night = this.list.mood.night;
    if (this.pixel) ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, screen.w, screen.h);
    this.sprites.alone(ctx, screen, who, night, now);
    if (night > 0.01) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = 1 - darkOf(night)[0] / 255;
      ctx.fillStyle = "#000b30";
      ctx.fillRect(0, 0, screen.w, screen.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    page.drawImage(alone, 0, 0);
  }

  /** The scene did not change: only the effects move over it, and the marks are drawn again on top. */
  private effectsOnly(now: number): boolean {
    const screen = this.effects?.again(this.ctx, now);
    if (!screen) return false;
    // the effects redrew from the scene without its night
    const start = performance.now();
    this.night();
    this.flies(screen, now);
    this.spent.night += performance.now() - start;
    this.marks.over(this.ctx, screen, this.list.marks.values(), now);
    this.present();
    this.pictures++;
    return true;
  }

  /** Since the last call: milliseconds per picture of each layer, and what is kept. */
  stats(): Omit<SceneStats, "fps" | "worst"> {
    const n = Math.max(1, this.pictures), per = (l: Layer) => Math.round(this.spent[l] / n * 100) / 100;
    const s = {
      ground: per("ground"),
      sprites: per("sprites"),
      items: per("items"),
      marks: per("marks"),
      night: per("night"),
      drawn: this.sprites.drawn + this.items.drawn,
      baked: this.ground.baked,
      sheets: this.sheets.count,
      sheetMB: Math.round((this.sheets.bytes + this.sheets.cellBytes + this.sprites.atlas.bytes + this.pieces.bytes) / 1e6),
      effects: this.effects?.pictures ? Math.round(this.effects.spent / this.effects.pictures * 100) / 100 : 0,
      screenMB: Math.round(this.screenBytes / 1e6),
      groundMB: Math.round((this.ground.bytes + this.still.bytes) / 1e6),
      spent: Math.round(this.whole * 100) / 100,
      followed: this.waits.n,
      wait: this.waits.n ? Math.round(this.waits.sum / this.waits.n) : 0,
      late: Math.round(this.waits.max),
      slow: this.slow,
    };
    this.slow = { ...NO_TIME };
    if (this.effects) this.effects.spent = this.effects.pictures = 0;
    this.pictures = this.ground.baked = this.whole = 0;
    this.waits = { n: 0, sum: 0, max: 0 };
    for (const l of Object.keys(this.spent) as Layer[]) this.spent[l] = 0;
    return s;
  }

  /** What the picture itself takes: the page's canvas, the buffer of pixel art, what the last passes keep. */
  private get screenBytes(): number {
    const of = (c: { width: number; height: number }) => c.width * c.height * 4, { page, ctx } = this;
    return of(page.canvas) + (ctx === page ? 0 : of(ctx.canvas)) + (this.palette?.bytes ?? 0) + (this.nights?.bytes ?? 0) + (this.effects?.bytes ?? 0);
  }

  private paintLabel(ctx: OffscreenCanvasRenderingContext2D, name: string, px: number, py: number): boolean {
    let cell = this.sheets.named(name);
    if (!cell) return false;
    // the px asked of the ground: halved cells for a halved picture
    const q = this.sheets.art ? ctx.getTransform().a : 0;
    if (q) cell = this.sheets.halved(cell, Math.max(1, Math.round(this.sheets.scale * SHEET_SCALE / q)));
    if (this.pixel) ctx.imageSmoothingEnabled = false;
    const [ax, ay] = cellAnchor(cell.shape, 1, 1), { x0, y0, x1, y1 } = cell.box, w = x1 - x0, h = y1 - y0;
    const s = cell.scale ?? 1, slot = cell.shared ? null : this.pieces.slot(cell), k = slot?.level ?? s;
    let x = px + (x0 - ax) / SHEET_SCALE, y = py + (y0 - ay) / SHEET_SCALE;
    if (q) x = Math.round(x * q) / q, y = Math.round(y * q) / q;
    if (slot) ctx.drawImage(slot.canvas, slot.x, slot.y, w * k, h * k, x, y, w / SHEET_SCALE, h / SHEET_SCALE);
    else ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, w * s, h * s, x, y, w / SHEET_SCALE, h / SHEET_SCALE);
    return true;
  }
}
