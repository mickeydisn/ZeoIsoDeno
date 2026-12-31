/**
 * The player behind something is seen through it. Nothing is chosen block by block: what was painted before him is kept in
 * a soft window round him, and laid back over whatever came in front, one wall or ten, a tree, a hill, a deck. So he is
 * seen wholly or not at all, the same way in every look. Only he opens it: the people stay hidden.
 */
import type { SceneScreen } from "../camera/screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** How much of what is in front goes, in the middle of the window. */
const CLEAR = 0.7;
/** The window opens or shuts in 1 / SPEED s; it stays open so long (s) after the last thing over him: past a row of posts it would beat. */
const SPEED = 5, HOLD = 0.4;
/** Px at zoom 1: its half sides, the middle of his body over his feet, and the half sides of the part that must not be hidden. */
const WIDE = 38, TALL = 50, MIDDLE = 28, BODY_X = 6, BODY_Y = 16;
/** Side of the picture of the window, stretched to its size. */
const SIDE = 64;

/** The middle of his body on the canvas, and px for one at zoom 1. */
export interface PlayerSpot {
  x: number;
  y: number;
  q: number;
}

export class SeeThrough {
  /** 0: shut; 1: open. */
  open = 0;
  /** Something is over his body in this picture. */
  private hidden = false;
  /** Seconds it still stays open. */
  private left = 0;
  private spot: PlayerSpot | null = null;
  /** What is behind him and he himself, in the window; null: not kept in this picture. */
  private behind: Ctx | null = null;
  private kept = false;
  private hole: OffscreenCanvas | null = null;

  /** Before each picture, `dt` seconds after the last one; `feet`: null when nobody plays. */
  begin(screen: SceneScreen, feet: { x: number; y: number; z: number } | null, dt: number): void {
    this.left = !feet ? 0 : this.hidden ? HOLD : Math.max(0, this.left - dt);
    const goal = this.left ? 1 : 0;
    this.open += Math.max(-SPEED * dt, Math.min(SPEED * dt, goal - this.open));
    this.hidden = this.kept = false;
    this.spot = feet && { x: screen.x(feet.x, feet.y), y: screen.y(feet.x, feet.y, feet.z) - MIDDLE * screen.zoom, q: screen.zoom };
  }

  /** The window is not yet as it will stay. */
  get moving(): boolean {
    return this.hidden ? this.open < 1 : this.open > 0;
  }

  /** Something nearer than him was painted in this rectangle. */
  before(l: number, t: number, r: number, b: number): void {
    const { spot } = this;
    if (!this.hidden && spot) this.hidden = l < spot.x + BODY_X * spot.q && r > spot.x - BODY_X * spot.q && t < spot.y + BODY_Y * spot.q && b > spot.y - BODY_Y * spot.q;
  }

  /** He was just painted: what is nearer comes next. */
  keep(ctx: Ctx): void {
    if (!this.open || !this.spot) return;
    const { l, t, w, h } = this.window(this.spot), on = this.behind ??= new OffscreenCanvas(1, 1).getContext("2d")!, { canvas } = on;
    // its size changes with the zoom: it only grows
    if (canvas.width < w || canvas.height < h) canvas.width = Math.max(w, canvas.width), canvas.height = Math.max(h, canvas.height);
    on.globalCompositeOperation = "copy";
    on.drawImage(ctx.canvas, l, t, w, h, 0, 0, w, h);
    on.globalCompositeOperation = "destination-in";
    on.drawImage(this.hole ??= hole(), 0, 0, w, h);
    this.kept = true;
  }

  /** All is painted: the window is laid back. `apart`: on a canvas that holds only what stands, empty where the land is seen. */
  lay(ctx: Ctx, apart: boolean): void {
    if (!this.kept || !this.spot) return;
    const { l, t, w, h } = this.window(this.spot);
    ctx.globalAlpha = this.open;
    if (apart) {
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(this.hole!, l, t, w, h);
      ctx.imageSmoothingEnabled = smooth;
      ctx.globalCompositeOperation = "lighter";
    }
    ctx.drawImage(this.behind!.canvas, 0, 0, w, h, l, t, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /** On whole px, as wide wherever he is. */
  private window({ x, y, q }: PlayerSpot): { l: number; t: number; w: number; h: number } {
    return { l: Math.round(x - WIDE * q), t: Math.round(y - TALL * q), w: Math.ceil(2 * WIDE * q), h: Math.ceil(2 * TALL * q) };
  }
}

/** Clear over his whole body, then softly nothing at the edge. */
function hole(): OffscreenCanvas {
  const made = new OffscreenCanvas(SIDE, SIDE), ctx = made.getContext("2d")!, half = SIDE / 2, g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, `rgba(0,0,0,${CLEAR})`);
  g.addColorStop(0.62, `rgba(0,0,0,${CLEAR})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIDE, SIDE);
  return made;
}
