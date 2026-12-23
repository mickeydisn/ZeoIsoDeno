/** The gestures over the iso map (libs/web/isoPointer.ts), without a browser. deno test -A libs/web/tests */
import { assertAlmostEquals, assertEquals } from "@std/assert";
import { isoPointer } from "../isoPointer.ts";

function map(lines = false) {
  const el = Object.assign(new EventTarget(), {
    style: {},
    getBoundingClientRect: () => ({ left: 10, top: 20 }),
    setPointerCapture: () => {},
  }) as unknown as HTMLElement;
  const seen: string[] = [], zooms: number[] = [];
  const stop = isoPointer(el, {
    zoom: (f, x, y, soft) => (zooms.push(f), seen.push(`zoom ${x},${y} ${soft ? "wheel" : "fingers"}`)),
    pan: (x, y) => seen.push(`pan ${x},${y}`),
    hover: (x, y) => seen.push(`hover ${x},${y}`),
    tap: (x, y) => seen.push(`tap ${x},${y}`),
    cancel: (x, y) => seen.push(`cancel ${x},${y}`),
    drawsLines: () => lines,
    line: (a, b, state) => seen.push(`line ${a} ${b} ${state}`),
  });
  /** `x`, `y`: in the map. */
  const send = (type: string, x: number, y: number, more: Record<string, unknown> = {}) =>
    el.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { clientX: x + 10, clientY: y + 20, pointerId: 1, button: 0, buttons: 1, pointerType: "mouse", ...more }));
  return { send, seen, zooms, stop, take: () => seen.splice(0) };
}

Deno.test("a click, a small slip, a drag, a right click", () => {
  const { send, take, stop } = map();
  send("pointermove", 5, 5);
  send("pointerdown", 50, 60), send("pointermove", 52, 61), send("pointerup", 52, 61);
  assertEquals(take(), ["hover 5,5", "tap 50,60"]);
  send("pointerdown", 50, 60), send("pointermove", 60, 60), send("pointermove", 65, 70), send("pointerup", 65, 70);
  assertEquals(take(), ["pan 10,0", "pan 5,10"]);
  send("pointerdown", 7, 8, { button: 2 }), send("pointerup", 7, 8, { button: 2 });
  assertEquals(take(), ["cancel 7,8"]);
  stop();
  send("pointerdown", 1, 1), send("pointerup", 1, 1);
  assertEquals(take(), []);
});

Deno.test("with a tool that draws lines: the left button draws, the right one gives up, the middle one moves the map", () => {
  const { send, take, stop } = map(true);
  send("pointerdown", 0, 0), send("pointermove", 20, 0), send("pointerup", 20, 0);
  assertEquals(take(), ["line 0,0 20,0 moving", "line 0,0 20,0 done"]);
  send("pointerdown", 0, 0), send("pointermove", 20, 0), send("pointermove", 22, 0, { buttons: 3 }), send("pointerup", 22, 0);
  assertEquals(take(), ["line 0,0 20,0 moving", "line 0,0 20,0 stopped", "pan 2,0"]);
  send("pointerdown", 0, 0, { button: 1 }), send("pointermove", 20, 0), send("pointerup", 20, 0, { button: 1 });
  assertEquals(take(), ["pan 20,0"]);
  stop();
});

Deno.test("the wheel zooms at the mouse; two fingers zoom and move, and give up the line begun with one", () => {
  const { send, take, zooms, stop } = map(true), touch = { pointerType: "touch" }, second = { ...touch, pointerId: 2 };
  send("wheel", 30, 40, { deltaY: -100, deltaMode: 0 });
  assertEquals(take(), ["zoom 30,40 wheel"]);
  assertAlmostEquals(zooms.pop()!, 1.15, 1e-9);
  send("pointerdown", 0, 0, touch), send("pointermove", 100, 0, touch);
  send("pointerdown", 300, 0, second);
  assertEquals(take(), ["line 0,0 100,0 moving", "line 0,0 100,0 stopped"]);
  send("pointermove", 500, 0, second);
  assertEquals(take(), ["zoom 300,0 fingers", "pan 100,0"]);
  assertAlmostEquals(zooms.pop()!, 2, 1e-9);
  send("pointerup", 500, 0, second), send("pointerup", 100, 0, touch);
  assertEquals(take(), [], "lifting the fingers is not a tap");
  stop();
});
