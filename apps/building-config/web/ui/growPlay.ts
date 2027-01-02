/// <reference lib="dom" />
/**
 * Plays the growth effect of the game (libs/engine/generator/building/growEffect) over the 2D picture: a list of changes (growSteps.ts), each
 * with its waiting time first. The effect itself (times, dust, scaffolding) is all in the shared module.
 */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { type AssetImages, type DrawView, drawSprites, isoPoint, itemSprites, splitKey, tileDiamond } from "../../../../libs/web/asset/assetStack.ts";
import { drawFrame, earthTiles, type GrowContext, growFrame, type GrowPicture, type GrowPiece, type GrowPlan, materialOf, newTiles, planGrowth, waitFrame } from "../../../../libs/engine/generator/building/growEffect/mod.ts";
import type { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";
import type { Change } from "./growSteps.ts";

/** One change on the clock: it waits, plays, then stays a moment. Seconds. */
export interface Act {
  change: Change;
  plan: GrowPlan;
  start: number;
  wait: number;
  hold: number;
}

/** The changes one after the other. Nothing is waited for when a part goes. */
export function timeline(changes: readonly Change[], o: { seed: number; wait: number; hold?: number; calm?: boolean }): Act[] {
  let start = 0;
  return changes.map((change, i) => {
    const plan = planGrowth({ from: change.from, to: change.to, seed: o.seed + i, calm: o.calm });
    const act: Act = { change, plan, start, wait: plan.removal ? 0 : o.wait, hold: o.hold ?? 0 };
    start = endOf(act);
    return act;
  });
}

const endOf = (a: Act): number => a.start + a.wait + a.plan.seconds + a.hold;

/** What plays at `t`: `waited` 0..1 in the waiting time, else the seconds of its effect. Null: it is all over. */
export function actAt(acts: readonly Act[], t: number): { act: Act; waited?: number; at: number } | null {
  const act = acts.find((a) => t < endOf(a));
  if (!act) return null;
  const at = t - act.start - act.wait;
  return at < 0 ? { act, waited: (t - act.start) / act.wait, at: 0 } : { act, at: Math.min(at, act.plan.seconds) };
}

/** Px at zoom 1 of a level of an item: what `isoPoint` lifts it by. */
const LEVEL = -isoPoint(0, 0, 1).y;
const still = (tiles: readonly LayoutTile[]): GrowPicture[] =>
  tiles.flatMap((t) => t.items.map((i, n) => ({ kind: "picture" as const, id: `still:${t.x},${t.y}:${n}`, key: i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * LEVEL, alpha: 1 })));

/** The pieces to draw at `t`, with what does not change, and the open ground laid. */
export function piecesAt(now: NonNullable<ReturnType<typeof actAt>>, seed: number, calm: boolean): { pieces: GrowPiece[]; earth: Set<string> } {
  const { change, plan } = now.act, keys = (l: readonly { x: number; y: number }[]) => new Set(l.map((t) => `${t.x},${t.y}`));
  if (now.waited === undefined) return { pieces: [...still(plan.still), ...growFrame(plan, now.at)], earth: keys(earthTiles(plan, now.at)) };
  // the pieces are brought first, then the seconds of growth run
  const share = Math.min(1, now.waited * 2), progress = Math.max(0, now.waited * 2 - 1), material = materialOf(change.to);
  const wait = waitFrame({ coming: newTiles(change.from, change.to), standing: change.from, seed, material, piles: [{ material, share }], progress, calm });
  return { pieces: [...still(change.from), ...wait], earth: keys(earthTiles(plan, 0)) };
}

type Picture = NonNullable<ReturnType<AssetImages["get"]>>;
const boxes = new WeakMap<Picture, [number, number]>();
/** Where a picture has its first and last drawn row, 0..1 of its cell: a cell is mostly empty above. */
function seen(img: Picture): [number, number] {
  let box = boxes.get(img);
  if (!box) {
    const { data } = (img.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D).getImageData(0, 0, img.width, img.height);
    boxes.set(img, box = rowsOf(data, img.width, img.height));
  }
  return box;
}

/** The first and last row with a pixel, 0..1 of the height; all of it when empty. */
export function rowsOf(data: ArrayLike<number>, w: number, h: number): [number, number] {
  const drawn = (y: number) => Array.from({ length: w }, (_, x) => data[(y * w + x) * 4 + 3]).some((a) => a > 16);
  let top = 0, foot = h;
  while (top < h && !drawn(top)) top++;
  if (top === h) return [0, 1];
  while (!drawn(foot - 1)) foot--;
  return [top / h, foot / h];
}

export class GrowPlayer {
  speed = 1;
  private frame = 0;

  /** `onAct`: what plays now, for the words under the picture; null: it is over, or was stopped. */
  constructor(private readonly view: BuildingView2d, private readonly images: () => AssetImages, private readonly onAct: (now: Act | null) => void) {}

  /** Starts anew, whatever was playing. */
  play(changes: readonly Change[], o: { seed: number; wait: number; hold?: number }): void {
    this.stop();
    if (!changes.length) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, acts = timeline(changes, { ...o, calm });
    const ground = new Map(changes.flatMap((c) => [...c.from, ...c.to]).map((t) => [`${t.x},${t.y}`, t]));
    this.preload(changes);
    let t = 0, last = performance.now(), shown: Act | null = null;
    this.view.scene = (c, v) => {
      const now = actAt(acts, t);
      if (now) this.draw(c, v, ground, piecesAt(now, o.seed + acts.indexOf(now.act), calm));
    };
    const step = (ms: number) => {
      // a page left behind does not jump ahead when it comes back
      t += Math.min(0.1, Math.max(0, ms - last) / 1000) * this.speed, last = ms;
      const now = actAt(acts, t);
      if (!now) return this.stop();
      if (now.act !== shown) this.onAct(shown = now.act);
      this.view.redraw();
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Back to the normal picture. */
  stop(): void {
    if (!this.view.scene) return;
    cancelAnimationFrame(this.frame);
    this.view.scene = null;
    this.view.redraw();
    this.onAct(null);
  }

  /** Asks every picture now, so that none is missing when its turn comes. */
  private preload(changes: readonly Change[]): void {
    for (const key of new Set(changes.flatMap((c) => [...c.from, ...c.to].flatMap((t) => t.items.map((i) => i.key))))) {
      const k = splitKey(key);
      this.images().get(k.label, k.dir, k.sufix);
    }
  }

  private draw(c: CanvasRenderingContext2D, v: DrawView, ground: ReadonlyMap<string, LayoutTile>, now: { pieces: GrowPiece[]; earth: Set<string> }): void {
    for (const [k, t] of ground) {
      c.beginPath();
      tileDiamond(t.x, t.y).forEach((p, i) => c[i ? "lineTo" : "moveTo"](v.x + p.x * v.scale, v.y + p.y * v.scale));
      c.fillStyle = now.earth.has(k) ? EARTH : GRASS;
      c.fill();
    }
    const at = (x: number, y: number): [number, number] => {
      const p = isoPoint(x, y);
      return [v.x + p.x * v.scale, v.y + p.y * v.scale];
    };
    drawFrame(c, now.pieces, { zoom: v.scale, at, picture: (ctx, p, sx, sy) => this.picture(ctx, p, sx, sy, v.scale) });
  }

  private picture(ctx: GrowContext, p: GrowPicture, sx: number, sy: number, scale: number): void {
    const [s] = itemSprites([{ key: p.key }]);
    if (!s) return;
    ctx.save();
    if (p.from !== undefined || p.to !== undefined) {
      const img = this.images().get(s.label, s.dir, s.sufix), [top, foot] = img ? seen(img) : [0, 1], y = (n: number) => sy + (s.y + s.h * (foot - n * (foot - top))) * scale;
      ctx.beginPath();
      ctx.rect(sx + s.x * scale, y(p.to ?? 1), s.w * scale, y(p.from ?? 0) - y(p.to ?? 1));
      ctx.clip();
    }
    drawSprites(ctx as CanvasRenderingContext2D, this.images(), [s], { x: sx, y: sy, scale }, p.alpha);
    ctx.restore();
  }
}

/** The ground under the building, and the packed earth of its open tiles. */
export const GRASS = "#6f8456", EARTH = "#8d7650";
/** The colour of each tile of a building that stands. */
export function groundOf(tiles: readonly LayoutTile[]): (t: LayoutTile) => string {
  const earth = new Set(earthTiles(planGrowth({ from: tiles, to: tiles, seed: 0 }), 0).map((t) => `${t.x},${t.y}`));
  return (t) => earth.has(`${t.x},${t.y}`) ? EARTH : GRASS;
}
