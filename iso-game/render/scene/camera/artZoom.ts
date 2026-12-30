/** Pixel art: the small buffer the picture is made in, and when its px are halved as the view goes far. */
import type { IsoView } from "@iso-engine/iso/view.ts";
import type { GroundPictures } from "../ground/groundPictures.ts";
import { type ArtWindow, artWindow } from "./screen.ts";

/**
 * Seen from far: px of the buffer for one of the page's canvas before the cells are halved, the margin kept round it so
 * it does not go back and forth, the most ever let, and the ms the zoom must be still first.
 */
const MOST = 1, SLACK = 1.25, HARD = 1.5, STILL = 200;

export class ArtZoom {
  /** When a picture is wanted to halve or go back. */
  due = Infinity;
  /** How many times the px are halved; -1: not chosen yet. */
  private halved = -1;
  private zoom = 0;
  private zoomedAt = 0;

  constructor(private ground: GroundPictures) {}

  /**
   * Where the window lies in the buffer of a picture. The px halve when the view goes far, once the zoom is still.
   * `css`: size of the window; `ratio`: device px for one of it; `full`: px of the buffer for one at zoom 1, not halved;
   * `width`: of the page's canvas.
   */
  screen(now: number, view: IsoView, css: { w: number; h: number }, ratio: number, full: number, width: number): ArtWindow {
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
    // the picture slides by whole px of the canvas: else, enlarged by a factor not whole, its blocks round one by one
    // to the canvas's px and shift by 1 px against one another while walking
    const at = window(this.halved), { screen: { ox, oy }, from, span } = at, times = width / span[0];
    const snap = (o: number, f: number) => o - Math.round((o - f) * times) / times;
    at.from = [snap(ox, from[0]), snap(oy, from[1])];
    return at;
  }
}
