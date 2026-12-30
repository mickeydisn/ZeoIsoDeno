/** Pixel art: the small buffer the picture is made in, and when its px are halved as the view goes far. */
import type { IsoView } from "@iso-engine/iso/view.ts";
import type { GroundPictures } from "./groundPictures.ts";
import { type ArtWindow, artWindow, type SceneScreen } from "./screen.ts";

/**
 * Seen from far: px of the buffer for one of the page's canvas before the cells are halved, the margin kept round it so
 * it does not go back and forth, the most ever let, and the ms the zoom must be still first.
 */
const MOST = 1, SLACK = 1.25, HARD = 1.5, STILL = 200;

export class ArtZoom {
  /** Where the window lies in the buffer of the last picture; null: no pixel art. */
  window: ArtWindow | null = null;
  /** When a picture is wanted to halve or go back. */
  due = Infinity;
  /** How many times the px are halved; -1: not chosen yet. */
  private halved = -1;
  private zoom = 0;
  private zoomedAt = 0;

  constructor(private ground: GroundPictures) {}

  /**
   * The screen of a picture, in the buffer. The px halve when the view goes far, once the zoom is still.
   * `css`: size of the window; `ratio`: device px for one of it; `full`: px of the buffer for one at zoom 1, not halved;
   * `width`: of the page's canvas.
   */
  screen(now: number, view: IsoView, css: { w: number; h: number }, ratio: number, full: number, width: number): SceneScreen {
    const { w, h } = css;
    const window = (n: number) => artWindow(view, w, h, full / 2 ** n), per = (n: number) => full / 2 ** n / view.zoom / ratio;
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
    const { from, span } = this.window, times = width / span[0], whole = Math.round(times);
    if (whole && Math.abs(times - whole) < 0.01) this.window.from = [Math.round(from[0] * whole) / whole, Math.round(from[1] * whole) / whole];
    return this.window.screen;
  }
}
