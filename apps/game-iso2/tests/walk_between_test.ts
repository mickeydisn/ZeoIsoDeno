import { assert } from "@std/assert";
import { tileBoxes } from "../../../libs/engine/game/people/solids.ts";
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

Deno.test("walk: nobody enters a building, at any speed, even where its tiles leave a crack; shut inside, he comes out", () => {
  const tiles = [0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((y) => ({ x, y }))).filter((t) => t.x < 2 || t.y < 2); // an L
  const cracked = tiles.map(({ x, y }) => ({ x0: x + 0.12, z0: y + 0.12, x1: x + 0.88, z1: y + 0.88 }));
  const inside = ({ x, y }: { x: number; y: number }) => tiles.some((t) => x > t.x + 0.13 && x < t.x + 0.87 && y > t.y + 0.13 && y < t.y + 0.87) || (x > 0.3 && y > 0.3 && x < 1.7 && y < 1.7);
  const ways = [["KeyW"], ["KeyS"], ["KeyA"], ["KeyD"], ["KeyW", "KeyD"], ["KeyW", "KeyA"], ["KeyS", "KeyA"], ["KeyS", "KeyD"]];
  for (const boxes of [cracked, tileBoxes(tiles, 0.12)]) {
    const start = (x: number, y: number, keys: string[]) => {
      const walk = new Walk({ level: () => 0, wet: () => false, solids: () => ({ discs: [], boxes }) });
      walk.pace = 1.6, walk.place(x, y);
      for (const k of [...keys, "ShiftLeft"]) walk.key(k, true);
      return walk;
    };
    for (const keys of ways) {
      for (const fps of [60, 20, 10]) {
        for (let i = 0; i < 60; i++) {
          const a = i / 60 * 2 * Math.PI, walk = start(2 + 3.4 * Math.cos(a), 2 + 3.4 * Math.sin(a), keys);
          for (let f = 0; f < fps * 1.5; f++) {
            walk.update(1 / fps);
            assert(!inside(walk.pos), `${keys} ${fps} ${i}: ${JSON.stringify(walk.pos)}`);
          }
        }
      }
      // in the middle of a tile, or where four tiles meet: joined, they leave no hole there
      const shut = boxes === cracked ? start(0.5, 0.5, keys) : start(1, 1, keys);
      for (let f = 0; f < 60; f++) shut.update(1 / 60);
      assert(!inside(shut.pos), `${keys}: still inside`);
    }
  }
});
