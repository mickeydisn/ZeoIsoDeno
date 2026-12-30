/** Buildings that grow, in the drawing of the scene: the effect of libs/engine/generator/building/growEffect among the sprites, on the clock of the frames. */
import { assert, assertEquals } from "@std/assert";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { SceneMark } from "@iso-game/protocol/scene.ts";
import { Growths } from "../render/scene/life/growths.ts";
import { SceneScreen } from "../render/scene/camera/screen.ts";
import { SpritePass } from "../render/scene/spritePass.ts";
import { turnedThing } from "../render/scene/camera/turned.ts";

const tile = (x: number, y: number, key = "wall_NE"): LayoutTile => ({ x, y, solid: "house", items: [{ key, up: 0, ox: 0, oy: 0 }] });
const growth = (id: string): SceneMark => ({ kind: "mark", id, shape: "growth", x: 0, y: 0, from: [tile(0, 0)], to: [tile(0, 0), tile(1, 0), tile(1, 1)], seed: 3 });

Deno.test("a growth starts when it is first drawn, goes on when the view turns, and stays built at its end", () => {
  const g = new Growths(), m = growth("a") as never, sees = () => true;
  const at = (mark: never, now: number) => (g.begin(), g.pieces(mark, now, sees)!);
  assert(at(m, 5000).moving);
  const half = at(m, 5500).pieces.length;
  assert(half > 5 && at(turnedThing(1, m) as never, 5500).pieces.length === half);
  const end = at(m, 9000);
  assertEquals([end.moving, end.pieces.map((p) => p.kind)], [false, ["picture", "picture"]]);
  // gone, then another one of the same name: from its start
  g.begin(), g.begin();
  assert(at(m, 20000).moving);
});

Deno.test("turned, each picture of a tile looks where its tile goes", () => {
  const t = turnedThing(1, { ...growth("a"), to: [{ ...tile(2, 1), items: [{ key: "wall_NE", up: 1, ox: 0.25, oy: 0 }] }] } as SceneMark) as unknown as { to: LayoutTile[] };
  const back = [2, 3, 4].reduce((x) => turnedThing(1, x as never) as never, t as never) as unknown as { to: LayoutTile[] };
  assert(t.to[0].items[0].key !== "wall_NE");
  assertEquals([back.to[0].x, back.to[0].y, back.to[0].items[0]], [2, 1, { key: "wall_NE", up: 1, ox: 0.25, oy: 0 }]);
});

/** Counts what a canvas is asked. */
function canvas() {
  const calls: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, { get: (kept, name: string) => kept[name] ?? (() => void calls.push(name)), set: (kept, name: string, v) => (kept[name] = v, true) });
  return { calls, ctx: ctx as never };
}
export function pass() {
  const cell = { image: {}, sx: 0, sy: 0, shape: { cw: 192, ch: 224 }, box: { x0: 40, y0: 60, x1: 150, y1: 216 } };
  const land = { level: () => 0, levelAt: () => 0, square: () => undefined }, ground = { far: false, holds: () => false }, sheets = { named: () => cell, cell: () => cell };
  const p = new SpritePass(land as never, ground as never, sheets as never);
  // no canvas here to keep the pictures in
  Object.assign(p.atlas, { begin() {}, slot: () => null });
  return p;
}
const list = (marks: SceneMark[]) => ({ sprites: new Map(), marks: new Map(marks.map((m) => [m.id, m])), mood: { night: 0 } }) as never;

Deno.test("the sprite pass draws the pictures of a growth in slices, its clouds with them, and nothing off the screen", () => {
  const p = pass(), near = new SceneScreen({ x: 0, y: 0, z: 0, zoom: 1 }, 800, 600, 1), { calls, ctx } = canvas();
  p.draw(ctx, near, list([growth("a")]), undefined, 1000, 0.016);
  p.draw(ctx, near, list([growth("a")]), undefined, 1300, 0.016);
  assert(p.moving && calls.includes("drawImage") && calls.includes("arc"));
  const far = new SceneScreen({ x: 500, y: 500, z: 0, zoom: 1 }, 800, 600, 1), off = canvas();
  p.draw(off.ctx, far, list([growth("b")]), undefined, 1300, 0.016);
  assertEquals([off.calls, p.moving], [[], false]);
  // it came back: it plays, then asks for no more frames
  const again = list([growth("a")]);
  p.draw(ctx, near, again, undefined, 9000, 0.016);
  assertEquals(p.moving, true);
  p.draw(ctx, near, again, undefined, 10500, 0.016);
  assertEquals(p.moving, false, "over: no more frames");
});

Deno.test("a growth played whole goes on from where it was after a drawing that stopped, and says its end once", () => {
  const g = new Growths(), m = { ...growth("a"), whole: true } as never, over: string[] = [];
  g.onOver = (id) => over.push(id);
  const at = (now: number) => (g.begin(), g.pieces(m, now, () => true)!);
  at(1000);
  assert(at(9000).moving, "eight seconds without a picture do not skip it");
  let now = 9000;
  for (let i = 0; i < 60; i++) at(now += 33);
  assertEquals([at(now += 33).moving, over], [false, ["a"]]);
});
