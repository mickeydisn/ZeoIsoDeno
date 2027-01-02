/** The drawing of the effects on the graphics card: from the scene drawn in 2D to the finished picture. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { LAND_SIDE, type SceneLand } from "../ground/land.ts";
import type { Tops } from "../light/lightFaces.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { Clock } from "./clock.ts";
import { context, Program, Target, texture, type Uniform, TopsTexture, upload, uploadNothing } from "./glKit.ts";
import { coarse, grid, type Grid } from "./grid.ts";
import { LandTexture, SIDE } from "./landTexture.ts";
import type { PassInput } from "./passInput.ts";
import { PIECE, type Trail, TRAIL_SIDE } from "./trail.ts";
import { ADD, BLUR, FINAL, GRAINS, grains, GUIDE, HEATS, MIST, SHINE, SUN } from "./shaders/mod.ts";

export const THINGS = 2, KEEP = 4;
/** Px of a small picture (pixel art, the light version), at most. */
export const SMALL = 800_000;
/** The blurred pictures are this much smaller than the canvas. */
const SOFT = 4;
/** The mist drifts so slowly that it is drawn again only this often, while the view is still. */
const HAZE_MS = 130;

export class EffectsPass {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private final: Program;
  private guiding: Program;
  private shine: Program;
  private blur: Program;
  private textures: Record<"scene" | "things" | "keep" | "lamps" | "land" | "trail" | "grains", WebGLTexture>;
  private tops: TopsTexture;
  private sun: Program;
  private mist: Program;
  private adding: Program;
  /** What the effects change, half as large. */
  private change: Target;
  private guide: Target;
  /** The shadows of the sun. */
  private cast: Target;
  private soft: [Target, Target];
  /** The mist, and the view and the time it was drawn for. */
  private haze: Target;
  private hazeOf = "";
  private hazeAt = 0;
  private wide: WebGLSampler;
  private lands: LandTexture | null = null;
  private landOf: SceneLand | null = null;
  private trailOf: Trail | null = null;
  private guided = "";
  private clock: Clock;

  /** Throws when the card cannot do it. `lost`: the card took the drawing back. */
  constructor(lost: () => void) {
    const gl = this.gl = context(this.canvas);
    this.canvas.addEventListener("webglcontextlost", (e) => (e.preventDefault(), lost()));
    const programs = [GUIDE(LEVEL_PX), SHINE, BLUR, FINAL(LEVEL_PX), SUN(LEVEL_PX), MIST(LEVEL_PX), ADD].map((text) => new Program(gl, text));
    for (const p of programs) p.check();
    [this.guiding, this.shine, this.blur, this.final, this.sun, this.mist, this.adding] = programs;
    const { LINEAR, NEAREST, CLAMP_TO_EDGE, REPEAT } = gl;
    this.textures = {
      scene: texture(gl, LINEAR, CLAMP_TO_EDGE),
      things: texture(gl, LINEAR, CLAMP_TO_EDGE),
      keep: texture(gl, LINEAR, CLAMP_TO_EDGE),
      lamps: texture(gl, LINEAR, CLAMP_TO_EDGE),
      land: texture(gl, NEAREST, REPEAT),
      trail: texture(gl, NEAREST, REPEAT),
      grains: texture(gl, LINEAR, REPEAT),
    };
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, GRAINS, GRAINS, 0, gl.RED, gl.FLOAT, grains());
    gl.bindTexture(gl.TEXTURE_2D, this.textures.land);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIDE, SIDE);
    this.tops = new TopsTexture(gl);
    this.guide = new Target(gl, NEAREST);
    this.cast = new Target(gl, LINEAR);
    this.haze = new Target(gl, LINEAR);
    this.change = new Target(gl, LINEAR, true);
    this.soft = [new Target(gl, LINEAR), new Target(gl, LINEAR)];
    // the same land read softly, between its tiles
    this.wide = gl.createSampler()!;
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.samplerParameteri(this.wide, f, LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.samplerParameteri(this.wide, w, REPEAT);
    gl.bindVertexArray(gl.createVertexArray());
    this.clock = new Clock(gl);
  }

  get lost(): boolean {
    return this.gl.isContextLost();
  }
  /** Milliseconds the card spent on one of the last pictures; null: it does not say. */
  get cost(): number | null {
    return this.clock.cost;
  }

  draw(o: PassInput): void {
    const { gl, canvas } = this, { width: w, height: h } = o.scene, { screen } = o;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.clock.start();
    const [ox, oy] = screen.at(0, 0, 0), view = [ox, oy, screen.zoom, 0], night = o.ambient.some((c) => c < 0.995);
    // where `lamps` lies on the canvas
    const lamps = { lampLead: [o.lampLead[0] / w, o.lampLead[1] / h], lampScale: [w / o.low / o.lamps.width, h / o.low / o.lamps.height] };
    if (o.whole) this.uploadPictures(o, night);
    const guided = this.guideOf(o, view);
    const soft = grid(o, view, SOFT), cast = grid(o, view, coarse(o.scene));
    if (o.whole) this.soften(o, soft, { ...lamps, lit: night && o.detail > 0 ? 1 : 0 });
    if (o.whole && o.look.sun > 0 && o.tops) this.shadows(o, o.tops, view, cast);
    const values = this.uniforms(o, view);
    if (Number(values.mist) > 0.01) this.hazed(o, view, soft);
    Object.assign(values, lamps, { lit: night ? 1 : 0, castGrid: [...cast.span, ...cast.lead], softGrid: [...soft.span, ...soft.lead], guideGrid: [...guided.span, ...guided.lead] });
    this.finish(o, view, values);
    this.clock.stop();
    gl.flush();
  }

  private uploadPictures({ scene, things, lamps, keep }: PassInput, night: boolean): void {
    const { gl, textures: t } = this;
    upload(gl, t.scene, scene), upload(gl, t.things, things);
    if (night) upload(gl, t.lamps, lamps);
    keep ? upload(gl, t.keep, keep) : uploadNothing(gl, t.keep);
  }

  /** The halo of what shines and the things that stand, small and blurred: across, then down. */
  private soften({ ambient, screen }: PassInput, small: Grid, lit: Record<string, Uniform>): void {
    const { textures: t } = this, { w, h } = small, [a, b] = this.soft;
    if (a.size(w, h)) b.size(w, h);
    this.shine.draw(a, small, { scene: t.scene, things: t.things, lamps: t.lamps }, { ambient, ...lit, span: small.span, lead: small.lead });
    const step = Math.max(0.5, Math.min(2.2, screen.zoom * 0.8));
    this.blur.draw(b, small, { from: a.texture }, { way: [step, 0] });
    this.blur.draw(a, small, { from: b.texture }, { way: [0, step] });
  }

  /** The values of FINAL that follow the detail and what the player asked for; sends the new steps in the grass. */
  private uniforms(o: PassInput, view: number[]): Record<string, Uniform> {
    const { look, screen, detail } = o, { width: w, height: h } = o.scene;
    const values: Record<string, Uniform> = { ...look, view, ambient: o.ambient, time: o.now / 1000 % 5000 };
    if (!o.tops) values.sun = 0;
    const near = o.trail && detail > 0 ? closeness(screen) : 0;
    values.grass = look.grass * near;
    if (near) values.tick = this.trodden(o.trail!, o.now), values.breeze = o.calm ? 0 : 1;
    values.pixel = o.pixel ? 1 : 0, values.coarse = o.pixel || w * h < SMALL ? 1 : 0;
    if (o.calm) values.wind = 0;
    values.wetness = o.wetness, values.rain = o.rain, values.mirror = detail === 2 ? 1 : 0;
    values.heats = detail === 2 && !o.calm ? Math.min(HEATS, o.heats.length / 4) : 0;
    if (values.heats) values["heat[0]"] = Array.from({ length: HEATS * 4 }, (_, i) => o.heats[i] ?? 0);
    if (detail < 1) values.mist = values.wind = values.flowers = 0;
    if (detail < 2) values.clouds = values.rays = 0;
    if (detail < 1) values.water = values.glow = 0;
    values.body = o.body ?? [0, 0, 0, 0];
    return values;
  }

  /** FINAL on the canvas; or made half as large, then what it changed is laid on the scene. */
  private finish(o: PassInput, view: number[], values: Record<string, Uniform>): void {
    const { textures: t } = this, size = { w: o.scene.width, h: o.scene.height };
    // its px keep their place on the land too (Grid)
    const half = o.half ? grid(o, view, 2) : null, halfGrid = half ? [...half.span, ...half.lead] : [0, 0, 0, 0];
    values.halfGrid = halfGrid;
    if (half) this.change.size(half.w, half.h);
    this.final.draw(half ? this.change : null, half ?? size, { lamps: t.lamps, scene: t.scene, guide: this.guide.texture, things: t.things, soft: this.soft[0].texture, keep: t.keep, thrown: this.cast.texture, trail: t.trail, haze: this.haze.texture, grains: t.grains }, values);
    if (half) this.adding.draw(null, size, { scene: t.scene, change: this.change.texture }, { halfGrid });
  }

  /** Gives the card its memory back at once: a browser keeps few contexts. */
  free(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width = this.canvas.height = 1;
  }

  /** Sends the new steps; the time they are told in. */
  private trodden(trail: Trail, now: number): number {
    const { gl } = this, tick = trail.tick(now);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.trail);
    if (trail !== this.trailOf) {
      this.trailOf = trail;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TRAIL_SIDE, TRAIL_SIDE, 0, gl.RGBA, gl.UNSIGNED_BYTE, trail.bytes);
      trail.flush(() => {});
      return tick;
    }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, TRAIL_SIDE);
    trail.flush((x, y) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, PIECE, PIECE, gl.RGBA, gl.UNSIGNED_BYTE, trail.bytes, (y * TRAIL_SIDE + x) * 4));
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    return tick;
  }

  private shadows({ look }: PassInput, tops: Tops, view: number[], { w, h, span, lead }: Grid): void {
    const { textures: t } = this, lands = this.lands!;
    this.tops.send(tops);
    this.cast.size(w, h);
    this.sun.draw(this.cast, { w, h }, { land: t.land, tops: this.tops.heights, feet: this.tops.feet }, {
      view, size: span, lead, range: [lands.low, lands.high], sunTo: look.sunTo,
      map: [tops.x, tops.y, tops.side], heights: [tops.base, Math.max(tops.highest, -1000)],
    });
  }

  private hazed({ screen, now, calm }: PassInput, view: number[], small: Grid): void {
    const { gl } = this, lands = this.lands!, key = `${view} ${small.w} ${small.h} ${lands.version}`;
    if (key === this.hazeOf && now - this.hazeAt < HAZE_MS) return;
    this.hazeOf = key, this.hazeAt = now;
    this.haze.size(small.w, small.h);
    gl.bindSampler(1, this.wide);
    this.mist.draw(this.haze, small, { land: this.textures.land, wide: this.textures.land, grains: this.textures.grains }, {
      view, size: small.span, lead: small.lead, range: [lands.low, lands.high], middle: Math.round(screen.view.z), time: calm ? 0 : now / 1000 % 5000,
    });
    gl.bindSampler(1, null);
  }

  /** The tile under each pixel, looked for again only when the view or the land changed. */
  private guideOf({ land, screen, scene, detail, pixel, half }: PassInput, view: number[]): Grid {
    const { gl } = this;
    if (land !== this.landOf) {
      this.landOf = land;
      this.guided = this.hazeOf = "";
      this.lands = new LandTexture(land, (x, y, bytes) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.textures.land);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, LAND_SIDE, LAND_SIDE, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      });
    }
    const lands = this.lands!;
    lands.update(screen);
    // pixel art: small already
    const all: Grid = { w: scene.width, h: scene.height, span: [scene.width, scene.height], lead: [0, 0] }, to = (detail === 2 && !half) || pixel ? all : grid({ scene }, view, 2), { w, h } = to;
    const key = `${view} ${w} ${h} ${lands.version} ${lands.low} ${lands.high}`;
    if (key === this.guided) return to;
    this.guided = key;
    this.guide.size(w, h);
    gl.bindSampler(1, this.wide);
    this.guiding.draw(this.guide, { w, h }, { land: this.textures.land, wide: this.textures.land }, {
      view, size: to.span, lead: to.lead, range: [lands.low, lands.high], middle: Math.round(screen.view.z),
    });
    gl.bindSampler(1, null);
    return to;
  }
}

/** 1 near the grass, 0 when so much land is seen that its blades would only be noise. */
function closeness({ w, h, zoom }: Pick<SceneScreen, "w" | "h" | "zoom">): number {
  const tiles = (w / (SX * zoom) + h / (SY * zoom)) / 2;
  return Math.min(1, Math.max(0, (118 - tiles) / 30));
}
