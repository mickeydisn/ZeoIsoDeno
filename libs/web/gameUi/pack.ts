/**
 * Synchronous text compression, so a browser keeps many big games. A save is JSON that repeats itself.
 * Z2 (written now): copies of earlier text (LZ77) and letters, coded by an adaptive binary range coder
 * (LZMA style), then the bytes are packed 15 bits to a UTF-16 unit. Z1 (written by older versions) is
 * still read. No DOM, so it is tested without a browser.
 *
 * Packed text: MARK, length, ":", checksum, ":", then units; each unit is 0x100 + 15 bits (no control
 * characters, no surrogates).
 */
export const MARK = "\u0001Z2:";
const MARK_1 = "\u0001Z1:";
const MIN = 4, MAX = 0x3000, FAR = 1 << 20, NEAR = 4096, TRIES = 4, ESCAPE = 0x3fff;
const TOP = 1 << 24;

function checksum(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Adaptive bit probabilities of the range coder, 11 bits each, starting at one half. */
type Model = ReturnType<typeof model>;
function model() {
  const probs = (n: number) => new Uint16Array(n).fill(1024);
  return {
    isMatch: probs(2), // context: the previous token was a copy
    rep: probs(2), // "same distance as the last copy", context: the same
    wide: probs(1), // a unit of 0x100 or more
    lit: probs(0x10000), // 8-bit tree of a letter, context: the previous unit's low byte
    lenBits: probs(32), // bit count of a copy length
    lenLow: probs(32 * 16), // the top bits below the first one, per bit count
    distBits: probs(4 * 32), // bit count of a distance, context: the copy length (up to 3)
    distLow: probs(32 * 16),
  };
}

/** Encoder and decoder share the model and the token code below, so they cannot drift apart. */
class Encoder {
  low = 0;
  range = 0xffffffff;
  cache = 0;
  pending = 1;
  bytes: number[] = [];
  bad = false;
  bit(p: Uint16Array, i: number, b: number): number {
    const q = p[i], bound = (this.range >>> 11) * q;
    if (b) this.low += bound, this.range -= bound, p[i] = q - (q >> 4);
    else this.range = bound, p[i] = q + ((2048 - q) >> 4);
    this.normal();
    return b;
  }
  direct(b: number): number {
    this.range >>>= 1;
    if (b) this.low += this.range;
    this.normal();
    return b;
  }
  normal() {
    while (this.range < TOP) this.range *= 256, this.shift();
  }
  shift() {
    const high = Math.floor(this.low / 0x100000000), low32 = this.low - high * 0x100000000;
    if (high > 0 || low32 < 0xff000000) {
      let temp = this.cache;
      do this.bytes.push((temp + high) & 0xff), temp = 0xff;
      while (--this.pending !== 0);
      this.cache = Math.floor(low32 / 0x1000000);
    }
    this.pending++;
    this.low = (low32 % 0x1000000) * 256;
  }
  finish(): number[] {
    for (let k = 0; k < 5; k++) this.shift();
    return this.bytes;
  }
}

/** Reads the bytes of the units; more than a few units past the end, or a damaged unit, makes it bad. */
class Decoder {
  range = 0xffffffff;
  code = 0;
  bad = false;
  acc = 0;
  accBits = 0;
  past = 0;
  pos: number;
  constructor(private src: string, start: number) {
    this.pos = start;
    for (let k = 0; k < 5; k++) this.code = (this.code * 256 + this.byte()) % 0x100000000;
  }
  private byte(): number {
    while (this.accBits < 8) {
      let v = 0;
      if (this.pos < this.src.length) {
        v = this.src.charCodeAt(this.pos++) - 0x100;
        if (v < 0 || v > 0x7fff) this.bad = true;
      } else if (++this.past > 4) this.bad = true;
      this.acc = (this.acc << 15) | v;
      this.accBits += 15;
    }
    this.accBits -= 8;
    const b = (this.acc >>> this.accBits) & 0xff;
    this.acc &= (1 << this.accBits) - 1;
    return b;
  }
  private normal() {
    while (this.range < TOP) this.range *= 256, this.code = this.code * 256 + this.byte();
    if (this.code >= this.range) this.bad = true;
  }
  bit(p: Uint16Array, i: number, _b: number): number {
    const q = p[i], bound = (this.range >>> 11) * q;
    let b = 0;
    if (this.code < bound) this.range = bound, p[i] = q + ((2048 - q) >> 4);
    else this.code -= bound, this.range -= bound, p[i] = q - (q >> 4), b = 1;
    this.normal();
    return b;
  }
  direct(_b: number): number {
    this.range >>>= 1;
    let b = 0;
    if (this.code >= this.range) this.code -= this.range, b = 1;
    this.normal();
    return b;
  }
}

type Io = Encoder | Decoder;
type Token = { len: number; dist: number; unit: number }; // len 0: a unit
type Ctx = { prev: number; last: number; unit: number }; // previous token was a copy, last distance, previous unit

/** A value of n bits through a bit tree at `at`: each bit is coded in the context of the bits before it. */
function tree(io: Io, p: Uint16Array, at: number, n: number, v: number): number {
  let m = 1;
  for (let i = n - 1; i >= 0; i--) m = m * 2 + io.bit(p, at + m, (v >>> i) & 1);
  return m - (1 << n);
}

/** A number v >= 1: its bit count through a 5-bit tree, then the bits below its top bit: the first k in a tree, the rest direct. */
function num(io: Io, nb: Uint16Array, at: number, low: Uint16Array, k: number, v: number): number {
  const bits = tree(io, nb, at, 5, 32 - Math.clz32(v));
  if (bits < 1 || bits > 24) io.bad = true;
  let out = 1, node = 1;
  for (let i = bits - 2; i >= 0; i--) {
    const depth = bits - 2 - i, b = (v >>> i) & 1;
    let bit: number;
    if (depth < k) {
      bit = io.bit(low, bits * 16 + node, b);
      node = node * 2 + bit;
    } else bit = io.direct(b);
    out = out * 2 + bit;
  }
  return out;
}

/** One token: written when `io` is an encoder, read when it is a decoder (the value passed in is then ignored). */
function token(io: Io, m: Model, c: Ctx, t: Token): Token {
  if (io.bit(m.isMatch, c.prev, t.len ? 1 : 0)) {
    const len = num(io, m.lenBits, 0, m.lenLow, 3, t.len - MIN + 1) + MIN - 1;
    const rep = io.bit(m.rep, c.prev, t.dist === c.last ? 1 : 0);
    let dist = c.last;
    if (!rep) dist = num(io, m.distBits, Math.min(len - MIN, 3) * 32, m.distLow, 4, t.dist);
    else if (!c.last) io.bad = true; // a repeat before any copy
    c.prev = 1, c.last = dist;
    return { len, dist, unit: 0 };
  }
  c.prev = 0;
  const wide = io.bit(m.wide, 0, t.unit >= 0x100 ? 1 : 0);
  let unit = 0;
  if (wide) for (let i = 15; i >= 0; i--) unit = unit * 2 + io.direct((t.unit >>> i) & 1);
  else unit = tree(io, m.lit, (c.unit & 0xff) * 256, 8, t.unit);
  return { len: 0, dist: 0, unit };
}

/** The tokens of the text: copies found by hash chains, with one letter of lookahead. */
function parse(text: string): Token[] {
  const n = text.length;
  const units = new Uint16Array(n);
  for (let i = 0; i < n; i++) units[i] = text.charCodeAt(i);
  const head = new Int32Array(1 << 16).fill(-1), prev = new Int32Array(n);
  const hash = (i: number) => (Math.imul(units[i], 0x9e37) ^ Math.imul(units[i + 1], 0x79b9) ^ Math.imul(units[i + 2], 0x7f4b) ^ units[i + 3]) & 0xffff;
  const note = (i: number) => {
    if (i + MIN > n) return;
    const h = hash(i);
    prev[i] = head[h];
    head[h] = i;
  };
  const same = (j: number, i: number) => {
    let l = 0;
    while (l < MAX && i + l < n && units[j + l] === units[i + l]) l++;
    return l;
  };
  let last = 0; // distance of the last copy
  const find = (i: number): { len: number; dist: number } => {
    let len = 0, dist = 0;
    if (i + MIN > n) return { len, dist };
    for (let j = head[hash(i)], tries = TRIES; j >= 0 && i - j <= FAR && tries > 0; j = prev[j], tries--) {
      // a candidate that differs at the first letter past the best length cannot beat it
      if (len && (i + len >= n || units[j + len] !== units[i + len])) continue;
      const l = same(j, i);
      if (l > len) len = l, dist = i - j;
      if (len >= 64) break;
    }
    // the last distance is cheap to code: it wins when it is nearly as long
    if (last && i >= last) {
      const l = same(i - last, i);
      if (l >= MIN && l >= len - 2) return { len: l, dist: last };
    }
    // a length-4 copy far away costs more than the letters
    if (len <= MIN && dist > NEAR) return { len: 0, dist: 0 };
    return len >= MIN ? { len, dist } : { len: 0, dist: 0 };
  };
  const tokens: Token[] = [];
  let i = 0, pending: { len: number; dist: number } | null = null;
  while (i < n) {
    const m: { len: number; dist: number } = pending ?? find(i);
    pending = null;
    note(i);
    if (m.len) {
      // a longer copy one letter later: this letter goes out as it is (only looked for when the copy is short)
      const next: { len: number; dist: number } = m.len < 16 && i + 1 < n ? find(i + 1) : { len: 0, dist: 0 };
      if (next.len > m.len) {
        tokens.push({ len: 0, dist: 0, unit: units[i] });
        pending = next, i++;
        continue;
      }
      tokens.push({ len: m.len, dist: m.dist, unit: 0 });
      last = m.dist;
      for (let k = 1; k < m.len; k++) note(i + k);
      i += m.len;
    } else {
      tokens.push({ len: 0, dist: 0, unit: units[i] });
      i++;
    }
  }
  return tokens;
}

/** Bytes packed 15 bits to a unit, each unit 0x100 + the 15 bits. */
function toUnits(bytes: number[]): string {
  const units: number[] = [];
  let acc = 0, bits = 0;
  for (const b of bytes) {
    acc = (acc << 8) | b, bits += 8;
    while (bits >= 15) units.push(0x100 + ((acc >>> (bits - 15)) & 0x7fff)), bits -= 15, acc &= (1 << bits) - 1;
  }
  if (bits) units.push(0x100 + ((acc << (15 - bits)) & 0x7fff));
  let body = "";
  for (let i = 0; i < units.length; i += 8192) body += String.fromCharCode(...units.slice(i, i + 8192));
  return body;
}

/** True for a packed value of this version or an older one (Z1 is still read). */
export function isPacked(s: string): boolean {
  return s.startsWith(MARK) || s.startsWith(MARK_1);
}

export function pack(text: string): string {
  const enc = new Encoder(), m = model(), c: Ctx = { prev: 0, last: 0, unit: 0 };
  let at = 0;
  for (const t of parse(text)) {
    token(enc, m, c, t);
    at += t.len || 1;
    c.unit = text.charCodeAt(at - 1);
  }
  return `${MARK}${text.length}:${checksum(text)}:${toUnits(enc.finish())}`;
}

/** The text back, or null when the packed value is cut or damaged. */
export function unpack(packed: string): string | null {
  if (packed.startsWith(MARK_1)) return unpack1(packed);
  const a = packed.indexOf(":", MARK.length), b = packed.indexOf(":", a + 1);
  if (!packed.startsWith(MARK) || a < 0 || b < 0) return null;
  const length = Number(packed.slice(MARK.length, a)), sum = Number(packed.slice(a + 1, b));
  if (!Number.isInteger(length) || length < 0 || length > 50_000_000) return null;
  const dec = new Decoder(packed, b + 1), m = model(), c: Ctx = { prev: 0, last: 0, unit: 0 };
  const out = new Uint16Array(length);
  let at = 0;
  while (at < length) {
    const t = token(dec, m, c, { len: 0, dist: 0, unit: 0 });
    if (dec.bad) return null;
    if (t.len) {
      if (t.len > length - at || t.dist > at) return null;
      for (let k = 0; k < t.len; k++, at++) out[at] = out[at - t.dist];
    } else out[at++] = t.unit;
    c.unit = out[at - 1];
  }
  let text = "";
  for (let i = 0; i < length; i += 8192) text += String.fromCharCode(...out.subarray(i, i + 8192));
  return checksum(text) === sum ? text : null;
}

/** Z1, the version before: LZ77 on units without an entropy stage. Read only. */
function unpack1(packed: string): string | null {
  const a = packed.indexOf(":", MARK_1.length), b = packed.indexOf(":", a + 1);
  if (!packed.startsWith(MARK_1) || a < 0 || b < 0) return null;
  const length = Number(packed.slice(MARK_1.length, a)), sum = Number(packed.slice(a + 1, b));
  if (!Number.isInteger(length) || length < 0 || length > 50_000_000) return null;
  const out = new Uint16Array(length);
  let at = 0;
  for (let i = b + 1; i < packed.length; i++) {
    const u = packed.charCodeAt(i);
    if (at >= length) return null;
    if (u >= 0x4000) {
      out[at++] = (u - 0x4000) >> 7;
      out[at++] = u & 0x7f;
    } else if (u === ESCAPE) {
      out[at++] = (packed.charCodeAt(i + 1) << 8) | packed.charCodeAt(i + 2);
      i += 2;
    } else if (u >= 0x100) {
      const far = packed.charCodeAt(++i);
      if (!(far >= 1 && far <= at)) return null;
      for (let l = u - 0x100 + MIN; l > 0 && at < length; l--, at++) out[at] = out[at - far];
    } else out[at++] = u;
  }
  if (at !== length) return null;
  let text = "";
  for (let i = 0; i < length; i += 8192) text += String.fromCharCode(...out.subarray(i, i + 8192));
  return checksum(text) === sum ? text : null;
}
