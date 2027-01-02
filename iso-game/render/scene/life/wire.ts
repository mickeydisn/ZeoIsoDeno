/** A wire between two poles: drawn by the sprite pass at its depth, so what stands before it hides it. */
import type { MarkWire } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "../ground/land.ts";
import type { SceneScreen } from "../camera/screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** A dark cable that sags a little. */
export function paintWire(ctx: Ctx, screen: SceneScreen, land: SceneLand, m: MarkWire): void {
  const end = ([x, y]: [number, number], up: number) => {
    const [sx, sy] = screen.at(x, y, land.level(Math.floor(x), Math.floor(y)));
    return [sx, sy - up * screen.zoom] as const;
  };
  const [ax, ay] = end(m.from, m.up), [bx, by] = end(m.to, m.upTo ?? m.up);
  if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > screen.w || Math.max(ay, by) < 0 || Math.min(ay, by) > screen.h) return;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + (m.sag ?? 12) * screen.zoom, bx, by);
  if (m.spark) {
    // a blue halo round a white heart
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(110,190,255,0.55)";
    ctx.lineWidth = Math.max(3, 6 * screen.zoom);
    ctx.stroke();
    ctx.strokeStyle = "#f2fbff";
    ctx.lineWidth = Math.max(1.5, 2.2 * screen.zoom);
    ctx.stroke();
    ctx.lineCap = "butt";
    return;
  }
  ctx.strokeStyle = m.color ?? "rgba(34,28,34,0.75)";
  ctx.lineWidth = Math.max(1, 1.2 * screen.zoom);
  ctx.stroke();
}
