/** The land of the scene (render/scene/land.ts): asked once, then changed for this game only. deno test -A iso-game/tests */
import { assertAlmostEquals, assertEquals } from "@std/assert";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { defaultMapConf } from "@iso-engine/generator/map/conf.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { LAND_SIDE, SceneLand } from "../render/scene/land.ts";
import { packSquare } from "../runtime/landRole.ts";

const source = new GeneratorSource();
source.setConf(defaultMapConf());
const map = new MapStore(source);

function land() {
  const asked: string[] = [], changed: [number, number, boolean][] = [];
  const l: SceneLand = new SceneLand({ ask: (cx, cy) => asked.push(`${cx},${cy}`), changed: (x, y, shape) => changed.push([x, y, shape]) });
  return { l, asked, changed };
}

Deno.test("a square is asked once; meanwhile its level is the view's, then the map's own", () => {
  const { l, asked } = land();
  l.unknown = 7;
  assertEquals(l.level(-3, 20), 7);
  assertEquals(l.square(-1, 1), null);
  assertEquals(asked, ["-1,1"]);
  l.receive(packSquare(map, -1, 1));
  assertAlmostEquals(l.level(-3, 20), map.getTile(-3, 20).lvl, 1e-4);
  const [r, g, b] = map.getTile(-3, 20).color;
  assertEquals(l.color(-3, 20), r << 16 | g << 8 | b);
  assertEquals(asked.length, 1);
});

Deno.test("cut trees, painted and raised tiles: seen here, taken back, and the map never touched", () => {
  const { l, changed } = land();
  // a square that has plants
  let cx = 0;
  while (!packSquare(map, cx, 0).things.length) cx++;
  l.receive(packSquare(map, cx, 0));
  const before = l.square(cx, 0)!, count = before.things.length, t = before.things[0], x = Math.round(t.x), y = Math.round(t.y);
  const wild = map.getTile(x, y).items.length, level = l.level(x, y), color = l.color(x, y);
  changed.length = 0;

  l.apply({ hide: [[x, y]], paint: [{ x, y, color: [1, 2, 3] }], level: [{ x, y, level: 99 }] });
  assertEquals(l.square(cx, 0)!.things.some((o) => Math.round(o.x) === x && Math.round(o.y) === y), false);
  assertEquals([l.color(x, y), l.level(x, y), l.square(cx, 0)!.high], [0x010203, 99, Math.max(99, before.high)]);
  assertEquals(changed.some(([a, b, shape]) => a === x && b === y && shape), true);
  assertEquals(map.getTile(x, y).items.length, wild);

  l.apply({ show: [[x, y]], paint: [{ x, y, color: null }], level: [{ x, y, level: null }] });
  assertEquals([l.square(cx, 0)!.things.length, l.level(x, y), l.color(x, y)], [count, level, color]);
});

Deno.test("between two tiles the level goes softly from one to the other", () => {
  const { l } = land();
  l.receive(packSquare(map, 0, 0));
  l.apply({ level: [{ x: 3, y: 3, level: 10 }, { x: 4, y: 3, level: 12 }, { x: 3, y: 4, level: 14 }, { x: 4, y: 4, level: 16 }] });
  assertEquals([l.levelAt(3, 3), l.levelAt(3.5, 3), l.levelAt(3, 3.5), l.levelAt(3.5, 3.5)], [10, 11, 12, 13]);
  assertEquals(LAND_SIDE, 16);
});

Deno.test("a building sent again with one piece more: only the tiles that differ are painted again", () => {
  const { l, changed } = land(), wall = (x: number, key = "wall_NE") => ({ key, x, y: 2, up: 0, full: true });
  l.receive(packSquare(map, 0, 0));
  l.apply({ things: [{ owner: "grow-1", things: [wall(1), wall(2)] }] });
  changed.length = 0;
  l.apply({ things: [{ owner: "grow-1", things: [wall(1), wall(2, "door_NE"), wall(3)] }] });
  assertEquals(changed, [[2, 2, false], [3, 2, false]]);
  assertEquals(l.square(0, 0)!.things.filter((t) => t.full).map((t) => t.key), ["wall_NE", "door_NE", "wall_NE"]);
  changed.length = 0;
  l.apply({ things: [{ owner: "grow-1", things: [] }] });
  assertEquals(changed.length, 3);
  // a tile put at the level it has already
  changed.length = 0;
  l.apply({ level: [{ x: 5, y: 5, level: l.level(5, 5) }] });
  assertEquals(changed, []);
});
