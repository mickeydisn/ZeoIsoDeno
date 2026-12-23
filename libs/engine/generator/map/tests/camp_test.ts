import { assert } from "@std/assert";
import { hasCamp } from "../landCheck.ts";

/** A land of 20 x 20 samples (2 tiles each); the player wakes up in its middle. */
const SIZE = 20;
const far = (i: number) => Math.hypot((i % SIZE) - 10, Math.floor(i / SIZE) - 10) * 2;
const camp = (dry: (x: number, y: number) => boolean, tree: (x: number, y: number) => boolean) => {
  const reached = new Uint8Array(SIZE * SIZE).map((_, i) => (dry(i % SIZE, Math.floor(i / SIZE)) ? 1 : 0));
  return hasCamp(SIZE, 2, new Float32Array(SIZE * SIZE), reached, far, (i) => tree(i % SIZE, Math.floor(i / SIZE)));
};

Deno.test("camp: a narrow beach between water and forest is refused, a clearing is taken", () => {
  assert(!camp((_, y) => y >= 9 && y <= 11, () => false)); // 6 tiles wide
  assert(!camp(() => true, (x, y) => (x + y) % 2 === 0)); // forest everywhere
  assert(camp(() => true, () => false));
});
