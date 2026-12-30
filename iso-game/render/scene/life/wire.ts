/** A wire between two poles: drawn by the sprite pass at its depth, so what stands before it hides it. */
import type { MarkWire } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "../ground/land.ts";
import type { SceneScreen } from "../camera/screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** A dark cable that sags a little. */
export function paintWire(ctx: Ctx, screen: SceneScreen, land: SceneLand, m: MarkWire): void {
  const end = ([x, y]: [number, number]) => {
    const [sx, sy] = screen.at(x, y, land.level(Math.floor(x), Math.floor(y)));
    return [sx, sy - m.up * screen.zoom] as const;
  };
  const [ax, ay] = end(m.from), [bx, by] = end(m.to);
  if (Math.max(ax, bx) < 0 || Math.min(ax, bx) > screen.w || Math.max(ay, by) < 0 || Math.min(ay, by) > screen.h) return;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 12 * screen.zoom, bx, by);
  ctx.strokeStyle = "rgba(34,28,34,0.75)";
  ctx.lineWidth = Math.max(1, 1.2 * screen.zoom);
  ctx.stroke();
}
