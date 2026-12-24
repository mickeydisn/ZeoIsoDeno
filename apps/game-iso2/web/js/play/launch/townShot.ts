/// <reference lib="dom" />
/** The picture of the player's town for the end screen: where to look to see it whole, and the copy of the world. */
import type { GameState } from "../../../../../../libs/engine/game/types.ts";

/** Tiles round the middle of the town that the picture holds: a lone mine far away does not shrink it. */
const AROUND = 34;
/** The picture kept, 16 by 9. */
const W = 1280, H = 720;

/** The middle of the built buildings and the zoom that shows them in the window (tiles of 64 by 32 px). */
export function townView(s: Pick<GameState, "placed">, window: { w: number; h: number }): { x: number; y: number; zoom: number } {
  const built = s.placed.filter((p) => p.built);
  const middle = (of: number[]) => [...of].sort((a, b) => a - b)[of.length >> 1] ?? 0;
  const cx = middle(built.map((p) => p.x)), cy = middle(built.map((p) => p.y));
  const near = built.filter((p) => Math.hypot(p.x - cx, p.y - cy) <= AROUND);
  const sx = near.map((p) => (p.x - p.y) * 32), sy = near.map((p) => (p.x + p.y) * 16);
  if (!near.length) return { x: cx, y: cy, zoom: 1 };
  const wide = Math.max(...sx) - Math.min(...sx) + 260, high = Math.max(...sy) - Math.min(...sy) + 200;
  const mx = (Math.max(...sx) + Math.min(...sx)) / 2 / 32, my = (Math.max(...sy) + Math.min(...sy)) / 2 / 16;
  return { x: (my + mx) / 2 + 1, y: (my - mx) / 2 + 1, zoom: Math.max(0.4, Math.min(1.1, window.w / wide, window.h / high)) };
}

/** The world canvas (drawn by the worker) copied, cut to 16 by 9 round its middle. */
export function worldShot(world: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = W, out.height = H;
  // the canvas given to the worker keeps its first size here: the bitmap says the real one
  createImageBitmap(world).then((b) => {
    const k = Math.max(W / b.width, H / b.height);
    out.getContext("2d")!.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k);
    b.close();
  }).catch((e) => console.warn("Town picture not taken", e));
  return out;
}
