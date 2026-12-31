/** The player alone, upright over the turning pictures (turnAnim.ts), with the dark of the hour. */
import { darkOf } from "../light/mood.ts";
import type { SceneList } from "../sceneList.ts";
import type { SceneScreen } from "./screen.ts";
import type { SpritePass } from "../spritePass.ts";

export class PlayerOver {
  private alone = new OffscreenCanvas(1, 1);

  constructor(private list: SceneList, private sprites: SpritePass, private pixel: boolean) {}

  draw(page: OffscreenCanvasRenderingContext2D, screen: SceneScreen, player: string | undefined, now: number): void {
    const who = player ? this.list.sprites.get(player) : undefined, { alone } = this;
    if (!who) return;
    if (alone.width !== screen.w || alone.height !== screen.h) alone.width = screen.w, alone.height = screen.h;
    const ctx = alone.getContext("2d")!, night = this.list.mood.night;
    if (this.pixel) ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, screen.w, screen.h);
    this.sprites.alone(ctx, screen, who, night, now);
    if (night > 0.01) {
      ctx.globalCompositeOperation = "source-atop";
      // a little less dark than the ground: he is not lit by the lamps
      ctx.globalAlpha = 0.85 * (1 - darkOf(night)[0] / 255);
      ctx.fillStyle = "#000b30";
      ctx.fillRect(0, 0, screen.w, screen.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    page.drawImage(alone, 0, 0);
  }
}
