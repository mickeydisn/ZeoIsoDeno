/** What helps the player: tiles, circles and lines on the ground (under the sprites), then signs, bars and texts over everything. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import type { MarkBar, MarkDot, MarkLine, MarkRadius, MarkRoute, MarkSign, MarkText, MarkTiles, SceneMark } from "@iso-game/protocol/scene.ts";
import { type SceneLand, tileKey } from "./ground/land.ts";
import type { SceneScreen } from "./camera/screen.ts";
import type { SceneSheets } from "./sheets/sheets.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Signs and texts keep a readable size: their scale stays between these. */
/** The share of its width a bare line keeps, however far it is seen from. */
const THINNEST = 0.35;
const signScale = (zoom: number): number => Math.max(0.7, Math.min(1.6, zoom));

/** How much stronger a veil is in pixel art: under this, about one colour of the palette in four does not move. */
const VEIL_ART = 2;
/** The sides round a group of tiles: x, y and which of the four. A mark is replaced, never changed in place: kept from one picture to the next. */
const SIDES = new WeakMap<MarkTiles["tiles"], [number, number, number][]>();
const BESIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function sidesOf(tiles: MarkTiles["tiles"]): readonly [number, number, number][] {
  let out = SIDES.get(tiles);
  if (!out) {
    const all = new Set(tiles.map(([x, y]) => tileKey(x, y)));
    out = tiles.flatMap(([x, y]) => BESIDE.flatMap(([dx, dy], i): [number, number, number][] => all.has(tileKey(x + dx, y + dy)) ? [] : [[x, y, i]]));
    SIDES.set(tiles, out);
  }
  return out;
}

export class Marks {
  moving = false;
  /** Pixel art: signs keep their size on the page, not in px of the small canvas. */
  art = false;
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
    const all = [...marks], lines = all.filter((m) => m.shape === "line");
    // css px to the canvas's
    const css = screen.zoom / screen.view.zoom;
    // the bright ones over the faint ones, and all under the badges and the names
    for (const m of lines.sort((a, b) => a.alpha - b.alpha)) this.line(ctx, screen, m, css, now);
    for (const m of all) if (m.shape === "dot") dot(ctx, screen, m, css);
    for (const m of all) {
      if (m.shape !== "sign" && m.shape !== "bar" && m.shape !== "text" && m.shape !== "flag") continue;
      // its sheet is asked for by this look, and the scene is drawn again when it is there
      if (m.shape === "sign" && m.with && !this.sheets.cell(m.with, "NE")) continue;
      const z = this.land.level(Math.floor(m.x + m.w / 2), Math.floor(m.y + m.h / 2));
      const [x, ground] = screen.at(m.x + m.w / 2, m.y + m.h / 2, z), y = ground - m.up * screen.zoom;
      const k = this.art ? signScale(screen.view.zoom) * screen.zoom / screen.view.zoom : signScale(screen.zoom);
      if (x < -80 || y < -40 || x > screen.w + 80 || y > screen.h + 40) continue;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(k, k);
      if (m.shape === "sign") this.sign(ctx, m, now);
      else if (m.shape === "bar") bar(ctx, m);
      else if (m.shape === "flag") flag(ctx, m.color);
      else text(ctx, m);
      ctx.restore();
    }
  }

  private corner(screen: SceneScreen, x: number, y: number, z: number): [number, number] {
    return screen.at(x, y, z);
  }

  private tiles(ctx: Ctx, screen: SceneScreen, m: MarkTiles): void {
    const fade = m.fade ?? 1, seen = (x: number, y: number) => screen.sees(x, y, 1, 1, 30, 30);
    const corners = (x: number, y: number) => {
      const z = this.land.level(x, y);
      return [this.corner(screen, x, y, z), this.corner(screen, x + 1, y, z), this.corner(screen, x + 1, y + 1, z), this.corner(screen, x, y + 1, z)];
    };
    if (!m.rim) {
      const inside = new Path2D();
      for (const [x, y] of m.tiles) {
        if (!seen(x, y)) continue;
        const c = corners(x, y);
        inside.moveTo(...c[0]);
        for (let i = 1; i < 4; i++) inside.lineTo(...c[i]);
        inside.closePath();
      }
      ctx.globalAlpha = (m.alpha ?? 0.35) * (m.veil && this.art ? VEIL_ART : 1) * fade;
      ctx.fillStyle = m.color;
      ctx.fill(inside);
      ctx.globalAlpha = 1;
    }
    if (!m.edge && !m.rim) return;
    const edge = new Path2D();
    for (const [x, y, i] of sidesOf(m.tiles)) {
      if (!seen(x, y)) continue;
      const c = corners(x, y);
      edge.moveTo(...c[i]);
      edge.lineTo(...c[(i + 1) % 4]);
    }
    ctx.globalAlpha = fade;
    ctx.strokeStyle = m.color;
    ctx.lineWidth = m.rim ? Math.max(2, 3.5 * screen.zoom) : Math.max(1.5, 2 * screen.zoom);
    ctx.setLineDash(m.dashed ? [6 * screen.zoom, 5 * screen.zoom] : []);
    ctx.stroke(edge);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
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

  private line(ctx: Ctx, screen: SceneScreen, m: MarkLine, css: number, now: number): void {
    if (m.points.length < 2) return;
    const path = new Path2D();
    m.points.forEach(([x, y, z], i) => {
      const [sx, sy] = screen.at(x, y, z);
      i ? path.lineTo(sx, sy) : path.moveTo(sx, sy);
    });
    ctx.save();
    ctx.lineJoin = ctx.lineCap = "round";
    const alpha = ctx.globalAlpha * m.alpha;
    if (!m.bare) {
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = "#1f1f21";
      ctx.lineWidth = (m.width + 4) * css;
      ctx.stroke(path);
    }
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = m.color;
    // a bare line is a hint: seen from far it thins with the land, or it is all one sees
    ctx.lineWidth = m.width * css * (m.bare ? Math.max(THINNEST, Math.min(1, screen.view.zoom)) : 1);
    ctx.stroke(path);
    if (m.flow) {
      this.moving = true;
      ctx.setLineDash([2 * css, 16 * css]);
      ctx.lineDashOffset = -(now / 50 % 18) * css;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = m.width / 2 * css;
      ctx.stroke(path);
    }
    ctx.restore();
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
      const s = cell.scale ?? 1;
      ctx.drawImage(cell.image, (cell.sx + x0) * s, (cell.sy + y0) * s, (x1 - x0) * s, (y1 - y0) * s, -(x1 - x0) * k / 2, -19 - (y1 - y0) * k / 2, (x1 - x0) * k, (y1 - y0) * k);
    } else if (m.text) write(ctx, m.text, 0, -18, 15, "#fff");
  }
}

function dot(ctx: Ctx, screen: SceneScreen, m: MarkDot, css: number): void {
  const [x, y] = screen.at(m.x, m.y, m.z);
  if (x < -40 || y < -40 || x > screen.w + 40 || y > screen.h + 40) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(css, css);
  ctx.globalAlpha *= m.alpha ?? 1;
  ctx.beginPath();
  ctx.arc(0, 0, m.r, 0, TAU);
  ctx.fillStyle = m.color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#1f1f21";
  ctx.stroke();
  if (m.text) write(ctx, m.text, 0, 1, Math.round(m.r * 1.15), "#fff", true);
  ctx.restore();
}

function bar(ctx: Ctx, m: MarkBar): void {
  ctx.fillStyle = "rgba(20,20,20,.8)";
  ctx.fillRect(-22, -9, 44, 9);
  ctx.fillStyle = m.color;
  ctx.fillRect(-20, -7, 40 * Math.max(0, Math.min(1, m.value)), 5);
}

/** Its foot in the middle of the tile. */
function flag(ctx: Ctx, color: string): void {
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,20,20,.4)";
  ctx.fill();
  for (const [width, line] of [[5, "rgba(20,20,20,.8)"], [2.5, "#f4ead6"]] as const) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -40);
    ctx.lineWidth = width;
    ctx.strokeStyle = line;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(1, -40);
  ctx.lineTo(24, -33);
  ctx.lineTo(1, -24);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(20,20,20,.8)";
  ctx.stroke();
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
