/** In a picture of large px (pixel art, light version) what stands keeps its place from the land, wherever the view is. */
import { assertEquals } from "@std/assert";
import { Jobs } from "../render/scene/jobs.ts";
import { Pictures } from "../render/scene/sheets/pictures.ts";

Deno.test("a picture set between two px goes the same way at every place of the view", () => {
  const jobs = new Jobs({} as never, {} as never), pictures = new Pictures(jobs, {} as never);
  pictures.whole = true;
  const cell = { box: { x0: 0, y0: 0, x1: 64, y1: 64 }, shape: { cw: 192, ch: 224 }, image: {}, sx: 0, sy: 0, shared: true };
  const screen = { zoom: 1, w: 4000, h: 4000 };
  // half a px from the land's origin, which is a whole px: the sum misses the half by more or less
  const places = [101, 517, 1023, 1025, 2047].map((origin) => {
    pictures.picture(screen as never, cell as never, origin - 37.3 + 0.8, origin - 12.2 - 0.3, 1, 1, 0, 1, false);
    const j = jobs.last();
    return [j.dx - origin, j.dy - origin, j.dw, j.dh];
  });
  for (const at of places) assertEquals(at, places[0]);
  assertEquals(places[0].every(Number.isInteger), true);
});
