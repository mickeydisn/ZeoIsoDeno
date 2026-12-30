/**
 * One picture of game-iso2, layer after layer: ground, ground marks, pieces on the belts, sprites, night and weather,
 * signs. It draws again only when something changed or moves. In pixel art the night comes after the effects, under the
 * signs (effects/nightPass.ts).
 */
import { beamLights } from "./beams.ts";
import { SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import type { IsoView } from "@iso-engine/iso/view.ts";
import { turnedName, turnPoint, turnRect } from "@iso-engine/iso/turn.ts";
import type { LandChange, SceneChange, SceneMark } from "@iso-game/protocol/scene.ts";
import type { PictureAt, SceneEffects as EffectsWanted, SceneStats, SceneToPage, SceneToWorker } from "@iso-game/protocol/sceneMessages.ts";
import { ArtZoom } from "./artZoom.ts";
import { DrawTimes } from "./drawTimes.ts";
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
import { GroundMarks } from "./groundMarks.ts";
import { GroundPictures } from "./groundPictures.ts";
import { ItemPass } from "./itemPass.ts";
import { LabelPainter } from "./labelPainter.ts";
import { FACE_PX, LightFaces } from "./lightFaces.ts";
import type { LightMasks } from "@iso-engine/asset/lightMask.ts";
import type { Volumes } from "@iso-engine/asset/plantVolume.ts";
import { SceneLand } from "./land.ts";
import { Marks } from "./marks.ts";
import { MoodPass } from "./mood.ts";
import { Glide } from "./glide.ts";
import { PlayerOver } from "./playerOver.ts";
import { Slip } from "./slip.ts";
import { SceneList } from "./sceneList.ts";
import { type ArtWindow, fineWindow, SceneScreen } from "./screen.ts";
import type { SceneSheets } from "./sheets.ts";
import { onWay, SpritePass } from "./spritePass.ts";
import { StillGround } from "./stillGround.ts";
import { TurnAnim } from "./turnAnim.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
type Beams = ReturnType<typeof beamLights>;

/** Behind the land (nothing is ever seen there but the first moments). */
const EMPTY = "#22303a";
/** Milliseconds the signs take to come back after a turn. */
const SIGNS_BACK_MS = 120;
/** Milliseconds between two looks at the pieces that move off the screen. */
const LOOK_AWAY = 100;
/** Seconds a picture counts for after a rest: a fade goes on from where it was. */
const LONG = 0.1, SHORT = 1 / 30;
/**
 * Px of the canvas at most when the view is far, with the effects: more keeps the card full, and one picture in ten comes
 * late. The zoom it starts under, and the one it ends at.
 */
const FAR_PIXELS = 5_000_000, FAR_ZOOM = [0.7, 0.8] as const;

/** Milliseconds a picture without its ground counts for at most. */
const LONGEST = 30;

const GRASS = LANDS.indexOf("grass");

export class SceneDrawer {
  readonly land: SceneLand;
  readonly list: SceneList;
  /** Where the picture is made: the page's canvas, in pixel art a small buffer enlarged over it at the end. */
  private ctx: OffscreenCanvasRenderingContext2D;
  private page: OffscreenCanvasRenderingContext2D;
  private art: ArtZoom;
  /** Size of the window, css px. */
  private css = { w: 1, h: 1 };
  private ground: GroundPictures;
  private still: StillGround;
  private sprites: SpritePass;
  private labels: LabelPainter;
  private items: ItemPass;
  /** The pictures are drawn pixel by pixel (cells kept smaller). */
  private pixel: boolean;
  /** The window wanted; in pixel art it is set at the start of the next picture, so the canvas is never shown empty. */
  private wanted: [number, number, number] | null = null;
  /** The last window asked for, and whether its canvas is kept to FAR_PIXELS. */
  private asked: [number, number, number] | null = null;
  private lean = false;
  private finer = 1;
  /** Where the window lies in the buffer of the last picture; null: it is drawn on the canvas itself. */
  private window: ArtWindow | null = null;
  /** The pixel-art colours, last pass over each picture; null: the colours as they are. */
  private palette: PalettePass | null = null;
  /** The night of pixel art with its colours; null: the night is the mood's. */
  private nights: NightPass | null = null;
  private marks: Marks;
  private groundMarks: GroundMarks;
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
  private glide = new Glide();
  private player: string | undefined;
  private turn = 0;
  private turning = new TurnAnim();
  private playerOver: PlayerOver;
  private slip: Slip | null = null;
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
  private screen: SceneScreen | null = null;
  private rest = false;
  private pace = 0;
  private times = new DrawTimes();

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
    const labels = this.labels = new LabelPainter(sheets);
    this.ground = new GroundPictures(this.land, (ctx, label, px, py) => labels.paint(ctx, label, px, py), cartoon);
    this.ground.onScale = (q) => labels.begin(q);
    this.art = new ArtZoom(this.ground);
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
    this.sprites.atlas.scale = sheets.scale;
    this.groundMarks = new GroundMarks(this.land, this.ground, this.sprites, this.marks, this.pixel);
    this.playerOver = new PlayerOver(this.list, this.sprites, this.pixel);
    if (this.pixel) this.ground.keepLess(sheets.scale);
    this.still.pixel = this.pixel;
    if (sheets.art) this.sprites.art = this.marks.art = true, this.sprites.atlas.holds = false, this.ground.pixelArt(sheets.scale * SHEET_SCALE);
    if (palette) this.palette = new PalettePass();
    if (sheets.art && this.palette) this.nights = new NightPass(this.palette.table), this.mood.pixel = true;
  }

  /** `finer`: px of the canvas for one drawn. */
  size(w: number, h: number, ratio: number, finer = 1): void {
    this.wanted = this.asked = [w, h, ratio];
    this.finer = finer;
    // the picture is made apart, then enlarged
    if (finer > 1 && this.ctx === this.page) this.ctx = new OffscreenCanvas(1, 1).getContext("2d", { alpha: false })! as OffscreenCanvasRenderingContext2D;
    this.at = 0;
    if (!this.sheets.art || !this.shown) this.resize();
  }
  /** The canvas is made smaller, or whole again, as the view goes far or near. */
  private fit(): void {
    const lean = !this.sheets.art && this.finer === 1 && !!this.effects?.on && this.view.zoom < (this.lean ? FAR_ZOOM[1] : FAR_ZOOM[0]);
    if (lean !== this.lean) this.lean = lean, this.wanted = this.asked;
  }
  private resize(): void {
    if (!this.wanted) return;
    const [w, h, full] = this.wanted, ratio = this.lean ? Math.min(full, Math.max(1, Math.sqrt(FAR_PIXELS / (w * h)))) : full;
    this.wanted = null;
    this.canvas.width = Math.max(1, Math.round(w * ratio));
    this.canvas.height = Math.max(1, Math.round(h * ratio));
    this.ratio = ratio / this.finer;
    this.css = { w, h };
  }
  /** `calm`: the player wants no moves on the screen. */
  look(view: SceneToWorker["view"]): void {
    const turn = view.turn ?? 0;
    this.calm = !!view.calm;
    if (turn !== this.turn) this.glide.clear(), this.turnTo(turn, !view.calm);
    // from here on everything is in the turned view
    const [x, y] = turnPoint(turn, view.x, view.y), { who } = view, seen = turn ? { ...view, x, y, turn: 0 } : view;
    if (view.at === undefined) this.glide.clear(), this.view = seen;
    else this.glide.add(view.at - performance.timeOrigin, { view: seen, who: who ? turnRect(turn, who.x, who.y, 1, 1) : null });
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
  /** Now and then: lets go of what was not used for a while. */
  tidy(): void {
    this.sheets.tidy();
    this.labels.tidy();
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
    this.times.drew(performance.now() - start);
    return drew;
  }

  /** The camera and the player, where they are at the time of this picture. */
  private follow(now: number): void {
    const seen = this.glide.at(now), t = this.player === undefined ? undefined : this.list.sprites.get(this.player);
    if (!seen) return;
    this.view = seen.view;
    if (t && seen.who) t.s = { ...t.s, x: seen.who.x, y: seen.who.y };
  }

  private draw(now: number): true {
    this.follow(now);
    this.fit();
    this.resize();
    const screen = this.screenAt(now);
    const { list, times } = this, out = this.ctx, fx = this.effects?.begin(screen.w, screen.h), ctx = fx ?? out, gap = (now - this.last) / 1000, dt = gap > LONG ? SHORT : gap;
    // slower than the loop asked for, when the two pictures followed each other: for the governor of the effects
    const wait = this.followed ? now - this.last - (this.pace ? Math.max(0, 1000 / this.pace - 1000 / 60) : 0) : undefined;
    this.last = now;
    if (wait !== undefined) times.waited(wait);
    this.screen = screen;
    // said at each picture: a canvas resized forgets it
    if (this.pixel) out.imageSmoothingEnabled = ctx.imageSmoothingEnabled = false;
    times.begin();
    let more = this.still.draw(ctx, screen);
    times.lap("ground");
    // in a turn, nothing that speaks of the mouse or stands over the world is part of the pictures
    const turning = this.bare || this.turning.running;
    const lying = () => this.drawLying(ctx, screen, !!fx, turning, now);
    // with the effects what stands has its own canvas: the marks wait for the shape of what the ground holds
    if (!fx) lying();
    const beams = this.drawStanding(fx ? this.effects!.things() : ctx, screen, !!fx, turning, now, dt);
    if (fx) {
      this.holdPlants(screen);
      times.lap("sprites");
      lying();
      this.effects!.join();
    }
    times.lap("sprites");
    const mood = beams.length ? { ...list.mood, lights: [...list.mood.lights, ...beams] } : list.mood;
    this.mood.draw(ctx, screen, mood, now, this.sprites.glows, this.sprites.faces?.picture);
    times.lap("night");
    if (fx) this.endEffects(screen, now, more ? undefined : wait);
    times.lap("marks");
    this.night();
    if (!this.bare) this.flies(screen, now);
    times.lap("night");
    if (!turning) this.signs(out, screen, now);
    times.lap("marks");
    times.count();
    this.shown = true;
    this.tellPlace(screen);
    if (this.turning.running && !this.bare) {
      this.drawTurn(out, screen, now);
      more = true;
    }
    times.mark();
    this.present();
    // softly: one long picture must not stop the land from coming
    this.ground.others += (Math.min(LONGEST, times.end()) - this.ground.others) * 0.2;
    this.schedule(screen, now, more, beams);
    return true;
  }

  /** What lies on the ground: its marks, then the pieces on the belts. */
  private drawLying(ctx: Ctx, screen: SceneScreen, fx: boolean, turning: boolean, now: number): void {
    const { list, times } = this;
    const marks = (): SceneMark[] => turning ? [...list.marks.values()].filter((m) => m.id !== "aim") : [...list.marks.values()];
    this.groundMarks.draw(ctx, screen, marks(), fx ? this.effects! : null);
    if (fx) this.effects!.keep(screen, this.ratio, list.marks, (ctx, screen) => this.marks.under(ctx, screen, marks()));
    times.lap("marks");
    this.items.draw(ctx, screen, list, now);
    times.lap("items");
  }

  /** The sprites. Returns the lights of those that shine on their way. */
  private drawStanding(ctx: Ctx, screen: SceneScreen, fx: boolean, turning: boolean, now: number, dt: number): Beams {
    const { list, sprites } = this;
    if (this.pixel) ctx.imageSmoothingEnabled = false;
    // as fine on the page whatever the px of its canvas
    sprites.facePx = this.sheets.art ? FACE_PX : Math.max(1, Math.round(FACE_PX * this.ratio));
    sprites.sun = fx && sunny(list.mood) && this.effects!.sunShadows;
    sprites.slip = this.window && !this.bare ? this.slip ??= new Slip(!this.pixel) : null;
    sprites.trail = fx && this.effects!.liveGrass ? this.trail ??= new Trail() : null;
    // what shines on its way is where it is now
    const beams = list.mood.night > 0.01 ? beamLights(list.sprites.values(), now, (s, x, y) => sprites.groundLevel(x, y, s.w, s.h)) : [];
    sprites.draw(ctx, screen, list, this.player, now, dt, turning ? this.player : undefined, fx, list.mood.lights, beams);
    return beams;
  }

  /** Far away, the effects are given the plants the ground pictures hold. */
  private holdPlants(screen: SceneScreen): void {
    const key = this.ground.far ? `${screen.ox} ${screen.oy} ${screen.zoom} ${screen.w} ${screen.h} ${this.ground.version}` : "";
    this.effects!.plants(key, (ctx, less) => this.sprites.plantsHeld(ctx, screen, less));
  }

  private endEffects(screen: SceneScreen, now: number, wait: number | undefined): void {
    const { list, sprites, mood } = this, effects = this.effects!;
    if (effects.stepsStir && !this.calm) this.flutter.step(sprites.feet, list.mood, now, (x, y) => this.land.kind(x, y) === GRASS && !this.land.town(x, y) && !list.taken(x, y, this.player));
    effects.pace = this.pace;
    effects.end(this.ctx, {
      screen,
      land: this.land,
      mood: list.mood,
      lamps: mood.light,
      low: mood.low,
      lampLead: mood.lead,
      tops: sprites.sun ? sprites.faces?.picture.tops ?? null : null,
      trail: sprites.trail,
      calm: this.calm,
      heats: sprites.heats,
      body: this.body(screen),
    }, now, wait);
  }

  /** The move of a quarter turn over the picture of the new side. */
  private drawTurn(page: Ctx, screen: SceneScreen, now: number): void {
    this.turning.draw(page, now, ...screen.at(this.view.x, this.view.y, this.view.z));
    // the last one is drawn once more, with the player in it
    this.playerOver.draw(page, screen, this.player, now);
    if (!this.turning.running) this.back = now, this.onTurned(this.turn);
  }

  /** When the next picture is wanted. */
  private schedule(screen: SceneScreen, now: number, more: boolean, beams: Beams): void {
    // in a pause a step begun is still ended
    const beaming = beams.some((b) => b.moves && screen.sees(b.x - b.r, b.y - b.r, 2 * b.r, 2 * b.r, 80, 80));
    const goes = more || beaming || this.glide.moving(now) || this.back !== null || this.sprites.moving, moves = !this.rest && (this.items.moving || this.marks.moving || this.mood.moving);
    this.followed = goes || moves;
    const later = this.rest ? Infinity : Math.min(this.sprites.wakeAt, this.items.away ? now + LOOK_AWAY : Infinity);
    this.at = this.followed ? 0 : Math.min(later, this.art.due, this.sprites.atlas.due);
  }

  /** Where the player is drawn. */
  private body(screen: SceneScreen): [number, number, number, number] | null {
    const { feet } = this.sprites, q = screen.zoom;
    if (!feet) return null;
    const [x, y] = screen.at(feet.x, feet.y, feet.z);
    return [x, y - 26 * q, 22 * q, 38 * q];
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

  /** The screen of a picture; made in a buffer, that one takes its size. */
  private screenAt(now: number): SceneScreen {
    const { view, css, ratio, finer, canvas: page } = this, { canvas } = this.ctx;
    this.window = this.sheets.art ? this.art.screen(now, view, css, ratio, this.sheets.scale * SHEET_SCALE, page.width) : finer > 1 ? fineWindow(view, css.w, css.h, ratio, finer) : null;
    if (!this.window) return new SceneScreen(view, page.width, page.height, ratio);
    const { screen } = this.window;
    if (canvas.width !== screen.w || canvas.height !== screen.h) canvas.width = screen.w, canvas.height = screen.h;
    return screen;
  }

  /** The last pass: the colours of pixel art, and the enlargement of the buffer over the page's canvas. */
  private present(): void {
    const { page, window } = this, night = !!this.mood.held;
    if (!window) return this.palette?.apply(this.ctx, night);
    const { from, span } = window, slip = this.turning.running ? null : this.sprites.slip;
    if (this.palette) return this.palette.enlarge(this.ctx, page, from, span, night, slip?.body);
    page.imageSmoothingEnabled = !this.pixel;
    page.drawImage(this.ctx.canvas, from[0], from[1], span[0], span[1], 0, 0, page.canvas.width, page.canvas.height);
    slip?.lay(this.ctx.canvas, page, from[0], from[1], page.canvas.width / span[0], page.canvas.height / span[1]);
  }

  private tellPlace(screen: SceneScreen): void {
    if (this.bare) return;
    // css px: from the buffer through its window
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

  /** The scene did not change: only the effects move over it, and the marks are drawn again on top. */
  private effectsOnly(now: number): boolean {
    const screen = this.effects?.again(this.ctx, now);
    if (!screen) return false;
    // the effects redrew from the scene without its night
    const start = performance.now();
    this.night();
    this.flies(screen, now);
    this.times.add("night", performance.now() - start);
    this.marks.over(this.ctx, screen, this.list.marks.values(), now);
    this.present();
    this.times.count();
    return true;
  }

  /** Since the last call: milliseconds per picture of each layer, and what is kept. */
  stats(): Omit<SceneStats, "fps" | "worst"> {
    const { effects } = this;
    const told = {
      ...this.times.take(),
      drawn: this.sprites.drawn + this.items.drawn,
      baked: this.ground.baked,
      sheets: this.sheets.count,
      sheetMB: Math.round((this.sheets.bytes + this.sheets.cellBytes + this.sprites.atlas.bytes + this.labels.bytes) / 1e6),
      effects: effects?.pictures ? Math.round(effects.spent / effects.pictures * 100) / 100 : 0,
      screenMB: Math.round(this.screenBytes / 1e6),
      groundMB: Math.round((this.ground.bytes + this.still.bytes) / 1e6),
    };
    if (effects) effects.spent = effects.pictures = 0;
    this.ground.baked = 0;
    return told;
  }

  /** What the picture itself takes: the page's canvas, the buffer of pixel art, what the last passes keep. */
  private get screenBytes(): number {
    const of = (c: { width: number; height: number }) => c.width * c.height * 4, { page, ctx } = this;
    return of(page.canvas) + (ctx === page ? 0 : of(ctx.canvas)) + (this.palette?.bytes ?? 0) + (this.nights?.bytes ?? 0) + (this.effects?.bytes ?? 0);
  }
}
