/**
 * The sheets of the site made smaller for pixel art, once, at publish time: the phone then takes their px as they are
 * instead of opening the full sheets and reducing each cell while it draws. Each cell is reduced as the scene would
 * (libs/engine/asset/pixelCells.ts); the alpha map of the full sheet goes in the file, for the boxes and outlines.
 * Run by pages.ts, which starts this same file as its workers.
 */
import { assetImageCells, assetImageSrc, assetSrcPath, reducedSrcPath, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import type { CellShape } from "@iso-engine/iso/cell.ts";
import { addPngChunk, decodePng, encodePng, SOLID_CHUNK } from "@iso-engine/raster/png.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { paletteTable, snapColours } from "@iso-engine/asset/pixelPalette.ts";
import { cutBox, reduceCell, reducedCell, shapeOf, type Solid, STEP } from "@iso-engine/asset/pixelCells.ts";

/** Px of a sheet for one of its copy: the two pixel art definitions. */
const UNITS = [4, 6];

export interface SheetCell {
  col: number;
  row: number;
  shape: CellShape;
}
export interface Reduced {
  count: number;
  /** MB written, for each unit. */
  mb: Record<number, number>;
  seconds: number;
}

/**
 * The cells of each sheet; null for a sheet that cannot be made smaller: its labels do not agree on its cells (size,
 * or blocks counted from another anchor), or an anchor between two px.
 */
export function cellsOf(groups: TypeAssetGroupConfig[]): Map<string, SheetCell[] | null> {
  const found = new Map<string, Map<string, SheetCell> | null>(), sizes = new Map<string, string>();
  for (const g of groups) {
    (g.images ?? []).forEach((image, i) => {
      const src = assetImageSrc(g, image), shape = shapeOf(g, image), size = `${shape.cw}x${shape.ch}`;
      let cells = found.get(src);
      if (cells === undefined) found.set(src, cells = new Map()), sizes.set(src, size);
      if (!cells) return;
      if (sizes.get(src) !== size || shape.centre?.some((v) => !Number.isInteger(v))) return void found.set(src, null);
      for (const { col, row } of assetImageCells(g.imgType, image, i)) {
        const other = cells.get(`${col},${row}`);
        if (other && UNITS.some((n) => JSON.stringify(reducedCell(other.shape, n)) !== JSON.stringify(reducedCell(shape, n)))) return void found.set(src, null);
        cells.set(`${col},${row}`, { col, row, shape });
      }
    });
  }
  return new Map([...found].map(([src, cells]) => [src, cells && [...cells.values()]]));
}

/** The mean alpha of each square of a sheet, as the scene reads a tall one. */
export function solidMap({ width, height, data }: Raster): Solid {
  const w = Math.ceil(width / STEP), h = Math.ceil(height / STEP), sum = new Uint32Array(w * h), count = new Uint32Array(w * h);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = Math.floor(y / STEP) * w + Math.floor(x / STEP);
      sum[at] += data[(y * width + x) * 4 + 3];
      count[at]++;
    }
  }
  return { w, alpha: Uint8Array.from(sum, (s, i) => Math.round(s / count[i])) };
}

/** The sheet made `n` times smaller, cell by cell. */
export function reduceSheet(full: Raster, solid: Solid, cells: SheetCell[], n: number): Raster {
  const size = cells.map((c) => ({ ...c, at: reducedCell(c.shape, n) }));
  const out = new Raster(Math.max(...size.map((c) => (c.col + 1) * c.at.w)), Math.max(...size.map((c) => (c.row + 1) * c.at.h)));
  for (const { col, row, shape, at } of size) {
    const { held, iw, ih, dx, dy, w, h, box } = cutBox(shape, solid, col, row, n, true);
    const part = new Uint8Array(w * h * 4), sx = col * shape.cw + held.x0, sy = row * shape.ch + held.y0;
    const across = Math.max(0, Math.min(iw, full.width - sx));
    for (let y = 0; y < Math.min(ih, full.height - sy); y++) {
      const from = ((sy + y) * full.width + sx) * 4;
      part.set(full.data.subarray(from, from + across * 4), ((dy + y) * w + dx) * 4);
    }
    const small = reduceCell(part, w, h, n), x0 = col * at.w + Math.ceil(box.x0 / n), y0 = row * at.h + Math.ceil(box.y0 / n);
    for (let y = 0; y < small.height; y++) out.data.set(small.data.subarray(y * small.width * 4, (y + 1) * small.width * 4), ((y0 + y) * out.width + x0) * 4);
  }
  return out;
}

/** The file of a reduced sheet: its picture, and the alpha map of the full one. `table`: its colours are those of the palette (`paletteTable`), so a phone needs no last pass for them. */
export async function reducedFile(full: Raster, cells: SheetCell[], n: number, solid = solidMap(full), table?: Uint8Array): Promise<Uint8Array> {
  const small = reduceSheet(full, solid, cells, n);
  if (table) snapColours(small.data, table);
  const packed = new Uint8Array(await new Response(new Blob([solid.alpha as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const chunk = new Uint8Array(4 + packed.length);
  new DataView(chunk.buffer).setUint32(0, solid.w);
  chunk.set(packed, 4);
  return addPngChunk(await encodePng(small), SOLID_CHUNK, chunk);
}

let colours: Uint8Array | undefined;

interface Job {
  root: string;
  out: string;
  src: string;
  cells: SheetCell[];
}

/** Writes the copies of one sheet; the bytes of each. */
async function write({ root, out, src, cells }: Job): Promise<number[]> {
  const full = await decodePng(await Deno.readFile(`${root}${assetSrcPath(src)}`)), solid = solidMap(full), bytes = [];
  for (const n of UNITS) {
    const to = `${out}/${reducedSrcPath(src, n)}`, file = await reducedFile(full, cells, n, solid, colours ??= paletteTable());
    await Deno.mkdir(to.slice(0, to.lastIndexOf("/")), { recursive: true });
    await Deno.writeFile(to, file);
    bytes.push(file.length);
  }
  return bytes;
}

/** Makes the copies of the sheets of `groups` in the site, over as many workers as cores, and says so in the groups. */
export async function reduceSheets(root: string, out: string, groups: TypeAssetGroupConfig[]): Promise<Reduced> {
  const start = performance.now(), jobs = [...cellsOf(groups)].filter(([, cells]) => cells?.length), done = new Set<string>();
  const bytes = UNITS.map(() => 0);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, navigator.hardwareConcurrency) }, async () => {
    const worker = new Worker(import.meta.url, { type: "module" });
    try {
      while (next < jobs.length) {
        const [src, cells] = jobs[next++];
        const answer = await new Promise<{ bytes?: number[]; error?: string }>((told, failed) => {
          worker.onmessage = (e) => told(e.data);
          worker.onerror = (e) => failed(new Error(e.message));
          worker.postMessage({ root, out, src, cells } as Job);
        });
        // without its copy, the sheet is read whole
        if (answer.error) console.warn(`Not made smaller: ${src}: ${answer.error}`);
        else done.add(src), answer.bytes!.forEach((b, i) => bytes[i] += b);
      }
    } finally {
      worker.terminate();
    }
  }));
  for (const g of groups) for (const image of g.images ?? []) if (done.has(assetImageSrc(g, image))) image.reduced = UNITS;
  return { count: done.size, mb: Object.fromEntries(UNITS.map((n, i) => [n, Math.round(bytes[i] / 1e5) / 10])), seconds: Math.round((performance.now() - start) / 1000) };
}

if ("WorkerGlobalScope" in globalThis) {
  const me = globalThis as unknown as { onmessage: (e: MessageEvent<Job>) => void; postMessage(m: unknown): void };
  me.onmessage = (e) => write(e.data).then((bytes) => me.postMessage({ bytes }), (error) => me.postMessage({ error: String(error) }));
}
