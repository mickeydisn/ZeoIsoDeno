/** The marks lying on the ground. Far away plants and houses are in the picture of the ground: the marks go behind them all the same. */
import type { SceneMark } from "@iso-game/protocol/scene.ts";
import type { SceneEffects } from "../effects/effects.ts";
import type { GroundPictures } from "./groundPictures.ts";
import type { SceneLand } from "./land.ts";
import type { Marks } from "../marks.ts";
import { lyingPart } from "./patches.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { SpritePass } from "../spritePass.ts";

/** The marks painted on the ground. */
const LYING = new Set(["tiles", "radius", "route", "ghost"]);

export class GroundMarks {
  /** The marks of the ground, before what stands is taken out of them. */
  private layer = new OffscreenCanvas(1, 1).getContext("2d")!;

  constructor(private land: SceneLand, private ground: GroundPictures, private sprites: SpritePass, private marks: Marks, private pixel: boolean) {}

  /** `effects`: they hold what stands, when they draw this picture; null: none. */
  draw(ctx: OffscreenCanvasRenderingContext2D, screen: SceneScreen, marks: SceneMark[], effects: SceneEffects | null): void {
    if (!this.ground.far || !marks.some((m) => LYING.has(m.shape))) return this.marks.under(ctx, screen, marks);
    // often one tile under the mouse: only there are the plants drawn again
    const part = effects ? { l: 0, t: 0, r: screen.w, b: screen.h } : lyingPart(screen, this.land, marks);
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
    if (effects) effects.uncover(layer);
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
}
