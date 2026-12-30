/**
 * The beautiful effects of the scene, on or off while playing. The page's canvas keeps its 2D context for its whole
 * life. ON: the scene is drawn on a canvas of its own, the card makes the picture from it (pass.ts), and that picture is
 * copied on the page's canvas; the marks of the hand are drawn after, exact. No second canvas to lay over the page, so
 * nothing blinks. OFF: nothing of this exists and the scene is drawn straight on the page's canvas, as before.
 * No WebGL2, a card taken back, a drawing without a card, an error: OFF by itself, and the page is told.
 */
import type { SceneEffects as Wanted, SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import type { SceneMark, SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "../land.ts";
import { darkOf } from "../mood.ts";
import type { SceneScreen } from "../screen.ts";
import { type Detail, Governor } from "./governor.ts";
import { type Look, lookAt, pixelNightLook } from "./look.ts";
import { EffectsPass, KEEP, type PassInput, SMALL, THINGS } from "./pass.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
type Told = (state: SceneToPage["effects"]) => void;
/** What is used of EffectsPass: a test gives its own. */
export type Pass = Pick<EffectsPass, "canvas" | "lost" | "draw" | "free" | "cost">;
/** What the drawer knows of the picture just drawn. */
export type Drawn = Pick<PassInput, "screen" | "land" | "lamps" | "low" | "lampLead" | "tops" | "trail" | "calm" | "heats" | "body"> & { mood: SceneMood };
/** The marks that lie on the ground, under what stands (marks.ts, `under`). */
const FLAT = new Set(["tiles", "radius", "route"]);

/** Seconds the rain takes to wet the ground, and the ground to dry. */
const SOAK = 20, DRY = 45;

/** How wet the ground is `dt` seconds later, under a rain of this strength (0: none). Pure. */
export function soaked(wet: number, rain: number, dt: number): number {
  const most = rain > 0 ? 0.55 + 0.45 * Math.min(1, rain) : 0;
  return wet < most ? Math.min(most, wet + dt / SOAK) : Math.max(most, wet - dt / DRY);
}

/** Px of a screen on which the effects are made half as large at once. */
const MANY = 3_500_000;

/** Milliseconds between two pictures when only the effects move. */
const REST = 1000 / 31;

export class SceneEffects {
  private pass: Pass | null = null;
  private scene: Ctx | null = null;
  /** What stands on the ground, drawn alone: its shape gives the shades. Then the same, smaller. */
  private stand: Ctx | null = null;
  private small: Ctx | null = null;
  /** The plants that are in the pictures of the land, as small; `plantsOf`: the view they were drawn for, "" none. */
  private grown: Ctx | null = null;
  private plantsOf = "";
  private kept: Ctx | null = null;
  private keeps = false;
  private governor = new Governor();
  private last = 0;
  private wanted: Wanted = { on: false, strength: "normal" };
  /** The last picture. */
  private drawn: Drawn | null = null;
  private look: Look | null = null;
  private size = { w: 0, h: 0 };
  /** How wet the ground is; -1: not known yet, as the sky is now. */
  private wet = -1;
  /** Pictures a second at most (0: no limit): slower, each may cost more. */
  pace = 0;
  spent = 0;
  pictures = 0;

  /** `pixel`: pixel art, whose night is laid after the effects (nightPass.ts): they get the scene not darkened. */
  constructor(private tell: Told = () => {}, private make: (lost: () => void) => Pass = (lost) => new EffectsPass(lost), private pixel = false) {}

  get on(): boolean {
    return this.pass !== null;
  }

  /** The sun's shadows are wanted (absent: yes). */
  get sunShadows(): boolean {
    return this.wanted.sunShadows !== false;
  }

  /** The grass moves and keeps the trails (absent: yes). */
  get liveGrass(): boolean {
    return this.wanted.liveGrass !== false;
  }

  /** The fireflies of this mood are wanted now. */
  get fireflies(): boolean {
    return this.on && this.governor.detail > 0 && this.wanted.fireflies !== false;
  }

  /** What flies up from the grass under the steps is wanted. */
  get stepsStir(): boolean {
    return this.on && this.governor.detail > 0 && this.wanted.stepsStir !== false;
  }

  /** The butterflies are wanted, with their flowers. */
  get butterflies(): boolean {
    return this.on && this.governor.detail > 0 && this.wanted.flowers !== false;
  }

  /** Of its canvases (what the card keeps of its own is not known). */
  get bytes(): number {
    return [this.scene?.canvas, this.stand?.canvas, this.small?.canvas, this.grown?.canvas, this.kept?.canvas, this.pass?.canvas].reduce((n, c) => n + (c ? c.width * c.height * 4 : 0), 0);
  }

  set(wanted: Wanted): void {
    const again = wanted.on && !this.pass;
    this.wanted = wanted;
    if (!wanted.on) this.stop();
    else if (again) {
      this.governor = new Governor();
      try {
        const pass: Pass = this.make(() => this.pass === pass && this.fail());
        this.pass = pass;
      } catch (e) {
        return this.fail(e);
      }
    }
    this.say();
  }

  /** Where to draw the scene of this picture, or null: straight on the page's canvas. */
  begin(w: number, h: number): Ctx | null {
    if (!this.pass) return null;
    if (this.pass.lost) return this.fail(), null;
    this.scene = sized(this.scene, w, h, false);
    if (w !== this.size.w || h !== this.size.h) this.drawn = null;
    this.size = { w, h };
    // small already, it stays as it is
    this.governor.halves = !this.pixel && w * h >= SMALL;
    // so many px would be too dear in any case: the effects do not start whole to change a moment later
    if (this.governor.halves && w * h > MANY) this.governor.half = true;
    return this.scene;
  }

  /** The marks lying on the ground, drawn once more apart, small: the effects leave their colours alone. */
  keep(screen: SceneScreen, ratio: number, marks: ReadonlyMap<string, SceneMark>, draw: (ctx: Ctx, screen: SceneScreen) => void): void {
    this.keeps = [...marks.values()].some((m) => FLAT.has(m.shape));
    if (!this.keeps) return;
    // pixel art: small already, and coarser its edges would tremble as the view moves
    const k = this.less === 1 ? 1 : KEEP, w = Math.ceil(screen.w / k), h = Math.ceil(screen.h / k), kept = this.kept = sized(this.kept, w, h, true);
    kept.clearRect(0, 0, w, h);
    draw(kept, screen.smaller(k, ratio));
  }

  /** Where to draw what stands on the ground, alone. */
  things(): Ctx {
    const { w, h } = this.size;
    this.stand = sized(this.stand, w, h, true);
    this.stand.globalAlpha = 1;
    this.stand.globalCompositeOperation = "source-over";
    this.stand.clearRect(0, 0, w, h);
    return this.stand;
  }
  /** What stands is seen this much smaller. A small picture (pixel art, the light version): as it is, or a thin trunk would come and go as the view moves. */
  private get less(): number {
    return this.pixel || this.size.w * this.size.h < SMALL ? 1 : THINGS;
  }
  /** The plants held in the ground stand too. Drawn again only when `key` says the view or the land changed; "": none are held. */
  plants(key: string, draw: (ctx: Ctx, less: number) => void): void {
    if (key === this.plantsOf) return;
    this.plantsOf = key;
    if (!key) return;
    const { w, h } = this.size, k = this.less, g = this.grown = sized(this.grown, Math.ceil(w / k), Math.ceil(h / k), true);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.imageSmoothingEnabled = !this.pixel;
    g.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
    draw(g, k);
  }
  /** Takes the plants and houses held in the ground out of `layer`, as large as the scene. */
  uncover(layer: Ctx): void {
    if (!this.plantsOf) return;
    layer.globalCompositeOperation = "destination-out";
    layer.imageSmoothingEnabled = !this.pixel;
    layer.drawImage(this.grown!.canvas, 0, 0, this.size.w, this.size.h);
    layer.globalCompositeOperation = "source-over";
  }
  /** What stands is drawn: it goes on the scene, and in small for its shape. */
  join(): void {
    const { stand, size: { w, h } } = this, k = this.less, sw = Math.ceil(w / k), sh = Math.ceil(h / k);
    this.scene!.globalAlpha = 1;
    this.scene!.drawImage(stand!.canvas, 0, 0);
    if (k === 1) {
      // as large: it is its own shape, no copy is made
      if (this.plantsOf) stand!.drawImage(this.grown!.canvas, 0, 0);
      return;
    }
    this.small = sized(this.small, sw, sh, true);
    this.small.globalCompositeOperation = "copy";
    this.small.imageSmoothingEnabled = !this.pixel;
    this.small.drawImage(stand!.canvas, 0, 0, w / k, h / k);
    if (!this.plantsOf) return;
    this.small.globalCompositeOperation = "source-over";
    this.small.drawImage(this.grown!.canvas, 0, 0);
  }

  /**
   * The scene is drawn: makes the picture and puts it on the page's canvas. `wait`: the time since the picture before,
   * when the two followed each other as fast as they could.
   */
  end(to: Ctx, drawn: Drawn, now: number, wait?: number): void {
    this.drawn = drawn;
    this.look = (this.pixel ? pixelNightLook : lookAt)(drawn.mood, this.wanted.strength);
    if (this.wanted.treeWind === false) this.look.wind = 0;
    if (this.wanted.morningMist === false) this.look.mist = 0;
    if (this.wanted.flowers === false) this.look.flowers = 0;
    if (this.wanted.cloudShadows === false) this.look.clouds = 0;
    this.present(to, now, true, wait);
  }

  /** When the effects alone want their next picture (ms); Infinity: nothing of them moves. */
  get next(): number {
    return this.pass && this.drawn && this.governor.detail > 0 ? this.last + REST : Infinity;
  }

  /** Nothing of the scene changed: only the effects move. The view of the picture made, or null when it is not time. */
  again(to: Ctx, now: number): SceneScreen | null {
    const { drawn } = this;
    if (!this.pass || !drawn || now - this.last < REST) return null;
    return this.present(to, now, false) ? drawn.screen : null;
  }

  private present(to: Ctx, now: number, whole: boolean, wait?: number): boolean {
    const { pass, scene, drawn, look } = this, small = this.less === 1 ? this.stand : this.small;
    if (!pass || !scene || !small || !drawn || !look) return false;
    const rain = drawn.mood.rain ?? 0, heats = this.wanted.hotAir === false ? [] : drawn.heats;
    // a pause does not dry it at once
    this.wet = this.wanted.wetGround === false ? -1 : this.wet < 0 ? soaked(0, rain, Infinity) : soaked(this.wet, rain, Math.min(1, Math.max(0, now - this.last) / 1000));
    const start = performance.now(), dark = darkOf(this.pixel ? 0 : drawn.mood.night).map((c) => c / 255) as [number, number, number];
    try {
      pass.draw({ ...drawn, heats, rain, wetness: Math.max(0, this.wet), pixel: this.pixel, scene: scene.canvas, things: small.canvas, keep: this.keeps ? this.kept!.canvas : null, ambient: dark, look, detail: this.governor.detail, half: this.governor.half, now, whole });
      if (pass.lost) throw new Error("the card was taken back");
      to.drawImage(pass.canvas, 0, 0);
    } catch (e) {
      // this picture is still shown, plain
      to.drawImage(scene.canvas, 0, 0);
      this.fail(e);
      return true;
    }
    const cost = performance.now() - start + (pass.cost ?? 0);
    this.spent += cost, this.pictures++;
    this.governor.pace = this.pace;
    if (this.governor.picture(cost, wait)) this.say();
    this.last = now;
    return true;
  }

  private say(): void {
    this.tell({ on: this.on, detail: this.governor.detail as Detail });
  }
  private fail(e?: unknown): void {
    if (e) console.info("Effects off:", (e as Error).message);
    this.stop();
    this.tell({ on: false, detail: 0, refused: true });
  }
  private stop(): void {
    this.pass?.free();
    for (const c of [this.scene, this.stand, this.small, this.grown, this.kept]) if (c) c.canvas.width = c.canvas.height = 1;
    this.pass = this.scene = this.stand = this.small = this.grown = this.kept = this.drawn = this.look = null;
    this.keeps = false;
    this.plantsOf = "";
    this.wet = -1;
    this.last = this.spent = this.pictures = 0;
  }
}

/** This canvas at this size, or a new one. */
function sized(ctx: Ctx | null, w: number, h: number, alpha: boolean): Ctx {
  if (!ctx) return new OffscreenCanvas(w, h).getContext("2d", { alpha })! as Ctx;
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) ctx.canvas.width = w, ctx.canvas.height = h;
  return ctx;
}
