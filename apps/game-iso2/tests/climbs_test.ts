import { assert, assertEquals } from "https://deno.land/std/assert/mod.ts";
import { climbImages } from "../../../libs/engine/asset/isoLife/climbs.ts";
import { footLift } from "../web/js/play/network/climb.ts";
import { levelAt } from "../web/js/play/network/geo.ts";
import { steps } from "../web/js/play/network/paths.ts";

/** A road of three tiles along +x, the last one a level higher. */
const s = { paths: { "0,0": "earth" as const, "1,0": "earth" as const, "2,0": "earth" as const }, bridges: {}, earth: {} };
const ground = { level: (x: number) => x >= 2 ? 1 : 0 };

Deno.test("climbs: whoever walks the path follows the way up, without a jump", () => {
  let before = 0;
  for (let x = -0.45; x < 2.4; x += 0.05) {
    const z = levelAt(ground, x, 0.5) + footLift(s, ground, x, 0.5);
    assert(z >= before - 0.001 && z - before < 0.06, `jump at ${x.toFixed(2)}: ${before} -> ${z}`);
    before = z;
  }
  assertEquals(before, 1);
});

Deno.test("climbs: one level between roads has no stairs any more, two levels keep them", () => {
  assertEquals(steps(s.paths, ground, 2, 0, "earth", "path_earth_4"), []);
  assertEquals(steps(s.paths, { level: (x) => x >= 2 ? 2 : 0 }, 2, 0, "earth", "path_earth_4").length, 1);
});

Deno.test("climbs: every kind of road has its whole, half and wide way up, four sides each", () => {
  const images = climbImages();
  assertEquals(images.length, 18);
  for (const image of images) for (const cell of image.cells) assert(cell.data.some((v, i) => i % 4 === 3 && v > 0), image.label);
});
