/** A hill in front never cuts a plant in two, and is seen through before what must stay in sight. */
import { assert, assertEquals } from "@std/assert";
import { SceneScreen } from "../render/scene/camera/screen.ts";
import { SpritePass } from "../render/scene/spritePass.ts";
import { BEHIND_HILL, HILL_SEEN_THROUGH } from "../render/scene/light/veil.ts";

/** Draws one picture: the hill of 3 levels on tile (9, 9), a tree on (10, 10), and `sprites`. */
function draw(sprites: Record<string, unknown>[], apart = false) {
  const hills: number[] = [], pictures: number[] = [], how: string[] = [];
  const ctx = { globalAlpha: 1, globalCompositeOperation: "source-over", drawImage() { pictures.push(this.globalAlpha); } };
  Object.assign(globalThis, {
    OffscreenCanvas: class {
      getContext() {
        return { drawImage() {}, clearRect() {} };
      }
    },
  });
  const level = (x: number, y: number) => x === 9 && y === 9 ? 3 : 0;
  const plant = { key: "tree", x: 10, y: 10, z: 0, up: 0 };
  const land = { level, levelAt: level, square: () => ({ things: [plant] }) };
  const ground = { far: false, holds: () => false, paintOver: () => (how.push(ctx.globalCompositeOperation), hills.push(ctx.globalAlpha)) };
  const cell = { box: { x0: 0, y0: 0, x1: 40, y1: 60 }, shape: { w: 40, h: 60 }, image: {}, sx: 0, sy: 0 };
  const sheets = { named: () => cell, cell: () => cell, has: () => true, touch() {} };
  const screen = {
    zoom: 1,
    w: 4000,
    h: 4000,
    x: (x: number, y: number) => 2000 + (x - y) * 32,
    y: (x: number, y: number, z: number) => 2000 - (x + y) * 16 - z * 16,
    sees: () => true,
    eachSquare: SceneScreen.prototype.eachSquare,
    squares: () => ({ from: { cx: 0, cy: 0, sum: -100 }, to: { cx: 0, cy: 0, sum: 100 } }),
  };
  const list = {
    sprites: new Map(sprites.map((s) => [s.id as string, { s, fade: 1, from: [s.x, s.y], at: 0, until: 0 }])),
    marks: new Map(),
    mood: { night: 0 },
  };
  new SpritePass(land as never, ground as never, sheets as never).draw(ctx as never, screen as never, list as never, undefined, 0, 0, undefined, apart);
  return { hills, pictures, how, after: ctx.globalCompositeOperation };
}

const sprite = (id: string, clear: boolean) => ({ kind: "sprite", id, label: "bld_hut", x: 10, y: 10, w: 1, h: 1, dir: "NE", clear });

Deno.test("a tree behind a hill is faded as a whole, no tile of the hill is painted over it", () => {
  const { hills, pictures } = draw([]);
  assertEquals(hills, []);
  assertEquals(pictures, [BEHIND_HILL]);
});

Deno.test("the hill before a building is painted again, seen through when it must stay in sight", () => {
  const seen = draw([sprite("a", true)]).hills, hidden = draw([sprite("b", false)]).hills;
  assert(seen.length > 0);
  assertEquals(new Set(seen), new Set([HILL_SEEN_THROUGH]));
  assertEquals(new Set(hidden), new Set([1]));
});

Deno.test("on a canvas of its own what stands is hidden by the hill, which is not painted there as a thing", () => {
  const { how, after } = draw([sprite("b", false)], true);
  assert(how.length > 0);
  assertEquals([new Set(how), after], [new Set(["destination-out"]), "source-over"]);
  assertEquals(new Set(draw([sprite("b", false)]).how), new Set(["source-over"]));
});
