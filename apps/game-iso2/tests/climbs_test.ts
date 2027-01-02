import { assert, assertEquals } from "https://deno.land/std/assert/mod.ts";
import { climbImages } from "../../../libs/engine/asset/isoLife/ways/climbs.ts";
import { footLift, lifted } from "../web/js/play/network/climb.ts";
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

Deno.test("climbs: a road walked onto a high bridge and off it, no jump", () => {
  // a hollow of two levels under tiles 2 and 3, a viaduct over it; the last bank is a level up
  const paths = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((x) => [`${x},0`, "earth" as const]));
  const bridged = { paths, bridges: { "2,0": true, "3,0": true }, earth: {} };
  for (const hollow of [{ level: (x: number) => x === 2 || x === 3 ? -2 : 0 }, { level: (x: number) => x === 2 || x === 3 ? -2 : x > 3 ? 1 : 0 }]) {
    let before = 0;
    for (let x = -0.4; x < 5.4; x += 0.05) {
      const z = levelAt(hollow, x, 0) + footLift(bridged, hollow, x, 0);
      assert(Math.abs(z - before) < 0.2 && z > -0.01, `jump at ${x.toFixed(2)}: ${before} -> ${z}`);
      before = z;
    }
  }
});

Deno.test("climbs: a beast walking a path is raised where it stands and where it goes", () => {
  const horse = { kind: "sprite" as const, id: "cart-1", label: "beast_horse_walk", x: 0, y: 0, w: 1, h: 1, dir: "SE" as const, move: { x: 2, y: 0, ms: 1000 } };
  const up = lifted(horse, (x) => x / 2);
  assertEquals([up.lift, up.move?.lift], [0, 1]);
  assertEquals(lifted(horse, () => 0), horse);
});
