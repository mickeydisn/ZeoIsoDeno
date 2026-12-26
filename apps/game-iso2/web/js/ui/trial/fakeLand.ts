/// <reference lib="dom" />
/**
 * A small fake land for the trial of the interface: flat grass, a pond, trees, and the buildings and paths of the
 * state drawn with their pictures. Not the drawing of the game (js/play/), only something true behind the menus.
 */
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";

const TILE = { w: 64, h: 32 };
const SIDE = 26;

/** The same land at every load. */
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export const wet = (x: number, y: number): boolean => Math.hypot(x + 14, (y + 5) * 1.3) < 5.2;
export const treeAt = (x: number, y: number): boolean => !wet(x, y) && (Math.hypot(x - 5, y - 1) > 17 || y < -13) && noise(x, y) > 0.8;

export class FakeLand {
  /** The tile looked at. */
  eye: Point = { x: 0, y: 0 };
  scale = 1;
  private g: CanvasRenderingContext2D;
  private images = new Map<string, HTMLImageElement>();

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
  }

  /** A point of the ground on the screen (+x = up-right, +y = down-right here: a trial only). */
  screenOf(x: number, y: number): Point {
    return { x: innerWidth / 2 + ((x - this.eye.x) - (y - this.eye.y)) * TILE.w / 2 * this.scale, y: innerHeight / 2 + ((x - this.eye.x) + (y - this.eye.y)) * TILE.h / 2 * this.scale };
  }
  tileAt(px: number, py: number): Point {
    const a = (px - innerWidth / 2) / (TILE.w / 2 * this.scale), b = (py - innerHeight / 2) / (TILE.h / 2 * this.scale);
    return { x: Math.floor(this.eye.x + (a + b) / 2), y: Math.floor(this.eye.y + (b - a) / 2) };
  }

  private diamond(x: number, y: number, w: number, h: number, fill: string): void {
    const { g } = this, p = [this.screenOf(x, y), this.screenOf(x + w, y), this.screenOf(x + w, y + h), this.screenOf(x, y + h)];
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  private image(url: string): HTMLImageElement {
    let img = this.images.get(url);
    if (!img) this.images.set(url, img = Object.assign(new Image(), { src: url }));
    return img;
  }

  draw(s: GameState | null, rules: Rules | null, ghost: { cells: Point[] } | null): void {
    const { g, canvas } = this;
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) canvas.width = innerWidth, canvas.height = innerHeight;
    g.fillStyle = "#5f9348";
    g.fillRect(0, 0, canvas.width, canvas.height);
    const ex = Math.round(this.eye.x), ey = Math.round(this.eye.y);
    for (let y = ey - SIDE; y < ey + SIDE; y++) {
      for (let x = ex - SIDE; x < ex + SIDE; x++) {
        const path = s?.paths[`${x},${y}`];
        this.diamond(x, y, 1.02, 1.02, path ? "#d8ad6b" : wet(x, y) ? "#56a8d6" : noise(x, y) > 0.5 ? "#79b259" : "#74ac55");
      }
    }
    const busy = new Set(s?.placed.flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`)));
    const things: { depth: number; draw(): void }[] = [];
    for (let y = ey - SIDE; y < ey + SIDE; y++) {
      for (let x = ex - SIDE; x < ex + SIDE; x++) if (treeAt(x, y) && !busy.has(`${x},${y}`)) things.push({ depth: x + y, draw: () => this.tree(x + 0.5, y + 0.5) });
    }
    for (const p of s?.placed ?? []) {
      const def = rules?.builds.find((b) => b.id === p.build);
      if (!def || !p.cells.length) continue;
      const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      things.push({ depth: (x0 + x1 + y0 + y1) / 2 - 1, draw: () => {
        this.diamond(x0, y0, x1 - x0, y1 - y0, "rgba(40, 60, 30, .35)");
        const img = this.image(buildPicture(def, s!.age)), foot = this.screenOf(x1, y1), w = (x1 - x0 + y1 - y0) * TILE.w / 2 * this.scale;
        if (img.complete && img.naturalWidth) g.drawImage(img, foot.x - w / 2, foot.y - w, w, w);
      } });
    }
    things.sort((a, b) => a.depth - b.depth).forEach((t) => t.draw());
    for (const c of ghost?.cells ?? []) this.diamond(c.x, c.y, 1, 1, "rgba(150, 240, 140, .55)");
  }

  private tree(x: number, y: number): void {
    const { g } = this, p = this.screenOf(x, y), k = this.scale;
    g.fillStyle = "#7a5230";
    g.fillRect(p.x - 3 * k, p.y - 14 * k, 6 * k, 14 * k);
    for (const [dx, color] of [[-1, "#4f9a45"], [1, "#3c7f38"]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(p.x, p.y - 58 * k);
      g.lineTo(p.x + dx * 19 * k, p.y - 18 * k);
      g.lineTo(p.x, p.y - 9 * k);
      g.fill();
    }
  }
}
