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
import { PIECE, type Trail, TRAIL_SIDE } from "./trail.ts";
import type { Tops } from "../lightFaces.ts";
import { ADD, BLUR, FINAL, GRAINS, grains, GUIDE, HEATS, MIST, SHINE, SUN } from "./shaders.ts";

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
  /** Px of the scene before the first one of `lamps`. */
  lampLead: [number, number];
  ambient: [number, number, number];
  /** What stands, for the shadows of the sun; null: none. */
  tops: Tops | null;
  /** Where the grass was walked on; null: the grass is left as drawn. */
  trail: Trail | null;
  /** The fires, four numbers each: x, y, how wide (px of the scene), how hot (0 to 1). */
  heats: readonly number[];
  /** Where the player stands: x, y, half as wide, half as high (px of the scene); null: nobody. */
  body: readonly [number, number, number, number] | null;
  /** How wet the ground is, and how hard it rains, 0 to 1. */
  wetness: number;
  rain: number;
  /** The grass and the trees stand still (the player wants fewer moves). */
  calm: boolean;
  /** Drawn px by px. */
  pixel: boolean;
  screen: SceneScreen;
  land: SceneLand;
  look: Look;
  detail: Detail;
  /** The effects are made half as large, and what they change is laid on the scene, whose own px stay. */
  half: boolean;
  /** Milliseconds. */
  now: number;
  /** False: only the effects moved since the last picture. */
  whole: boolean;
}

export const THINGS = 2, KEEP = 4;
/** Px of a small picture (pixel art, the light version), at most. */
export const SMALL = 800_000;
/** The blurred pictures are this much smaller than the canvas. */
const SOFT = 4;
/** The mist drifts so slowly that it is drawn again only this often, while the view is still. */
const HAZE_MS = 130;
/** Px the shadows of the sun are looked for in, at most. */
const CAST = 300_000;

/** A picture coarser than the scene, for what is soft. Its px keep their place on the land: laid from the corner of the screen, they would fall elsewhere at each step and the edges would flicker. */
export interface Grid {
  w: number;
  h: number;
  /** Px of the scene it covers, and those before the first one of the scene. */
  span: [number, number];
  lead: [number, number];
}
/** One px of it for `k` x `k` of the scene. `view`: where the origin of the land is on the scene. */
export function grid({ scene }: { scene: { width: number; height: number } }, view: number[], k: number): Grid {
  const lead = (v: number) => ((-Math.round(v)) % k + k) % k, x = lead(view[0]), y = lead(view[1]), w = Math.ceil((scene.width + k) / k), h = Math.ceil((scene.height + k) / k);
  return { w, h, span: [w * k, h * k], lead: [x, y] };
}
/** On a big canvas one px in 3 or 4 is enough for the shadows of the sun: they are soft, and dear when much land is seen. */
function coarse({ scene }: PassInput): number {
  let k = 2;
  while (scene.width * scene.height / (k * k) > CAST) k++;
  return k;
}

export class EffectsPass {
  readonly canvas = new OffscreenCanvas(1, 1);
  private gl: WebGL2RenderingContext;
  private final: Program;
  private guiding: Program;
  private shine: Program;
  private blur: Program;
  private textures: Record<"scene" | "things" | "keep" | "lamps" | "land" | "tops" | "feet" | "trail" | "grains", WebGLTexture>;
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
    const gl = this.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (isSoftware(card)) throw new Error(`drawn without a card: ${card}`);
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
      tops: texture(gl, LINEAR, CLAMP_TO_EDGE),
      feet: texture(gl, LINEAR, CLAMP_TO_EDGE),
      trail: texture(gl, NEAREST, REPEAT),
      grains: texture(gl, LINEAR, REPEAT),
    };
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, GRAINS, GRAINS, 0, gl.RED, gl.FLOAT, grains());
    gl.bindTexture(gl.TEXTURE_2D, this.textures.land);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, SIDE, SIDE);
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
    const { gl, canvas, textures: t } = this, { width: w, height: h } = o.scene, { look, screen, detail } = o;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h;
    this.clock.start();
    const [ox, oy] = screen.at(0, 0, 0), view = [ox, oy, screen.zoom, 0], night = o.ambient.some((c) => c < 0.995);
    if (o.whole) this.upload(t.scene, o.scene), this.upload(t.things, o.things);
    if (o.whole && night) this.upload(t.lamps, o.lamps);
    if (o.whole) o.keep ? this.upload(t.keep, o.keep) : this.nothing(t.keep);
    const guided = this.guideOf(o, view);
    const soft = grid(o, view, SOFT), cast = grid(o, view, coarse(o)), small = { w: soft.w, h: soft.h };
    if (o.whole) {
      const [a, b] = this.soft;
      if (a.size(small.w, small.h)) b.size(small.w, small.h);
      this.shine.draw(a, small, { scene: t.scene, things: t.things, lamps: t.lamps }, {
        ambient: o.ambient, lit: night && detail > 0 ? 1 : 0, lampLead: [o.lampLead[0] / w, o.lampLead[1] / h], lampScale: [w / o.low / o.lamps.width, h / o.low / o.lamps.height], span: soft.span, lead: soft.lead,
      });
      const step = Math.max(0.5, Math.min(2.2, screen.zoom * 0.8));
      this.blur.draw(b, small, { from: a.texture }, { way: [step, 0] });
      this.blur.draw(a, small, { from: b.texture }, { way: [0, step] });
    }
    if (o.whole && look.sun > 0 && o.tops) this.shadows(o, o.tops, view, cast);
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
    if (Number(values.mist) > 0.01) this.hazed(o, view, soft);
    if (detail < 2) values.clouds = values.rays = 0;
    if (detail < 1) values.water = values.glow = 0;
    values.castGrid = [...cast.span, ...cast.lead], values.softGrid = [...soft.span, ...soft.lead], values.guideGrid = [...guided.span, ...guided.lead];
    values.body = o.body ?? [0, 0, 0, 0];
    values.lit = night ? 1 : 0, values.lampLead = [o.lampLead[0] / w, o.lampLead[1] / h], values.lampScale = [w / o.low / o.lamps.width, h / o.low / o.lamps.height];
    // its px keep their place on the land too (Grid)
    const half = o.half ? grid(o, view, 2) : null, to = half ? this.change : null;
    values.halfGrid = half ? [...half.span, ...half.lead] : [0, 0, 0, 0];
    if (half) this.change.size(half.w, half.h);
    this.final.draw(to, half ?? { w, h }, { lamps: t.lamps, scene: t.scene, guide: this.guide.texture, things: t.things, soft: this.soft[0].texture, keep: t.keep, thrown: this.cast.texture, trail: t.trail, haze: this.haze.texture, grains: t.grains }, values);
    if (half) this.adding.draw(null, { w, h }, { scene: t.scene, change: this.change.texture }, { halfGrid: values.halfGrid });
    this.clock.stop();
    gl.flush();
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
    const { gl, textures: t } = this, lands = this.lands!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tops);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, tops.n, tops.n, 0, gl.RG, gl.FLOAT, tops.heights);
    gl.bindTexture(gl.TEXTURE_2D, t.feet);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, tops.n, tops.n, 0, gl.RED, gl.FLOAT, tops.feet);
    this.cast.size(w, h);
    this.sun.draw(this.cast, { w, h }, { land: t.land, tops: t.tops, feet: t.feet }, {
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

/** 1 near the grass, 0 when so much land is seen that its blades would only be noise. */
export function closeness({ w, h, zoom }: Pick<SceneScreen, "w" | "h" | "zoom">): number {
  const tiles = (w / (SX * zoom) + h / (SY * zoom)) / 2;
  return Math.min(1, Math.max(0, (118 - tiles) / 30));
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
