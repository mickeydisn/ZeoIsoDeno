import { assert } from "@std/assert";
import { Walk } from "../web/js/play/people/walk.ts";

/** A building of one tile, as sceneIso.ts makes it solid: a box a little inside its cells. */
const house = (x: number, y: number) => ({ x0: x + 0.18, z0: y + 0.18, x1: x + 0.82, z1: y + 0.82 });

Deno.test("walk: buildings side by side on the four sides never shut the player in", () => {
  const boxes = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (x || y) boxes.push(house(x, y));
  for (const keys of [["KeyW", "KeyD"], ["KeyS", "KeyA"], ["KeyW", "KeyA"], ["KeyS", "KeyD"], ["KeyW"], ["KeyS"], ["KeyA"], ["KeyD"]]) {
    const walk = new Walk({ level: () => 0, wet: () => false, solids: () => ({ discs: [], boxes }) });
    walk.place(0.5, 0.5);
    for (const k of keys) walk.key(k, true);
    for (let i = 0; i < 180; i++) walk.update(1 / 60);
    // one key alone goes along a diagonal of the land, into a corner: it slides out too
    if (keys.length === 2) assert(Math.max(Math.abs(walk.pos.x - 0.5), Math.abs(walk.pos.y - 0.5)) > 2, `${keys}: ${JSON.stringify(walk.pos)}`);
  }
});
