/**
 * PNG decode and encode, pure (browser, worker and server: no canvas).
 * Uses DecompressionStream / CompressionStream ("deflate" = zlib), which
 * Deno and the browsers have.
 *
 *   const image = await decodePng(bytes);   // Raster, RGBA 8 bits, not premultiplied
 *   const bytes = await encodePng(image);   // RGBA 8 bits
 *
 * Decodes every non-interlaced PNG (grey, RGB, palette, with alpha, 1 to
 * 16 bits) and the Adam7 interlaced ones.
 */
import { crc32 } from "../core/crc32.ts";
import { Raster } from "./raster.ts";

// ---------- header (the size of an image without decoding it) ----------

export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Bytes needed by pngHeaderSize: signature (8), chunk length (4), "IHDR" (4), width, height. */
export const PNG_HEADER_BYTES = 24;

/** The bytes start with the PNG signature. */
export const isPng = (bytes: Uint8Array): boolean => PNG_SIGNATURE.every((b, i) => bytes[i] === b);

/** Width and height from the first 24 bytes of a PNG (its IHDR chunk), or null if they are not a PNG header. */
export function pngHeaderSize(head: Uint8Array): { width: number; height: number } | null {
  if (head.length < PNG_HEADER_BYTES) return null;
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (view.getUint32(12) !== 0x49484452) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const paeth = (a: number, b: number, c: number): number => {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/** Undoes the row filters of `data` (rows of `stride` bytes after their filter byte), in place into a new array. */
function unfilter(data: Uint8Array, offset: number, rows: number, stride: number, bpp: number): { out: Uint8Array; end: number } {
  const out = new Uint8Array(rows * stride);
  let p = offset;
  for (let y = 0; y < rows; y++) {
    const filter = data[p++];
    const row = y * stride, prev = row - stride;
    for (let x = 0; x < stride; x++) {
      const raw = data[p++];
      const a = x >= bpp ? out[row + x - bpp] : 0;
      const b = y ? out[prev + x] : 0;
      const c = y && x >= bpp ? out[prev + x - bpp] : 0;
      out[row + x] = (raw + (filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : paeth(a, b, c))) & 255;
    }
  }
  return { out, end: p };
}

interface Header {
  width: number;
  height: number;
  depth: number;
  type: number;
  palette: Uint8Array | null;
  trns: Uint8Array | null;
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** Writes the pixels of unfiltered rows `rows` (w x h) at the places `put(i, x, y)` says. */
function toRgba(h: Header, rows: Uint8Array, w: number, ht: number, stride: number, put: (x: number, y: number, r: number, g: number, b: number, a: number) => void) {
  const { depth, type, palette, trns } = h;
  const max = (1 << depth) - 1;
  const sample = (row: number, i: number): number => {
    if (depth === 8) return rows[row + i];
    if (depth === 16) return rows[row + i * 2];
    const bit = i * depth;
    return (rows[row + (bit >> 3)] >> (8 - depth - (bit & 7))) & max;
  };
  const scale = (v: number) => (depth >= 8 ? v : Math.round((v * 255) / max));
  const raw16 = (row: number, i: number) => (rows[row + i * 2] << 8) | rows[row + i * 2 + 1];
  const keyed = (row: number, i: number, k: number) =>
    trns ? (depth === 16 ? raw16(row, i) : sample(row, i)) === ((trns[k * 2] << 8) | trns[k * 2 + 1]) : false;
  for (let y = 0; y < ht; y++) {
    const row = y * stride;
    for (let x = 0; x < w; x++) {
      switch (type) {
        case 0: {
          const v = scale(sample(row, x));
          put(x, y, v, v, v, keyed(row, x, 0) ? 0 : 255);
          break;
        }
        case 2: {
          const transparent = trns && keyed(row, x * 3, 0) && keyed(row, x * 3 + 1, 1) && keyed(row, x * 3 + 2, 2);
          put(x, y, sample(row, x * 3), sample(row, x * 3 + 1), sample(row, x * 3 + 2), transparent ? 0 : 255);
          break;
        }
        case 3: {
          const i = sample(row, x);
          put(x, y, palette![i * 3], palette![i * 3 + 1], palette![i * 3 + 2], trns && i < trns.length ? trns[i] : 255);
          break;
        }
        case 4: {
          const v = sample(row, x * 2);
          put(x, y, v, v, v, sample(row, x * 2 + 1));
          break;
        }
        default:
          put(x, y, sample(row, x * 4), sample(row, x * 4 + 1), sample(row, x * 4 + 2), sample(row, x * 4 + 3));
      }
    }
  }
}

/** Adam7 passes: start x, start y, step x, step y. */
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

/** Decodes a PNG file into an RGBA raster (not premultiplied). Throws on a broken file. */
export async function decodePng(bytes: Uint8Array): Promise<Raster> {
  if (!isPng(bytes)) throw new Error("not a PNG");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const h: Header = { width: 0, height: 0, depth: 8, type: 6, palette: null, trns: null };
  let interlace = 0;
  const idat: Uint8Array[] = [];
  for (let p = 8; p + 8 <= bytes.length;) {
    const len = view.getUint32(p);
    const type = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    const data = bytes.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      h.width = view.getUint32(p + 8);
      h.height = view.getUint32(p + 12);
      h.depth = data[8];
      h.type = data[9];
      interlace = data[12];
    } else if (type === "PLTE") h.palette = data;
    else if (type === "tRNS") h.trns = data;
    else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    p += 12 + len;
  }
  if (!(h.type in CHANNELS)) throw new Error(`PNG colour type ${h.type} not supported`);
  if (h.type === 3 && !h.palette) throw new Error("PNG palette missing");
  const total = idat.reduce((n, d) => n + d.length, 0);
  const joined = new Uint8Array(total);
  let o = 0;
  for (const d of idat) {
    joined.set(d, o);
    o += d.length;
  }
  const data = await pipe(joined, new DecompressionStream("deflate"));
  const bitsPerPixel = CHANNELS[h.type] * h.depth;
  const bpp = Math.max(1, bitsPerPixel >> 3);
  const out = new Raster(h.width, h.height);
  const px = out.data;
  if (!interlace) {
    const stride = Math.ceil((h.width * bitsPerPixel) / 8);
    const { out: rows } = unfilter(data, 0, h.height, stride, bpp);
    toRgba(h, rows, h.width, h.height, stride, (x, y, r, g, b, a) => {
      const i = (y * h.width + x) * 4;
      px[i] = r, px[i + 1] = g, px[i + 2] = b, px[i + 3] = a;
    });
    return out;
  }
  let p = 0;
  for (const [x0, y0, dx, dy] of ADAM7) {
    const w = Math.ceil((h.width - x0) / dx), ht = Math.ceil((h.height - y0) / dy);
    if (w <= 0 || ht <= 0) continue;
    const stride = Math.ceil((w * bitsPerPixel) / 8);
    const { out: rows, end } = unfilter(data, p, ht, stride, bpp);
    p = end;
    toRgba(h, rows, w, ht, stride, (x, y, r, g, b, a) => {
      const i = ((y0 + y * dy) * h.width + x0 + x * dx) * 4;
      px[i] = r, px[i + 1] = g, px[i + 2] = b, px[i + 3] = a;
    });
  }
  return out;
}

/** Undoes the filter `f` of the row at `o` of `buf`, in place; the row before it is `stride` bytes earlier. Uint8Array wraps the sums. */
function unfilterRow(buf: Uint8Array, o: number, stride: number, bpp: number, f: number): void {
  const q = o - stride;
  if (f === 1) for (let i = bpp; i < stride; i++) buf[o + i] += buf[o + i - bpp];
  else if (f === 2) for (let i = 0; i < stride; i++) buf[o + i] += buf[q + i];
  else if (f === 3) {
    for (let i = 0; i < bpp; i++) buf[o + i] += buf[q + i] >> 1;
    for (let i = bpp; i < stride; i++) buf[o + i] += (buf[o + i - bpp] + buf[q + i]) >> 1;
  } else if (f === 4) {
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? buf[o + i - bpp] : 0, b = buf[q + i], c = i >= bpp ? buf[q + i - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      buf[o + i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    }
  } else if (f !== 0) throw new Error(`PNG filter ${f} not known`);
}

/** The RGB or palette rows (`n` of them, after the row above) as RGBA. */
function rowsToRgba(type: number, raw: Uint8Array, n: number, width: number, stride: number, palette: Uint8Array | null, trns: Uint8Array | null): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(n * width * 4);
  // the colour key of an RGB picture, two bytes a channel
  const key = trns && type === 2 ? [0, 1, 2].map((c) => (trns[c * 2] << 8) | trns[c * 2 + 1]) : null;
  for (let y = 0; y < n; y++) {
    const src = (y + 1) * stride;
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (type === 3) {
        const i = raw[src + x];
        out[o] = palette![i * 3], out[o + 1] = palette![i * 3 + 1], out[o + 2] = palette![i * 3 + 2];
        out[o + 3] = trns && i < trns.length ? trns[i] : 255;
      } else {
        const s = src + x * 3, r = raw[s], g = raw[s + 1], b = raw[s + 2];
        out[o] = r, out[o + 1] = g, out[o + 2] = b;
        out[o + 3] = key && r === key[0] && g === key[1] && b === key[2] ? 0 : 255;
      }
    }
  }
  return out;
}

/**
 * Decodes a PNG file strip by strip: `strip` gets each `rows` rows (the last one shorter), top to bottom, as RGBA 8
 * bits, and is awaited before the next one, so the whole picture never sits in memory. 8 bits RGBA, RGB or palette
 * (with tRNS), not interlaced; any other kind throws.
 */
export async function decodePngStrips(
  file: Blob,
  rows: number,
  strip: (top: number, height: number, rgba: Uint8ClampedArray<ArrayBuffer>, width: number) => void | Promise<void>,
): Promise<void> {
  const head = new Uint8Array(await file.slice(0, 33).arrayBuffer());
  const size = pngHeaderSize(head);
  if (!isPng(head) || !size) throw new Error("not a PNG");
  const { width, height } = size, depth = head[24], type = head[25];
  if (head[28]) throw new Error("interlaced PNG not supported");
  if (depth !== 8 || ![2, 3, 6].includes(type)) throw new Error(`PNG kind not supported: colour type ${type}, ${depth} bits`);
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 1, stride = width * bpp;
  let palette: Uint8Array | null = null, trns: Uint8Array | null = null;
  const idat: Blob[] = [];
  for (let p = 8; p + 8 <= file.size;) {
    const h = new DataView(await file.slice(p, p + 8).arrayBuffer());
    const len = h.getUint32(0), name = String.fromCharCode(h.getUint8(4), h.getUint8(5), h.getUint8(6), h.getUint8(7));
    if (name === "IDAT") idat.push(file.slice(p + 8, p + 8 + len));
    else if (name === "PLTE") palette = new Uint8Array(await file.slice(p + 8, p + 8 + len).arrayBuffer());
    else if (name === "tRNS") trns = new Uint8Array(await file.slice(p + 8, p + 8 + len).arrayBuffer());
    else if (name === "IEND") break;
    p += 12 + len;
  }
  if (type === 3 && !palette) throw new Error("PNG palette missing");
  const reader = new Blob(idat).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  let chunk = new Uint8Array(0), at = 0;
  // copies the next bytes of the inflated picture into dst
  const take = async (dst: Uint8Array): Promise<void> => {
    for (let off = 0; off < dst.length;) {
      if (at === chunk.length) {
        const next = await reader.read();
        if (next.done) throw new Error("PNG data cut short");
        chunk = next.value, at = 0;
        continue;
      }
      const n = Math.min(dst.length - off, chunk.length - at);
      dst.set(chunk.subarray(at, at + n), off);
      off += n, at += n;
    }
  };
  const filter = new Uint8Array(1);
  let above = new Uint8Array(stride); // the last row of the strip before
  for (let top = 0; top < height; top += rows) {
    const n = Math.min(rows, height - top);
    // row 0 is the row above: each row is unfiltered in place, from the one before it
    const raw = new Uint8Array((n + 1) * stride);
    raw.set(above, 0);
    for (let y = 1; y <= n; y++) {
      await take(filter);
      await take(raw.subarray(y * stride, (y + 1) * stride));
      unfilterRow(raw, y * stride, stride, bpp, filter[0]);
    }
    above = raw.slice(n * stride);
    const pixels = type === 6 ? new Uint8ClampedArray(raw.buffer, stride, n * stride) : rowsToRgba(type, raw, n, width, stride, palette, trns);
    await strip(top, n, pixels, width);
  }
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  const name = new TextEncoder().encode(type);
  out.set(name, 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(name, data));
  return out;
}

/**
 * Encodes an RGBA raster as a PNG (8 bits RGBA, each row with the filter
 * that gives the smallest sum: the usual heuristic). Fully transparent pixels
 * are written as 0,0,0,0, so the same picture gives the same bytes.
 */
export async function encodePng(image: Raster): Promise<Uint8Array> {
  const { width, height } = image;
  const stride = width * 4;
  const src = image.data;
  const raw = new Uint8Array(height * (stride + 1));
  const line = new Uint8Array(stride), prev = new Uint8Array(stride);
  const tries = [0, 1, 2, 3, 4].map(() => new Uint8Array(stride));
  for (let y = 0; y < height; y++) {
    line.set(src.subarray(y * stride, y * stride + stride));
    for (let i = 3; i < stride; i += 4) if (!line[i]) line[i - 3] = line[i - 2] = line[i - 1] = 0;
    let best = 0, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      const t = tries[f];
      let sum = 0;
      for (let x = 0; x < stride; x++) {
        const a = x >= 4 ? line[x - 4] : 0, b = y ? prev[x] : 0, c = y && x >= 4 ? prev[x - 4] : 0;
        const v = (line[x] - (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c))) & 255;
        t[x] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < bestSum) bestSum = sum, best = f;
    }
    raw[y * (stride + 1)] = best;
    raw.set(tries[best], y * (stride + 1) + 1);
    prev.set(line);
  }
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", await pipe(raw, new CompressionStream("deflate"))),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** The chunk of a reduced sheet that holds the alpha map of the full one (demo-quarter/reduce.ts). */
export const SOLID_CHUNK = "soLd";

/** The PNG with one more chunk, before its end. */
export function addPngChunk(png: Uint8Array, type: string, data: Uint8Array): Uint8Array {
  const end = png.length - 12, added = chunk(type, data), out = new Uint8Array(png.length + added.length);
  out.set(png.subarray(0, end));
  out.set(added, end);
  out.set(png.subarray(end), end + added.length);
  return out;
}

/** The data of the first chunk of this type, or null. */
export function readPngChunk(png: Uint8Array, type: string): Uint8Array | null {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let p = PNG_SIGNATURE.length; p + 12 <= png.length; p += 12 + view.getUint32(p)) {
    if (String.fromCharCode(...png.subarray(p + 4, p + 8)) === type) return png.subarray(p + 8, p + 8 + view.getUint32(p));
  }
  return null;
}

/**
 * Encodes a raster of 256 colours at most (RGBA, alpha included) as a palette PNG: a third to a fifth of the
 * RGBA weight for flat drawings. Throws above 256 colours. Deterministic.
 */
export async function encodePalettePng(image: Raster): Promise<Uint8Array> {
  const { width, height, data } = image;
  const colors = new Map<number, number>(), rgba: number[][] = [];
  const raw = new Uint8Array(height * (width + 1));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, a = data[i + 3];
      const c = a ? [data[i], data[i + 1], data[i + 2], a] : [0, 0, 0, 0];
      const key = c[0] * 0x1000000 + c[1] * 0x10000 + c[2] * 0x100 + c[3];
      let at = colors.get(key);
      if (at === undefined) {
        if (rgba.length === 256) throw new Error("more than 256 colours");
        colors.set(key, at = rgba.length), rgba.push(c);
      }
      raw[y * (width + 1) + 1 + x] = at;
    }
  }
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, width);
  v.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 3;
  const parts = [
    new Uint8Array(PNG_SIGNATURE),
    chunk("IHDR", ihdr),
    chunk("PLTE", new Uint8Array(rgba.flatMap((c) => c.slice(0, 3)))),
    chunk("tRNS", new Uint8Array(rgba.map((c) => c[3]))),
    chunk("IDAT", await pipe(raw, new CompressionStream("deflate"))),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
