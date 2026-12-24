/**
 * Synchronous text compression (LZ77 on UTF-16 units), so a browser keeps many big games. A save is JSON
 * that repeats itself: it gets about 6 times smaller. No DOM, so it is tested without a browser.
 *
 * Packed text: MARK, length, ":", checksum, ":", then units:
 *   < 0x100 a letter; 0x100..0x2FFF a copy of (unit - 0x100 + MIN) letters, the next unit says how far back;
 *   ESCAPE, high byte, low byte: any other letter; >= 0x4000 two plain letters (7 bits each).
 */
export const MARK = "\u0001Z1:";
const MIN = 4, MAX = MIN + 0x2eff, FAR = 0x7fff, ESCAPE = 0x3fff, TRIES = 8;

function checksum(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function pack(text: string): string {
  const n = text.length;
  const head = new Int32Array(1 << 16).fill(-1), prev = new Int32Array(n);
  const hash = (i: number) => (Math.imul(text.charCodeAt(i), 0x9e37) ^ Math.imul(text.charCodeAt(i + 1), 0x79b9) ^ Math.imul(text.charCodeAt(i + 2), 0x7f4b) ^ text.charCodeAt(i + 3)) & 0xffff;
  const note = (i: number) => {
    if (i + MIN > n) return;
    const h = hash(i);
    prev[i] = head[h];
    head[h] = i;
  };
  const out: number[] = [];
  let held = -1; // one plain letter waiting for a second one
  const flush = () => {
    if (held >= 0) out.push(held);
    held = -1;
  };
  for (let i = 0; i < n;) {
    let best = 0, from = 0;
    if (i + MIN <= n) {
      for (let j = head[hash(i)], tries = TRIES; j >= 0 && i - j <= FAR && tries > 0; j = prev[j], tries--) {
        let l = 0;
        while (l < MAX && i + l < n && text.charCodeAt(j + l) === text.charCodeAt(i + l)) l++;
        if (l > best) best = l, from = j;
      }
    }
    if (best >= MIN) {
      flush();
      out.push(0x100 + best - MIN, i - from);
      for (const end = i + best; i < end; i++) note(i);
      continue;
    }
    const c = text.charCodeAt(i);
    if (c >= 1 && c < 0x80) {
      if (held < 0) held = c;
      else out.push(0x4000 + (held << 7) + c), held = -1;
    } else {
      flush();
      if (c < 0x100) out.push(c);
      else out.push(ESCAPE, c >> 8, c & 0xff);
    }
    note(i++);
  }
  flush();
  let body = "";
  for (let i = 0; i < out.length; i += 8192) body += String.fromCharCode(...out.slice(i, i + 8192));
  return `${MARK}${n}:${checksum(text)}:${body}`;
}

/** The text back, or null when the packed value is cut or damaged. */
export function unpack(packed: string): string | null {
  const a = packed.indexOf(":", MARK.length), b = packed.indexOf(":", a + 1);
  if (!packed.startsWith(MARK) || a < 0 || b < 0) return null;
  const length = Number(packed.slice(MARK.length, a)), sum = Number(packed.slice(a + 1, b));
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
