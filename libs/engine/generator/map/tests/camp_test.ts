import { assert } from "@std/assert";
import { hasCamp, hasGrove } from "../lands/landCheck.ts";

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

Deno.test("grove: scattered trees are not enough for the first wood post, a clump is", () => {
  const all = new Uint8Array(SIZE * SIZE).fill(1);
  assert(!hasGrove(SIZE, 2, all, far, (i) => i % 11 === 0)); // 2 or 3 trees in any window
  assert(hasGrove(SIZE, 2, all, far, (i) => Math.abs((i % SIZE) - 14) <= 1 && Math.abs(Math.floor(i / SIZE) - 10) <= 1));
});
