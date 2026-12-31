/** The numbers of the map that follows the player (map/followMath.ts). */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import type { Placed } from "@iso-engine/game/types.ts";
import { areaSize, revealed, sight } from "@iso-engine/game/land/fog.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";
import { toLand, toScreen } from "@iso-engine/iso/view.ts";
import { around, fit, footprint, frameOn, fromMap, groundColor, groundUnder, landOf, mainGroup, marksOf, nextZoom, onEdge, oreColor, plateKey, toMap, zoomOf } from "../map/followMath.ts";

const close = (a: { x: number; y: number }, x: number, y: number) => (assertAlmostEquals(a.x, x, 1e-6), assertAlmostEquals(a.y, y, 1e-6));

Deno.test("small map: turned like the screen, a step as long each way", () => {
  close(toMap(1, 1, 1), 0, -Math.SQRT2); // away: up
  close(toMap(1, -1, 1), Math.SQRT2, 0); // right: right
  const v = { x: 0, y: 0, z: 0, zoom: 1 }, win = { w: 0, h: 0 };
  for (const [x, y] of [[3, 0], [0, 3], [-2, 5], [1, -4]]) {
    const s = toScreen(v, win, x, y, 0), m = toMap(x, y, 1);
    assertEquals([Math.sign(Math.round(s.sx)), Math.sign(Math.round(s.sy))], [Math.sign(m.x), Math.sign(m.y)]);
  }
});

Deno.test("small map: the land under the corners of the screen", () => {
  const v = { x: 40.3, y: -7.6, z: 2, zoom: 1.4 }, win = { w: 1600, h: 900 };
  const under = groundUnder({ x: 41, y: -8 }, (p) => {
    const s = toScreen(v, win, p.x, p.y, 2);
    return { x: s.sx, y: s.sy };
  })!;
  for (const [x, y] of [[0, 0], [1600, 900], [800, 450]]) {
    const want = toLand(v, win, x, y, 2);
    close(under({ x, y }), want.x, want.y);
  }
  assertEquals(groundUnder({ x: 0, y: 0 }, () => ({ x: 0, y: 0 })), null);
});

Deno.test("small map: a far place is told on the edge, one in sight is not", () => {
  assertEquals(onEdge({ x: 20, y: -30 }, 200, 160, 10), null);
  const e = onEdge({ x: 900, y: 0 }, 200, 160, 10)!;
  assertEquals([e.x, e.y, e.angle], [90, 0, 0]);
  assertEquals(onEdge({ x: 0, y: 400 }, 200, 160, 10)!.y, 70);
});

Deno.test("small map: the last zoom holds all the areas known", () => {
  const areas = [{ x: 0, y: 0, side: 32 }, { x: 96, y: -64, side: 32 }], f = fit(areas, 220, 180);
  for (const a of areas) {
    for (const [dx, dy] of [[0, 0], [32, 0], [0, 32], [32, 32]]) {
      const p = toMap(a.x + dx - f.x, a.y + dy - f.y, f.k);
      assert(Math.abs(p.x) <= 110.001 && Math.abs(p.y) <= 90.001, JSON.stringify(p));
    }
  }
});

Deno.test("small map: the zoom kept, and its two ends", () => {
  assertEquals([zoomOf(null), zoomOf("2"), zoomOf("7"), zoomOf("x")], [0, 2, 0, 0]);
  assertEquals([nextZoom(0, true), nextZoom(0, false), nextZoom(2, false)], [0, 1, 2]);
});

Deno.test("small map: the colours of the lands of the map", () => {
  // the ground colours of the map of the game (iso-config/generator-map/bois-vallee/biomes.json)
  const read = ([r, g, b]: number[]) => landOf([r, g, b], false);
  assertEquals([[104, 124, 64], [56, 80, 54], [144, 138, 86], [128, 130, 94]].map(read), ["grass", "grass", "grass", "grass"]);
  assertEquals([[226, 198, 134], [162, 144, 88], [226, 234, 240], [110, 108, 100], [138, 86, 66]].map(read), ["sand", "dirt", "snow", "stone", "stone"]);
  assertEquals(landOf([104, 124, 64], true), "water");
  const light = (rise: number) => groundColor([104, 124, 64], false, rise)[1];
  assert(light(2) > light(0) && light(0) > light(-2));
  assert(oreColor("vox_ore_iron_low") !== oreColor("vox_ore_coal"));
});

Deno.test("small map: only the plate that changed is drawn again", () => {
  const hut = { id: 4, build: "hut", built: false, cells: [{ x: 40, y: 2 }, { x: 41, y: 2 }] } as unknown as Placed;
  const s = { harvested: { "1,1": null }, paths: { "-1,0": true as const }, placed: [hut], bridges: {} }, a = marksOf(s);
  assertEquals([...a.keys()].sort(), ["-1,0", "0,0", "1,0"]);
  const b = marksOf({ ...s, placed: [{ ...hut, built: true }], paths: { "-1,0": "rail" as const } });
  assertEquals([...a.keys()].filter((k) => a.get(k) !== b.get(k)).sort(), ["-1,0", "1,0"]);
  assertEquals(plateKey(-1, 63), "-1,1");
  assertEquals(footprint(hut), { x: 40, y: 2, w: 2, h: 1 });
});

Deno.test("small map: the fog read once says the same as asked point by point", () => {
  const s = { ...game(), player: { x: 200, y: 10 }, seen_areas: { "-9,3": true as const } }, open = { ...rules, ages: rules.ages.map((a) => ({ ...a, reveal: 1 })) }, known = sight(s, open);
  for (let x = -400; x < 400; x += 37) for (let y = -200; y < 200; y += 31) assertEquals(known(x, y), revealed(s, open, x, y));
  assert(known(200, 10) && known(-9 * areaSize(open) + 1, 3 * areaSize(open) + 1) && !known(3000, 0));
});

Deno.test("maps: a click gives back the tile drawn there", () => {
  for (const k of [0.4, 3, 12]) for (const [x, y] of [[0, 0], [31, -8], [-120, 45]]) close(fromMap(toMap(x, y, k).x, toMap(x, y, k).y, k), x, y);
});

Deno.test("maps: framed on the box of the main land, a far spot not counted", () => {
  const land = [{ x: 64, y: 0, side: 32 }, { x: 96, y: 0, side: 32 }], far = { x: 960, y: 0, side: 32 };
  const view = frameOn(around([...land, far], { x: 70, y: 5 }), 800, 600, 12, 0);
  assertEquals(view, fit(land, 800, 600));
  const edge = [[64, 0], [128, 32], [128, 0], [64, 32]].map(([x, y]) => toMap(x - view.x, y - view.y, view.k));
  assertAlmostEquals(Math.max(...edge.map((p) => p.x)), -Math.min(...edge.map((p) => p.x)), 1e-6);
  assertEquals(frameOn([{ x: 3, y: 3, side: 1 }], 800, 600, 8).k, 8);
  // the buildings: the town, not the post far away
  assertEquals(mainGroup([{ x: 900, y: 0 }, { x: 0, y: 0 }, { x: 70, y: 3 }]).map((a) => a.x), [0, 70]);
});
