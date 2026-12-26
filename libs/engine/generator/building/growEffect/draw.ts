/** The drawing of the growth effect: its shapes, and a whole frame on a canvas. */
import { COLORS, HALF_X, HALF_Y, SMOKE } from "./look.ts";
import type { GrowContext, GrowPiece, GrowShape, GrowView } from "./types.ts";

/** How much nearer than its point each shape is drawn. */
const NEARER: Record<GrowShape["look"], number> = { chalk: -0.4, stake: 0.05, rope: 0, pile: 0.05, scaffold: 0.03, dust: 1.1, chip: 1.1 };
/** The largest is drawn first. What lies on the ground goes behind what stands on its tile. */
export const depthOf = (p: GrowPiece): number =>
  p.x + p.y - (p.kind === "picture" ? 0 : NEARER[p.look] + (p.near ?? 0)) + (p.kind === "shape" && p.look === "rope" ? ((p.dx ?? 0) + (p.dy ?? 0)) / 2 : 0);

export function drawFrame(ctx: GrowContext, pieces: readonly GrowPiece[], view: GrowView): void {
  for (const p of [...pieces].sort((a, b) => depthOf(b) - depthOf(a) || a.up - b.up)) {
    const [x, y] = view.at(p.x, p.y);
    if (p.kind === "shape") drawShape(ctx, p, x, y, view.zoom);
    else if (p.tall === undefined || p.tall === 1) view.picture(ctx, p, x, y - p.up * view.zoom);
    else {
      // about the middle of its foot, wider when it is flatter
      const [fx, fy] = [x, y - (p.up + HALF_Y) * view.zoom], wide = 1 / Math.sqrt(Math.max(0.55, p.tall));
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(wide, p.tall);
      ctx.translate(-fx, -fy);
      view.picture(ctx, p, x, y - p.up * view.zoom);
      ctx.restore();
    }
  }
}

/** From the point of the shape, px at zoom 1: `a` tiles along x, `b` along y, `up` px. */
const at = (a: number, b: number, up = 0): [number, number] => [(a - b) * HALF_X, -(a + b) * HALF_Y - up];
const line = (c: GrowContext, color: string, width: number, ...pts: [number, number][]) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.stroke();
};
const block = (c: GrowContext, x: number, y: number, w: number, h: number, [light, mid, dark]: readonly string[]) => {
  c.fillStyle = dark;
  c.fillRect(x - w / 2 - 0.8, y - h - 0.8, w + 1.6, h + 1.6);
  c.fillStyle = mid;
  c.fillRect(x - w / 2, y - h, w, h);
  c.fillStyle = light;
  c.fillRect(x - w / 2, y - h, w, h * 0.4);
};

/** The round parts of a cloud, for a size of 1: where, how big. Flat below, high in the middle. */
const LOBES = [[-0.72, 0.2, 0.44], [0.74, 0.22, 0.42], [-0.38, -0.3, 0.46], [0.4, -0.26, 0.5], [0.02, -0.62, 0.4], [0.05, 0.12, 0.62], [-0.3, 0.36, 0.36], [0.34, 0.38, 0.34]] as const;

const DRAW: Record<GrowShape["look"], (c: GrowContext, p: GrowShape) => void> = {
  chalk(c, p) {
    c.beginPath();
    [at(0.04, 0.04), at(0.96, 0.04), at(0.96, 0.96), at(0.04, 0.96)].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath();
    c.globalAlpha *= 0.2;
    c.fillStyle = p.color;
    c.fill();
  },
  stake(c, p) {
    line(c, COLORS.timber[2], 4.6, [0, 1], [0, -13]);
    line(c, p.color, 2.8, [0, 0], [0, -12]);
    line(c, COLORS.timber[0], 2.8, [0, -12], [0, -14]);
  },
  rope(c, p) {
    const [x, y] = at(p.dx ?? 0, p.dy ?? 0);
    for (const [color, width] of [["rgba(70,50,25,.55)", 2.6], [p.color, 1.4]] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x / 2, y / 2 + 5, x, y);
      c.stroke();
    }
  },
  pile(c, p) {
    const look = p.dx ?? 0, shades = Object.values(COLORS)[look], n = Math.max(1, Math.round(p.size * 6));
    c.fillStyle = "rgba(30,25,15,.25)";
    c.beginPath();
    c.ellipse(0, 1, 19, 8, 0, 0, Math.PI * 2);
    c.fill();
    // three below, two on them, one on top
    for (let i = 0; i < n; i++) {
      const row = i < 3 ? 0 : i < 5 ? 1 : 2, x = (i - [1, 3.5, 5][row]) * (look === 1 ? 4 : 10), y = 3 - row * (look === 1 ? 6 : 7);
      if (look === 0) {
        block(c, x - 3, y, 14, 6.5, shades);
        c.fillStyle = shades[0];
        c.beginPath();
        c.arc(x + 4.5, y - 3.2, 3.4, 0, Math.PI * 2);
        c.fill();
      } else if (look === 1) block(c, x, y - (i < 3 ? i : i - 3) * 2, 24, 3, shades);
      else block(c, x, y, look === 2 ? 9 : 8.5, look === 2 ? 7 : 5, shades);
    }
  },
  scaffold(c, p) {
    const high = 62 * p.size, sides = p.dx ?? 3;
    c.lineCap = "round";
    for (const [bit, a, b] of [[1, 1, 0], [2, 0, 1]] as const) {
      if (!(sides & bit)) continue;
      // a little before the wall
      const foot = (n: number, up: number) => at(a * n - b * 0.07, b * n - a * 0.07, up);
      if (high > 24) line(c, p.color, 1.6, foot(0.12, 1), foot(0.88, Math.min(high, 41)));
      for (let floor = 20; floor <= high; floor += 21) {
        line(c, COLORS.timber[2], 5, foot(0.04, floor), foot(0.96, floor));
        line(c, COLORS.timber[0], 3, foot(0.04, floor + 0.8), foot(0.96, floor + 0.8));
      }
      for (const n of [0.1, 0.9]) {
        line(c, COLORS.timber[2], 4, foot(n, 0), foot(n, high));
        line(c, p.color, 2.4, foot(n, 0), foot(n, high));
      }
    }
  },
  dust(c, p) {
    const tint = SMOKE.find((s) => s.base === p.color) ?? SMOKE[0], apart = p.dy ?? 0, turn = p.dx ?? 0;
    // the lobes of the cloud: it falls to pieces as they shrink and part
    const lobes = LOBES.map(([x, y, r], i) => {
      const small = r * (1 - apart * (0.62 + 0.38 * ((i * 5 + Math.floor(turn)) % 7) / 7)), wave = 0.06 * Math.sin(turn + i * 2.4);
      return [(turn % 2 < 1 ? x : -x) * (1 + apart * 0.75), (y + wave) * (1 + apart * 0.7), Math.max(0, small + wave)].map((v) => v * p.size);
    });
    const blobs = (color: string, dx: number, dy: number, more: number, times: number) => {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y, r] of lobes) {
        const w = r * times + (r > 1 ? more : 0);
        if (w <= 0.3) continue;
        c.moveTo(x + dx * r + w, y + dy * r);
        c.arc(x + dx * r, y + dy * r, w, 0, Math.PI * 2);
      }
      c.fill();
    };
    blobs(tint.line, 0, 0, 1.6, 1);
    blobs(tint.shade, 0, 0, 0, 1);
    blobs(tint.base, -0.1, -0.13, 0, 0.86);
    blobs(tint.light, -0.27, -0.32, 0, 0.45);
  },
  chip(c, p) {
    c.rotate(p.dx ?? 0);
    c.fillStyle = "rgba(50,30,15,.7)";
    c.fillRect(-p.size / 2 - 0.7, -p.size / 4 - 0.7, p.size + 1.4, p.size / 2 + 1.4);
    c.fillStyle = p.color;
    c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
  },
};

/** One shape, its ground point at (sx, sy) on the screen. The context is left as it was. */
export function drawShape(ctx: GrowContext, p: GrowShape, sx: number, sy: number, zoom: number): void {
  if (p.alpha <= 0.01) return;
  ctx.save();
  ctx.translate(sx, sy - p.up * zoom);
  ctx.scale(zoom, zoom);
  ctx.globalAlpha *= p.alpha;
  DRAW[p.look](ctx, p);
  ctx.restore();
}
