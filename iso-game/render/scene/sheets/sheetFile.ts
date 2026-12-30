/**
 * One sheet: its file, and its picture open in memory. A sheet of a house takes 80 MB open: it is shut once its cells
 * are cut. The browser's globals are read when used, never at import (the tests replace them).
 */
import { type Solid, STEP } from "@iso-engine/asset/pixelCells.ts";
import { isPhone, needsStrips, rowsOver, STRIP_ROWS } from "@iso-engine/asset/tallSheet.ts";
import { decodePngStrips, readPngChunk, SOLID_CHUNK } from "@iso-engine/raster/png.ts";
import { log } from "@iso-engine/core/log.ts";

/** A phone has little memory: it keeps less, and opens one sheet at a time. */
export const PHONE = isPhone(navigator.userAgent, navigator.maxTouchPoints);

export interface Sheet {
  url: string;
  /** `url` is the sheet made this many times smaller; `full` is then the sheet itself. */
  reduced?: number;
  full: string;
  state: "known" | "waiting" | "loading" | "ready" | "failed";
  /** The file, kept: the picture is opened again from it. */
  file?: Blob;
  /** The whole picture, in memory only while cells are cut from it: all of them open took 1.5 GB, and the drawing stopped. */
  bitmap?: ImageBitmap;
  /** A tall sheet, read in strips of rows (a phone, or a picture the browser does not open whole): drawn one by one. */
  strips?: { rows: number; parts: ImageBitmap[] };
  /** How solid each STEP x STEP px of the sheet is: read once, a read for each cell would stop the drawing. */
  solid?: Solid;
  /** Megabytes once open, from its config. */
  mb: number;
  /** Whole names to cut as soon as it opens: asked and not there; standing somewhere in the town (else it would be opened again for each). */
  wanted: Set<string>;
  ahead: Set<string>;
  /** Cells are being cut from it: not to be closed. */
  busy?: boolean;
}

const weight = (b?: ImageBitmap): number => b ? b.width * b.height * 4 : 0;
/** The bytes of an open sheet: its whole picture, or all its strips. */
export const heldBy = (s: Sheet): number => s.bitmap ? weight(s.bitmap) : (s.strips?.parts ?? []).reduce((n, p) => n + weight(p), 0);

export async function fetchSheet(sheet: Sheet): Promise<Blob> {
  if (!sheet.file) {
    const response = await fetch(sheet.url);
    if (!response.ok) throw new Error(`status ${response.status}`);
    sheet.file = await response.blob();
  }
  return sheet.file;
}

/** Opens the picture of a sheet and reads its alpha map. */
export async function openSheet(sheet: Sheet): Promise<void> {
  if (sheet.reduced && await reducedOf(sheet)) return;
  const file = await fetchSheet(sheet), size = await pngSize(file);
  // a tall picture on a phone, or one the browser does not open whole, is read in strips
  const whole = !needsStrips(size, PHONE) && (await wholeOf(sheet, file, size));
  if (!whole) await stripsOf(sheet, file, size);
}

/**
 * Closes the picture of an open sheet and returns the bytes given back. `drawn`: cells of a reduced sheet may still be
 * drawn from its bitmap, which then goes with the last of them.
 */
export function shutSheet(s: Sheet, drawn: (bitmap: ImageBitmap) => boolean): number {
  if (s.state !== "ready") return 0;
  const held = heldBy(s), { bitmap } = s;
  if (bitmap && !(s.reduced && drawn(bitmap))) bitmap.close();
  s.bitmap = undefined;
  for (const p of s.strips?.parts ?? []) p.close();
  s.strips = undefined;
  s.state = "known";
  return held;
}

/** Draws the px (x, y, w, h) of an open sheet into `ctx` at (dx, dy): from its whole picture, or from each strip it crosses. */
export function drawRect(sheet: Sheet, ctx: OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, dx = 0, dy = 0): void {
  if (sheet.bitmap) {
    ctx.drawImage(sheet.bitmap, x, y, w, h, dx, dy, w, h);
    return;
  }
  let top = 0;
  for (const part of sheet.strips!.parts) {
    const rows = rowsOver({ top, height: part.height }, y, h);
    if (rows) ctx.drawImage(part, x, rows[0] - top, w, rows[1] - rows[0], dx, dy + rows[0] - y, w, rows[1] - rows[0]);
    top += part.height;
  }
}

/** The size of a picture, from the first bytes of its file; null: not a PNG. */
export async function pngSize(file: Blob): Promise<{ width: number; height: number } | null> {
  const head = new DataView(await file.slice(0, 24).arrayBuffer());
  return head.byteLength === 24 && head.getUint32(0) === 0x89504e47 ? { width: head.getUint32(16), height: head.getUint32(20) } : null;
}

/** The sheet made smaller, with the alpha map of the full one in its file; false: not there, the full one from now on. */
async function reducedOf(sheet: Sheet): Promise<boolean> {
  try {
    const file = await fetchSheet(sheet), solid = await solidIn(file);
    sheet.bitmap = await createImageBitmap(file);
    sheet.solid = solid;
    return true;
  } catch (e) {
    log.error(`Reduced sheet not loaded: ${sheet.url}`, e);
    sheet.mb *= sheet.reduced! ** 2;
    sheet.url = sheet.full, sheet.reduced = sheet.file = undefined;
    return false;
  }
}

/** The whole picture as one bitmap; false when the browser does not open it so, or it is not the size of its header. */
async function wholeOf(sheet: Sheet, file: Blob, size: { width: number; height: number } | null): Promise<boolean> {
  // before the sheet itself: never two of its size at a time
  if (size && !sheet.solid) sheet.solid = await solidOf(file, size);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return false;
  }
  if (size && (bitmap.width !== size.width || bitmap.height !== size.height)) {
    bitmap.close();
    return false;
  }
  sheet.solid ??= await solidOf(file, bitmap);
  sheet.bitmap = bitmap;
  return true;
}

/** The picture read in strips of rows: each one a bitmap, and the solid map made from the same rows. */
async function stripsOf(sheet: Sheet, file: Blob, size: { width: number; height: number } | null): Promise<void> {
  if (!size) throw new Error("not a PNG");
  const w = Math.ceil(size.width / STEP), h = Math.ceil(size.height / STEP);
  const sum = new Uint32Array(w * h), count = new Uint32Array(w * h), parts: ImageBitmap[] = [];
  try {
    await decodePngStrips(file, STRIP_ROWS, async (top, height, rgba, width) => {
      for (let y = 0; y < height; y++) {
        const row = Math.floor((top + y) / STEP) * w;
        for (let x = 0; x < width; x++) {
          const cell = row + Math.floor(x / STEP);
          sum[cell] += rgba[(y * width + x) * 4 + 3];
          count[cell]++;
        }
      }
      parts.push(await createImageBitmap(new ImageData(rgba, width, height)));
    });
  } catch (e) {
    for (const p of parts) p.close();
    throw e;
  }
  sheet.solid = { w, alpha: Uint8Array.from(sum, (s, i) => Math.round(s / count[i])) };
  sheet.strips = { rows: STRIP_ROWS, parts };
}

/** Read from the file again: that is done beside the drawing, making an open picture smaller would stop it. */
async function solidOf(file: Blob, sheet: { width: number; height: number }): Promise<{ w: number; alpha: Uint8Array }> {
  const w = Math.ceil(sheet.width / STEP), h = Math.ceil(sheet.height / STEP);
  const tiny = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
  const ctx = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(tiny, 0, 0);
  tiny.close();
  const rgba = ctx.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
  for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
  return { w, alpha };
}

/** The alpha map of the full sheet, kept in the file of a reduced one. */
async function solidIn(file: Blob): Promise<Solid> {
  const chunk = readPngChunk(new Uint8Array(await file.arrayBuffer()), SOLID_CHUNK);
  if (!chunk) throw new Error("no alpha map");
  const w = new DataView(chunk.buffer, chunk.byteOffset).getUint32(0);
  const alpha = new Uint8Array(await new Response(new Blob([chunk.slice(4)]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  return { w, alpha };
}
