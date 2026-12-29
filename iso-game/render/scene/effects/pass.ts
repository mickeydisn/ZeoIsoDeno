/** The drawing of the effects on the graphics card: from the scene drawn in 2D to the finished picture. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { SceneLand } from "../land.ts";
import { LAND_SIDE } from "../land.ts";
import type { SceneScreen } from "../screen.ts";
import { Program, Target, texture, type Uniform } from "./glKit.ts";
import type { Detail } from "./governor.ts";
import { LandTexture, SIDE } from "./landTexture.ts";
import type { Look } from "./look.ts";
import type { Tops } from "../lightFaces.ts";
import { BLUR, FINAL, GUIDE, SHINE, SUN } from "./shaders.ts";

/** What one picture is made from. */
export interface PassInput {
  scene: OffscreenCanvas;
  /** What stands on the ground, alone, THINGS times smaller. */
  things: OffscreenCanvas;
  /** The marks of the hand on the ground, KEEP times smaller; null: none. */
  keep: OffscreenCanvas | null;
  /** The small picture of the night (mood.ts), the px of the scene for one of it, and the colour of its dark. */
  lamps: OffscreenCanvas;
  low: number;
  ambient: [number, number, number];
  /** What stands, for the shadows of the sun; null: none. */
  tops: Tops | null;
  screen: SceneScreen;
  land: SceneLand;
  look: Look;
  detail: Detail;
  /** Milliseconds. */
  now: number;
  /** False: only the effects moved since the last picture. */
  whole: boolean;
}

export const THINGS = 2, KEEP = 4;
/** The blurred pictures are this much smaller than the canvas. */
const SOFT = 4;

export class EffectsPass {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private final: Program;
  private guiding: Program;
  private shine: Program;
  private blur: Program;
  private textures: Record<"scene" | "things" | "keep" | "lamps" | "land" | "tops", WebGLTexture>;
  private sun: Program;
  private guide: Target;
  /** The shadows of the sun. */
  private cast: Target;
  private soft: [Target, Target];
  private wide: WebGLSampler;
  private lands: LandTexture | null = null;
  private landOf: SceneLand | null = null;
  private guided = "";
  private clock: Clock;

  /** Throws when the card cannot do it. `lost`: the card took the drawing back. */
  constructor(lost: () => void) {
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (isSoftware(card)) throw new Error(`drawn without a card: ${card}`);
    this.canvas.addEventListener("webglcontextlost", (e) => (e.preventDefault(), lost()));
    const programs = [GUIDE(LEVEL_PX), SHINE, BLUR, FINAL(LEVEL_PX), SUN(LEVEL_PX)].map((text) => new Program(gl, text));
    for (const p of programs) p.check();
    [this.guiding, this.shine, this.blur, this.final, this.sun] = programs;
    const { LINEAR, NEAREST, CLAMP_TO_EDGE, REPEAT } = gl;
    this.textures = {
      scene: texture(gl, LINEAR, CLAMP_TO_EDGE),
      things: texture(gl, LINEAR, CLAMP_TO_EDGE),
      keep: texture(gl, LINEAR, CLAMP_TO_EDGE),
      lamps: texture(gl, LINEAR, CLAMP_TO_EDGE),
      land: texture(gl, NEAREST, REPEAT),
      tops: texture(gl, LINEAR, CLAMP_TO_EDGE),
    };
    gl.bindTexture(gl.TEXTURE_2D, this.textures.land);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIDE, SIDE);
    this.guide = new Target(gl, NEAREST);
    this.cast = new Target(gl, LINEAR);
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
    const { gl, canvas, textures: t } = this, { width: w, height: h } = o.scene, { look, screen, detail } = o;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.clock.start();
    const [ox, oy] = screen.at(0, 0, 0), view = [ox, oy, screen.zoom, 0], night = o.ambient.some((c) => c < 0.995);
    if (o.whole) this.upload(t.scene, o.scene), this.upload(t.things, o.things);
    if (o.whole && night) this.upload(t.lamps, o.lamps);
    if (o.whole) o.keep ? this.upload(t.keep, o.keep) : this.nothing(t.keep);
    this.guideOf(o, view);
    const small = { w: Math.ceil(w / SOFT), h: Math.ceil(h / SOFT) };
    if (o.whole) {
      const [a, b] = this.soft;
      if (a.size(small.w, small.h)) b.size(small.w, small.h);
      this.shine.draw(a, small, { scene: t.scene, things: t.things, lamps: t.lamps }, {
        ambient: o.ambient, lit: night && detail > 0 ? 1 : 0, lampScale: [w / o.low / o.lamps.width, h / o.low / o.lamps.height],
      });
      const step = Math.max(0.5, Math.min(2.2, screen.zoom * 0.8));
      this.blur.draw(b, small, { from: a.texture }, { way: [step, 0] });
      this.blur.draw(a, small, { from: b.texture }, { way: [0, step] });
    }
    if (o.whole && look.sun > 0 && o.tops) this.shadows(o, o.tops, view);
    const values: Record<string, Uniform> = { ...look, view, ambient: o.ambient, time: o.now / 1000 % 5000 };
    if (!o.tops) values.sun = 0;
    if (detail < 2) values.clouds = values.rays = values.wind = 0;
    if (detail < 1) values.water = values.glow = 0;
    this.final.draw(null, { w, h }, { scene: t.scene, guide: this.guide.texture, things: t.things, soft: this.soft[0].texture, keep: t.keep, thrown: this.cast.texture }, values);
    this.clock.stop();
    gl.flush();
  }

  /** Gives the card its memory back at once: a browser keeps few contexts. */
  free(): void {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.canvas.width = this.canvas.height = 1;
  }

  private shadows({ scene, screen, look }: PassInput, tops: Tops, view: number[]): void {
    const { gl, textures: t } = this, lands = this.lands!, w = Math.ceil(scene.width / 2), h = Math.ceil(scene.height / 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tops);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, tops.n, tops.n, 0, gl.RG, gl.FLOAT, tops.heights);
    this.cast.size(w, h);
    this.sun.draw(this.cast, { w, h }, { land: t.land, tops: t.tops }, {
      view, size: [screen.w, screen.h], range: [lands.low, lands.high], sunTo: look.sunTo,
      map: [tops.x, tops.y, tops.side], heights: [tops.base, Math.max(tops.highest, -1000)],
    });
  }

  /** The tile under each pixel, looked for again only when the view or the land changed. */
  private guideOf({ land, screen, scene, detail }: PassInput, view: number[]): void {
    const { gl } = this;
    if (land !== this.landOf) {
      this.landOf = land;
      this.lands = new LandTexture(land, (x, y, bytes) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.textures.land);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, LAND_SIDE, LAND_SIDE, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      });
    }
    const lands = this.lands!;
    lands.update(screen);
    const k = detail === 2 ? 1 : 2, w = Math.ceil(scene.width / k), h = Math.ceil(scene.height / k);
    const key = `${view} ${w} ${h} ${lands.version} ${lands.low} ${lands.high}`;
    if (key === this.guided) return;
    this.guided = key;
    this.guide.size(w, h);
    gl.bindSampler(1, this.wide);
    this.guiding.draw(this.guide, { w, h }, { land: this.textures.land, wide: this.textures.land }, {
      view, size: [scene.width, scene.height], range: [lands.low, lands.high], middle: Math.round(screen.view.z),
    });
    gl.bindSampler(1, null);
  }

  private upload(to: WebGLTexture, from: OffscreenCanvas): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, to);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);
  }
  private nothing(to: WebGLTexture): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, to);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
}

/** The time the card takes, when it says it (EXT_disjoint_timer_query_webgl2): one picture measured at a time. */
class Clock {
  cost: number | null = null;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private asked: WebGLQuery | null = null;
  private running = false;

  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  start(): void {
    const { gl, ext, asked } = this;
    if (!ext) return;
    if (asked) {
      if (!gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) return;
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.cost = gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(asked);
    }
    this.asked = gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this.asked!);
    this.running = true;
  }
  stop(): void {
    if (this.running) this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT);
    this.running = false;
  }
}

/** The processor drawing in place of a card: far too slow for this. */
export const isSoftware = (card: string): boolean => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(card);
