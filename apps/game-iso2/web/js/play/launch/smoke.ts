/// <reference lib="dom" />
/**
 * The smoke as one drawn cloud: every round in one shape (no outline round each), a shade and a light, the fire
 * warming it from below, and the rounds that end their life thinning round it.
 */
import type { Puff } from "./timeline.ts";

/** The nozzle in the window, the zoom, and how strong the fire is. */
export interface CloudView {
  footX: number;
  footY: number;
  fireX: number;
  fireY: number;
  zoom: number;
  flame: number;
}

export class SmokeCloud {
  private layer = document.createElement("canvas");

  draw(g: CanvasRenderingContext2D, puffs: Puff[], v: CloudView): void {
    if (!puffs.length) return;
    const thin = puffs.filter((p) => p.thin), thick = puffs.filter((p) => !p.thin);
    this.paint(g, thin, v, 0.38, 5 * v.zoom);
    this.paint(g, thick, v, 0.97, 1.2);
  }

  private paint(g: CanvasRenderingContext2D, puffs: Puff[], v: CloudView, alpha: number, blur: number): void {
    const { width, height } = g.canvas, c = this.layer;
    if (!puffs.length) return;
    if (c.width !== width || c.height !== height) c.width = width, c.height = height;
    const l = c.getContext("2d")!;
    l.globalCompositeOperation = "source-over";
    l.clearRect(0, 0, width, height);
    /** All the rounds in one path: one shape, filled once. `dx`, `dy`, `k`: shifted and shrunk, in radiuses. */
    const rounds = (color: string, dx: number, dy: number, k: number) => {
      l.fillStyle = color;
      l.beginPath();
      for (const p of puffs) {
        const x = v.footX + (p.x + p.r * dx) * v.zoom, y = v.footY + (p.y + p.r * dy) * v.zoom, r = p.r * k * v.zoom;
        l.moveTo(x + r, y);
        l.ellipse(x, y, r, r * 0.86, 0, 0, Math.PI * 2);
      }
      l.fill();
    };
    rounds("#b3b0c0", 0, 0, 1);
    l.globalCompositeOperation = "source-atop";
    rounds("#ece9e4", -0.14, -0.3, 0.8);
    if (v.flame > 0) {
      const fire = l.createRadialGradient(v.fireX, v.fireY, 0, v.fireX, v.fireY, 190 * v.zoom);
      fire.addColorStop(0, `rgba(255, 190, 70, ${0.95 * v.flame})`);
      fire.addColorStop(0.3, `rgba(245, 126, 46, ${0.7 * v.flame})`);
      fire.addColorStop(1, "rgba(245, 126, 46, 0)");
      l.fillStyle = fire;
      l.fillRect(0, 0, width, height);
    }
    g.save();
    g.globalAlpha = alpha;
    g.filter = `blur(${blur}px)`;
    g.drawImage(c, 0, 0);
    g.restore();
  }
}
