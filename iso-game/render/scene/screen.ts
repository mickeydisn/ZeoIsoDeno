/** The window of one picture, in device px: from the land to the canvas, and what is on the screen. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { type IsoView, LEVEL_PX, toScreen } from "@iso-engine/iso/view.ts";

/**
 * The px a picture lies on, where it is made of large px (pixel art and the light version): their enlargement is not
 * smoothed, so a picture set between two px falls on one or the other by the error of the sum, and its rows would jump by
 * one px as the view moves. A half goes up, whatever that error.
 */
export const onPx = (v: number): number => Math.floor(v + 0.5 + 1e-6);

/** Levels above and below the view's where the land is still looked for. */
const LEVELS = 25;

export class SceneScreen {
  /** Canvas px per px at zoom 1. */
  readonly zoom: number;
  /** The land's origin (0, 0, level 0), whole canvas px. */
  readonly ox: number;
  readonly oy: number;
  /** The zoom as the eye sees it, for what is left out when small. */
  readonly sight: number;
  private placed: boolean;

  /** `at`: the scale and the origin are given (`artWindow`, `fineWindow`). `sight`: absent in pixel art, whose scale does not follow the zoom of the view. */
  constructor(readonly view: IsoView, readonly w: number, readonly h: number, ratio: number, at?: { zoom: number; ox: number; oy: number; sight?: number }) {
    this.placed = !!at;
    if (at) {
      this.zoom = at.zoom, this.ox = at.ox, this.oy = at.oy, this.sight = at.sight ?? view.zoom;
      return;
    }
    this.zoom = this.sight = view.zoom * ratio;
    // the land's origin falls on a whole px: nothing trembles while the camera slides
    const o = toScreen({ ...view, zoom: this.zoom }, { w, h }, 0, 0, 0);
    this.ox = Math.round(o.sx);
    this.oy = Math.round(o.sy);
  }

  /** The same picture `n` times smaller. */
  smaller(n: number, ratio: number): SceneScreen {
    return new SceneScreen(this.view, this.w / n, this.h / n, ratio / n, this.placed ? { zoom: this.zoom / n, ox: this.ox / n, oy: this.oy / n, sight: this.sight === this.zoom ? this.zoom / n : this.sight } : undefined);
  }

  /** Canvas px of a point of the land. */
  at(x: number, y: number, z: number): [number, number] {
    return [this.ox + (x - y) * SX * this.zoom, this.oy - ((x + y) * SY + z * LEVEL_PX) * this.zoom];
  }
  x(x: number, y: number): number {
    return this.ox + (x - y) * SX * this.zoom;
  }
  y(x: number, y: number, z: number): number {
    return this.oy - ((x + y) * SY + z * LEVEL_PX) * this.zoom;
  }

  /** May a w x h footprint, `up` levels higher or `down` lower than the view, be on the screen? */
  sees(x: number, y: number, w: number, h: number, up: number, down: number): boolean {
    const left = this.x(x, y + h), right = this.x(x + w, y);
    if (right < 0 || left > this.w) return false;
    const z = this.view.z;
    return this.y(x + w, y + h, z + up) < this.h && this.y(x, y, z - down) > 0;
  }

  /** The squares of `side` tiles that may be on the screen. */
  squares(side: number): { from: { cx: number; cy: number; sum: number }; to: { cx: number; cy: number; sum: number } } {
    const xs: number[] = [], ys: number[] = [], sums: number[] = [];
    for (const sx of [0, this.w]) {
      for (const [sy, z] of [[0, this.view.z - LEVELS], [this.h, this.view.z + LEVELS]]) {
        const across = (sx - this.ox) / (SX * this.zoom), up = ((this.oy - sy) / this.zoom - z * LEVEL_PX) / SY;
        const x = (up + across) / 2, y = (up - across) / 2;
        xs.push(x), ys.push(y), sums.push(x + y);
      }
    }
    const f = (n: number) => Math.floor(n / side);
    return {
      from: { cx: f(Math.min(...xs)), cy: f(Math.min(...ys)), sum: f(Math.min(...sums)) - 1 },
      to: { cx: f(Math.max(...xs)), cy: f(Math.max(...ys)), sum: f(Math.max(...sums)) + 1 },
    };
  }

  /** The same squares one by one, with `around` more on each side. */
  *eachSquare(side: number, around = 0): Generator<[cx: number, cy: number]> {
    const { from, to } = this.squares(side);
    for (let cx = from.cx - around; cx <= to.cx + around; cx++) {
      const last = Math.min(to.cy, to.sum - cx) + around;
      for (let cy = Math.max(from.cy, from.sum - cx) - around; cy <= last; cy++) yield [cx, cy];
    }
  }
}

/** Px of the buffer are given by tens of these, so it is not made again at each step of a zoom. */
const ROUND = 32;

/** Where the window lies in the buffer of a picture that is enlarged. */
export interface ArtWindow {
  screen: SceneScreen;
  /** Its top left corner and its size, px of the buffer, not whole. */
  from: [number, number];
  span: [number, number];
}

/**
 * The buffer of pixel art, `zoom` px for one at zoom 1 whatever the zoom of the view: the land's origin is at a whole px
 * of it, so all pieces stand at the same places from one another; what is left of a px is given to the enlargement to
 * the window of `w` x `h` px of the page.
 */
export function artWindow(view: IsoView, w: number, h: number, zoom: number, sight?: number): ArtWindow {
  const per = zoom / view.zoom, o = toScreen(view, { w, h }, 0, 0, 0), x = o.sx * per, y = o.sy * per, ox = Math.ceil(x) + 1, oy = Math.ceil(y) + 1;
  const span: [number, number] = [w * per, h * per], size = (v: number) => Math.ceil((v + 3) / ROUND) * ROUND;
  return { screen: new SceneScreen(view, size(span[0]), size(span[1]), 1, { zoom, ox, oy, sight }), from: [ox - x, oy - y], span };
}

/** The buffer of a picture coarser than its canvas, `ratio` px for one of the page, each `finer` px of the canvas wide: it slides by whole px of the canvas. */
export function fineWindow(view: IsoView, w: number, h: number, ratio: number, finer: number): ArtWindow {
  const zoom = view.zoom * ratio, window = artWindow(view, w, h, zoom, zoom), [x, y] = window.from;
  return { ...window, from: [Math.round(x * finer) / finer, Math.round(y * finer) / finer] };
}
