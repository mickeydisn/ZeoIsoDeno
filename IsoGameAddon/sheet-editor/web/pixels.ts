/**
 * Colour adjustment of RGBA pixels, in place: light, then contrast (around
 * mid-grey), then hue shift and saturation in HSL. Transparent pixels are
 * left alone. Same maths as the old pallet/web/editor.html.
 * Pure (no DOM).
 */

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hue2rgb(p: number, q: number, t: number): number {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

/**
 * hue: -180..180 degrees; sat, con, bri: -100..100. Contrast goes up to x4
 * (+100) and down to flat grey (-100).
 */
export function adjustColours(data: Uint8ClampedArray, hue: number, sat: number, con: number, bri: number): void {
  if (!hue && !sat && !con && !bri) return;
  const satF = 1 + sat / 100;
  const conF = con > 0 ? 1 + (con / 100) * 3 : 1 + con / 100;
  const briF = bri / 100;
  const hueShift = hue / 360;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = clamp01(data[i] / 255 + briF);
    let g = clamp01(data[i + 1] / 255 + briF);
    let b = clamp01(data[i + 2] / 255 + briF);
    r = clamp01((r - 0.5) * conF + 0.5);
    g = clamp01((g - 0.5) * conF + 0.5);
    b = clamp01((b - 0.5) * conF + 0.5);

    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0, s = 0;
    const l = (mx + mn) / 2;
    if (d > 0) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (mx === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    h = (h + hueShift + 2) % 1;
    s = clamp01(s * satF);

    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    data[i] = Math.round(r * 255);
    data[i + 1] = Math.round(g * 255);
    data[i + 2] = Math.round(b * 255);
  }
}
