/**
 * The scene of Iso game 2 without a browser: what the game shows is sent once, changes only, and the page answers the
 * questions of the mouse alone.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import type { LandChange, SceneChange } from "../../../iso-game/protocol/scene.ts";
import type { GameLand } from "../../../libs/engine/generator/map/land.ts";
import { SceneCamera } from "../../../libs/engine/iso/camera.ts";
import { pickTile } from "../../../libs/engine/iso/pick.ts";
import { toScreen } from "../../../libs/engine/iso/view.ts";
import { LandIso } from "../web/js/play/land/landIso.ts";
import { plantUnder } from "../web/js/play/hand/aim.ts";
import { ghostThings, routeThings, turnDir } from "../web/js/play/hand/marks.ts";
import { nightAt } from "../web/js/play/scene/night.ts";
import { SceneIso } from "../web/js/play/scene/sceneIso.ts";

/** A flat dry land with one tree at (8, 9). */
function fakeLand(level = (_x: number, _y: number) => 0) {
  const taken = new Set<string>(), tree = { x: 8, y: 9, z: 0, sheet: "VoxTree", label: "tree_oak", tree: true };
  let earth: Record<string, number> = {};
  return new LandIso({
    lvlAt: level,
    naturalAt: level,
    wetTile: () => false,
    sync(s: { earth?: Record<string, number> }) {
      earth = s.earth ?? {};
      return s.earth ? [{ x: 0, y: 0 }] : [];
    },
    works() {
      return new Map(Object.entries(earth).map(([k, to]) => [k, { from: 0, to }]));
    },
    movedAt: (x: number, y: number) => earth[`${x},${y}`],
    workAt: (x: number, y: number) => `${x},${y}` in earth ? { from: 0, to: earth[`${x},${y}`] } : undefined,
    biomeName: () => "forest",
    colorAt: () => [90, 120, 60],
    trunksNear: () => [],
    setVillages: () => {},
    inVillage: () => false,
    plantAt: (x: number, y: number, all = false) => x === 8 && y === 9 && (all || !taken.has("8,9")) ? tree : null,
    hideTiles: (c: { x: number; y: number }[]) => c.forEach((t) => taken.add(`${t.x},${t.y}`)),
    showTiles: (c: { x: number; y: number }[]) => c.forEach((t) => taken.delete(`${t.x},${t.y}`)),
  } as unknown as GameLand);
}

function scene(level?: (x: number, y: number) => number) {
  const sent: SceneChange[] = [], lands: LandChange[] = [], camera = new SceneCamera(), window = { w: 800, h: 600 }, land = fakeLand(level);
  const s = new SceneIso({
    land,
    models: { modelOf: () => null, size: () => ({ w: 1, h: 1 }) },
    box: () => ({ left: 10, top: 20, width: 800, height: 600 }),
    now: () => 0,
    view: {
      camera,
      window,
      player: undefined,
      change: (c) => void sent.push(structuredClone(c)),
      changeLand: (c) => void lands.push(structuredClone(c)),
      update: () => {},
      pick: (sx, sy) => ({ tile: pickTile(camera.view, window, sx, sy, land.levelAt), id: null }),
      tileUnder: (sx, sy) => pickTile(camera.view, window, sx, sy, land.levelAt),
      screenOf: (x, y, up = 0) => {
        const p = toScreen(camera.view, window, x, y, land.levelAt(Math.floor(x), Math.floor(y)));
        return { sx: p.sx, sy: p.sy - up * camera.view.zoom };
      },
    },
  });
  s.step(0); // the first mood
  sent.length = 0;
  return { s, sent, lands, land };
}

Deno.test("a mark is sent once, then only its change or its removal", () => {
  const { s, sent } = scene();
  const show = () => s.draw.ghost("hut", [{ x: 3, y: 4 }, { x: 4, y: 4 }], 0, true);
  show();
  s.step(0);
  // NE: the first column of a sheet is the model as made (the skeleton said SW, a guess never seen on the screen)
  assertEquals(sent[0].put, [{ kind: "mark", id: "ghost", shape: "ghost", label: "bld_hut", x: 3, y: 4, w: 2, h: 1, dir: "NE", ok: true }]);
  show();
  s.step(0);
  assertEquals(sent.length, 1);
  s.draw.ghost(null);
  s.step(0);
  assertEquals(sent[1].drop, ["ghost"]);
});

Deno.test("the earth to move is shown under a path and round a building in hand", () => {
  const earth = { dig: [{ x: 1, y: 0 }], fill: [{ x: 2, y: 0 }], bridges: [{ x: 3, y: 0 }] };
  assertEquals(ghostThings("bld_hut", [{ x: 0, y: 0 }], 0, true, { dig: earth.dig, fill: [] }).map((t) => t.id), ["ghost-dig", "ghost"]);
  const route = { good: [], wet: [], bad: [], links: [], erase: false, earth } as unknown as Parameters<typeof routeThings>[0];
  assertEquals(routeThings(route).map((t) => t.id), ["route-dig", "route-fill", "route-bridges"]);
});

Deno.test("a building turns as its model does: only half turns when it is not square", () => {
  assertEquals([0, 1, 2, 3].map((r) => turnDir(r, 2, 2)), ["NE", "NW", "SW", "SE"]);
  assertEquals([0, 1, 2, 3].map((r) => turnDir(r, 2, 1)), ["NE", "NE", "SW", "SW"]);
});

Deno.test("a plant taken away is hidden, and comes back when it is forgotten", () => {
  const { s, lands, land } = scene();
  s.draw.hide(8, 9);
  s.step(0);
  assertEquals([lands[0].hide, land.plantAt(8, 9)], [[[8, 9]], null]);
  s.draw.forgetPlants();
  s.step(0);
  assertEquals([lands[1].show, land.plantAt(8, 9)?.label], [[[8, 9]], "tree_oak"]);
});

Deno.test("a tree that sways is replaced by one that moves, then shown again; cut meanwhile, it stays away", () => {
  const { s, lands } = scene();
  s.draw.shake(8, 9);
  s.step(0.1);
  assertEquals(lands.splice(0), [{ hide: [[8, 9]] }]);
  s.step(1);
  s.step(0);
  assertEquals(lands.splice(0), [{ show: [[8, 9]] }]);
  s.draw.shake(8, 9);
  s.draw.hide(8, 9);
  s.step(1);
  s.step(0);
  assert(lands.every((l) => !l.show));
});

Deno.test("a point of the ground goes to the screen and back, and a tree answers at its top too", () => {
  const { s } = scene();
  s.player.spawn(8, 7);
  const at = (x: number, y: number, up = 0) => {
    const p = s.camera.screenOf({ x, y }, up); // in the picture; the mouse is in the window
    return s.camera.pick({ x: p.x + 10, y: p.y + 20, inside: true }, s.player.pos, 3, false);
  };
  const p = at(3.25, 4.75);
  assertEquals(p.tile, { x: 3, y: 4 });
  assertAlmostEquals(p.point!.x, 3.25, 0.05);
  assertAlmostEquals(p.point!.y, 4.75, 0.05);
  assertEquals([at(8.5, 9.5).plant?.label, at(8.5, 9.5, 1.5).plant?.label, at(8.5, 9.5, 3.5).plant], ["tree_oak", "tree_oak", null]);
  assertEquals([at(8.5, 9.5).far, s.camera.pick({ x: 0, y: 0, inside: false }, s.player.pos, 3, false).tile], [false, null]);
});

Deno.test("a site answers over its posts, where the ground shows between them; the tile behind one that is built does not", () => {
  const { s } = scene(), site = { id: 1, build: "x", built: false, x: 3, y: 4, cells: [{ x: 3, y: 4 }] };
  s.watch(() => ({ placed: [site] }) as any);
  const aim = () => {
    const p = s.camera.screenOf({ x: 3.5, y: 4.5 }, 0.35);
    return s.camera.pick({ x: p.x + 10, y: p.y + 20, inside: true }, { x: 3, y: 3 }, 3, false).tile;
  };
  assertEquals(aim(), { x: 3, y: 4 });
  site.built = true;
  assert(aim()!.x + aim()!.y > 7);
});

/** What the mouse at `up` px over (0, 0) of the screen aims at; a foot is 16 px higher a step farther. */
function under(plants: { x: number; y: number; height: number; tree: boolean; label: string }[], up: number, inReach: (p: { x: number }) => boolean = () => true) {
  const land = { plantAt: (x: number, y: number) => plants.find((t) => t.x === x && t.y === y) ?? null, placeOf: (p: unknown) => p } as unknown as Parameters<typeof plantUnder>[0];
  return (plantUnder(land, (p) => ({ x: 0, y: -(p.x + p.y) * 16 }) as any, 1, 0, -up, { x: 5, y: 5 }, inReach) as { label: string } | null)?.label;
}

Deno.test("what is drawn on top is aimed at: a tree and a rock side by side, in the two orders, near or far", () => {
  const tree = { height: 1.9, tree: true, label: "tree" }, rock = { height: 0.55, tree: false, label: "rock" };
  const rockFront = [{ ...tree, x: 5, y: 5 }, { ...rock, x: 4, y: 4 }], treeFront = [{ ...tree, x: 4, y: 4 }, { ...rock, x: 5, y: 5 }];
  for (const near of [() => true, () => false, (p: { x: number }) => p.x === 4, (p: { x: number }) => p.x === 5]) {
    // the rock hides the foot of the tree; over the rock it is the tree
    assertEquals([under(rockFront, 140, near), under(rockFront, 220, near)], ["rock", "tree"]);
    assertEquals([under(treeFront, 170, near), under(treeFront, 220, near)], ["tree", "tree"]);
  }
});

Deno.test("in a thick wood the tree in reach is aimed at, though another one covers it", () => {
  const wood = [{ x: 5, y: 5, height: 1.9, tree: true, label: "far" }, { x: 4, y: 4, height: 1.9, tree: true, label: "near" }];
  assertEquals([under(wood, 200), under(wood, 200, (p) => p.x === 5), under(wood, 200, () => false)], ["near", "far", "near"]);
});

Deno.test("who keeps the land of the scene is answered by the map shown now", () => {
  const { s } = scene(), kept = s.land; // the controller reads it once, at the start
  assertEquals(kept.plantAt(8, 9)?.label, "tree_oak");
  const next = fakeLand();
  next.plantAt = () => null;
  s.newLand(next);
  assertEquals([kept.plantAt(8, 9), s.land === kept], [null, true]);
});

Deno.test("the ground under a building is made flat, and its own again when it goes", () => {
  const { s, lands, land } = scene((x) => x);
  const cells = [{ x: 3, y: 0 }, { x: 4, y: 0 }], rules = { builds: [], settings: { citizenSpeed: 1 } } as any;
  const state = (placed: unknown[]) => ({ placed, paths: {}, harvested: {}, citizens: [] }) as any;
  s.draw.sync(state([{ id: 1, build: "x", cells }]), rules);
  s.step(0);
  assertEquals([lands[0].level, land.levelAt(3, 0)], [cells.map((c) => ({ ...c, level: 4 })), 4]);
  s.draw.sync(state([]), rules);
  s.step(0);
  assertEquals([lands[1].level, land.levelAt(3, 0)], [cells.map((c) => ({ ...c, level: null })), 3]);
});

Deno.test("a path may give levels too: only the tiles that change are sent", () => {
  const { s, lands, land } = scene();
  s.setLevels("grade", [{ x: 1, y: 1, level: 2 }, { x: 2, y: 1, level: 3 }]);
  s.step(0);
  s.setLevels("grade", [{ x: 1, y: 1, level: 2 }, { x: 3, y: 1, level: 4 }]);
  s.step(0);
  assertEquals(lands[1].level, [{ x: 2, y: 1, level: null }, { x: 3, y: 1, level: 4 }]);
  assertEquals([1, 2, 3].map((x) => land.levelAt(x, 1)), [2, 0, 4]);
});

Deno.test("the earth moved under a path is drawn, and drawn again after a load", () => {
  const { s, lands, land } = scene();
  const rules = { builds: [], settings: { citizenSpeed: 1 } } as any, state = { placed: [], paths: {}, harvested: {}, citizens: [], earth: { "4,5": 3 } } as any;
  s.draw.sync(state, rules);
  s.step(0);
  assertEquals([lands.at(-1)!.level, land.levelAt(4, 5)], [[{ x: 4, y: 5, level: 3 }], 3]);
  s.draw.clear();
  assertEquals(land.levelAt(4, 5), 0);
  s.draw.sync(state, rules);
  assertEquals(land.levelAt(4, 5), 3);
});

Deno.test("a tile released by one owner keeps the level another holds: the drawing does not jump back", () => {
  const { s, lands, land } = scene();
  s.setLevels("earth", [{ x: 1, y: 1, level: 2 }]);
  s.setLevels("bld-1", [{ x: 1, y: 1, level: 2 }]);
  s.step(0);
  s.setLevels("bld-1", []);
  s.step(0);
  assertEquals([lands.at(-1)!.level, land.levelAt(1, 1)], [[{ x: 1, y: 1, level: 2 }], 2]);
});

Deno.test("the areas not explored are told once, and again when one is found", () => {
  const { s, sent } = scene();
  s.mood.fog("a", (x) => x < 16);
  s.step(0);
  s.mood.fog("a", (x) => x < 16);
  s.step(0);
  const { cx, n, areas } = sent[0].mood!.explored!;
  assertEquals([sent.length, areas.length, areas[-cx * n], areas[(1 - cx) * n]], [1, n * n, "1", "0"]);
  s.mood.fog("b", () => true);
  s.step(0);
  assertEquals(sent[1].mood!.explored, undefined);
});

Deno.test("night is full at midnight and gone at noon", () => {
  assertEquals([nightAt(0), nightAt(12), nightAt(6)], [1, 0, 0.5]);
});
