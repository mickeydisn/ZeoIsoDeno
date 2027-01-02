/** The PNG writer and reader, and the raster operations. */
import { assert, assertEquals } from "@std/assert";
import { decodePng, encodePng, isPng, pngHeaderSize } from "../png.ts";
import { Raster } from "../raster.ts";

/** A 3 x 2 image with a different colour on each pixel. */
const image = () => new Raster(3, 2, new Uint8ClampedArray(Array.from({ length: 24 }, (_, i) => (i * 11) % 256)));

Deno.test("png: written then read back, same pixels; the header gives the size", async () => {
  const bytes = await encodePng(image());
  assert(isPng(bytes));
  assertEquals(pngHeaderSize(bytes.slice(0, 24)), { width: 3, height: 2 });
  const back = await decodePng(bytes);
  assertEquals([back.width, back.height], [3, 2]);
  assertEquals(back.data, image().data);
});

Deno.test("png: another file is refused", () => {
  assert(!isPng(new TextEncoder().encode("not a picture")));
  assertEquals(pngHeaderSize(new Uint8Array(24)), null);
});

Deno.test("raster: crop takes the pixels, put gives them back", () => {
  const src = image();
  const cut = src.crop(1, 0, 2, 2);
  assertEquals([cut.width, cut.height], [2, 2]);
  assertEquals(cut.data.slice(0, 4), src.data.slice(4, 8));
  const out = new Raster(3, 2);
  out.put(cut, 1, 0);
  assertEquals(out.data.slice(4, 12), src.data.slice(4, 12));
});
