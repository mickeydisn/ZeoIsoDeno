import { assert, assertEquals } from "@std/assert";
import { cleanPalette, toneOf } from "../palette.ts";
import { renderCartoon } from "../render.ts";
import { quantize } from "../quantize.ts";
import { decodePng, encodePalettePng } from "../../../raster/png.ts";

Deno.test("three clear tones: top light, left mid, right dark", () => {
  assert(toneOf([0, 0, 1]) > toneOf([-1, 0, 0]) && toneOf([-1, 0, 0]) > toneOf([0, -1, 0]));
});

Deno.test("close colours become one", () => {
  const [a, b, c] = cleanPalette([{ color: [0.5, 0.3, 0.1], area: 2 }, { color: [0.52, 0.31, 0.1], area: 1 }, { color: [0.1, 0.3, 0.8], area: 1 }]);
  assertEquals(a, b);
  assert(c !== a);
});

Deno.test("a face is drawn, a speck is not, and the sheet survives its palette PNG", async () => {
  const cell = { w: 192, h: 224, dx: 0, dy: 0 };
  const top = (size: number, solid: number) => ({
    pts: [[0, 0, 0], [size, 0, 0], [size, size, 0], [0, size, 0]] as [number, number, number][],
    color: [0.6, 0.4, 0.2] as [number, number, number],
    solid,
  });
  assert(renderCartoon([top(0.01, 1)], 0, cell).data.every((v) => v === 0));
  const picture = quantize(renderCartoon([top(0.5, 2)], 0, cell));
  assert(picture.data.some((v) => v > 0));
  assertEquals((await decodePng(await encodePalettePng(picture))).data, picture.data);
});
