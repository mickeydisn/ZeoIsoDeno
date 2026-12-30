/** Who walks in the courts and paths of a building is drawn over their ground, behind what stands there. */
import { assertEquals } from "@std/assert";
import { SceneScreen } from "../render/scene/camera/screen.ts";
import { SpritePass } from "../render/scene/spritePass.ts";

/** The order in which one picture draws a ground on tile (9, 10), `tall` sheet px high, and a person at (x, y). */
function order(tall: number, x: number, y: number, floor = true): string[] {
  const out: string[] = [], anchor = 216;
  const ctx = { globalAlpha: 1, drawImage: (...a: number[]) => out.push(a[8] === 36 ? "man" : "court") }; // a person is 36 px high here
  Object.assign(globalThis, {
    OffscreenCanvas: class {
      getContext() {
        return { drawImage() {}, clearRect() {} };
      }
    },
  });
  const cell = (high: number) => ({ box: { x0: 32, y0: anchor - high, x1: 160, y1: anchor }, shape: { cw: 192, ch: 224 }, image: {}, sx: 0, sy: 0 });
  const land = { level: () => 0, levelAt: () => 0, square: () => ({ things: [{ key: "court", x: 9, y: 10, z: 0, up: 0, full: true, ...(floor ? { floor } : {}) }] }) };
  const sheets = { named: () => cell(tall), cell: () => cell(72), has: () => true, whole: () => false, anim: () => null, touch() {} };
  const screen = { zoom: 1, w: 4000, h: 4000, x: (x: number, y: number) => 2000 + (x - y) * 32, y: (x: number, y: number) => 2000 - (x + y) * 16, sees: () => true, eachSquare: SceneScreen.prototype.eachSquare, squares: () => ({ from: { cx: 0, cy: 0, sum: -100 }, to: { cx: 0, cy: 0, sum: 100 } }) };
  const man = { kind: "sprite", id: "man", label: "man", x, y, w: 1, h: 1, dir: "NE" };
  const list = { sprites: new Map([["man", { s: man, fade: 1, from: [x, y], at: 0, until: 0 }]]), marks: new Map(), mood: { night: 0 } };
  new SpritePass(land as never, { far: false, holds: () => false, paintOver() {} } as never, sheets as never).draw(ctx as never, screen as never, list as never, undefined, 0, 0);
  return out;
}

Deno.test("a ground never covers who steps on it from the tile behind; a wall does", () => {
  for (const at of [10, 9.75, 9.5, 9.25, 9]) assertEquals(order(66, at, 10), ["court", "man"], `at ${at}`);
  assertEquals(order(66, 9.5, 10, false), ["man", "court"]);
});

Deno.test("a ground with a tree: the ground under the feet, the tree before who is behind it", () => {
  assertEquals(order(120, 9.5, 10), ["court", "man", "court"]);
  assertEquals(order(120, 8.5, 10), ["court", "court", "man"]);
});
