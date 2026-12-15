/**
 * Draws a variant of a sheet from its part masks (segment.ts):
 *
 *  1. recolour: every pixel gets its part's look, then the style's colours.
 *     A new colour replaces the part's main tone (its first seed) and the
 *     shading is kept around it: each pixel keeps its OKLab offset to the
 *     main tone, its lightness offset scaled by `shade`;
 *  2. layers: per cell, the pixels of no part, then each part in the list
 *     order (back to front), moved and scaled with its group around the
 *     group's box in that cell, then with the whole character around the
 *     feet. Hidden parts are left out; with `fill`, the hole they leave
 *     inside the body takes the colours around it;
 *  3. tidy: the cracks, crumbs and stray pixels the first two steps made
 *     are cleaned (tidy.ts);
 *  4. style: pixelate, posterize, outline.
 *
 * Pure (no DOM).
 */
import { hexToLab, hexToRgb, type Lab, labToRgbInto, maskColour } from "./color.ts";
import { histBox, type SheetImage } from "./segment.ts";
import { tidyCell, tidyIsOff } from "./tidy.ts";
import type { BodyBox, Group, PartLook, Segmentation, Style, Variant } from "./types.ts";

// ---------------------------------------------------------------- recolour

/** A look made ready for the per-pixel loop. */
interface Fx {
  identity: boolean;
  ref: Lab;
  target: Lab | null;
  shade: number;
  /** How much of the a/b offsets to keep when moving to the target (less when it is greyer). */
  keepAB: number;
  cos: number;
  sin: number;
  sat: number;
  light: number;
}

function makeFx(look: Pick<PartLook, "color" | "hue" | "sat" | "light" | "shade">, ref: Lab): Fx {
  const target = look.color ? hexToLab(look.color) : null;
  const chroma = (l: Lab) => Math.hypot(l[1], l[2]);
  const rad = (look.hue * Math.PI) / 180;
  return {
    identity: !target && !look.hue && !look.sat && !look.light && look.shade === 100,
    ref,
    target,
    shade: look.shade / 100,
    keepAB: target ? Math.min(1, (chroma(target) + 0.02) / (chroma(ref) + 0.02)) : 1,
    cos: Math.cos(rad),
    sin: Math.sin(rad),
    sat: 1 + look.sat / 100,
    light: look.light / 100,
  };
}

/** Applies `fx` to the OKLab colour in `c` (in place). */
function applyFx(fx: Fx, c: Float64Array): void {
  if (fx.identity) return;
  const { ref, target } = fx;
  const dL = (c[0] - ref[0]) * fx.shade;
  if (target) {
    c[0] = target[0] + dL;
    c[1] = target[1] + (c[1] - ref[1]) * fx.keepAB;
    c[2] = target[2] + (c[2] - ref[2]) * fx.keepAB;
  } else {
    c[0] = ref[0] + dL;
  }
  const a = c[1], b = c[2];
  c[1] = (a * fx.cos - b * fx.sin) * fx.sat;
  c[2] = (a * fx.sin + b * fx.cos) * fx.sat;
  // Light: towards white (+) or black (-), the colour fading with it.
  if (fx.light > 0) {
    c[0] += (1 - c[0]) * fx.light;
    c[1] *= 1 - fx.light, c[2] *= 1 - fx.light;
  } else if (fx.light < 0) {
    c[0] *= 1 + fx.light;
    c[1] *= 1 + fx.light, c[2] *= 1 + fx.light;
  }
}

/** Mean OKLab of the pixels of each part (the reference tone of a part without seeds). */
function meanLabs(seg: Segmentation, lab: Float32Array, data: Uint8ClampedArray, alphaMin: number, parts: number): Lab[] {
  const sum = Array.from({ length: parts + 1 }, () => [0, 0, 0, 0]);
  for (let p = 0; p < seg.labels.length; p++) {
    if (data[p * 4 + 3] < alphaMin) continue;
    const s = sum[seg.labels[p]];
    s[0] += lab[p * 3], s[1] += lab[p * 3 + 1], s[2] += lab[p * 3 + 2], s[3]++;
  }
  return sum.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [0.5, 0, 0]));
}

/**
 * Every pixel of the sheet with its part's look and the style's colours
 * (positions unchanged). Pixels of no part only get the style's colours.
 */
export function recolourSheet(img: SheetImage, lab: Float32Array, seg: Segmentation, v: Variant): Uint8ClampedArray {
  const out = new Uint8ClampedArray(img.data);
  const means = meanLabs(seg, lab, img.data, v.style.alphaMin, v.parts.length);
  const fx: Fx[] = [makeFx({ color: null, hue: 0, sat: 0, light: 0, shade: 100 }, means[0])];
  v.parts.forEach((p, i) => fx.push(makeFx(p.look, p.rule.seeds.length ? hexToLab(p.rule.seeds[0]) : means[i + 1])));
  const global = makeFx({ ...v.style, color: null, shade: 100 }, [0, 0, 0]);
  if (fx.every((f) => f.identity) && global.identity) return out;
  const c = new Float64Array(3);
  for (let p = 0; p < seg.labels.length; p++) {
    if (!img.data[p * 4 + 3]) continue;
    const f = fx[seg.labels[p]];
    if (f.identity && global.identity) continue;
    c[0] = lab[p * 3], c[1] = lab[p * 3 + 1], c[2] = lab[p * 3 + 2];
    applyFx(f, c);
    // The style's look has no pivot (ref 0, shade 1): only hue, saturation and light.
    applyFx(global, c);
    labToRgbInto(c[0], c[1], c[2], out, p * 4);
  }
  return out;
}

// ---------------------------------------------------------------- layers

/** Axis-aligned map of a layer: X = ax * x + bx, Y = ay * y + by (cell pixels, edges at integers). */
export interface Affine {
  ax: number;
  bx: number;
  ay: number;
  by: number;
}

const IDENTITY: Affine = { ax: 1, bx: 0, ay: 1, by: 0 };
const isIdentity = (m: Affine) => m.ax === 1 && m.ay === 1 && m.bx === 0 && m.by === 0;

/** Scale by (sx, sy) around (px, py), then shift by (dx, dy). */
const around = (sx: number, sy: number, px: number, py: number, dx: number, dy: number): Affine =>
  ({ ax: sx, bx: px * (1 - sx) + dx, ay: sy, by: py * (1 - sy) + dy });

/** `outer` after `inner`. */
const compose = (outer: Affine, inner: Affine): Affine => ({
  ax: outer.ax * inner.ax,
  bx: outer.ax * inner.bx + outer.bx,
  ay: outer.ay * inner.ay,
  by: outer.ay * inner.by + outer.by,
});

function anchorY(box: BodyBox, anchor: Group["anchor"]): number {
  return anchor === "top" ? box.top : anchor === "bottom" ? box.bottom : (box.top + box.bottom) / 2;
}

const groupMoves = (g: Group) => g.scaleX !== 1 || g.scaleY !== 1 || g.dx !== 0 || g.dy !== 0;
const styleMoves = (s: Style) => s.scale !== 1 || s.scaleX !== 1 || s.scaleY !== 1 || s.dx !== 0 || s.dy !== 0;

/** Draws `r g b a` (straight alpha) over the pixel at `o`. */
function over(out: Uint8ClampedArray, o: number, r: number, g: number, b: number, a: number): void {
  if (a <= 0) return;
  const da = out[o + 3];
  if (a >= 255 || da === 0) {
    out[o] = r, out[o + 1] = g, out[o + 2] = b, out[o + 3] = a;
    return;
  }
  const sa = a / 255, dA = (da / 255) * (1 - sa), oa = sa + dA;
  out[o] = (r * sa + out[o] * dA) / oa;
  out[o + 1] = (g * sa + out[o + 1] * dA) / oa;
  out[o + 2] = (b * sa + out[o + 2] * dA) / oa;
  out[o + 3] = oa * 255;
}

interface CellCtx {
  /** Recoloured sheet. */
  src: Uint8ClampedArray;
  labels: Uint8Array;
  width: number;
  x0: number;
  y0: number;
  cw: number;
  ch: number;
  /** Output cell (cw x ch RGBA). */
  out: Uint8ClampedArray;
  linear: boolean;
}

/** Draws the pixels labelled `label` of the cell through `m`. */
function drawLayer(c: CellCtx, label: number, m: Affine, box: BodyBox): void {
  const { src, labels, width, x0, y0, cw, ch, out } = c;
  if (isIdentity(m)) {
    for (let y = box.top; y < box.bottom; y++) {
      for (let x = box.left; x < box.right; x++) {
        const p = (y0 + y) * width + x0 + x;
        if (labels[p] !== label) continue;
        over(out, (y * cw + x) * 4, src[p * 4], src[p * 4 + 1], src[p * 4 + 2], src[p * 4 + 3]);
      }
    }
    return;
  }
  // Destination box: the source box through m, clipped to the cell.
  const xa = m.ax * box.left + m.bx, xb = m.ax * box.right + m.bx;
  const ya = m.ay * box.top + m.by, yb = m.ay * box.bottom + m.by;
  const X0 = Math.max(0, Math.floor(Math.min(xa, xb)) - 1), X1 = Math.min(cw, Math.ceil(Math.max(xa, xb)) + 1);
  const Y0 = Math.max(0, Math.floor(Math.min(ya, yb)) - 1), Y1 = Math.min(ch, Math.ceil(Math.max(ya, yb)) + 1);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cw || y >= ch ? -1 : (y0 + y) * width + x0 + x);
  for (let Y = Y0; Y < Y1; Y++) {
    const sy = (Y + 0.5 - m.by) / m.ay;
    for (let X = X0; X < X1; X++) {
      const sx = (X + 0.5 - m.bx) / m.ax;
      const o = (Y * cw + X) * 4;
      if (!c.linear) {
        const p = at(Math.floor(sx), Math.floor(sy));
        if (p < 0 || labels[p] !== label) continue;
        over(out, o, src[p * 4], src[p * 4 + 1], src[p * 4 + 2], src[p * 4 + 3]);
        continue;
      }
      // Bilinear, premultiplied; pixels of other parts weigh as transparent.
      const fx = sx - 0.5, fy = sy - 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      let r = 0, g = 0, b = 0, a = 0;
      for (const [dx, dy, w] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
        const p = at(ix + dx, iy + dy);
        if (p < 0 || labels[p] !== label || !w) continue;
        const pa = (src[p * 4 + 3] / 255) * w;
        r += src[p * 4] * pa, g += src[p * 4 + 1] * pa, b += src[p * 4 + 2] * pa, a += pa;
      }
      if (a > 0.004) over(out, o, r / a, g / a, b / a, a * 255);
    }
  }
}

/** Box (cell pixels) of the pixels of the given labels in a cell, cut at 1% on each side. */
function labelsBox(c: CellCtx, set: Set<number>, cut: number): BodyBox | null {
  const rows = new Uint32Array(c.ch), cols = new Uint32Array(c.cw);
  let n = 0;
  for (let y = 0; y < c.ch; y++) {
    for (let x = 0; x < c.cw; x++) {
      const p = (c.y0 + y) * c.width + c.x0 + x;
      if (c.src[p * 4 + 3] && set.has(c.labels[p])) rows[y]++, cols[x]++, n++;
    }
  }
  return histBox(rows, cols, n, cut);
}

/** How far (pixels) a hole is looked through for the body on its other side. */
const HOLE_REACH = 24;

/**
 * Fills the holes of hidden parts inside the body. A hole pixel is inside
 * when, going through the hole, it meets opaque pixels both left and right,
 * or both up and down (a stick across the chest). Those pixels are filled
 * from their edges inwards, each with the mean colour of its opaque
 * neighbours. A hole that opens on the outside (a stick held out) stays
 * empty: nothing was drawn behind it.
 */
function fillHoles(out: Uint8ClampedArray, hole: Uint8Array, cw: number, ch: number): void {
  for (let k = 0; k < hole.length; k++) if (hole[k] && out[k * 4 + 3] >= 128) hole[k] = 0;
  /** From (x, y), through the hole, along (dx, dy): an opaque pixel is met. */
  const meets = (x: number, y: number, dx: number, dy: number) => {
    for (let i = 1; i <= HOLE_REACH; i++) {
      const nx = x + dx * i, ny = y + dy * i;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) return false;
      const k = ny * cw + nx;
      if (!hole[k]) return out[k * 4 + 3] >= 128;
    }
    return false;
  };
  const inside = new Uint8Array(hole.length);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const k = y * cw + x;
      if (hole[k] && ((meets(x, y, -1, 0) && meets(x, y, 1, 0)) || (meets(x, y, 0, -1) && meets(x, y, 0, 1)))) inside[k] = 1;
    }
  }
  for (let pass = 0; pass < 2 * HOLE_REACH; pass++) {
    const done: [number, number, number, number][] = [];
    for (let y = 1; y < ch - 1; y++) {
      for (let x = 1; x < cw - 1; x++) {
        const k = y * cw + x;
        if (!inside[k]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nk = k + dy * cw + dx;
            if ((!dx && !dy) || inside[nk] || out[nk * 4 + 3] < 128) continue;
            r += out[nk * 4], g += out[nk * 4 + 1], b += out[nk * 4 + 2], n++;
          }
        }
        if (n) done.push([k, r / n, g / n, b / n]);
      }
    }
    if (!done.length) return;
    for (const [k, r, g, b] of done) {
      const o = k * 4;
      const a = out[o + 3];
      out[o] = (r * (255 - a) + out[o] * a) / 255;
      out[o + 1] = (g * (255 - a) + out[o + 1] * a) / 255;
      out[o + 2] = (b * (255 - a) + out[o + 2] * a) / 255;
      out[o + 3] = 255;
      inside[k] = 0;
    }
  }
}

// ---------------------------------------------------------------- style passes

/** Blocks of n x n (from the cell's corner): mean colour, opaque when half covered, else empty. */
export function pixelate(out: Uint8ClampedArray, cw: number, ch: number, n: number): void {
  if (n <= 1) return;
  for (let by = 0; by < ch; by += n) {
    for (let bx = 0; bx < cw; bx += n) {
      let r = 0, g = 0, b = 0, a = 0, cnt = 0;
      for (let y = by; y < Math.min(ch, by + n); y++) {
        for (let x = bx; x < Math.min(cw, bx + n); x++) {
          const o = (y * cw + x) * 4, pa = out[o + 3];
          r += out[o] * pa, g += out[o + 1] * pa, b += out[o + 2] * pa, a += pa, cnt++;
        }
      }
      const solid = a / cnt >= 128;
      for (let y = by; y < Math.min(ch, by + n); y++) {
        for (let x = bx; x < Math.min(cw, bx + n); x++) {
          const o = (y * cw + x) * 4;
          if (solid) out[o] = r / a, out[o + 1] = g / a, out[o + 2] = b / a, out[o + 3] = 255;
          else out[o] = out[o + 1] = out[o + 2] = out[o + 3] = 0;
        }
      }
    }
  }
}

export function posterize(out: Uint8ClampedArray, levels: number): void {
  if (levels < 2) return;
  const step = 255 / (levels - 1);
  for (let o = 0; o < out.length; o += 4) {
    if (!out[o + 3]) continue;
    out[o] = Math.round(out[o] / step) * step;
    out[o + 1] = Math.round(out[o + 1] / step) * step;
    out[o + 2] = Math.round(out[o + 2] / step) * step;
  }
}

/** A `width` px line of `rgb` around the opaque pixels (alpha >= 128), under the half-transparent ones. */
export function outline(out: Uint8ClampedArray, cw: number, ch: number, width: number, rgb: [number, number, number]): void {
  if (width <= 0) return;
  let mask = new Uint8Array(cw * ch);
  for (let k = 0; k < mask.length; k++) mask[k] = out[k * 4 + 3] >= 128 ? 1 : 0;
  const solid = mask.slice();
  for (let i = 0; i < width; i++) {
    const next = mask.slice();
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const k = y * cw + x;
        if (mask[k]) continue;
        if ((x > 0 && mask[k - 1]) || (x < cw - 1 && mask[k + 1]) || (y > 0 && mask[k - cw]) || (y < ch - 1 && mask[k + cw])) next[k] = 1;
      }
    }
    mask = next;
  }
  for (let k = 0; k < mask.length; k++) {
    if (!mask[k] || solid[k]) continue;
    const o = k * 4, a = out[o + 3] / 255;
    out[o] = out[o] * a + rgb[0] * (1 - a);
    out[o + 1] = out[o + 1] * a + rgb[1] * (1 - a);
    out[o + 2] = out[o + 2] * a + rgb[2] * (1 - a);
    out[o + 3] = 255;
  }
}

// ---------------------------------------------------------------- sheet

/** The variant of the sheet `img` (same size), from its masks `seg`. */
export function renderSheet(img: SheetImage, lab: Float32Array, seg: Segmentation, v: Variant): Uint8ClampedArray {
  const src = recolourSheet(img, lab, seg, v);
  const { width, cellW: cw, cellH: ch } = seg;
  const result = new Uint8ClampedArray(img.data.length);
  const groups = new Map(v.groups.map((g) => [g.id, g]));
  const outlineRgb = hexToRgb(v.style.outlineColor);
  const full: BodyBox = { top: 0, bottom: ch, left: 0, right: cw };
  const tidy = !tidyIsOff(v.style);

  for (const cell of seg.cells) {
    const c: CellCtx = {
      src,
      labels: seg.labels,
      width,
      x0: cell.x,
      y0: cell.y,
      cw,
      ch,
      out: new Uint8ClampedArray(cw * ch * 4),
      linear: v.style.filter === "linear",
    };
    const body = cell.box ?? full;
    const global = styleMoves(v.style)
      ? around(
        v.style.scale * v.style.scaleX,
        v.style.scale * v.style.scaleY,
        (body.left + body.right) / 2,
        body.bottom,
        v.style.dx,
        v.style.dy,
      )
      : IDENTITY;

    drawLayer(c, 0, global, full);
    const hole = new Uint8Array(cw * ch);
    let holes = false;
    v.parts.forEach((part, i) => {
      const label = i + 1;
      if (!seg.counts[label]) return;
      if (part.look.hide) {
        if (part.look.fill) holes = markHoles(c, label, global, hole) || holes;
        return;
      }
      const g = groups.get(part.group);
      let m = global;
      if (g && groupMoves(g)) {
        const ids = new Set(v.parts.flatMap((p, j) => (p.group === g.id ? [j + 1] : [])));
        const box = labelsBox(c, ids, 0.01);
        if (box) m = compose(global, around(g.scaleX, g.scaleY, (box.left + box.right) / 2, anchorY(box, g.anchor), g.dx, g.dy));
      }
      drawLayer(c, label, m, full);
    });
    if (holes) fillHoles(c.out, hole, cw, ch);
    if (tidy) tidyCell(c.out, cellOf(img.data, width, cell.x, cell.y, cw, ch), cw, ch, v.style);

    pixelate(c.out, cw, ch, v.style.pixelate);
    posterize(c.out, v.style.posterize);
    outline(c.out, cw, ch, v.style.outline, outlineRgb);

    for (let y = 0; y < ch; y++) result.set(c.out.subarray(y * cw * 4, (y + 1) * cw * 4), ((cell.y + y) * width + cell.x) * 4);
  }
  return result;
}

/** The cell at (x0, y0) of a sheet `width` px wide, as its own RGBA buffer. */
function cellOf(data: Uint8ClampedArray, width: number, x0: number, y0: number, cw: number, ch: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) out.set(data.subarray(((y0 + y) * width + x0) * 4, ((y0 + y) * width + x0 + cw) * 4), y * cw * 4);
  return out;
}

/** Marks where the pixels of `label` land through `m` (the holes a hidden part leaves). */
function markHoles(c: CellCtx, label: number, m: Affine, hole: Uint8Array): boolean {
  let any = false;
  for (let y = 0; y < c.ch; y++) {
    for (let x = 0; x < c.cw; x++) {
      if (c.labels[(c.y0 + y) * c.width + c.x0 + x] !== label) continue;
      const X = Math.floor(m.ax * (x + 0.5) + m.bx), Y = Math.floor(m.ay * (y + 0.5) + m.by);
      if (X < 0 || Y < 0 || X >= c.cw || Y >= c.ch) continue;
      hole[Y * c.cw + X] = 1;
      any = true;
    }
  }
  return any;
}

// ---------------------------------------------------------------- masks view

/**
 * The part masks as an image: each part in its colour (maskColour), shaded
 * with the pixel's lightness; pixels of no part hatched red and white, so
 * what nothing finds stands out. With `focus` (a part index), the other
 * parts are dimmed.
 */
export function maskSheet(img: SheetImage, lab: Float32Array, seg: Segmentation, focus = -1): Uint8ClampedArray {
  const out = new Uint8ClampedArray(img.data.length);
  const colours = Array.from({ length: 256 }, (_, i) => maskColour(i));
  for (let p = 0; p < seg.labels.length; p++) {
    const a = img.data[p * 4 + 3];
    if (!a) continue;
    const o = p * 4, label = seg.labels[p];
    const shade = 0.55 + lab[p * 3] * 0.6;
    if (!label) {
      const x = p % seg.width, y = (p / seg.width) | 0;
      const red = (x + y) % 4 < 2;
      out[o] = 255, out[o + 1] = out[o + 2] = red ? 40 : 255, out[o + 3] = a;
      continue;
    }
    const [r, g, b] = colours[label - 1];
    const dim = focus >= 0 && label - 1 !== focus;
    out[o] = r * shade, out[o + 1] = g * shade, out[o + 2] = b * shade;
    out[o + 3] = dim ? a * 0.35 : a;
  }
  return out;
}
