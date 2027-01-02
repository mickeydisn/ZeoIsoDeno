/** The ways worked out tile by tile as they change (network/pathCache.ts) and the engine's kept tiles: as all at once. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { builtTiles, pathPoints } from "../../../libs/engine/game/sites/built.ts";
import type { SceneThing } from "../../../iso-game/protocol/scene.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { PathCache } from "../web/js/play/network/pathCache.ts";
import { type Land, rampsOf } from "../web/js/play/network/paths.ts";

/** A big enough city of roads: wide avenues, narrow lanes, stairs of diagonals, a river and two buildings. */
function town(): GameState {
  const paths: GameState["paths"] = {}, bridges: GameState["bridges"] = {};
  const lay = (x: number, y: number, kind: GameState["paths"][string]) => paths[`${x},${y}`] = kind;
  for (let i = 0; i < 90; i++) {
    for (let j = 0; j < 90; j++) {
      if (i % 15 < 2 || j % 17 < 2) lay(i, j, i % 30 < 2 ? "stone" : "earth");
      else if (j % 7 === 3 || (i - j + 90) % 23 < 2) lay(i, j, "gravel");
    }
  }
  for (let j = 0; j < 90; j++) if (paths[`44,${j}`] || paths[`45,${j}`]) bridges[`44,${j}`] = true;
  for (let i = 0; i < 90; i++) lay(i, 95, "rail");
  const placed = [[5, 5], [20, 40]].map(([x, y], id) => ({ id, build: "hut", x, y, r: 0, built: true, cells: [{ x, y }, { x: x + 1, y }] }) as unknown as Placed);
  return { age: 3, paths, bridges, placed, belts: [] } as unknown as GameState;
}
const land: Land = { level: (x, y) => x > 60 && y > 60 ? 1 : 0, water: (x) => x === 44 };

const sorted = (things: SceneThing[]) => things.map((t) => JSON.stringify(t)).sort();
const whole = (s: GameState) => {
  const all = new PathCache();
  all.update(s, land, rampsOf(s.paths, land));
  return sorted(all.things());
};

Deno.test("paths added and cut: the pieces kept are those of all worked out at once", () => {
  let s = town();
  const cache = new PathCache(), look = () => cache.update(s, land, rampsOf(s.paths, land));
  assert(look());
  assert(!look());
  const changes: [string, (p: GameState["paths"]) => void][] = [
    ["a road added", (p) => { for (let x = 20; x < 30; x++) p[`${x},25`] = "earth", p[`${x},26`] = "earth"; }],
    ["a road cut", (p) => { for (let x = 28; x < 34; x++) delete p[`${x},17`], delete p[`${x},18`]; }],
    ["a tile paved", (p) => { p["31,31"] = "stone", p["32,31"] = "stone"; }],
    ["laid again where it was cut", (p) => { p["30,17"] = "flagstone"; }],
  ];
  for (const [what, change] of changes) {
    const paths = { ...s.paths };
    change(paths);
    s = { ...s, paths };
    assert(look(), what);
    assertEquals(sorted(cache.things()), whole(s), what);
  }
  s = { ...s, earth: { "20,24": -1, "50,50": 1 } };
  const earthed: Land = { ...land, level: (x, y) => s.earth?.[`${x},${y}`] ?? land.level(x, y) };
  cache.update(s, earthed, rampsOf(s.paths, earthed));
  const all = new PathCache();
  all.update(s, earthed, rampsOf(s.paths, earthed));
  assertEquals(sorted(cache.things()), sorted(all.things()), "the ground moved");
});

Deno.test("the tiles kept follow the buildings and the paths", () => {
  const s = town();
  assert(builtTiles(s.placed).has("6,5"));
  assertEquals(builtTiles(s.placed.slice(1)).has("6,5"), false);
  assertEquals(pathPoints(s.paths).x.length, Object.keys(s.paths).length);
});
