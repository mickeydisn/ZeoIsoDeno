/**
 * The colours of the iso sheets: low poly, cartoon. A model's many voxel colours become a few clean ones
 * (close ones merge, a little more saturated, the darks lifted), and each has three clear tones: top light,
 * left mid, right dark, always from the same side. Pure.
 */
export type Rgb = [number, number, number];

/** How close two colours must be to be painted as one (0..1 per channel, weighted). */
const MERGE = 0.085;

function toHsl([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl([h, s, l]: Rgb): Rgb {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
}

/** A brighter, livelier version of a colour of the 3D game. */
export function cartoonColor(c: Rgb): Rgb {
  const [h, s, l] = toHsl(c);
  return fromHsl([h, Math.min(0.92, s * 1.45), Math.min(0.93, 0.19 + 0.79 * Math.pow(l, 0.82))]);
}

const distance = (a: Rgb, b: Rgb): number =>
  Math.sqrt((2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2) / 9);

/** What has been painted so far: shared by the pictures of one thing, so a colour is the same in all of them. */
export interface Palette {
  known: Map<string, Rgb>;
  leaders: Rgb[];
}
export const newPalette = (): Palette => ({ known: new Map(), leaders: [] });

/**
 * The clean palette of a model: for each of its colours (with the area it covers), the colour it is painted
 * with. The widest colours lead; a colour close to a leader takes its place. Returned in the order given.
 */
export function cleanPalette(colors: { color: Rgb; area: number }[], { known, leaders }: Palette = newPalette()): Rgb[] {
  const order = colors.map((_, i) => i).sort((a, b) => colors[b].area - colors[a].area || a - b);
  const out: Rgb[] = [];
  for (const i of order) {
    const key = colors[i].color.join(), before = known.get(key);
    if (before) {
      out[i] = before;
      continue;
    }
    const c = cartoonColor(colors[i].color);
    let best: Rgb | undefined, near = MERGE;
    for (const l of leaders) if (distance(l, c) < near) best = l, near = distance(l, c);
    if (!best) leaders.push(best = c);
    known.set(key, out[i] = best);
  }
  return out;
}

/** The tones a face can take: right side, between, left side, between, top. */
const TONES = [0.66, 0.78, 0.88, 1.0, 1.12];

/** The tone of a face of normal `n` (already turned to the view: -x is the left side on screen, -y the right). */
export function toneOf(n: Rgb): number {
  const top = Math.max(0, n[2]), left = Math.max(0, -n[0]), right = Math.max(0, -n[1]), back = Math.max(0, n[0]) + Math.max(0, n[1]);
  const t = (top * 1.12 + left * 0.88 + right * 0.66 + back * 0.95) / (top + left + right + back || 1);
  return TONES.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a));
}

/** `c` in tone `t`: shadows turn a little blue, the lit tops a little warm. */
export function shade(c: Rgb, t: number): Rgb {
  if (t <= 1) return [c[0] * t * (t < 1 ? 0.97 : 1), c[1] * t * (t < 1 ? 0.98 : 1), Math.min(1, c[2] * t * (t < 1 ? 1.03 : 1))];
  const k = (t - 1) * 1.1;
  return [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k * 0.9, c[2] + (1 - c[2]) * k * 0.6];
}
