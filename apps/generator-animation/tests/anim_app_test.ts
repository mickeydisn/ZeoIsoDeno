/**
 * Animation Variants tests: the server's readers (reference folder,
 * iso-config/generator-animation), and the default variant on the real
 * reference sheets (every part found, nothing changed when nothing is).
 *
 *   deno test -A apps/generator-animation/tests
 */
import { assert, assertEquals } from "@std/assert";
import {
  CONF_ABS,
  readSources,
  readVariants,
  REF_ABS,
} from "../configFiles.ts";
import { cleanSheet } from "@iso-engine/generator/anim/clean.ts";
import { labImage } from "@iso-engine/generator/anim/color.ts";
import {
  cloneVariant,
  defaultVariant,
  formatVariant,
  normalizeVariant,
  validateVariant,
} from "@iso-engine/generator/anim/model.ts";
import { renderSheet } from "@iso-engine/generator/anim/render.ts";
import {
  segmentSheet,
  type SheetImage,
} from "@iso-engine/generator/anim/segment.ts";
import type { Segmentation } from "@iso-engine/generator/anim/types.ts";

/** Decodes an 8-bit, non-interlaced RGB or RGBA PNG (enough for the reference sheets). */
async function decodePng(bytes: Uint8Array<ArrayBuffer>): Promise<SheetImage> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const idat: Uint8Array<ArrayBuffer>[] = [];
  let width = 0, height = 0, colourType = 0;
  for (let pos = 8; pos < bytes.length;) {
    const len = view.getUint32(pos);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const body = bytes.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = view.getUint32(pos + 8),
        height = view.getUint32(pos + 12),
        colourType = body[9];
      if (
        body[8] !== 8 || body[12] !== 0 ||
        (colourType !== 6 && colourType !== 2)
      ) throw new Error("unsupported PNG");
    } else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const stream = new Blob(idat).stream().pipeThrough(
    new DecompressionStream("deflate"),
  );
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const bpp = colourType === 6 ? 4 : 3, stride = width * bpp;
  const prev = new Uint8Array(stride), line = new Uint8Array(stride);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0,
        b = prev[i],
        c = i >= bpp ? prev[i - bpp] : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = b;
      else if (filter === 3) pred = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c,
          pa = Math.abs(p - a),
          pb = Math.abs(p - b),
          pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[i] = (src[i] + pred) & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      data[o] = line[x * bpp],
        data[o + 1] = line[x * bpp + 1],
        data[o + 2] = line[x * bpp + 2];
      data[o + 3] = bpp === 4 ? line[x * bpp + 3] : 255;
    }
    prev.set(line);
  }
  return { width, height, data };
}

Deno.test("reference folder: anim sheets of 4 x 8 cells", async () => {
  const sources = await readSources();
  assert(sources.length > 0, `no PNG in ${REF_ABS}`);
  for (const s of sources) {
    assertEquals(s.width % 192, 0, s.file);
    assertEquals(s.height % 224, 0, s.file);
  }
});

Deno.test("iso-config/generator-animation: every variant reads and saves the same", async () => {
  const { variants, errors } = await readVariants();
  assertEquals(errors, []);
  assert(variants.default, "default.json");
  for (const [name, v] of Object.entries(variants)) {
    assertEquals(validateVariant(name, v), [], name);
    const text = await Deno.readTextFile(`${CONF_ABS}/${name}.json`);
    assertEquals(
      formatVariant(normalizeVariant(JSON.parse(text), name)),
      formatVariant(v),
      `${name}.json is normalized`,
    );
  }
});

Deno.test("default variant on the reference sheets: every body part found, sheet unchanged", async () => {
  const v = defaultVariant();
  const raw = cloneVariant(v);
  Object.assign(raw.style, {
    crisp: 0,
    denoise: 0,
    colours: 0,
    speckle: 0,
    gaps: 0,
  });
  const must = [
    "pants",
    "boots",
    "shirt",
    "jacket",
    "gloves",
    "skin",
    "hair",
    "eyes",
  ];
  for (const s of await readSources()) {
    const src = await decodePng(await Deno.readFile(`${REF_ABS}/${s.file}`));
    // As the app does: the parts are found in, and drawn from, the denoised sheet.
    const { img, lab } = cleanSheet(src, labImage(src.data), v.style);
    const seg = segmentSheet(img, lab, v);
    const opaque = seg.counts.reduce((a, b) => a + b, 0);
    assert(
      seg.counts[0] / opaque < 0.01,
      `${s.file}: ${seg.counts[0]} of ${opaque} pixels in no part`,
    );
    for (const id of must) {
      const n = seg.counts[v.parts.findIndex((p) => p.id === id) + 1];
      assert(
        n / opaque > (id === "eyes" ? 0.002 : 0.02),
        `${s.file}: ${id} ${n} px`,
      );
    }
    assertEquals(
      seg.cells.filter((c) => c.box).length,
      seg.cells.length,
      `${s.file}: a body in every cell`,
    );
    // The denoise leaves less than half the stray blobs of the raw sheet (about a third on the references).
    const rawSeg = segmentSheet(src, labImage(src.data), raw);
    assert(
      blobs(seg) < blobs(rawSeg) * 0.5,
      `${s.file}: ${blobs(seg)} blobs, raw ${blobs(rawSeg)}`,
    );
    // Alpha untouched; the unchanged variant draws the denoised sheet as it is.
    for (let p = 3; p < src.data.length; p += 4) {
      if (img.data[p] !== src.data[p]) {
        throw new Error(`${s.file}: alpha of ${p >> 2} changed`);
      }
    }
    const out = renderSheet(img, lab, seg, v);
    for (let p = 0; p < out.length; p += 4) {
      if (!img.data[p + 3]) continue;
      if (
        out[p] !== img.data[p] || out[p + 1] !== img.data[p + 1] ||
        out[p + 2] !== img.data[p + 2] || out[p + 3] !== img.data[p + 3]
      ) {
        throw new Error(
          `${s.file}: pixel ${p / 4} changed by the unchanged variant`,
        );
      }
    }
  }
});

/** 4-connected blobs of equal label (pixels of a part: label > 0): the fewer, the cleaner the masks. */
function blobs(seg: Segmentation): number {
  const { width: w, height: h, labels } = seg;
  const seen = new Uint8Array(w * h);
  let n = 0;
  const stack: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (!labels[s] || seen[s]) continue;
    n++;
    seen[s] = 1;
    stack.push(s);
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % w;
      for (
        const nk of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]
      ) {
        if (nk >= 0 && nk < w * h && !seen[nk] && labels[nk] === labels[k]) {
          seen[nk] = 1, stack.push(nk);
        }
      }
    }
  }
  return n;
}
