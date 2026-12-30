/**
 * A piece mixed into two channels without WebAudio: the export of the Sound Workshop, the tests and the measures.
 * Same strips, same echo and same room as the live player (stage.ts). Pure.
 */
import { fft } from "../render/measure.ts";
import { type Plan, type Strip } from "./piece.ts";
import type { Clip } from "../render/render.ts";
import { roomKey, toneKey, toneOf, type Tones } from "./tones.ts";
import { readSoundFile } from "../render/render.ts";

/** Loudness of the whole mix, before the volume of the piece: the live player uses the same numbers. */
export const MIX = { dry: 0.8, room: 0.75, echo: 0.8 } as const;

const line = (points: readonly [number, number][], t: number): number => {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [a, x] = points[i - 1], [b, y] = points[i];
    if (t < b) return x + (y - x) * (t - a) / (b - a);
  }
  return points[points.length - 1][1];
};

/** Adds one note to the strip's two channels; `from` is the second of the piece where the channels begin. */
function lay(out: readonly [Float32Array, Float32Array], clip: Clip, draw: number, rate: number, play: number, n: Plan["notes"][number], from: number): void {
  const l = clip.data[draw], r = clip.right?.[draw] ?? l, step = play * clip.rate / rate, size = l.length;
  const end = clip.loop ? n.dur + n.fall : size / clip.rate / play, tail = clip.loop ? 0 : n.dur;
  let pos = (clip.offset ?? 0) * clip.rate;
  for (let i = Math.round((n.t - from) * rate), k = 0; k < end * rate && i < out[0].length; i++, k++, pos += step) {
    if (clip.loop && pos >= size) pos -= size;
    if (i < 0) continue;
    const j = Math.floor(pos), f = pos - j, m = j + 1 < size ? j + 1 : clip.loop ? 0 : j, t = k / rate;
    if (j >= size) break;
    let g = n.vel;
    if (n.rise > 0 && t < n.rise) g *= Math.sin(Math.PI / 2 * t / n.rise);
    if (clip.loop && t > n.dur) g *= Math.cos(Math.PI / 2 * (t - n.dur) / n.fall);
    // a struck note is let ring, then damped after its written length
    if (tail && t > tail) g *= Math.exp(-(t - tail) / Math.max(0.35, tail * 0.5));
    out[0][i] += (l[j] * (1 - f) + l[m] * f) * g;
    out[1][i] += (r[j] * (1 - f) + r[m] * f) * g;
  }
}

/** Slow lowpass that follows the strip's curve, twice (24 dB an octave), then the slow volume. */
function shape(x: Float32Array, s: Strip, rate: number, from: number): void {
  let a = 0, b = 0, c = 0, d = 0, g = 1, v = 0, dv = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 256 === 0) {
      const t = from + i / rate, now = line(s.level, t);
      g = 1 - Math.exp(-2 * Math.PI * Math.min(rate * 0.45, line(s.cut, t) * 1.6) / rate);
      v = now;
      dv = (line(s.level, t + 256 / rate) - now) / 256;
    }
    a += g * (x[i] - a), b += g * (a - b), c += g * (b - c), d += g * (c - d);
    x[i] = d * v;
    v += dv;
  }
}

/** `x` heard in the room `ir`. */
export function convolve(x: Float32Array, ir: Float32Array): Float32Array {
  const size = 1 << Math.ceil(Math.log2(ir.length * 2)), block = size - ir.length, out = new Float32Array(x.length);
  const hr = new Float64Array(size), hi = new Float64Array(size);
  hr.set(ir);
  fft(hr, hi);
  for (let at = 0; at < x.length; at += block) {
    const re = new Float64Array(size), im = new Float64Array(size);
    re.set(x.subarray(at, Math.min(x.length, at + block)));
    fft(re, im);
    // the product, conjugated: a second forward transform gives the inverse
    for (let i = 0; i < size; i++) {
      const a = re[i] * hr[i] - im[i] * hi[i], b = re[i] * hi[i] + im[i] * hr[i];
      re[i] = a;
      im[i] = -b;
    }
    fft(re, im);
    for (let i = 0; i < size && at + i < out.length; i++) out[at + i] += re[i] / size;
  }
  return out;
}

/** The part of a plan from `from` to `to` seconds (its whole, echoes included, by default). */
export function mixdown(plan: Plan, tones: Tones, files: Readonly<Record<string, unknown>>, rate = 32000, from = 0, to = plan.length + plan.room.seconds * 0.7): [Float32Array, Float32Array] {
  const n = Math.ceil((to - from) * rate), two = (): [Float32Array, Float32Array] => [new Float32Array(n), new Float32Array(n)];
  const dry = two(), room = two(), echo = new Float32Array(n), draws = new Map<string, number>();
  plan.strips.forEach((s, track) => {
    const strip = two(), notes = plan.notes.filter((x) => x.track === track);
    if (!notes.length) return;
    const file = readSoundFile(files[s.instrument]);
    for (const note of notes) {
      const { shift, play } = toneOf(file, note.midi), clip = tones.get(toneKey(s.instrument, shift, plan.tempo));
      if (!clip) continue;
      const draw = (draws.get(s.instrument) ?? -1) + 1;
      draws.set(s.instrument, draw);
      if (note.t > to || note.t + note.dur + 12 < from) continue;
      lay(strip, clip, draw % clip.data.length, rate, play || 1, note, from);
    }
    const l = Math.cos((s.pan + 1) * Math.PI / 4) * Math.SQRT2 * s.gain, r = Math.sin((s.pan + 1) * Math.PI / 4) * Math.SQRT2 * s.gain;
    strip.forEach((x) => shape(x, s, rate, from));
    for (let i = 0; i < n; i++) {
      const a = strip[0][i] * l, b = strip[1][i] * r;
      dry[0][i] += a, dry[1][i] += b;
      room[0][i] += a * s.room, room[1][i] += b * s.room;
      echo[i] += (a + b) * 0.5 * s.echo;
    }
  });
  // the echo jumps from left to right, darker each time, and part of it goes into the room
  const size = Math.max(1, Math.round(plan.echo.seconds * rate)), L = new Float32Array(size), R = new Float32Array(size), k = 1 - Math.exp(-2 * Math.PI * echoHz(plan.echo.dark) / rate);
  let ml = 0, mr = 0;
  for (let i = 0, j = 0; i < n; i++, j = (j + 1) % size) {
    const a = L[j], b = R[j];
    ml += k * (a - ml), mr += k * (b - mr);
    L[j] = echo[i] + mr * plan.echo.back;
    R[j] = ml * plan.echo.back;
    dry[0][i] += ml * MIX.echo, dry[1][i] += mr / Math.max(0.3, plan.echo.back) * 0.8 * MIX.echo;
    room[0][i] += ml * 0.3, room[1][i] += mr * 0.3;
  }
  const ir = tones.get(roomKey(plan));
  for (let c = 0; c < 2; c++) {
    const wet = ir ? convolve(room[c], atRate(c ? ir.right![0] : ir.data[0], ir.rate, rate)) : null;
    for (let i = 0; i < n; i++) dry[c][i] = soften((dry[c][i] * MIX.dry + (wet ? wet[i] * MIX.room : 0)) * plan.volume);
  }
  return dry;
}

/** The highs an echo loses at each return. */
export const echoHz = (dark: number): number => 9000 * 0.12 ** dark;

/** Straight up to 0.6, then rounded: never past 0.95. */
export const soften = (x: number): number => Math.abs(x) <= 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((Math.abs(x) - 0.6) / 0.35));

function atRate(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x;
  const out = new Float32Array(Math.floor(x.length * to / from)), k = Math.sqrt(from / to);
  for (let i = 0; i < out.length; i++) {
    const p = i * from / to, j = Math.floor(p);
    out[i] = (x[j] * (1 - p + j) + (x[j + 1] ?? 0) * (p - j)) * k;
  }
  return out;
}

/** A WAV file, 16 bits, stereo. */
export function wavOf(channels: readonly [Float32Array, Float32Array], rate: number): Uint8Array<ArrayBuffer> {
  const n = channels[0].length, v = new DataView(new ArrayBuffer(44 + n * 4)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"), text(8, "WAVEfmt "), text(36, "data");
  v.setUint32(4, 36 + n * 4, true), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 2, true);
  v.setUint32(24, rate, true), v.setUint32(28, rate * 4, true), v.setUint16(32, 4, true), v.setUint16(34, 16, true), v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767), true);
  return new Uint8Array(v.buffer);
}
