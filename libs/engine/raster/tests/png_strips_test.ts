/** The PNG strips: read row by row, the same pixels as decodePng. */
import { assertEquals, assertRejects } from "@std/assert";
import { decodePng, decodePngStrips, encodePalettePng, encodePng } from "../png.ts";
import { Raster } from "../raster.ts";

/** A 60 x 500 picture, random colours, some pixels transparent. */
function picture(): Raster {
  const data = new Uint8ClampedArray(60 * 500 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = Math.random() < 0.2 ? 0 : Math.random() < 0.3 ? 128 : 255;
    data.set([Math.random() * 256, Math.random() * 256, Math.random() * 256, alpha], i);
  }
  return new Raster(60, 500, data);
}

/** Strips of `rows` rows, joined back: the whole picture as decodePng gives it. */
async function joined(file: Blob, rows: number): Promise<{ data: Uint8ClampedArray; strips: number[] }> {
  const out: number[] = [], heights: number[] = [];
  let next = 0;
  await decodePngStrips(file, rows, (top, height, rgba, width) => {
    assertEquals(top, next);
    assertEquals(width, 60);
    assertEquals(rgba.length, height * width * 4);
    heights.push(height);
    out.push(...rgba);
    next = top + height;
  });
  return { data: Uint8ClampedArray.from(out), strips: heights };
}

Deno.test("png strips: RGBA, 64 rows at a time, same pixels as decodePng", async () => {
  const image = picture();
  const file = new Blob([await encodePng(image)]);
  const { data, strips } = await joined(file, 64);
  assertEquals(strips, [...Array(7).fill(64), 52]);
  assertEquals(data, (await decodePng(new Uint8Array(await file.arrayBuffer()))).data);
});

Deno.test("png strips: palette with tRNS, same pixels as decodePng", async () => {
  const colours = [[255, 0, 0, 255], [0, 255, 0, 128], [0, 0, 255, 0], [9, 9, 9, 255]];
  const data = new Uint8ClampedArray(60 * 500 * 4);
  for (let i = 0; i < 60 * 500; i++) data.set(colours[(i * 7 + (i >> 5)) % colours.length], i * 4);
  const file = new Blob([await encodePalettePng(new Raster(60, 500, data))]);
  const { data: strips } = await joined(file, 64);
  assertEquals(strips, (await decodePng(new Uint8Array(await file.arrayBuffer()))).data);
});

Deno.test("png strips: a kind not handled is refused, a file that is not a PNG too", async () => {
  const bytes = await encodePng(new Raster(2, 2));
  bytes[24] = 16; // 16 bits: not read in strips
  await assertRejects(() => decodePngStrips(new Blob([bytes]), 1, () => {}), Error, "not supported");
  await assertRejects(() => decodePngStrips(new Blob([new TextEncoder().encode("not a picture at all, really")]), 1, () => {}), Error, "not a PNG");
});
