/**
 * Measures of a sound, for the tests, the audit and the listening page: nobody can listen in a test, so numbers say
 * what is wrong. Loudness as in ITU-R BS.1770 (two filters, 400 ms windows, gates), the peak, the clicks, the
 * spectrum by bands. Pure.
 */

/** One second-order filter over a copy of `x`. */
function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const y = new Float32Array(x.length);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], o = b0 * v + s1;
    s1 = b1 * v - a1 * o + s2;
    s2 = b2 * v - a2 * o;
    y[i] = o;
  }
  return y;
}

/** What the ear hears of it: a lift of the highs, and the lows taken off (the K curve, for any rate). */
export function kWeighted(x: Float32Array, rate: number): Float32Array {
  const k1 = Math.tan(Math.PI * 1681.97 / rate), q1 = 0.7071752, vh = 10 ** (3.99984 / 20), vb = vh ** 0.4996667, a1 = 1 + k1 / q1 + k1 * k1;
  const high = biquad(x, (vh + vb * k1 / q1 + k1 * k1) / a1, 2 * (k1 * k1 - vh) / a1, (vh - vb * k1 / q1 + k1 * k1) / a1, 2 * (k1 * k1 - 1) / a1, (1 - k1 / q1 + k1 * k1) / a1);
  const k = Math.tan(Math.PI * 38.1355 / rate), q = 0.500327, a = 1 + k / q + k * k;
  return biquad(high, 1 / a, -2 / a, 1 / a, 2 * (k * k - 1) / a, (1 - k / q + k * k) / a);
}

/** The loudness of each window of `win` seconds (LUFS), one every quarter of it. The channels are added. */
export function loudnessCurve(channels: readonly Float32Array[], rate: number, win = 0.4): number[] {
  const w = channels.map((c) => kWeighted(c, rate)), size = Math.max(1, Math.round(win * rate)), hop = Math.max(1, size >> 2), out: number[] = [];
  const n = w[0].length;
  for (let at = 0; at === 0 || at + size <= n; at += hop) {
    let s = 0;
    for (const c of w) for (let i = at; i < Math.min(n, at + size); i++) s += c[i] * c[i];
    out.push(-0.691 + 10 * Math.log10(s / size + 1e-12));
  }
  return out;
}

/** LUFS of the whole, silences left out by the two gates of the norm. */
export function lufs(channels: readonly Float32Array[], rate: number): number {
  const mean = (l: number[]) => 10 * Math.log10(l.reduce((a, v) => a + 10 ** (v / 10), 0) / (l.length || 1) + 1e-12);
  const heard = loudnessCurve(channels, rate).filter((v) => v > -70), gate = mean(heard) - 10;
  return heard.length ? mean(heard.filter((v) => v > gate)) : -120;
}

/** The loudest 400 ms: what counts for a short sound (a shorter one is measured with the silence after it). */
export const loudest = (channels: readonly Float32Array[], rate: number): number => Math.max(...loudnessCurve(channels, rate));

export const dB = (v: number): number => 20 * Math.log10(Math.max(1e-9, v));
export function peakOf(x: Float32Array): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

/** In-place radix-2 transform. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, tr = re[j] * c - im[j] * s, ti = re[j] * s + im[j] * c;
        re[j] = re[i] - tr;
        im[j] = im[i] - ti;
        re[i] += tr;
        im[i] += ti;
      }
    }
  }
}

/** The power of each bin, 1024-point frames added up. */
export function spectrum(x: Float32Array, size = 1024): Float64Array {
  const out = new Float64Array(size / 2), re = new Float64Array(size), im = new Float64Array(size);
  for (let at = 0; at === 0 || at + size <= x.length; at += size >> 1) {
    for (let i = 0; i < size; i++) {
      re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
      im[i] = 0;
    }
    fft(re, im);
    for (let i = 0; i < size / 2; i++) out[i] += re[i] * re[i] + im[i] * im[i];
  }
  return out;
}

export interface Bands {
  /** Shares of the energy, 0 to 1: under 150 Hz, 200-400 (mud), 2-5 kHz (harsh), over 6 kHz (air). */
  low: number;
  mud: number;
  harsh: number;
  air: number;
  /** The middle of the spectrum, in hertz. */
  centre: number;
}

export function bands(x: Float32Array, rate: number): Bands {
  const s = spectrum(x), hz = rate / 1024;
  const part = (a: number, b: number) => s.reduce((t, v, i) => t + (i * hz >= a && i * hz < b ? v : 0), 0);
  const all = part(0, rate) || 1;
  return { low: part(0, 150) / all, mud: part(200, 400) / all, harsh: part(2000, 5000) / all, air: part(6000, rate) / all, centre: s.reduce((t, v, i) => t + v * i * hz, 0) / all };
}

/** The jump from the end of a loop to its start, against the usual step between two samples (1 = nothing special). */
export function seam(x: Float32Array): number {
  let s = 0;
  const n = x.length;
  for (let i = 1; i < n; i++) s += (x[i] - x[i - 1]) ** 2;
  return Math.abs(x[0] - x[n - 1]) / (Math.sqrt(s / n) || 1);
}

/** How alike two draws are: 1 = the same sound, 0 = nothing in common (best match within 10 ms). */
export function alike(a: Float32Array, b: Float32Array, rate: number): number {
  const n = Math.min(a.length, b.length), reach = Math.round(rate * 0.01);
  let aa = 0, bb = 0, best = 0;
  for (let i = 0; i < n; i++) aa += a[i] * a[i], bb += b[i] * b[i];
  for (let d = -reach; d <= reach; d++) {
    let s = 0;
    for (let i = Math.max(0, -d); i < Math.min(n, n - d); i++) s += a[i] * b[i + d];
    best = Math.max(best, Math.abs(s));
  }
  return best / (Math.sqrt(aa * bb) || 1);
}

/** Peak over mean level, in dB: high = sharp knocks, low = a steady sound. */
export function crest(x: Float32Array): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return dB(peakOf(x) / (Math.sqrt(s / x.length) || 1));
}
