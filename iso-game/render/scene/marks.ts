/** What helps the player: tiles, circles and lines on the ground (under the sprites), then signs, bars and texts over everything. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { MarkBar, MarkRadius, MarkRoute, MarkSign, MarkText, MarkTiles, MarkWire, SceneMark } from "@iso-game/protocol/scene.ts";
import { type SceneLand, tileKey } from "./land.ts";
import type { SceneScreen } from "./screen.ts";
import type { SceneSheets } from "./sheets.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Signs and texts keep a readable size: their scale stays between these. */
const signScale = (zoom: number): number => Math.max(0.7, Math.min(1.6, zoom));

export class Marks {
  moving = false;
  constructor(private land: SceneLand, private sheets: SceneSheets) {}

  /** Before the sprites. */
  under(ctx: Ctx, screen: SceneScreen, marks: Iterable<SceneMark>): void {
    for (const m of marks) {
      if (m.shape === "tiles") this.tiles(ctx, screen, m);
      else if (m.shape === "radius") this.radius(ctx, screen, m);
      else if (m.shape === "route") this.route(ctx, screen, m);
      else if (m.shape === "ghost") {
        const tiles: [number, number][] = [];
        for (let i = 0; i < m.w; i++) for (let j = 0; j < m.h; j++) tiles.push([m.x + i, m.y + j]);
        this.tiles(ctx, screen, { shape: "tiles", tiles, color: m.ok ? "#7be08a" : "#ff4a35", alpha: 0.45, edge: true });
      }
    }
  }

  /** After the night: always readable. */
  over(ctx: Ctx, screen: SceneScreen, marks: Iterable<SceneMark>, now: number): void {
    this.moving = false;
    for (const m of marks) {
      if (m.shape === "wire") this.wire(ctx, screen, m);
      if (m.shape !== "sign" && m.shape !== "bar" && m.shape !== "text") continue;
      const z = this.land.level(Math.floor(m.x + m.w / 2), Math.floor(m.y + m.h / 2));
      const [x, ground] = screen.at(m.x + m.w / 2, m.y + m.h / 2, z), y = ground - m.up * screen.zoom, k = signScale(screen.zoom);
      if (x < -80 || y < -40 || x > screen.w + 80 || y > screen.h + 40) continue;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(k, k);
      if (m.shape === "sign") this.sign(ctx, m, now);
      else if (m.shape === "bar") bar(ctx, m);
      else text(ctx, m);
      ctx.restore();
    }
  }

  /** A dark cable that sags a little between two poles. */
  private wire(ctx: Ctx, screen: SceneScreen, m: MarkWire): void {
    const end = ([x, y]: [number, number]) => {
      const [sx, sy] = screen.at(x, y, this.land.level(Math.floor(x), Math.floor(y)));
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

  private corner(screen: SceneScreen, x: number, y: number, z: number): [number, number] {
    return screen.at(x, y, z);
  }

  private tiles(ctx: Ctx, screen: SceneScreen, m: MarkTiles): void {
    const all = new Set(m.edge ? m.tiles.map(([x, y]) => tileKey(x, y)) : []);
    const inside = new Path2D(), edge = new Path2D();
    for (const [x, y] of m.tiles) {
      if (!screen.sees(x, y, 1, 1, 30, 30)) continue;
      const z = this.land.level(x, y);
      const c = [this.corner(screen, x, y, z), this.corner(screen, x + 1, y, z), this.corner(screen, x + 1, y + 1, z), this.corner(screen, x, y + 1, z)];
      inside.moveTo(...c[0]);
      for (let i = 1; i < 4; i++) inside.lineTo(...c[i]);
      inside.closePath();
      if (!m.edge) continue;
      [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]].forEach(([nx, ny], i) => {
        if (all.has(tileKey(nx, ny))) return;
        edge.moveTo(...c[i]);
        edge.lineTo(...c[(i + 1) % 4]);
      });
    }
    ctx.globalAlpha = m.alpha ?? 0.35;
    ctx.fillStyle = m.color;
    ctx.fill(inside);
    ctx.globalAlpha = 1;
    if (!m.edge) return;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = Math.max(1.5, 2 * screen.zoom);
    ctx.stroke(edge);
  }

  private radius(ctx: Ctx, screen: SceneScreen, m: MarkRadius): void {
    const [x, y] = screen.at(m.x, m.y, this.land.level(Math.floor(m.x), Math.floor(m.y)));
    ctx.beginPath();
    // a circle of the ground is an ellipse twice as wide as high
    ctx.ellipse(x, y, m.r * SX * Math.SQRT2 * screen.zoom, m.r * SY * Math.SQRT2 * screen.zoom, 0, 0, TAU);
    ctx.fillStyle = ctx.strokeStyle = m.color;
    ctx.globalAlpha = 0.12;
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.max(1.5, 2 * screen.zoom);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private route(ctx: Ctx, screen: SceneScreen, m: MarkRoute): void {
    const p = m.tiles.map(([x, y]) => screen.at(x + 0.5, y + 0.5, this.land.level(Math.round(x), Math.round(y))));
    if (p.length < 2) return;
    ctx.beginPath();
    p.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    const width = Math.max(2, 5 * screen.zoom);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.setLineDash(m.dashed ? [width * 2, width * 2] : []);
    ctx.strokeStyle = "rgba(20,20,20,.45)";
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.strokeStyle = m.color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
    if (!m.arrow) return;
    const [ax, ay] = p[p.length - 2], [bx, by] = p[p.length - 1], a = Math.atan2(by - ay, bx - ax), r = width * 3;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(a) * r, by + Math.sin(a) * r);
    for (const turn of [2.4, -2.4]) ctx.lineTo(bx + Math.cos(a + turn) * r, by + Math.sin(a + turn) * r);
    ctx.closePath();
    ctx.fillStyle = m.color;
    ctx.fill();
  }

  private sign(ctx: Ctx, m: MarkSign, now: number): void {
    if (m.bob) {
      this.moving = true;
      ctx.translate(0, Math.sin(now / 350) * 3);
    }
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(0, 0);
    ctx.lineTo(5, -8);
    ctx.arc(0, -19, 13, 1.15, Math.PI - 1.15, true);
    ctx.closePath();
    ctx.fillStyle = m.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(20,20,20,.75)";
    ctx.stroke();
    const cell = m.label ? this.sheets.cell(m.label, "NE") : null;
    if (cell) {
      const { x0, y0, x1, y1 } = cell.box, k = 18 / Math.max(x1 - x0, y1 - y0);
      ctx.drawImage(cell.image, cell.sx + x0, cell.sy + y0, x1 - x0, y1 - y0, -(x1 - x0) * k / 2, -19 - (y1 - y0) * k / 2, (x1 - x0) * k, (y1 - y0) * k);
    } else if (m.text) write(ctx, m.text, 0, -18, 15, "#fff");
  }
}

function bar(ctx: Ctx, m: MarkBar): void {
  ctx.fillStyle = "rgba(20,20,20,.8)";
  ctx.fillRect(-22, -9, 44, 9);
  ctx.fillStyle = m.color;
  ctx.fillRect(-20, -7, 40 * Math.max(0, Math.min(1, m.value)), 5);
}

function text(ctx: Ctx, m: MarkText): void {
  write(ctx, m.text, 0, -7, 13, m.color ?? "#fff", true);
}

function write(ctx: Ctx, words: string, x: number, y: number, size: number, color: string, edge = false): void {
  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (edge) {
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(20,20,20,.8)";
    ctx.strokeText(words, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(words, x, y);
}
